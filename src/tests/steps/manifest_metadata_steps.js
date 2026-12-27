"use strict";

const assert = require("assert");
const { Then } = require("@cucumber/cucumber");

Then("the browser can read the app manifest metadata and icons", async function () {
  const cdp = await this.page.context().newCDPSession(this.page);
  const diagnostics = await cdp.send("Page.getAppManifest");
  await cdp.detach();

  const result = await this.page.evaluate(async function () {
    const manifestLink = document.querySelector('link[rel="manifest"]');
    const manifestUrl = new URL(manifestLink.href);
    const response = await fetch(manifestUrl);
    const manifest = await response.json();
    const icons = await Promise.all(manifest.icons.map(async function (icon) {
      const iconResponse = await fetch(new URL(icon.src, manifestUrl));
      return {
        src: icon.src,
        status: iconResponse.status,
        contentType: iconResponse.headers.get("content-type"),
        purpose: icon.purpose
      };
    }));

    return {
      status: response.status,
      manifest,
      icons
    };
  });

  assert.deepStrictEqual(diagnostics.errors, []);
  assert.strictEqual(result.status, 200);
  assert.strictEqual(result.manifest.id, "./");
  assert.strictEqual(result.manifest.lang, "en");
  assert.strictEqual(result.manifest.orientation, "any");
  assert.deepStrictEqual(result.manifest.categories, ["food", "lifestyle"]);
  assert.deepStrictEqual(
    result.icons.map(function (icon) { return [icon.status, icon.contentType]; }),
    result.manifest.icons.map(function () { return [200, "image/png"]; })
  );
  assert(result.icons.some(function (icon) {
    return icon.purpose === "maskable" && icon.src === "icons/icon-maskable-512.png";
  }));
});
