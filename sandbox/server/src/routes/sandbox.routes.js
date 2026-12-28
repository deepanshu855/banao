import { Router } from "express";
import { createPod, deletePod, releaseProjectGate } from "../kubernetes/pod.js";
import { createService, deleteService } from "../kubernetes/service.js";
import { reserveSandbox, releaseReservation } from "../configs/redis.js";
import { v7 as uuid } from "uuid";
import projectModel from "../models/project.schema.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { sandboxOwner } from "../middlewares/sandbox-owner.js";
import workspaceRoutes from "./workspace.routes.js";
import { deleteProjectFiles } from "../project-deletion.js";

const authRouter = Router();

authRouter.get("/:sandboxId/access", authMiddleware, sandboxOwner, (_req, res) => res.sendStatus(204));
authRouter.use("/:sandboxId/workspace", workspaceRoutes);

authRouter.post("/start", authMiddleware, async (req, res) => {
  const projectId = req.body.projectId;

  if (typeof projectId !== "string" || !/^[a-f0-9]{24}$/i.test(projectId)) return res.sendStatus(404);
  const availableProject = { _id: projectId, user: req.user.id, deleting: { $ne: true } };
  const project = await projectModel.findOne(availableProject);

  if (!project) {
    return res.status(404).json({ message: "Project not found" });
  }

  const sandboxId = uuid();

  try {
    if (!await reserveSandbox(req.user.id, sandboxId)) return res.status(429).json({ message: 'Active sandbox limit reached. Try again after an idle sandbox closes.' });
    // We do NOT wait for the pod to become Ready — the frontend polls instead.
    const scheduled = await Promise.allSettled([
      createPod(sandboxId, String(project._id), String(req.user.id)),
      createService(sandboxId),
    ]);
    if (scheduled.some(result => result.status === "rejected")) throw new Error("Scheduling failed");
    if (!await projectModel.exists(availableProject)) {
      await Promise.allSettled([deletePod(sandboxId), deleteService(sandboxId), releaseReservation(req.user.id, sandboxId)]);
      return res.sendStatus(404);
    }
    await releaseProjectGate(sandboxId);

    // Respond immediately so the frontend can show the workspace UI
    // while the pod is still initializing in the background.
    res.status(200).json({
      message: "Sandbox environment initializing",
      sandboxId: sandboxId,
      previewUrl: process.env.PREVIEW_DOMAIN ? `https://${sandboxId}.${process.env.PREVIEW_DOMAIN}` : `http://${sandboxId}.preview.localhost`,
    });
  } catch {
    await Promise.allSettled([deletePod(sandboxId), deleteService(sandboxId), releaseReservation(req.user.id, sandboxId)]);
    res.status(500).json({
      message: "Failed to start sandbox",
    });
  }
});

authRouter.delete("/project/:projectId", authMiddleware, async (req, res) => {
  const { projectId } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(projectId)) return res.sendStatus(404);
  const owner = { _id: projectId, user: req.user.id };
  try {
    const project = await projectModel.findOneAndUpdate(owner, { $set: { deleting: true } });
    if (!project) return res.sendStatus(404);
    await deleteProjectFiles(String(project._id));
    await projectModel.deleteOne(owner);
    res.sendStatus(204);
  } catch {
    res.status(503).json({ message: "Project deletion is incomplete. Please retry." });
  }
});

authRouter.post("/project", authMiddleware, async (req, res) => {
  const { title } = req.body;


  const newProject = await projectModel.create({
    user: req.user.id,
    title,
  });

  res.status(201).json({
    message: "Project created successfully",
    project: newProject,
  });
});

authRouter.get("/projects", authMiddleware, async (req, res) => {

  const projects = await projectModel.find({ user: req.user.id });

  res.status(200).json({
    message: "Projects retrieved successfully",
    projects,
  });
});

export default authRouter;
