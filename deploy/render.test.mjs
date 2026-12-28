import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

test("release pins the six deployments and all three dynamic sandbox images", async t => {
  const dir = await mkdtemp(join(tmpdir(), "banao-render-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const names = ["auth", "router", "ai-orchaestration", "notifications", "sandbox",
    "frontend", "agent", "sync-agent", "template"];
  const builds = names.map(imageName => ({
    imageName, tag: "registry.test/banao/" + imageName + "@sha256:" + "a".repeat(64),
  }));
  const artifacts = join(dir, "artifacts.json");
  await writeFile(artifacts, JSON.stringify({ builds }));
  const render = () => execFileSync(process.execPath, [
    fileURLToPath(new URL("render.mjs", import.meta.url)),
    fileURLToPath(new URL("settings.example.json", import.meta.url)), artifacts,
  ], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const manifest = render();
  for (const { tag } of builds) assert.ok(manifest.includes(tag));
  assert.equal((manifest.match(/@sha256:/g) || []).length, names.length);
  assert.doesNotMatch(manifest, /\.invalid|^kind: Secret$/m);
  assert.match(manifest, /kind: NetworkPolicy/);
  assert.match(manifest, /secretName: preview-tls/);
  assert.match(manifest, /path: \/api\/agent/);
  assert.doesNotMatch(manifest, /path: \/internal/);
  builds.pop();
  await writeFile(artifacts, JSON.stringify({ builds }));
  assert.throws(render, /registry digest is required/);
});
