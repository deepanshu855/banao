// Installed by the sandbox image before the generated application's modules.
(() => {
  if (window.parent === window) return;
  const embedder = window.location.ancestorOrigins?.[0] || document.referrer;
  if (!embedder) return;
  const parentOrigin = new URL(embedder).origin;
  if (!/^https?:\/\//.test(parentOrigin)) return;
  let latest;
  let appEntryLoaded = false;
  let pageLoaded = false;
  let readyTimer;

  function send(report) {
    latest = report;
    window.parent.postMessage({ channel: "banao.preview", ...report }, parentOrigin);
  }

  window.addEventListener("message", event => {
    if (event.source !== window.parent || event.data?.channel !== "banao.preview.connect") return;
    if (event.origin !== parentOrigin) return;
    if (latest) send(latest);
  });

  function reportError(kind, message, file, line) {
    clearTimeout(readyTimer);
    const text = typeof message === "string" ? message.slice(0, 512) : "";
    // Exception messages can contain arbitrary data. Export known descriptions only.
    const descriptions = [
      [/failed to resolve import|module not found/i, "Unresolved import"],
      [/does not provide an export/i, "Missing module export"],
      [/unexpected token|syntaxerror|unterminated/i, "Invalid syntax"],
      [/cannot read properties of (?:null|undefined)/i, "Property access on a missing value"],
      [/is not a function/i, "Attempted to call a non-function"],
      [/is not defined|referenceerror/i, "Undefined reference"],
      [/typeerror/i, "Type error"],
    ];
    const summary = descriptions.find(([pattern]) => pattern.test(text))?.[1];
    let location = "";
    if (typeof file === "string") {
      const path = file.split(/[?#]/, 1)[0].replace(/^https?:\/\/[^/]+|^\/workspace\//, "");
      if (/^\/?(?:[\w.-]+\/)*[\w.-]+\.(?:[cm]?[jt]sx?|css|html)$/.test(path)) {
        location = " in " + path.replace(/^\//, "").slice(-100);
        if (Number.isSafeInteger(line) && line > 0) location += " at line " + line;
      }
    }
    send({ kind, text: ((summary || (kind === "build" ? "Module failed to load" : "Uncaught error")) + location).slice(0, 384) });
  }

  function readyAfterStartup() {
    if (!appEntryLoaded || !pageLoaded || latest) return;
    clearTimeout(readyTimer);
    readyTimer = setTimeout(() => send({ kind: "ready" }), 500);
  }

  window.addEventListener("error", event => {
    if (event.target instanceof HTMLScriptElement && event.target.type === "module") {
      reportError("build", "Module failed to load", event.target.src);
    } else if (event instanceof ErrorEvent) {
      event.preventDefault();
      const kind = event.error instanceof SyntaxError ? "build" : "runtime";
      reportError(kind, event.message, event.filename, event.lineno);
    }
  }, true);
  window.addEventListener("unhandledrejection", event => {
    event.preventDefault();
    const reason = event.reason;
    const message = typeof reason === "string" ? reason : reason?.message;
    const failedImport = typeof message === "string" && /failed to fetch dynamically imported module|error loading dynamically imported module/i.test(message.slice(0, 512));
    reportError(failedImport ? "build" : "runtime", message);
  });
  document.addEventListener("load", event => {
    const script = event.target;
    if (script instanceof HTMLScriptElement && script.type === "module" && script.src &&
        !/\/@(?:vite\/client|react-refresh)(?:[?#]|$)/.test(script.src)) {
      appEntryLoaded = true;
      readyAfterStartup();
    }
  }, true);
  window.addEventListener("load", () => {
    pageLoaded = true;
    readyAfterStartup();
  });
  if (document.currentScript.hasAttribute("data-build-error")) reportError("build", "Vite could not build the page");

  // Use the project's actual Vite client URL, including any configured base.
  document.addEventListener("readystatechange", async () => {
    if (document.readyState !== "interactive") return;
    const client = Array.from(document.scripts).find(script => /\/@vite\/client(?:[?#]|$)/.test(script.src));
    if (!client) return;
    try {
      const { createHotContext } = await import(client.src);
      createHotContext("/__banao/preview-diagnostics.js").on("vite:error", ({ err }) => {
        reportError("build", err.message, err.loc?.file || err.id, err.loc?.line);
      });
    } catch {
      // Module-load and runtime listeners also work without an HMR connection.
    }
  });
})();
