import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadConfigFromFile, mergeConfig, normalizePath } from "vite";

const scriptPath = "/__banao/preview-diagnostics.js";
const script = readFileSync(new URL("./preview-diagnostics.js", import.meta.url), "utf8");
const errorPage = '<!doctype html><script src="' + scriptPath + '" data-build-error></script>';

// This config lives in the image, outside the restored /workspace volume.
export default async function previewConfig(env) {
  let project;
  let configFailed = false;
  try {
    project = await loadConfigFromFile(env, undefined, process.cwd(), "silent");
  } catch {
    configFailed = true;
  }

  const diagnostics = {
    name: "banao-preview-diagnostics",
    enforce: "pre",
    configResolved(config) {
      // Use Vite's normal config-restart path, including when a broken config is fixed.
      const candidates = ["js", "mjs", "cjs", "ts", "mts", "cts"].map(ext => "vite.config." + ext);
      for (const file of [...candidates, ...(project?.dependencies ?? [])]) {
        config.configFileDependencies.push(normalizePath(resolve(file)));
      }
    },
    configureServer(server) {
      // The Vite client prints even overlay-disabled errors. Strip its code frame and stack at source.
      const hot = server.environments.client.hot;
      const send = hot.send.bind(hot);
      hot.send = (payload, ...args) => {
        if (payload?.type !== "error") return send(payload, ...args);
        const file = payload.err.loc?.file ?? payload.err.id ?? "";
        const path = file.replace(/^\/workspace\//, "").split("?", 1)[0];
        const id = /^(?:[\w.-]+\/)*[\w.-]+\.(?:[cm]?[jt]sx?|css|html)$/.test(path) ? path.slice(0, 120) : "";
        return send({ type: "error", err: { message: "Module failed to build", stack: "", id,
          loc: { file: id, line: Number(payload.err.loc?.line) || 0 } } });
      };
      server.middlewares.use((req, res, next) => {
        if (req.url?.split("?")[0] === scriptPath) {
          res.setHeader("Content-Type", "text/javascript; charset=utf-8");
          return res.end(script);
        }
        if (!req.headers.accept?.includes("text/html") && !(configFailed && req.method === "HEAD")) return next();
        const end = res.end;
        res.end = function (...args) {
          if (res.statusCode !== 500 || res.headersSent) return end.apply(this, args);
          res.removeHeader("Content-Length");
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          return end.call(this, errorPage);
        };
        if (configFailed) {
          res.statusCode = 500;
          return res.end();
        }
        next();
      });
    },
    transformIndexHtml: {
      order: "post",
      handler: () => [{ tag: "script", attrs: { src: scriptPath }, injectTo: "head-prepend" }],
    },
  };

  return mergeConfig(project?.config ?? {}, {
    plugins: [diagnostics],
    logLevel: "silent",
    server: {
      host: "0.0.0.0",
      port: 5173,
      strictPort: true,
      allowedHosts: ["." + (process.env.PREVIEW_DOMAIN || "preview.localhost")],
      hmr: project?.config.server?.hmr === false ? false : { overlay: false, clientPort: process.env.PREVIEW_DOMAIN ? 443 : 80, protocol: process.env.PREVIEW_DOMAIN ? "wss" : "ws" },
    },
  });
}
