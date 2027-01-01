import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

test("release pins the six deployments and all three dynamic sandbox images", async t => {
  const dir = await mkdtemp(join(tmpdir(), "banao-render-"));
  t.after(() => rm(dir, { recursive: true, force: true }));

  const names = ["auth", "router", "ai-orchaestration", "notifications", "sandbox",
    "frontend", "agent", "sync-agent", "template"];

  const registry = "334470936958.dkr.ecr.ap-south-1.amazonaws.com";

  const builds = names.map((imageName, i) => ({
    imageName, tag: registry + "/" + imageName + ":release@sha256:" + String(i).repeat(64),
  }));

  const config = JSON.parse(await readFile(new URL("settings.example.json", import.meta.url), "utf8"));
  const settings = join(dir, "settings.json");

  Object.assign(config, {
    previewDomain: "preview.example.net",
    bucket: "fixture-bucket",
    nodePublicIPv4: "192.0.2.42"
  });

  await writeFile(settings, JSON.stringify(config));

  const artifacts = join(dir, "artifacts.json");
  await writeFile(artifacts, JSON.stringify({ builds }));

  const render = () => execFileSync(process.execPath, [
    fileURLToPath(new URL("render.mjs", import.meta.url)),
    settings, artifacts,
  ], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

  const manifest = render();

  for (const { tag } of builds) {
    assert.ok(manifest.includes(tag.replace(":release@", "@")));
  }

  for (const [variable, name] of Object.entries({
    AGENT_IMAGE: "agent",
    TEMPLATE_IMAGE: "template",
    SYNC_AGENT_IMAGE: "sync-agent"
  })) {
    assert.match(manifest, new RegExp("name: " + variable + "\\s+value: " + registry.replaceAll(".", "\\.") + "/" + name + "@"));
  }

  assert.equal((manifest.match(/@sha256:/g) || []).length, names.length);
  assert.doesNotMatch(manifest, /\.invalid|^kind: (?:Secret|Namespace|HorizontalPodAutoscaler)$|type: LoadBalancer|203\.0\.113\.254/m);
  assert.equal((manifest.match(/replicas: 1\b/g) || []).length, 6);

  // Production sandbox capacity
  assert.match(manifest, /name: MAX_SANDBOXES_GLOBAL\s+value: "2"/);
  assert.match(manifest, /name: MAX_SANDBOXES_PER_OWNER\s+value: "2"/);
  assert.match(manifest, /count\/pods: "2"/);
  assert.match(manifest, /count\/services: "2"/);

  assert.match(manifest, /name: SANDBOX_RUNTIME_CLASS\s+value: gvisor/);
  assert.match(manifest, /192\.0\.2\.42\/32/);
  assert.match(manifest, /name: ecr-registry-secret/);
  assert.match(manifest, /ingressClassName: traefik/);
  assert.match(manifest, /namespace: banao-workspaces/);
  assert.match(manifest, /kind: NetworkPolicy/);
  assert.match(manifest, /secretName: preview-tls/);
  assert.match(manifest, /path: \/api\/agent/);
  assert.doesNotMatch(manifest, /path: \/internal/);

  await writeFile(settings, JSON.stringify({
    ...config,
    previewDomain: "user.deepanshusharma.in"
  }));

  assert.throws(render, /outside deepanshusharma.in/);

  await writeFile(settings, JSON.stringify(config));

  const original = builds[0].tag;

  for (const bad of [
    original.split("@")[0],
    original.replace("/auth:", "/router:"),
    original.replace(registry, "registry.example")
  ]) {
    builds[0].tag = bad;
    await writeFile(artifacts, JSON.stringify({ builds }));
    assert.throws(render, /repository digest is required/);
  }

  builds[0].tag = original;
  builds.pop();

  await writeFile(artifacts, JSON.stringify({ builds }));
  assert.throws(render, /nine unique/);
});