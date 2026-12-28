import express from "express";
import http from "node:http";
import { createProxyServer } from "httpxy";
import { refreshTTL } from "./config/redis.js";

const app = express();
const proxy = createProxyServer();
proxy.on("error", (_err, _req, res) => {
  if (typeof res.writeHead === "function" && !res.headersSent) res.writeHead(502).end();
  else res.destroy();
});
const appOrigin = process.env.APP_ORIGIN || "http://localhost:5173";
const previewDomain = process.env.PREVIEW_DOMAIN || "preview.localhost";
const idPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const workspaceNamespace = process.env.WORKSPACE_NAMESPACE || "default";
const hostFor = id => "http://sandbox-service-" + id + "." + workspaceNamespace;
const control = process.env.SANDBOX_API_URL || "http://sandbox-service";
const agentPath = /^\/api\/agent\/([^/]+)\/(list-files|read-files|activity|socket\.io)\/?$/;

function target(req) {
  const host = (req.headers.host || "").split(":")[0].toLowerCase();
  const [id, ...domain] = host.split(".");
  if (domain.join(".") === previewDomain && idPattern.test(id)) return { id, preview: true };
  // A generated preview must never act as the authenticated application origin.
  if (host.endsWith("." + previewDomain) || host.endsWith(".agent.localhost")) return null;
  const match = agentPath.exec(req.url.split("?")[0]);
  return match && idPattern.test(match[1]) ? { id: match[1], action: match[2] } : null;
}

function credentials(req) {
  const headers = {};
  if (req.headers.cookie) headers.cookie = req.headers.cookie;
  if (req.headers.authorization) headers.authorization = req.headers.authorization;
  return headers;
}

async function access(id, headers) {
  if (!headers.cookie && !headers.authorization) return { status: 401 };
  const response = await fetch(control + "/internal/sandbox/" + id + "/access", {
    headers, redirect: "error", signal: AbortSignal.timeout(5000),
  });
  await response.body?.cancel();
  return { status: response.status, token: response.headers.get("x-banao-agent") };
}

function stripCredentials(req) {
  delete req.headers.cookie;
  delete req.headers.authorization;
  delete req.headers["proxy-authorization"];
  delete req.headers["x-banao-agent"];
}

function trustedOrigin(origin) {
  return origin === appOrigin || (!process.env.APP_ORIGIN && origin === "http://127.0.0.1:5173");
}

app.get(["/api/status/healthz", "/api/status/readyz"], (_req, res) => res.json({ status: "ok" }));
app.use(async (req, res) => {
  const route = target(req);
  if (!route) return res.sendStatus(404);
  try {
    if (route.preview) {
      stripCredentials(req);
      if (trustedOrigin(req.headers.origin)) res.set("Access-Control-Allow-Origin", req.headers.origin);
      await refreshTTL(route.id);
      return await proxy.web(req, res, { target: hostFor(route.id) });
    }
    if (req.headers.origin && !trustedOrigin(req.headers.origin)) return res.sendStatus(403);
    const { status, token } = await access(route.id, credentials(req));
    if (status !== 204) return res.sendStatus(status);
    await refreshTTL(route.id);
    if (route.action === "activity" && req.method === "POST") return res.sendStatus(204);
    if (!["list-files", "read-files"].includes(route.action) || req.method !== "GET") return res.sendStatus(405);
    const query = req.originalUrl.includes("?") ? req.originalUrl.slice(req.originalUrl.indexOf("?")) : "";
    const result = await fetch(hostFor(route.id) + ":3000/" + route.action + query, {
      headers: token ? { "x-banao-agent": token } : {},
      redirect: "error", signal: AbortSignal.timeout(10000),
    });
    if (!result.ok) { await result.body?.cancel(); return res.sendStatus(result.status); }
    res.set({ "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" }).json(await result.json());
  } catch {
    if (!res.headersSent) res.sendStatus(502);
    else res.destroy();
  }
});

const server = http.createServer(app);
server.on("upgrade", async (req, socket, head) => {
  socket.on("error", () => socket.destroy());
  const route = target(req);
  if (!route) return socket.destroy();
  try {
    let agentToken;
    if (!route.preview) {
      if (route.action !== "socket.io" || !trustedOrigin(req.headers.origin)) return socket.destroy();
      const headers = credentials(req);
      const grant = await access(route.id, headers);
      if (grant.status !== 204) return socket.destroy();
      agentToken = grant.token;
      req.url = req.url.replace(/^\/api\/agent\/[^/]+/, "");
      // End established sessions if the login expires or project ownership changes.
      const timer = setInterval(async () => {
        try { if ((await access(route.id, headers)).status !== 204) socket.destroy(); }
        catch { socket.destroy(); }
      }, 60000);
      socket.once("close", () => clearInterval(timer));
    }
    stripCredentials(req);
    if (agentToken) req.headers["x-banao-agent"] = agentToken;
    await refreshTTL(route.id);
    await proxy.ws(req, socket, { target: hostFor(route.id) + (route.preview ? "" : ":3000") }, head);
  } catch { socket.destroy(); }
});

export default server;
