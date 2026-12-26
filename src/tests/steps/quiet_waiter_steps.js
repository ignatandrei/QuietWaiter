"use strict";

const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { BeforeAll, AfterAll, Before, After, setWorldConstructor, Given, When, Then } = require("@cucumber/cucumber");
const { chromium } = require("playwright");
const { startServer } = require("../server");

const port = 4173;
const baseUrl = "http://127.0.0.1:" + port;
const phraseFile = path.resolve(__dirname, "../../data/quiet-dining-phrases.json");
const phrases = JSON.parse(fs.readFileSync(phraseFile, "utf8"));

let server;
let browser;

setWorldConstructor(function () {
  this.context = null;
  this.page = null;
  this.seenEnglish = new Set();
  this.initialEnglish = null;
  this.previousPhrase = null;
  this.loadingDelayed = false;
  this.loadingFailed = false;
});

BeforeAll(async function () {
  fs.mkdirSync(path.resolve(__dirname, "../results"), { recursive: true });
  fs.mkdirSync(path.resolve(__dirname, "../traces"), { recursive: true });
  server = await startServer(port);
  browser = await chromium.launch({ headless: true });
});

Before(async function (scenario) {
  const mobile = scenario.pickle.tags.some(function (tag) { return tag.name === "@mobile"; });
  const blockServiceWorkers = scenario.pickle.tags.some(function (tag) { return tag.name === "@no-service-worker"; });
  this.context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    serviceWorkers: blockServiceWorkers ? "block" : "allow"
  });
  await this.context.tracing.start({ screenshots: true, snapshots: true });
  this.page = await this.context.newPage();
});

After(async function (scenario) {
  const status = String(scenario.result.status).toUpperCase();
  if (status === "FAILED") {
    const name = scenario.pickle.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
    await this.page.screenshot({ path: path.resolve(__dirname, "../traces/" + name + ".png"), fullPage: true });
    await this.context.tracing.stop({ path: path.resolve(__dirname, "../traces/" + name + ".zip") });
  } else {
    await this.context.tracing.stop();
  }
  await this.context.close();
});

AfterAll(async function () {
  if (browser) await browser.close();
  if (server) await new Promise(function (resolve) { server.close(resolve); });
});

async function waitForAvailable(page) {
  await page.waitForFunction(function () {
    return !document.getElementById("language").disabled;
  });
}

async function displayedText(page) {
  return (await page.locator("#phrase").textContent()).trim();
}

Given("the QuietWaiter app is open", async function () {
  await this.page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  if (this.loadingDelayed) {
    await this.page.waitForSelector("#language");
  } else if (this.loadingFailed) {
    await this.page.getByRole("button", { name: "Retry" }).waitFor();
  } else {
    await waitForAvailable(this.page);
  }
});

Given("phrase loading is delayed", async function () {
  this.loadingDelayed = true;
  await this.page.addInitScript(function () {
    const originalFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      const url = typeof input === "string" ? input : input.url;
      if (url.indexOf("data/quiet-dining-phrases.json") >= 0) {
        return new Promise(function () {});
      }
      return originalFetch(input, init);
    };
  });
});

Given("phrase loading fails", async function () {
  this.loadingFailed = true;
  await this.page.addInitScript(function () {
    const originalFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      const url = typeof input === "string" ? input : input.url;
      if (url.indexOf("data/quiet-dining-phrases.json") >= 0) {
        if (window.sessionStorage.getItem("test-phrases-restored") === "true") {
          return originalFetch(input, init);
        }
        return Promise.reject(new Error("Test: phrase file unavailable"));
      }
      return originalFetch(input, init);
    };
  });
});

When("I select Next phrase {int} times", async function (count) {
  for (let index = 0; index < count; index += 1) {
    const text = await displayedText(this.page);
    if (index === 0) this.initialEnglish = text;
    this.seenEnglish.add(text);
    await this.page.getByRole("button", { name: "Next phrase" }).click();
  }
  this.seenEnglish.add(await displayedText(this.page));
});

