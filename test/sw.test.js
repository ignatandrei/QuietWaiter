"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../src/sw.js"), "utf8");

function createWorker(options = {}) {
  const handlers = {};
  const calls = { opened: [], added: [], deleted: [], put: [], fetch: [], skipped: 0, claimed: 0 };
  const cache = {
    addAll: async entries => { calls.added.push(...entries); },
    put: async (request, response) => { calls.put.push([request, response]); }
  };
  const context = {
    self: {
      addEventListener: (type, handler) => { handlers[type] = handler; },
      skipWaiting: async () => { calls.skipped++; },
      clients: { claim: async () => { calls.claimed++; } }
    },
    caches: {
      open: async name => { calls.opened.push(name); return cache; },
      keys: async () => options.keys || [],
      delete: async key => { calls.deleted.push(key); },
      match: async request => options.match && options.match(request)
    },
    fetch: async request => {
      calls.fetch.push(request);
      if (options.fetch) return options.fetch(request);
      throw new Error("offline");
    }
  };
  vm.runInNewContext(source, context, { filename: "sw.js" });
  return {
    calls,
    dispatch(type, request) {
      let result;
      handlers[type]({
        request,
        waitUntil: promise => { result = promise; },
        respondWith: promise => { result = promise; }
      });
      return result;
    }
  };
}

test("installation caches the app shell and activates the update", async () => {
  const worker = createWorker();
  await worker.dispatch("install");
  assert.deepEqual(worker.calls.opened, ["quietwaiter-__APP_VERSION__"]);
  for (const entry of ["./", "./index.html", "./app.js", "./data/quiet-dining-phrases.json"]) {
    assert.ok(worker.calls.added.includes(entry));
  }
  assert.equal(worker.calls.skipped, 1);
});

test("activation removes only old app caches and claims clients", async () => {
  const worker = createWorker({
    keys: ["quietwaiter-old", "quietwaiter-__APP_VERSION__", "another-app"]
  });
  await worker.dispatch("activate");
  assert.deepEqual(worker.calls.deleted, ["quietwaiter-old"]);
  assert.equal(worker.calls.claimed, 1);
});

test("GET requests use the cache before the network", async () => {
  const cached = { body: "cached" };
  const worker = createWorker({ match: () => cached });
  assert.equal(await worker.dispatch("fetch", { method: "GET" }), cached);
  assert.equal(worker.calls.fetch.length, 0);
});

test("successful network responses are cached, but unsuccessful responses are not", async () => {
  const copy = { body: "copy" };
  let response = { status: 200, clone: () => copy };
  const worker = createWorker({ fetch: () => response });
  const request = { method: "GET" };
  assert.equal(await worker.dispatch("fetch", request), response);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(worker.calls.put.length, 1);
  assert.equal(worker.calls.put[0][0], request);
  assert.equal(worker.calls.put[0][1], copy);
  response = { status: 404 };
  assert.equal(await worker.dispatch("fetch", request), response);
  assert.equal(worker.calls.put.length, 1);
});

test("offline navigation falls back to the cached index and non-GET requests are ignored", async () => {
  const index = { body: "index" };
  const worker = createWorker({ match: request => request === "./index.html" ? index : undefined });
  assert.equal(await worker.dispatch("fetch", { method: "GET", mode: "navigate" }), index);
  assert.equal(await worker.dispatch("fetch", { method: "GET", mode: "cors" }), undefined);
  assert.equal(worker.dispatch("fetch", { method: "POST" }), undefined);
});
