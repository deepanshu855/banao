import { S3Client, ListObjectVersionsCommand, DeleteObjectsCommand } from "@aws-sdk/client-s3";
import { setTimeout as delay } from "node:timers/promises";
import { k8sCoreV1Api, workspaceNamespace } from "./kubernetes/config.js";
import { deletePod } from "./kubernetes/pod.js";
import { releaseReservation } from "./configs/redis.js";
import { deleteService } from "./kubernetes/service.js";

const s3 = new S3Client({});
const Bucket = process.env.PROJECT_BUCKET || "banao-bucket-1";

async function ignoreMissing(operation) {
  try { await operation; } catch (error) { if (error.code !== 404) throw error; }
}

async function stopProjectSandboxes(projectId) {
  const { items } = await k8sCoreV1Api.listNamespacedPod({ namespace: workspaceNamespace, labelSelector: "sandboxId" });
  const writers = items.filter(pod => pod.spec.initContainers?.some(container =>
    container.name === "sync-agent-container" && container.env?.some(entry =>
      entry.name === "PROJECT_ID" && entry.value === projectId)));
  await Promise.all(writers.map(async pod => {
    const id = pod.metadata.labels.sandboxId;
    await Promise.all([ignoreMissing(deleteService(id)), ignoreMissing(deletePod(id))]);
    // Kubernetes returns from DELETE before the sync sidecar has actually stopped.
    const deadline = Date.now() + 90000;
    while (Date.now() < deadline) {
      try {
        await k8sCoreV1Api.readNamespacedPod({ namespace: workspaceNamespace, name: pod.metadata.name });
      } catch (error) {
        if (error.code === 404) {
          if (pod.metadata.labels.ownerId) await releaseReservation(pod.metadata.labels.ownerId, id);
          return;
        }
        throw error;
      }
      await delay(1000);
    }
    throw new Error("Project sandbox is still stopping");
  }));
}

export async function deleteProjectFiles(projectId) {
  if (!/^[a-f0-9]{24}$/.test(projectId)) throw new Error("Invalid project ID");
  await stopProjectSandboxes(projectId);
  for (const Prefix of [projectId + "/", ".banao-undo/" + projectId]) {
    // Drain the first page each time, including prior versions and delete markers.
    for (;;) {
      const page = await s3.send(new ListObjectVersionsCommand({ Bucket, Prefix }));
      const Objects = [...(page.Versions ?? []), ...(page.DeleteMarkers ?? [])]
        .filter(({ Key }) => Prefix.endsWith("/") || Key === Prefix)
        .map(({ Key, VersionId }) => ({ Key, VersionId }));
      if (!Objects.length) break;
      const result = await s3.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects, Quiet: true } }));
      if (result.Errors?.length) throw new Error("Project storage deletion incomplete");
    }
  }
}