When("I select Next phrase once", async function () {
  this.previousPhrase = await displayedText(this.page);
  await this.page.getByRole("button", { name: "Next phrase" }).click();
});

When("I select Romanian", async function () {
  await this.page.getByLabel("Language").selectOption("romanian");
});

When("I reload the app", async function () {
  await this.page.reload({ waitUntil: "domcontentloaded" });
  await waitForAvailable(this.page);
});

When("phrase loading is restored", async function () {
  await this.page.evaluate(function () {
    window.sessionStorage.setItem("test-phrases-restored", "true");
  });
});

When("I select Retry", async function () {
  await this.page.getByRole("button", { name: "Retry" }).click();
  await waitForAvailable(this.page);
});

When("I select About", async function () {
  await this.page.getByRole("link", { name: "About" }).click();
  await this.page.waitForURL("**/about.html");
});

When("I select Back to QuietWaiter", async function () {
  await this.page.getByRole("link", { name: "Back to QuietWaiter" }).click();
  await this.page.waitForURL(function (url) {
    return url.pathname === "/" || url.pathname.endsWith("/index.html");
  });
  await waitForAvailable(this.page);
});

Given("the service worker is ready", async function () {
  await this.page.waitForFunction(function () {
    const controller = navigator.serviceWorker.controller;
    return controller && controller.state === "activated";
  });
});

When("the browser is offline", async function () {
  await this.context.setOffline(true);
});

Then("English is selected", async function () {
  assert.strictEqual(await this.page.getByLabel("Language").inputValue(), "english");
});

Then("Romanian is selected", async function () {
  assert.strictEqual(await this.page.getByLabel("Language").inputValue(), "romanian");
});

Then("the displayed phrase is an English phrase", async function () {
  const text = await displayedText(this.page);
  assert(phrases.some(function (phrase) { return phrase.english === text; }), "Phrase is not an English phrase");
});

Then("the displayed phrase is a Romanian phrase", async function () {
  const text = await displayedText(this.page);
  assert(phrases.some(function (phrase) { return phrase.romanian === text; }), "Phrase is not a Romanian phrase");
});

Then("phrase controls are enabled", async function () {
  assert.strictEqual(await this.page.getByLabel("Language").isEnabled(), true);
  assert.strictEqual(await this.page.getByRole("button", { name: "Next phrase" }).isEnabled(), true);
});

Then("all 10 English phrases have been displayed", async function () {
  const englishValues = new Set(phrases.map(function (phrase) {
    return phrase.english;
  }));
  assert.deepStrictEqual(this.seenEnglish, englishValues);
});

Then("the displayed phrase differs from the previous phrase", async function () {
  const current = await displayedText(this.page);
  assert.notStrictEqual(current, this.previousPhrase);
});

Then("Loading phrases appears", async function () {
  await this.page.waitForFunction(function () {
    return document.getElementById("phrase").textContent === "Loading phrases...";
  });
});

Then("language and phrase controls are disabled", async function () {
  assert.strictEqual(await this.page.getByLabel("Language").isDisabled(), true);
  assert.strictEqual(await this.page.getByRole("button", { name: "Next phrase" }).isDisabled(), true);
});

Then("the offline phrase error appears", async function () {
  await this.page.getByText("Offline: phrases could not be loaded.", { exact: true }).waitFor();
});

Then("a Retry control is available", async function () {
  assert.strictEqual(await this.page.getByRole("button", { name: "Retry" }).isVisible(), true);
});

Then("QuietWaiter is displayed", async function () {
  await this.page.getByRole("heading", { name: "QuietWaiter" }).waitFor();
});

