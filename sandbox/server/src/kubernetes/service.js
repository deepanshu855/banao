import { k8sCoreV1Api, workspaceNamespace } from "./config.js";

export const createService = async (sandboxId) => {
  const serviceManifest = {
    metadata: {
      name: `sandbox-service-${sandboxId}`,
      labels: {
        app: "sandbox",
        sandboxId: sandboxId,
      },
    },
    spec: {
      selector: {
        sandboxId: sandboxId,
      },
      ports: [
        { name: "workspace-ops", port: 3001, targetPort: 3001, protocol: "TCP" },
        {
          name: "http",
          port: 80,
          targetPort: 5173,
          protocol: "TCP",
        },
        {
          name: "agent-http",
          port: 3000,
          targetPort: 3000,
          protocol: "TCP",
        },
      ],
      type: "ClusterIP",
    },
  };

  const response = await k8sCoreV1Api.createNamespacedService({
    namespace: workspaceNamespace,
    body: serviceManifest,
  });

  return response;
};

export const deleteService = async (sandboxId) => {
  const response = await k8sCoreV1Api.deleteNamespacedService({
    namespace: workspaceNamespace,
    name: `sandbox-service-${sandboxId}`,
  });

  return response;
};
