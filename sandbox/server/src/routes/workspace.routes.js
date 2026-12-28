import { workspaceNamespace } from "../kubernetes/config.js";
import { randomUUID } from "node:crypto";
import { Router } from "express";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import Project from "../models/project.schema.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { sandboxOwner } from "../middlewares/sandbox-owner.js";
import { refreshWorkspaceLease } from "../configs/redis.js";

const router = Router({ mergeParams: true });
router.use(authMiddleware, sandboxOwner);
router.use(async (req, _res, next) => {
  await refreshWorkspaceLease(req.params.sandboxId);
  next();
});
const expires = () => new Date(Date.now() + 120000);

async function acquire(projectId, run) {
  return Project.findOneAndUpdate({
    _id: projectId, $or: [{ activeRun: null }, { runExpires: { $lte: new Date() } }],
  }, { activeRun: run, runExpires: expires() });
}

function release(projectId, run) {
  return Project.updateOne({ _id: projectId, activeRun: run }, { $unset: { activeRun: 1, runExpires: 1 } });
}

async function workspace(req, action, body) {
  return fetch(`http://sandbox-service-${req.params.sandboxId}.${workspaceNamespace}:3001/${action}`, {
    method: "POST", headers: { authorization: "Bearer " + req.workspaceToken, "content-type": "application/json" },
    body: JSON.stringify(body), redirect: "error",
  });
}

router.post("/runs", async (req, res) => {
  if (!req.workspaceToken) return res.status(409).json({ error: "Reopen the project to start a new sandbox." });
  const run = randomUUID();
  if (!await acquire(req.projectId, run)) return res.sendStatus(409);
  res.json({ run });
});

router.post("/runs/:run/heartbeat", async (req, res) => {
  const result = await Project.updateOne({ _id: req.projectId, activeRun: req.params.run }, { runExpires: expires() });
  res.sendStatus(result.matchedCount ? 204 : 409);
});

router.delete("/runs/:run", async (req, res) => {
  await release(req.projectId, req.params.run);
  res.sendStatus(204);
});

router.post("/runs/:run/write", async (req, res) => {
  const run = req.params.run;
  if (!await Project.exists({ _id: req.projectId, activeRun: run, runExpires: { $gt: new Date() } })) return res.sendStatus(409);
  const result = await workspace(req, "write", { run, updates: req.body.updates });
  res.sendStatus(result.status);
});

router.post("/undo", async (req, res) => {
  if (!req.workspaceToken) return res.sendStatus(409);
  const run = randomUUID();
  if (!await acquire(req.projectId, run)) return res.sendStatus(409);
  try {
    const result = await workspace(req, "undo", {});
    res.sendStatus(result.status);
  } finally {
    await release(req.projectId, run);
  }
});

router.get("/download.zip", async (req, res) => {
  if (!req.workspaceToken) return res.sendStatus(409);
  const archive = await workspace(req, "zip", {});
  if (!archive.ok) return res.sendStatus(archive.status);
  res.set("Cache-Control", "private, no-store");
  res.attachment("banao-project.zip");
  await pipeline(Readable.fromWeb(archive.body), res);
});

export default router;
