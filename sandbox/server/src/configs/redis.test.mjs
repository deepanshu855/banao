import assert from "node:assert/strict";
import test, { mock } from "node:test";

test("reconnect reconciles expired pods and services while preserving active and starting sandboxes", async () => {
  const ready = [];
  const keys = new Set(["sandbox:active"]);
  class Redis {
    on(event, fn) { if (event === "ready") ready.push(fn); }
    async subscribe() {}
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
  await ready[0]();
  assert.deepEqual(podDeletes.sort(), ["expired", "orphan-service"]);
  assert.deepEqual(serviceDeletes.sort(), ["expired", "orphan-service"]);
});
