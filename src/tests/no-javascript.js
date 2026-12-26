"use strict";

const assert = require("assert");
const { chromium } = require("playwright");
const { startServer } = require("./server");

async function main() {
  const server = await startServer(0);
  let browser;

  try {
    const port = server.address().port;
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();

    await page.goto("http://127.0.0.1:" + port + "/");
    const appFallback = page.locator("noscript .noscript-message");
    await appFallback.waitFor({ state: "visible" });
    assert.match(await appFallback.textContent(), /JavaScript is required for phrase selection/);
    assert.match(await appFallback.textContent(), /email link on the About page/);

    const aboutResponse = await page.goto("http://127.0.0.1:" + port + "/about.html");
    const aboutHtml = await aboutResponse.text();
    const aboutFallback = page.locator("noscript .noscript-message");
    await aboutFallback.waitFor({ state: "visible" });
    assert.match(await aboutFallback.textContent(), /JavaScript is required for phrase selection/);
    assert.doesNotMatch(aboutHtml, /ignatandrei@yahoo\.com/);
    assert.strictEqual(await page.getByRole("link", { name: "Download phrase data" }).isVisible(), true);
    assert.strictEqual(await page.getByRole("link", { name: "Add an issue" }).isVisible(), true);
    assert.strictEqual(await page.locator("#email-link").isVisible(), false);

    await context.close();
  } finally {
    if (browser) await browser.close();
    await new Promise(function (resolve) { server.close(resolve); });
  }
}

main().catch(function (error) {
  console.error(error);
  process.exitCode = 1;
});
