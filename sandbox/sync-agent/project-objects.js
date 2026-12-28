import { GetObjectCommand, paginateListObjectsV2 } from "@aws-sdk/client-s3";
import { createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";

export async function restoreProjectObjects(client, bucket, projectId, directory) {
  const prefix = projectId + "/";
  let hasFiles = false;
  for await (const page of paginateListObjectsV2({ client }, { Bucket: bucket, Prefix: prefix })) {
    const files = (page.Contents ?? []).filter(file => !file.Key.endsWith("/"));
    const pending = files.values();
    async function download() {
      for (const { Key } of pending) {
        const file = Key.slice(prefix.length);
        if (!Key.startsWith(prefix) || file.includes("\\") ||
            file.split("/").some(part => !part || [".", "..", ".git", "node_modules"].includes(part))) {
          throw new Error("Invalid stored project path");
        }
        const target = path.join(directory, file);
        await mkdir(path.dirname(target), { recursive: true });
        const response = await client.send(new GetObjectCommand({ Bucket: bucket, Key }));
        await pipeline(response.Body, createWriteStream(target));
      }
    }
    await Promise.all(Array.from({ length: Math.min(6, files.length) }, download));
    if (files.length) hasFiles = true;
  }
  return hasFiles;
}
