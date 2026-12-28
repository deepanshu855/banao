import "dotenv/config";
import chokidar from 'chokidar';
import { S3Client } from "@aws-sdk/client-s3";
import fs from 'fs';
import { enqueue, syncFile, startWorkspaceServer } from './workspace.js';
import path from 'path';
import { restoreProjectObjects } from './project-objects.js';

const s3Client = new S3Client({});

const projectId = process.env.PROJECT_ID;
const bucketName = process.env.PROJECT_BUCKET || "banao-bucket-1";
const localDirectory = '/workspace';

function startWatcher(hasFiles) {
    console.log("Starting chokidar watch...");
    chokidar.watch(localDirectory, {
        ignored: [
            /(^|[\/\\])\../, // ignore dotfiles
            /node_modules/,  // ignore node_modules completely
            /\.env/          // ignore .env files
        ],
        persistent: true,
        ignoreInitial: hasFiles // if S3 is empty (hasFiles is false), upload all existing local files
    }).on('all', async (event, filePath) => {
        if (['add', 'change', 'unlink'].includes(event)) {
            const file = path.relative(localDirectory, filePath);
            await enqueue(() => syncFile(s3Client, file)).catch(() => console.error("Workspace sync failed"));
        }
    });
}

async function init() {
    try {
        const hasFiles = await restoreProjectObjects(s3Client, bucketName, projectId, localDirectory);
        startWatcher(hasFiles);
        startWorkspaceServer(s3Client);
        await fs.promises.writeFile('/tmp/banao-workspace-ready', '');
    } catch (error) {
        console.error("Workspace storage initialization failed", error.name);
        process.exitCode = 1;
    }
}

init();
