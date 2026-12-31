import "dotenv/config";
import Redis from "ioredis";
import { deleteService } from "../kubernetes/service.js";
import { deletePod } from "../kubernetes/pod.js";
import { k8sCoreV1Api, workspaceNamespace } from "../kubernetes/config.js";

const redis = new Redis(process.env.REDIS_URL);
const subscriber = new Redis(process.env.REDIS_URL);
const idleSeconds = 600;
const limit = Number(process.env.MAX_SANDBOXES_PER_OWNER || 5);
if (!Number.isSafeInteger(limit) || limit < 1) throw new Error("Invalid sandbox limit");
const globalLimit = process.env.MAX_SANDBOXES_GLOBAL === undefined ? null : Number(process.env.MAX_SANDBOXES_GLOBAL);
if (globalLimit !== null && (!Number.isSafeInteger(globalLimit) || globalLimit < 1)) throw new Error("Invalid global sandbox limit");
const globalKey = "sandbox-capacity:" + workspaceNamespace;

export function reserveSandbox(owner, id) {
  // Prune expired slots and reserve the next one in a single Redis operation.
  const keys = ["sandbox-owner:" + owner, "sandbox:" + id];
  if (globalLimit !== null) keys.push(globalKey);
  return redis.eval(`
    local function full(key, maximum)
      for _, member in ipairs(redis.call('SMEMBERS', key)) do
        if redis.call('EXISTS', 'sandbox:' .. member) == 0 then redis.call('SREM', key, member) end
      end
      return redis.call('SCARD', key) >= tonumber(maximum)
    end
    if full(KEYS[1], ARGV[2]) then return 0 end
    if KEYS[3] and full(KEYS[3], ARGV[4]) then return 0 end
    if KEYS[3] then redis.call('SADD', KEYS[3], ARGV[1]) end
    redis.call('SADD', KEYS[1], ARGV[1])
    redis.call('SET', KEYS[2], ARGV[3], 'EX', ARGV[3])
    return 1
  `, keys.length, ...keys, id, limit, idleSeconds, globalLimit ?? 0);
}

export async function releaseReservation(owner, id) {
  const tx = redis.multi().del("sandbox:" + id).srem("sandbox-owner:" + owner, id);
  if (globalLimit !== null) tx.srem(globalKey, id);
  await tx.exec();
}

export const refreshWorkspaceLease = id => redis.expire("sandbox:" + id, idleSeconds);

async function removeExpired(id, owner) {
  if (await redis.exists("sandbox:" + id)) return;
  if (!owner) {
    try {
      const pod = await k8sCoreV1Api.readNamespacedPod({ namespace: workspaceNamespace, name: "sandbox-pod-" + id });
      owner = pod.metadata.labels?.ownerId;
    } catch (error) { if (error.code !== 404) throw error; }
  }
  const results = await Promise.allSettled([deletePod(id), deleteService(id)]);
  for (const result of results) {
    if (result.status === "rejected" && result.reason?.code !== 404) throw result.reason;
  }
  if (owner) await redis.srem("sandbox-owner:" + owner, id);
  if (globalLimit !== null) await redis.srem(globalKey, id);
}

let sweeping = false;
async function reconcile() {
  if (sweeping) return;
  sweeping = true;
  try {
    const options = { namespace: workspaceNamespace, labelSelector: "sandboxId" };
    const [pods, services] = await Promise.all([
      k8sCoreV1Api.listNamespacedPod(options), k8sCoreV1Api.listNamespacedService(options),
    ]);
    const expired = new Map();
    for (const { metadata } of [...services.items, ...pods.items]) {
      if (Date.now() - new Date(metadata.creationTimestamp).getTime() < idleSeconds * 1000) continue;
      expired.set(metadata.labels.sandboxId, metadata.labels.ownerId);
    }
    for (const [id, owner] of expired) await removeExpired(id, owner);
  } catch { console.error("Sandbox lease reconciliation unavailable"); }
  finally { sweeping = false; }
}

// Polling also works on managed Redis where CONFIG SET and notifications may be disabled.
redis.on("ready", reconcile);
setInterval(reconcile, 30000).unref();
subscriber.subscribe("__keyevent@" + (redis.options.db ?? 0) + "__:expired").catch(() => console.error("Expiry subscription unavailable"));
subscriber.on("message", (_channel, key) => {
  const match = /^sandbox:([a-f0-9-]{36})$/.exec(key);
  if (match) removeExpired(match[1]).catch(() => console.error("Expiry cleanup deferred"));
});
