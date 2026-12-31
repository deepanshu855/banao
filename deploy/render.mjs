import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isIPv4 } from "node:net";

const [settingsFile, artifactsFile] = process.argv.slice(2);
if (!settingsFile || !artifactsFile) throw new Error("Usage: node deploy/render.mjs SETTINGS.json ARTIFACTS.json");
const settings = JSON.parse(readFileSync(settingsFile, "utf8"));
const { builds } = JSON.parse(readFileSync(artifactsFile, "utf8"));
const images = new Map(builds.map(({ imageName, tag }) => [imageName, tag]));
const registry = "334470936958.dkr.ecr.ap-south-1.amazonaws.com";
if (images.size !== 9 || builds.length !== 9) throw new Error("Expected nine unique release artifacts");

const pinned = new Set();
function image(name) {
  pinned.add(name);
  const reference = images.get(name);
  const repository = registry + "/" + name;
  const [source, digest, ...extra] = (reference ?? "").split("@");
  if (source.replace(/:[\w][\w.-]{0,127}$/, "") !== repository || !/^sha256:[a-f0-9]{64}$/.test(digest ?? "") || extra.length)
    throw new Error("A Mumbai ECR repository digest is required for " + name);
  return repository + "@" + digest;
}
function dns(value) {
  return typeof value === "string" && value.length <= 253 &&
    value.split(".").every(part => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part));
}
for (const key of ["appHost", "previewDomain", "bucket", "runtimeClass"]) {
  if (!dns(settings[key])) throw new Error("Invalid setting: " + key);
}
if (settings.appHost !== "banao.deepanshusharma.in") throw new Error("Unexpected production app host");
if (!settings.previewDomain.includes(".") || settings.previewDomain === "deepanshusharma.in" ||
    settings.previewDomain.endsWith(".deepanshusharma.in") || isIPv4(settings.previewDomain))
  throw new Error("Choose a preview domain outside deepanshusharma.in");
if (settings.runtimeClass !== "gvisor") throw new Error("Production workspaces require gvisor");
if (!isIPv4(settings.nodePublicIPv4)) throw new Error("Set the EC2 public IPv4 address");

function render(directory) {
  return execFileSync("kubectl", ["kustomize", fileURLToPath(new URL(directory, import.meta.url))], { encoding: "utf8" });
}

const control = render("./production/")
  .replace(/^([ \t]*(?:- )?image: )([\w-]+)(?::latest)?$/gm, (_, prefix, name) => prefix + image(name))
  .replace(/^(\s*value: )(sync-agent|template|agent)-image\.invalid$/gm, (_, prefix, name) => prefix + image(name))
  .replaceAll("app.example.invalid", settings.appHost)
  .replaceAll("preview.example.invalid", settings.previewDomain)
  .replaceAll("value: bucket-placeholder", "value: " + JSON.stringify(settings.bucket))
  .replaceAll("runtime-placeholder", settings.runtimeClass);
if (pinned.size !== 9 || control.includes("-image.invalid")) throw new Error("Unresolved runtime image");
const workspaces = render("./workspaces/").replace("203.0.113.254/32", settings.nodePublicIPv4 + "/32");
process.stdout.write([workspaces, control].join("---\n"));
