import assert from "node:assert/strict";
import http from "node:http";
import { test, mock } from "node:test";

test("workspace reads, terminal upgrades and previews respect the origin and owner boundary", async t => {
  const id = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  const appOrigin = "https://studio.example.test";
  process.env.APP_ORIGIN = appOrigin;
  const activity = [];
  const forwarded = [];
  mock.module("./src/config/redis.js", { namedExports: { refreshTTL: async id => activity.push(id) } });
  const upstream = {
    on() {},
    async web(req, res) { forwarded.push({ path: req.url, ...req.headers }); res.end("preview"); },
    async ws(req, socket) {
      forwarded.push({ path: req.url, ...req.headers });
      socket.end("HTTP/1.1 204 No Content\r\nConnection: close\r\n\r\n");
    },
  };
  mock.module("httpxy", { namedExports: { createProxyServer: () => upstream } });
  const server = (await import("./src/app.js")).default;
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = "http://127.0.0.1:" + server.address().port;
  const realFetch = globalThis.fetch;
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    if (url.startsWith(base)) return realFetch(url, options);
    if (url.endsWith("/access")) {
      assert.equal(new URL(url).pathname, "/internal/sandbox/" + id + "/access");
      return options.headers.cookie === "qa=owner"
        ? new Response(null, { status: 204, headers: { "x-banao-agent": "disposable-fixture" } })
        : new Response(null, { status: 404 });
    }
    assert.equal(new URL(url).pathname, "/list-files");
    assert.equal(options.headers?.cookie, undefined);
    assert.equal(options.headers?.["x-banao-agent"], "disposable-fixture");
    return Response.json({ files: ["src/App.jsx"] });
  });
  const path = "/api/agent/" + id;
  const read = headers => fetch(base + path + "/list-files", { headers });
  assert.equal((await read({})).status, 401);
  assert.equal((await read({ cookie: "qa=other" })).status, 404);
  assert.equal((await read({ cookie: "qa=owner", origin: "https://elsewhere.test" })).status, 403);
  assert.deepEqual(activity, []);
  assert.deepEqual(await (await read({ cookie: "qa=owner" })).json(), { files: ["src/App.jsx"] });
  assert.equal((await fetch(base + path + "/activity", { method: "POST", headers: { cookie: "qa=owner", origin: appOrigin } })).status, 204);
  assert.deepEqual(activity, [id, id]);

  function upgrade(who, origin) {
    return new Promise(resolve => {
      const req = http.get(base + path + "/socket.io/?transport=websocket", {
        headers: { Connection: "Upgrade", Upgrade: "websocket", cookie: who, origin },
      }, res => { res.resume(); resolve(res.statusCode); });
      req.on("error", () => resolve(0));
    });
  }
  assert.equal(await upgrade("qa=other", appOrigin), 0);
  assert.equal(await upgrade("qa=owner", "https://elsewhere.test"), 0);
  assert.equal(await upgrade("qa=owner", appOrigin), 204);
  assert.equal(forwarded[0].path, "/socket.io/?transport=websocket");
  assert.equal(forwarded[0].cookie, undefined);
  assert.equal(forwarded[0]["x-banao-agent"], "disposable-fixture");

  const preview = await new Promise((resolve, reject) => {
    http.get(base, { headers: { host: id + ".preview.localhost", cookie: "qa=owner" } }, res => {
      res.resume(); resolve(res.statusCode);
    }).on("error", reject);
  });
  assert.equal(preview, 200);
  assert.equal(forwarded[1].cookie, undefined);
  assert.equal(forwarded[1]["x-banao-agent"], undefined);
  assert.equal(forwarded[1].host, id + ".preview.localhost");
});
