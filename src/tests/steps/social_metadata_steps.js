"use strict";

const assert = require("assert");
const { Given, Then } = require("@cucumber/cucumber");

const baseUrl = "http://127.0.0.1:4173";
const canonicalBase = "https://ignatandrei.github.io/QuietWaiter";
const imageUrl = canonicalBase + "/icons/share-image.png";

Given("the main page is open", async function () {
  await this.page.goto(baseUrl + "/", { waitUntil: "domcontentloaded" });
});

Given("the About page is open", async function () {
  await this.page.goto(baseUrl + "/about.html", { waitUntil: "domcontentloaded" });
});

Then("the page has the main page canonical URL", async function () {
  const canonical = await this.page.locator('link[rel="canonical"]').getAttribute("href");
  assert.strictEqual(canonical, canonicalBase + "/");
});

Then("the page has the About page canonical URL", async function () {
  const canonical = await this.page.locator('link[rel="canonical"]').getAttribute("href");
  assert.strictEqual(canonical, canonicalBase + "/about.html");
});

Then("the page has the required Open Graph metadata", async function () {
  for (const property of ["title", "description", "url", "type", "image"]) {
    const content = await this.page.locator('meta[property="og:' + property + '"]').getAttribute("content");
    assert(content, "Missing og:" + property);
  }
});

Then("the page has the required Twitter Card metadata", async function () {
  for (const name of ["card", "title", "description", "image"]) {
    const content = await this.page.locator('meta[name="twitter:' + name + '"]').getAttribute("content");
    assert(content, "Missing twitter:" + name);
  }
});

Then("the sharing image exists", async function () {
  const response = await this.page.request.get(imageUrl.replace("https://ignatandrei.github.io/QuietWaiter", baseUrl));
  assert.strictEqual(response.status(), 200);
  assert.strictEqual(response.headers()["content-type"], "image/png");
});
