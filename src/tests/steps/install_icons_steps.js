"use strict";

const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { Then } = require("@cucumber/cucumber");

const iconsDirectory = path.resolve(__dirname, "../../icons");
const manifestPath = path.resolve(iconsDirectory, "../manifest.json");

function readPngSize(fileName) {
  const bytes = fs.readFileSync(path.resolve(iconsDirectory, fileName));
  assert.strictEqual(bytes.subarray(1, 4).toString("ascii"), "PNG");
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20)
  };
}

Then("the manifest has Chromium install PNG icons", async function () {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const icon192 = manifest.icons.find(function (icon) {
    return icon.src === "icons/icon-192.png";
  });
  const icon512 = manifest.icons.find(function (icon) {
    return icon.src === "icons/icon-512.png";
  });

  assert(icon192, "192x192 manifest icon is missing");
  assert(icon512, "512x512 manifest icon is missing");
  assert.strictEqual(icon192.sizes, "192x192");
  assert.strictEqual(icon192.type, "image/png");
  assert.strictEqual(icon512.sizes, "512x512");
  assert.strictEqual(icon512.type, "image/png");
  assert.deepStrictEqual(readPngSize("icon-192.png"), { width: 192, height: 192 });
  assert.deepStrictEqual(readPngSize("icon-512.png"), { width: 512, height: 512 });
});

Then("the maskable install icon is present", async function () {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const icon = manifest.icons.find(function (candidate) {
    return candidate.purpose === "maskable";
  });

  assert(icon, "Maskable manifest icon is missing");
  assert.strictEqual(icon.src, "icons/icon-maskable-512.png");
  assert.strictEqual(icon.sizes, "512x512");
  assert.strictEqual(icon.type, "image/png");
  assert.deepStrictEqual(readPngSize("icon-maskable-512.png"), { width: 512, height: 512 });

  const serviceWorker = fs.readFileSync(path.resolve(__dirname, "../../sw.js"), "utf8");
  assert(serviceWorker.includes("./icons/icon-maskable-512.png"));
});

Then("the page has Apple Safari-compatible icon metadata", async function () {
  const appleLink = this.page.locator('link[rel="apple-touch-icon"]');
  await appleLink.waitFor({ state: "attached" });
  assert.strictEqual(await appleLink.getAttribute("href"), "icons/apple-touch-icon.png");
  assert.strictEqual(await appleLink.getAttribute("sizes"), "180x180");
  assert.deepStrictEqual(readPngSize("apple-touch-icon.png"), { width: 180, height: 180 });

  for (const fileName of ["index.html", "about.html"]) {
    const html = fs.readFileSync(path.resolve(__dirname, "../../" + fileName), "utf8");
    assert(html.includes('rel="apple-touch-icon"'));
    assert(html.includes('href="icons/apple-touch-icon.png"'));
  }
});
