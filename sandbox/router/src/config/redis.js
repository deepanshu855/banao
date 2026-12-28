import "dotenv/config";
import Redis from "ioredis";

const redis = new Redis(process.env.REDIS_URL);

redis.on("connect", () => {
  console.log("Connected to redis successfully");
});

redis.on("error", (err) => {
  console.error("Redis connection unavailable");
});

export const refreshTTL = async (sandboxId) => {
  // Each sandbox carries the idle interval assigned at creation. Older leases used JSON.
  await redis.eval(`
    local lease = redis.call('GET', KEYS[1])
    if not lease then return 0 end
    return redis.call('EXPIRE', KEYS[1], tonumber(lease) or 600)
  `, 1, `sandbox:${sandboxId}`);
};
