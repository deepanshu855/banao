import { Router } from "express";
import agent from "../agents/code.agent.js";

const agentRouter = Router();

agentRouter.post("/invoke", async (req, res) => {
  const controller = new AbortController();
  res.once("close", () => controller.abort());
  try {
    const { message, projectID } = req.body;
    if (typeof message !== "string" || !message.trim() || typeof projectID !== "string" ||
        !/^[a-z0-9-]{1,63}$/.test(projectID)) {
      return res.status(400).json({ error: "Invalid project or request." });
    }
    const headers = {};
    if (req.headers.cookie) headers.cookie = req.headers.cookie;
    if (req.headers.authorization) headers.authorization = req.headers.authorization;
    const access = await fetch(`http://sandbox-service/api/sandbox/${projectID}/access`, {
      headers, signal: controller.signal, redirect: "error",
    });
    if (!access.ok) return res.sendStatus(access.status);
    const messages = [{ role: "user", content: message }];
    const context = { projectID };
    if (req.body.resume === true) {
      const instruction = "This run was interrupted. Inspect the current files first. Preserve completed work and finish the original request.";
      if (messages[0].role === "system") messages[0].content += " " + instruction;
      else messages.unshift({ role: "system", content: instruction });
    }
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const response = await agent.stream(
      { messages },
      {
        context,
        signal: controller.signal,
        streamMode: "custom",
      },
    );

    for await (const chunk of response) {
      controller.signal.throwIfAborted();
      if (typeof chunk === "string") res.write(`data: ${chunk.replace(/[\r\n]/g, " ")}\n\n`);
    }

    res.write(`event: done\ndata: {}\n\n`);

    res.end();
  } catch {
    if (res.destroyed) return;
    if (res.headersSent) {
      res.end("event: failure\ndata: {}\n\n");
    } else {
      res.status(500).json({
        error: "Failed to invoke agent",
      });
    }
  }
});

export default agentRouter;
