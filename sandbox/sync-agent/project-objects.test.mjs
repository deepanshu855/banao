import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import test from "node:test";
import { S3Client, ListObjectsV2Command, GetObjectCommand } from "@aws-sdk/client-s3";
import { restoreProjectObjects } from "./project-objects.js";

test("restores a saved project across the S3 page boundary", async t => {
  const dir = await mkdtemp(path.join(tmpdir(), "banao-restore-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const client = new S3Client({ region: "us-east-1" });
  const prefix = "disposable/";
  const keys = Array.from({ length: 1000 }, (_, i) => prefix + "src/file-" + i + ".txt");
  const pages = [];
  t.mock.method(client, "send", async command => {
    assert.equal(command.input.Bucket, "fixture");
    if (command instanceof ListObjectsV2Command) {
      assert.equal(command.input.Prefix, prefix);
      pages.push(command.input.ContinuationToken);
      if (!command.input.ContinuationToken) {
        return { Contents: keys.map(Key => ({ Key })), NextContinuationToken: "page-two" };
      }
      return { Contents: [{ Key: prefix + "vite.config.js" }] };
    }
    assert.ok(command instanceof GetObjectCommand);
    return { Body: Readable.from([command.input.Key]) };
  });
  assert.equal(await restoreProjectObjects(client, "fixture", "disposable", dir), true);
  assert.deepEqual(pages, [undefined, "page-two"]);
  assert.equal((await readdir(path.join(dir, "src"))).length, 1000);
  assert.equal(await readFile(path.join(dir, "vite.config.js"), "utf8"), prefix + "vite.config.js");
});
