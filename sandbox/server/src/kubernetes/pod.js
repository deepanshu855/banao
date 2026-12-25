import { k8sCoreV1Api } from "./config.js";
import { randomBytes } from "node:crypto";

export const createPod = async (sandboxId, projectId) => {
  const podManifest = {
    metadata: {
      name: `sandbox-pod-${sandboxId}`,
      labels: {
        sandboxId: sandboxId,
      },
    },
    spec: {
      volumes: [
        {
          name: "workspace-volumes",
          emptyDir: {},
        },
      ],
      initContainers: [
        {
          name: "init-container",
          image: process.env.TEMPLATE_IMAGE || "template",
          imagePullPolicy: "IfNotPresent",
          command: ["sh", "-c", "cp -r /workspace/. /seed/"],
          volumeMounts: [
            {
              name: "workspace-volumes",
              mountPath: "/seed",
            },
          ],
        },
        {
          image: process.env.SYNC_AGENT_IMAGE || "sync-agent",
          restartPolicy: "Always",
          imagePullPolicy: "IfNotPresent",
          name: "sync-agent-container",
          startupProbe: {
            exec: { command: ["test", "-f", "/tmp/banao-workspace-ready"] },
            periodSeconds: 1,
            failureThreshold: 600,
          },
          resources: {
            limits: { cpu: "250m", memory: "256Mi" },
            requests: { cpu: "50m", memory: "128Mi" },
          },
          volumeMounts: [
            {
              name: "workspace-volumes",
              mountPath: "/workspace",
            },
          ],
          env: [
            { name: "WORKSPACE_ACCESS_TOKEN", value: randomBytes(32).toString("hex") },
            {
              name: "PROJECT_ID",
              value: projectId,
            },
            {
              name: "AWS_ACCESS_KEY_ID",
              valueFrom: {
                secretKeyRef: {
                  name: "aws",
                  key: "AWS_ACCESS_KEY_ID",
                },
              },
            },
            {
              name: "AWS_SECRET_ACCESS_KEY",
              valueFrom: {
                secretKeyRef: {
                  name: "aws",
                  key: "AWS_SECRET_ACCESS_KEY",
                },
              },
            },
            {
              name: "AWS_REGION",
              valueFrom: {
                secretKeyRef: {
                  name: "aws",
                  key: "AWS_REGION",
                },
              },
            },
          ],
        },
      ],
      containers: [
        {
          image: process.env.TEMPLATE_IMAGE || "template",
          imagePullPolicy: "IfNotPresent",
          name: "sandbox-container",
          ports: [{ containerPort: 5173, name: "http" }],
          resources: {
            limits: { cpu: "2", memory: "256Mi" },
            requests: { cpu: "50m", memory: "128Mi" },
          },
          volumeMounts: [
            {
              name: "workspace-volumes",
              mountPath: "/workspace",
            },
          ],
        },
        {
          image: "agent",
          imagePullPolicy: "IfNotPresent",
          name: "agent-container",
          command: ["node", "server.js"],
          ports: [{ containerPort: 3000, name: "http" }],
          readinessProbe: {
            httpGet: {
              path: "/",
              port: 3000,
            },
            initialDelaySeconds: 1,
            periodSeconds: 2,
          },
          resources: {
            limits: { cpu: "1", memory: "256Mi" },
            requests: { cpu: "50m", memory: "128Mi" },
          },
          volumeMounts: [
            {
              name: "workspace-volumes",
              mountPath: "/workspace",
            },
          ],
        },
      ],
    },
  };

  const response = await k8sCoreV1Api.createNamespacedPod({
    namespace: "default",
    body: podManifest,
  });

  return response;
};

export const deletePod = async (sandboxId) => {
  const response = await k8sCoreV1Api.deleteNamespacedPod(
    {
      namespace: "default",
      name: `sandbox-pod-${sandboxId}`,
    },
    {
      gracePeriodSeconds: 0,
    },
  );

  return response;
};
