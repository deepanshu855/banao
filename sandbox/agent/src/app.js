import express from "express";
import morgan from "morgan";
import { Server } from "socket.io";
import http from "http";
import fs from "fs";
import path from "path";
import pty from "node-pty";

const WORKING_DIR = "/workspace";
const app = express();
const httpServer = http.createServer(app);
const agentToken = process.env.AGENT_ACCESS_TOKEN;
delete process.env.AGENT_ACCESS_TOKEN;
const authorized = req => Boolean(agentToken && req.headers["x-banao-agent"] === agentToken);
app.use((req, res, next) => {
  if ((req.method === "GET" && req.path === "/") || authorized(req)) return next();
  res.sendStatus(403);
});

const io = new Server(httpServer, {
  allowRequest: (req, done) => done(null, authorized(req)),
});

const shell = process.env.SHELL || "bash";

// Spawn the PTY process
const ptyProcess = pty.spawn(shell, [], {
  name: "xterm-color",
  cols: 80,
  rows: 30,
  cwd: "/workspace",
  env: process.env,
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan(":method :status :response-time ms"));

ptyProcess.onData((data) => {
  io.emit("terminal-output", data);
});

ptyProcess.onExit(({ exitCode, signal }) => {
  console.log(`PTY process exited with code: ${exitCode}, signal: ${signal}`);
});

io.on("connection", (socket) => {
  console.log(`client connected: ${socket.id}`);

  socket.on("terminal-input", (data) => {
    ptyProcess.write(data);
  });

  socket.on("terminal-resize", ({ cols, rows }) => {
    try {
      ptyProcess.resize(cols, rows);
    } catch (e) {
      console.error('Error resizing pty:', e);
    }
  });

  socket.on("disconnect", () => {
    console.log(`client disconnected: ${socket.id}`);
  });
});

app.get("/", (req, res) => {
  res.send("Hello from sync agent");
});

/**
 * @route GET /list-files
 * @description Lists all files in the working directory and its subdirectories. Returns a JSON object with the file paths relative to the working directory. exclude directories like node_modules, .git,dist, etc.
 * - eg. {
 *     "files": [
 *         "file1.txt",
 *         "src/file2.txt",
 *         "src/subdir/file3.txt"
 *     ]
 * }
 */

app.get("/list-files", async (req, res) => {
  const listFiles = async (dir, baseDir) => {
    const entries = await fs.promises.readdir(dir, { withFileTypes: true });
    const files = [];

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const relativePath = path.relative(baseDir, fullPath);

      // Exclude certain directories
      if (
        entry.isDirectory() &&
        ["node_modules", ".git", "dist"].includes(entry.name)
      ) {
        continue;
      }

      if (entry.isDirectory()) {
        files.push(...(await listFiles(fullPath, baseDir)));
      } else {
        files.push(relativePath);
      }
    }

    return files;
  };

  try {
    const files = await listFiles(WORKING_DIR, WORKING_DIR);
    res.status(200).json({
      message: "Files listed successfully",
      files,
    });
  } catch (err) {
    res.status(500).json({
      message: `Error listing files: ${err.message}`,
      status: "error",
    });
  }
});

/**
 * @route GET /read-files
 * @description Reads the content of all files requested in the query parameter 'files' and returns their content as a JSON object.
 * - eg. /read-files?files=file1.txt,/src/file2.txt
 */

app.get("/read-files", async (req, res) => {
  const files = req.query.files;

  if (!files) {
    return res.status(400).json({
      message: "No files in query parameter",
      status: "error",
    });
  }

  if (typeof files !== "string") return res.sendStatus(400);
  const results = await Promise.all(files.split(",").map(async file => {
    try {
      if (path.isAbsolute(file) || file.split(/[\\\\/]/).includes("..")) throw Error();
      const target = await fs.promises.realpath(path.join(WORKING_DIR, file));
      if (!target.startsWith(WORKING_DIR + "/") || !(await fs.promises.stat(target)).isFile()) throw Error();
      return { ["/" + file]: await fs.promises.readFile(target, "utf8") };
    } catch { return { ["/" + file]: "Error in reading file: unavailable" }; }
  }));

  res.status(200).json({
    message: "File contents",
    files: results,
  });
});

export default httpServer;
