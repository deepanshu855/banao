import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const [settingsFile, artifactsFile] = process.argv.slice(2);
if (!settingsFile || !artifactsFile) throw new Error("Usage: node deploy/render.mjs SETTINGS.json ARTIFACTS.json");
const settings = JSON.parse(readFileSync(settingsFile, "utf8"));
const { builds } = JSON.parse(readFileSync(artifactsFile, "utf8"));
const images = new Map(builds.map(({ imageName, tag }) => [imageName, tag]));

const pinned = new Set();
function image(name) {
  pinned.add(name);
  const reference = images.get(name);
  if (!reference || !/^[\w.:-]+\/[\w./:-]+@sha256:[a-f0-9]{64}$/.test(reference))
    throw new Error("A registry digest is required for " + name);
  return reference;
}
function dns(value) {
  return typeof value === "string" && value.length <= 253 &&
    value.split(".").every(part => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part));
}
for (const key of ["appHost", "previewDomain", "bucket", "runtimeClass"]) {
  if (!dns(settings[key])) throw new Error("Invalid setting: " + key);
}
if (settings.appHost === settings.previewDomain || settings.appHost.endsWith("." + settings.previewDomain) ||
    settings.previewDomain.endsWith("." + settings.appHost)) throw new Error("Use separate workspace and preview domains");

function render(directory) {
  return execFileSync("kubectl", ["kustomize", fileURLToPath(new URL(directory, import.meta.url))], { encoding: "utf8" });
}

const control = render("./production/")
  .replace(/^([ \t]*(?:- )?image: )([\w-]+)(?::latest)?$/gm, (_, prefix, name) => prefix + image(name))
  .replace(/^(\s*value: )(sync-agent|template|agent)-image\.invalid$/gm, (_, prefix, name) => prefix + image(name))
  .replaceAll("app.example.invalid", settings.appHost)
  .replaceAll("preview.example.invalid", settings.previewDomain)
  .replaceAll("bucket-placeholder", settings.bucket)
  .replaceAll("runtime-placeholder", settings.runtimeClass);
if (pinned.size !== 9 || control.includes("-image.invalid")) throw new Error("Unresolved runtime image");
const namespaces = ["banao", "banao-workspaces"].map(name =>
  "apiVersion: v1\nkind: Namespace\nmetadata:\n  name: " + name + "\n");
process.stdout.write([...namespaces, render("./workspaces/"), control].join("---\n"));
