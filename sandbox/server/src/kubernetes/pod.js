import { k8sCoreV1Api, workspaceNamespace } from "./config.js";
import { randomBytes } from "node:crypto";

export const createPod = async (sandboxId, projectId, ownerId) => {
  const podManifest = {
    metadata: {
      name: `sandbox-pod-${sandboxId}`,
      labels: {
        sandboxId: sandboxId,
        ownerId,
      },
    },
    spec: {
      automountServiceAccountToken: false,
      ...(process.env.SANDBOX_RUNTIME_CLASS && { runtimeClassName: process.env.SANDBOX_RUNTIME_CLASS }),
      securityContext: { runAsNonRoot: true, runAsUser: 1000, runAsGroup: 1000, fsGroup: 1000, seccompProfile: { type: "RuntimeDefault" } },
      schedulingGates: [{ name: "banao.dev/project-exists" }],
      volumes: [
        {
          name: "workspace-volumes",
          emptyDir: { sizeLimit: "2Gi" },
        },
      ],
      initContainers: [
        {
          name: "init-container",
          image: process.env.TEMPLATE_IMAGE || "template",
          securityContext: { allowPrivilegeEscalation: false, capabilities: { drop: ["ALL"] } },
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
          securityContext: { allowPrivilegeEscalation: false, capabilities: { drop: ["ALL"] } },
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
            { name: "PROJECT_BUCKET", value: process.env.PROJECT_BUCKET || "banao-bucket-1" },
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
          securityContext: { allowPrivilegeEscalation: false, capabilities: { drop: ["ALL"] } },
          imagePullPolicy: "IfNotPresent",
          name: "sandbox-container",
          env: [{ name: "PREVIEW_DOMAIN", value: process.env.PREVIEW_DOMAIN || "" }],
          ports: [{ containerPort: 5173, name: "http" }],
          resources: {
            limits: { cpu: process.env.WORKSPACE_PREVIEW_CPU_LIMIT || "2", memory: "256Mi" },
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
          image: process.env.AGENT_IMAGE || "agent",
          securityContext: { allowPrivilegeEscalation: false, capabilities: { drop: ["ALL"] } },
          imagePullPolicy: "IfNotPresent",
          name: "agent-container",
          env: [{ name: "AGENT_ACCESS_TOKEN", value: randomBytes(32).toString("hex") }],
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
            limits: { cpu: process.env.WORKSPACE_AGENT_CPU_LIMIT || "1", memory: "256Mi" },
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
    namespace: workspaceNamespace,
    body: podManifest,
  });

  return response;
};

export const deletePod = async (sandboxId) => {
  const response = await k8sCoreV1Api.deleteNamespacedPod(
    {
      namespace: workspaceNamespace,
      name: `sandbox-pod-${sandboxId}`,
    },
    {
      gracePeriodSeconds: 0,
    },
  );

  return response;
};

// A start that races deletion must never launch a new S3 writer after cleanup.
export function releaseProjectGate(sandboxId) {
  return k8sCoreV1Api.patchNamespacedPod({
    namespace: workspaceNamespace, name: `sandbox-pod-${sandboxId}`,
    body: [
      { op: "test", path: "/spec/schedulingGates/0/name", value: "banao.dev/project-exists" },
      { op: "remove", path: "/spec/schedulingGates/0" },
    ],
  });
}
