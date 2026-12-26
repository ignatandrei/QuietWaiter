"use strict";

const { spawnSync } = require("child_process");
const path = require("path");

const srcDirectory = path.resolve(__dirname, "..");

const cleanupResult = spawnSync(process.execPath, ["tests/clean-results.js"], {
  cwd: srcDirectory,
  stdio: "inherit",
  shell: false
});

if (cleanupResult.status !== 0) {
  process.exit(cleanupResult.status == null ? 1 : cleanupResult.status);
}

const cucumber = process.platform === "win32"
  ? path.resolve(srcDirectory, "node_modules/.bin/cucumber-js.cmd")
  : path.resolve(srcDirectory, "node_modules/.bin/cucumber-js");
const cucumberResult = spawnSync(cucumber, ["--config", "tests/cucumber.js"], {
  cwd: srcDirectory,
  stdio: "inherit",
  shell: process.platform === "win32"
});

const report = spawnSync(process.execPath, ["tests/generate-report.js"], {
  cwd: srcDirectory,
  stdio: "inherit",
  shell: false
});

function childFailed(result) {
  return Boolean(result.error) || result.signal != null || result.status !== 0;
}

process.exit(childFailed(report) || childFailed(cucumberResult) ? 1 : 0);
