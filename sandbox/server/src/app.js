import express from "express";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import { authMiddleware } from "./middlewares/auth.middleware.js";
import { sandboxOwner } from "./middlewares/sandbox-owner.js";

const app = express();

// Middleware
app.use(morgan(":method :status :response-time ms"));
app.use(express.json());
app.use(cookieParser());

// Routes
app.get("/internal/sandbox/:sandboxId/access", authMiddleware, sandboxOwner, (req, res) => {
  res.set("Cache-Control", "no-store");
  if (req.agentToken) res.set("X-Banao-Agent", req.agentToken);
  res.sendStatus(204);
});

app.get("/api/sandbox/health", (req, res) => {
  res
    .status(200)
    .json({ status: "ok", message: "Sandboxserver is healthy (Updated)" });
});

app.get("/", (req, res) => {
  res.send("Hello from the sandbox server!");
});

import authRouter from "./routes/sandbox.routes.js";
app.use("/api/sandbox", authRouter);

export default app;
