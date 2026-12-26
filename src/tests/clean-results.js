"use strict";

const fs = require("fs");
const path = require("path");

const testsDirectory = path.resolve(__dirname);
fs.rmSync(path.join(testsDirectory, "results"), { recursive: true, force: true });
fs.rmSync(path.join(testsDirectory, "traces"), { recursive: true, force: true });
