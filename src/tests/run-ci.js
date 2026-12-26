"use strict";

const { spawnSync } = require("child_process");
const path = require("path");

spawnSync(process.execPath, ["src/tests/clean-results.js"], {
  cwd: path.resolve(__dirname, "../.."),
  stdio: "inherit",
  shell: false
});

const cucumber = process.platform === "win32"
  ? path.resolve(__dirname, "../../node_modules/.bin/cucumber-js.cmd")
  : path.resolve(__dirname, "../../node_modules/.bin/cucumber-js");
const cucumberResult = spawnSync(cucumber, ["--config", "src/tests/cucumber.js"], {
  cwd: path.resolve(__dirname, "../.."),
  stdio: "inherit",
  shell: process.platform === "win32"
});

const report = spawnSync(process.execPath, ["src/tests/generate-report.js"], {
  cwd: path.resolve(__dirname, "../.."),
  stdio: "inherit",
  shell: false
});

process.exit((report.status === null ? 1 : report.status) || (cucumberResult.status === null ? 1 : cucumberResult.status));
