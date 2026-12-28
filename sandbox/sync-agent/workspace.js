import http from "node:http";
import fs from "node:fs/promises";
import { constants } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { GetObjectCommand, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

const root = "/workspace";
const project = process.env.PROJECT_ID;
const bucket = process.env.PROJECT_BUCKET || "banao-bucket-1";
const journal = ".banao-undo/" + project;
let tail = Promise.resolve();

export function enqueue(action) {
  const result = tail.then(action);
  tail = result.catch(() => {});
  return result;
}

async function workspacePath(file) {
  if (typeof file !== "string" || !file || file.includes("\\") || /[\x00-\x1f]/.test(file) ||
      file.split("/").some(part => !part || [".", "..", ".git", "node_modules"].includes(part))) {
    throw new Error("Invalid project path");
  }
  let dir = root;
  for (const part of file.split("/").slice(0, -1)) {
    dir = path.join(dir, part);
    try {
      if (!(await fs.lstat(dir)).isDirectory()) throw new Error("Invalid parent directory");
    } catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  return path.join(root, file);
}

async function previous(file) {
  const target = await workspacePath(file);
  let handle;
  try {
    handle = await fs.open(target, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const stat = await handle.stat();
    if (!stat.isFile()) throw new Error("Expected a regular file");
    return { bytes: (await handle.readFile()).toString("base64"), mode: stat.mode & 0o777 };
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  } finally { await handle?.close(); }
}

async function replace(file, bytes, mode) {
  const target = await workspacePath(file);
  if (bytes === null) return fs.rm(target, { force: true });
  await fs.mkdir(path.dirname(target), { recursive: true });
  const temp = path.join(path.dirname(target), ".banao-write-" + randomUUID());
  try {
    await fs.writeFile(temp, bytes, { flag: "wx", mode });
    await fs.rename(temp, target);
  } finally { await fs.rm(temp, { force: true }); }
}

export function savedFile(file) {
  return !file.split("/").some(part => part.startsWith(".") || part === "node_modules" || part.includes(".env"));
}

async function persist(s3, file, bytes) {
  if (!savedFile(file)) return;
  const object = { Bucket: bucket, Key: project + "/" + file };
  await s3.send(bytes === null ? new DeleteObjectCommand(object) : new PutObjectCommand({ ...object, Body: bytes }));
}

export async function syncFile(s3, file) {
  if (!savedFile(file)) return;
  const content = await previous(file);
  await persist(s3, file, content && Buffer.from(content.bytes, "base64"));
}

async function readJournal(s3) {
  try {
    const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: journal }));
    return JSON.parse(await object.Body.transformToString());
  } catch (error) {
    if (error.name === "NoSuchKey" || error.$metadata?.httpStatusCode === 404) return null;
    throw error;
  }
}

async function changeFiles(s3, action, body) {
  const last = await readJournal(s3);
  if (action === "/undo") {
    if (!last) return 404;
    for (const [file, version] of last.files) {
      const bytes = version && Buffer.from(version.bytes, "base64");
      await replace(file, bytes, version?.mode);
      await persist(s3, file, bytes);
    }
    await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: journal }));
    return 204;
  }
  const { run, updates } = body;
  if (typeof run !== "string" || !Array.isArray(updates) || !updates.length) return 400;
  const files = new Map(last?.run === run ? last.files : []);
  for (const { file, content } of updates) {
    if (typeof content !== "string") return 400;
    if (!files.has(file)) files.set(file, await previous(file));
  }
  await s3.send(new PutObjectCommand({ Bucket: bucket, Key: journal, Body: JSON.stringify({ run, files: [...files] }) }));
  for (const { file, content } of updates) {
    const bytes = Buffer.from(content);
    await replace(file, bytes, files.get(file)?.mode);
    await persist(s3, file, bytes);
  }
  return 204;
}

export function startWorkspaceServer(s3) {
  const token = process.env.WORKSPACE_ACCESS_TOKEN;
  if (!token) return;
  http.createServer(async (req, res) => {
    if (req.headers.authorization !== "Bearer " + token) { res.writeHead(403).end(); return; }
    if (req.method === "POST" && req.url === "/zip") {
      const zip = spawn("python3", ["-I", fileURLToPath(new URL("./project_zip.py", import.meta.url))],
        { stdio: ["ignore", "pipe", "ignore"] });
      res.setHeader("content-type", "application/zip");
      res.once("close", () => zip.kill());
      zip.stdout.pipe(res, { end: false });
      zip.once("error", () => res.destroy());
      zip.once("close", code => code === 0 ? res.end() : res.destroy());
      return;
    }
    if (req.method !== "POST" || !["/write", "/undo"].includes(req.url)) { res.writeHead(404).end(); return; }
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 102400) { res.writeHead(413).end(); return; }
        chunks.push(chunk);
      }
      const body = JSON.parse(Buffer.concat(chunks).toString());
      const status = await enqueue(() => changeFiles(s3, req.url, body));
      res.writeHead(status).end();
    } catch { res.writeHead(500).end(); }
  }).listen(3001);
}
