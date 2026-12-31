import assert from "node:assert/strict";
import test from "node:test";

test("reconnect reconciles expired pods and services while preserving active and starting sandboxes", async ({ mock }) => {
  const ready = [];
  const channels = [];
  const keys = new Set(["sandbox:active"]);
  class Redis {
    options = { db: 2 };
    on(event, fn) { if (event === "ready") ready.push(fn); }
    async subscribe(channel) { channels.push(channel); }
    async exists(key) { return keys.has(key); }
    async srem() {}
  }
  mock.module("ioredis", { defaultExport: Redis });
  const podDeletes = [], serviceDeletes = [];
  mock.module("../kubernetes/pod.js", { namedExports: { deletePod: async id => podDeletes.push(id) } });
  mock.module("../kubernetes/service.js", { namedExports: { deleteService: async id => serviceDeletes.push(id) } });
  const object = (sandboxId, age = 900000) => ({ metadata: {
    labels: { sandboxId, ownerId: "fixture" }, creationTimestamp: new Date(Date.now() - age),
  } });
  mock.module("../kubernetes/config.js", { namedExports: {
    workspaceNamespace: "qa",
    k8sCoreV1Api: {
      listNamespacedPod: async () => ({ items: [object("expired"), object("active"), object("starting", 1000)] }),
      listNamespacedService: async () => ({ items: [object("expired"), object("orphan-service")] }),
    },
  } });
  await import("./redis.js");
  assert.equal(ready.length, 1);
  assert.deepEqual(channels, ["__keyevent@2__:expired"]);
  await ready[0]();
  assert.deepEqual(podDeletes.sort(), ["expired", "orphan-service"]);
  assert.deepEqual(serviceDeletes.sort(), ["expired", "orphan-service"]);
});

test("only production shares a global slot, and release removes the exact reservation", async t => {
  const calls = [];
  class Redis {
    options = { db: 0 };
    on() {}
    async subscribe() {}
    eval(_script, ...args) { calls.push(args); return 1; }
    multi() { return this; }
    del(key) { calls.push(["del", key]); return this; }
    srem(key, id) { calls.push(["srem", key, id]); return this; }
    async exec() {}
  }
  t.mock.module("ioredis", { defaultExport: Redis });
  t.mock.module("../kubernetes/config.js", { namedExports: { workspaceNamespace: "qa", k8sCoreV1Api: {} } });
  for (const name of ["MAX_SANDBOXES_GLOBAL", "MAX_SANDBOXES_PER_OWNER"]) {
    const original = process.env[name];
    t.after(() => { if (original === undefined) delete process.env[name]; else process.env[name] = original; });
    delete process.env[name];
  }
  const local = await import("./redis.js?mode=local");
  await local.reserveSandbox("owner", "id");
  assert.deepEqual(calls.pop(), [2, "sandbox-owner:owner", "sandbox:id", "id", 5, 600, 0]);
  process.env.MAX_SANDBOXES_GLOBAL = "1";
  process.env.MAX_SANDBOXES_PER_OWNER = "1";
  const production = await import("./redis.js?mode=production");
  await production.reserveSandbox("owner", "id");
  assert.deepEqual(calls.pop(), [3, "sandbox-owner:owner", "sandbox:id", "sandbox-capacity:qa", "id", 1, 600, 1]);
  await production.releaseReservation("owner", "id");
  assert.deepEqual(calls, [["del", "sandbox:id"], ["srem", "sandbox-owner:owner", "id"], ["srem", "sandbox-capacity:qa", "id"]]);
});