Then("the installation icons and Apple touch icon are available", async function () {
  const result = await this.page.evaluate(async function () {
    const manifestLink = document.querySelector('link[rel="manifest"]');
    const manifestResponse = await fetch(manifestLink.href);
    if (!manifestResponse.ok) throw new Error("Manifest is unavailable");
    const manifest = await manifestResponse.json();
    const required = [
      { sizes: "192x192", purpose: "any" },
      { sizes: "512x512", purpose: "any" },
      { sizes: "512x512", purpose: "maskable" }
    ];
    const icons = await Promise.all(required.map(async function (entry) {
      const icon = manifest.icons.find(function (candidate) {
        return candidate.type === "image/png" && candidate.sizes === entry.sizes &&
          (candidate.purpose || "any").split(/\s+/).includes(entry.purpose);
      });
      if (!icon) throw new Error("Missing " + entry.sizes + " " + entry.purpose + " icon");
      const response = await fetch(new URL(icon.src, manifestResponse.url));
      if (!response.ok || !response.headers.get("content-type").startsWith("image/png")) {
        throw new Error("PNG icon is unavailable");
      }
      const image = await createImageBitmap(await response.blob());
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, image.width, image.height).data;
      let opaque = true;
      let safe = true;
      for (let y = 0; y < image.height; y += 1) {
        for (let x = 0; x < image.width; x += 1) {
          const offset = (y * image.width + x) * 4;
          if (pixels[offset + 3] !== 255) opaque = false;
          if (entry.purpose === "maskable" &&
              Math.hypot(x + 0.5 - image.width / 2, y + 0.5 - image.height / 2) > image.width * 0.4 &&
              (pixels[offset] !== 247 || pixels[offset + 1] !== 245 || pixels[offset + 2] !== 239)) safe = false;
        }
      }
      return { width: image.width, height: image.height, opaque: opaque, safe: safe };
    }));
    return { icons: icons };
  });
  assert.deepStrictEqual(result.icons, [
    { width: 192, height: 192, opaque: true, safe: true },
    { width: 512, height: 512, opaque: true, safe: true },
    { width: 512, height: 512, opaque: true, safe: true }
  ]);
  await checkAppleTouchIcon(this.page);
});

async function checkAppleTouchIcon(page) {
  const result = await page.evaluate(async function () {
    const link = document.querySelector('link[rel="apple-touch-icon"]');
    if (!link) throw new Error("Apple touch icon link is missing");
    const response = await fetch(link.href);
    if (!response.ok || !response.headers.get("content-type").startsWith("image/png")) {
      throw new Error("Apple touch icon is unavailable");
    }
    const image = await createImageBitmap(await response.blob());
    return { sizes: link.getAttribute("sizes"), width: image.width, height: image.height };
  });
  assert.deepStrictEqual(result, { sizes: "180x180", width: 180, height: 180 });
}

Then("the Apple touch icon is available", async function () {
  await checkAppleTouchIcon(this.page);
});

Then("the About page is displayed", async function () {
  await this.page.getByRole("heading", { name: "About" }).waitFor();
  await this.page.getByText("It has no backend or tracking.", { exact: false }).waitFor();
});

Then("the About page has the phrase data download", async function () {
  const link = this.page.getByRole("link", { name: "Download phrase data" });
  assert.strictEqual(await link.isVisible(), true);
  assert.strictEqual(await link.getAttribute("href"), "data/quiet-dining-phrases.json");
  assert.strictEqual(await link.getAttribute("download"), "quiet-dining-phrases.json");
});

Then("the About page has the issue link", async function () {
  const link = this.page.getByRole("link", { name: "Add an issue" });
  assert.strictEqual(await link.isVisible(), true);
  assert.strictEqual(await link.getAttribute("href"), "https://github.com/ignatandrei/QuietWaiter/issues/new");
  assert.strictEqual(await link.getAttribute("target"), "_blank");
});

Then("the About page email is rendered", async function () {
  const link = this.page.locator("#email-link");
  await link.waitFor();
  assert.strictEqual(await link.textContent(), "ignatandrei@yahoo.com");
  assert.strictEqual(await link.getAttribute("href"), "mailto:ignatandrei@yahoo.com");
});
