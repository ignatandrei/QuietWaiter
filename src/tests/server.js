"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "../..");
const srcDirectory = path.resolve(root, "src");

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json"
};

function createServer() {
  return http.createServer(function (request, response) {
    const requestPath = new URL(request.url, "http://localhost").pathname;
    const relativePath = requestPath === "/" ? "index.html" : decodeURIComponent(requestPath).replace(/^\/+/, "");
    const filePath = path.resolve(srcDirectory, relativePath);
    const containedPath = path.relative(srcDirectory, filePath);

    if (containedPath.startsWith(".." + path.sep) || containedPath === ".." || path.isAbsolute(containedPath)) {
      response.writeHead(403);
      response.end("Forbidden");
      return;
    }

    fs.readFile(filePath, function (error, content) {
      if (error) {
        response.writeHead(error.code === "ENOENT" ? 404 : 500);
        response.end(error.code === "ENOENT" ? "Not found" : "Server error");
        return;
      }

      response.writeHead(200, {
        "Content-Type": types[path.extname(filePath)] || "application/octet-stream",
        "Cache-Control": "no-store"
      });
      response.end(content);
    });
  });
}

async function startServer(port) {
  const server = createServer();
  await new Promise(function (resolve, reject) {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  return server;
}

module.exports = { startServer };

if (require.main === module) {
  const port = Number(process.env.PORT || 4173);
  startServer(port).then(function () {
    console.log("QuietWaiter: http://127.0.0.1:" + port);
  }).catch(function (error) {
    console.error(error);
    process.exitCode = 1;
  });
}
