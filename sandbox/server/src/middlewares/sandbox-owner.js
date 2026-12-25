import { k8sCoreV1Api } from "../kubernetes/config.js";
import Project from "../models/project.schema.js";

export async function sandboxOwner(req, res, next) {
  const { sandboxId } = req.params;
  if (!/^[a-f0-9-]{36}$/.test(sandboxId)) return res.sendStatus(404);
  try {
    const pod = await k8sCoreV1Api.readNamespacedPod({ namespace: "default", name: "sandbox-pod-" + sandboxId });
    const sync = pod.spec.initContainers.find(container => container.name === "sync-agent-container");
    const projectId = sync?.env?.find(entry => entry.name === "PROJECT_ID")?.value;
    if (!projectId || !await Project.exists({ _id: projectId, user: req.user.id })) return res.sendStatus(404);
    req.projectId = projectId;
    req.workspaceToken = sync.env.find(entry => entry.name === "WORKSPACE_ACCESS_TOKEN")?.value;
    next();
  } catch (error) {
    res.sendStatus(error.code === 404 ? 404 : 503);
  }
}
