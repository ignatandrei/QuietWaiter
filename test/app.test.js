"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
const phraseData = JSON.parse(fs.readFileSync(
  path.join(__dirname, "../src/data/quiet-dining-phrases.json"), "utf8"
));

function element() {
  const listeners = {};
  return {
    textContent: "",
    value: "",
    hidden: false,
    disabled: false,
    classList: { add() {}, remove() {} },
    setAttribute() {},
    replaceChildren(child) { this.textContent = child.textContent; this.child = child; },
    addEventListener(type, handler) { listeners[type] = handler; },
    dispatch(type, event = {}) { return listeners[type](event); }
  };
}

function createApp(options = {}) {
  const elements = Object.fromEntries(
    ["phrase", "language", "next", "retry", "install", "footer-status", "version"]
      .map(id => [id, element()])
  );
  const card = element();
  const events = {};
  const workerEvents = {};
  const storage = new Map(Object.entries(options.storage || {}));
  const requests = [];
  let reloads = 0;
  const math = Object.create(Math);
  math.random = options.random || (() => 0);
  const context = {
    document: {
      querySelector: () => card,
      getElementById: id => elements[id],
      createElement: () => element()
    },
    window: {
      addEventListener: (type, handler) => { events[type] = handler; },
      matchMedia: () => ({ matches: false }),
      navigator: {},
      location: { reload: () => { reloads++; } }
    },
    navigator: {
      serviceWorker: {
        register: () => Promise.resolve(),
        addEventListener: (type, handler) => { workerEvents[type] = handler; }
      }
    },
    localStorage: {
      getItem: key => {
        if (options.storageError) throw new Error("storage unavailable");
        return storage.get(key) || null;
      },
      setItem: (key, value) => {
        if (options.storageError) throw new Error("storage unavailable");
        storage.set(key, value);
      }
    },
    fetch: (...args) => {
      requests.push(args);
      return (options.fetch || (() => Promise.resolve({ ok: true, json: async () => phraseData })))(...args);
    },
    Math: math
  };
  vm.runInNewContext(source, context, { filename: "app.js" });
  return { elements, storage, requests, workerEvents, get reloads() { return reloads; } };
}

async function settle() {
  await new Promise(resolve => setImmediate(resolve));
}

test("phrase data contains nonempty English and Romanian translations", () => {
  assert.ok(phraseData.length > 0);
  for (const phrase of phraseData) {
    for (const language of ["english", "romanian"]) {
      assert.equal(typeof phrase[language], "string");
      assert.ok(phrase[language].trim());
    }
  }
});

test("random selection visits every phrase before repeating and avoids the cycle boundary", async () => {
  const app = createApp({ random: () => 0.999 });
  await settle();
  assert.equal(app.requests[0][0], "data/quiet-dining-phrases.json");
  assert.equal(app.elements.phrase.textContent, phraseData.at(-1).english);
  const seen = new Set([app.elements.phrase.textContent]);
  for (let i = 1; i < phraseData.length; i++) {
    app.elements.next.dispatch("click");
    assert.ok(!seen.has(app.elements.phrase.textContent));
    seen.add(app.elements.phrase.textContent);
  }
  const last = app.elements.phrase.textContent;
  app.elements.next.dispatch("click");
  assert.notEqual(app.elements.phrase.textContent, last);
  assert.equal(seen.size, phraseData.length);
});

test("a single phrase remains available across cycles", async () => {
  const app = createApp({
    fetch: async () => ({ ok: true, json: async () => [phraseData[0]] })
  });
  await settle();
  app.elements.next.dispatch("click");
  assert.equal(app.elements.phrase.textContent, phraseData[0].english);
  app.elements.language.value = "romanian";
  app.elements.language.dispatch("change");
  app.elements.next.dispatch("click");
  assert.equal(app.elements.phrase.textContent, phraseData[0].romanian);
});

test("language changes reset the cycle, save the choice and restore it on a later visit", async () => {
  const app = createApp();
  await settle();
  app.elements.next.dispatch("click");
  app.elements.language.value = "romanian";
  app.elements.language.dispatch("change");
  assert.equal(app.storage.get("quietwaiter-language"), "romanian");
  assert.equal(app.elements.phrase.textContent, phraseData[0].romanian);
  assert.equal(app.elements.phrase.child.lang, "ro");
  const seen = new Set([app.elements.phrase.textContent]);
  for (let i = 1; i < phraseData.length; i++) {
    app.elements.next.dispatch("click");
    assert.ok(!seen.has(app.elements.phrase.textContent));
    seen.add(app.elements.phrase.textContent);
  }
  const later = createApp({ storage: Object.fromEntries(app.storage) });
  await settle();
  assert.equal(later.elements.language.value, "romanian");
  assert.equal(later.elements.phrase.textContent, phraseData[0].romanian);
});

test("storage failures do not prevent selecting a language", async () => {
  const app = createApp({ storageError: true });
  await settle();
  assert.equal(app.elements.language.value, "english");
  app.elements.language.value = "romanian";
  app.elements.language.dispatch("change");
  assert.equal(app.elements.phrase.textContent, phraseData[1].romanian);
});

test("loading failures can be retried", async () => {
  let resolveFirst;
  let calls = 0;
  const app = createApp({
    fetch: () => ++calls === 1
      ? new Promise(resolve => { resolveFirst = resolve; })
      : Promise.resolve({ ok: true, json: async () => phraseData })
  });
  assert.equal(app.elements.phrase.textContent, "Loading phrases...");
  assert.equal(app.elements.next.disabled, true);
  assert.equal(app.elements.language.disabled, true);
  resolveFirst({ ok: false });
  await settle();
  assert.match(app.elements.phrase.textContent, /could not be loaded/);
  assert.equal(app.elements.retry.hidden, false);
  assert.equal(app.elements.next.disabled, true);
  await app.elements.retry.dispatch("click");
  assert.equal(app.elements.retry.hidden, true);
  assert.equal(app.elements.next.disabled, false);
  assert.equal(app.elements.language.disabled, false);
  assert.equal(app.elements.phrase.textContent, phraseData[0].english);
});

test("invalid or unavailable phrase data produces an error", async () => {
  const failures = [
    () => Promise.reject(new Error("offline")),
    () => Promise.resolve({ ok: true, json: async () => { throw new Error("invalid JSON"); } }),
    () => Promise.resolve({ ok: true, json: async () => [] }),
    () => Promise.resolve({ ok: true, json: async () => ({}) }),
    () => Promise.resolve({ ok: true, json: async () => [{ romanian: "text" }] })
  ];
  for (const fetch of failures) {
    const app = createApp({ fetch });
    await settle();
    assert.match(app.elements.phrase.textContent, /could not be loaded/);
    assert.equal(app.elements.retry.hidden, false);
    assert.equal(app.elements.language.disabled, true);
  }
});

test("phrase data must include the saved language", async () => {
  const app = createApp({
    storage: { "quietwaiter-language": "romanian" },
    fetch: async () => ({ ok: true, json: async () => [{ english: "text" }] })
  });
  await settle();
  assert.match(app.elements.phrase.textContent, /could not be loaded/);
  assert.equal(app.elements.retry.hidden, false);
});

test("a service worker update reloads at most once", () => {
  const app = createApp();
  app.workerEvents.controllerchange();
  app.workerEvents.controllerchange();
  assert.equal(app.reloads, 1);
});
