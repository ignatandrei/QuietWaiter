"use strict";

const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { Given, When, Then } = require("@cucumber/cucumber");

const baseUrl = "http://127.0.0.1:4173";

function validMetadata(version) {
  return {
    name: "QuietWaiter",
    version: version,
    branch: "main",
    deployedAtUTC: "2026-12-27T09:45:00Z"
  };
}

Given("deployment metadata is valid with version {string}", async function (version) {
  this.metadataFetchCount = 0;
  this.metadataVersion = version;
  await this.page.route("**/deployment.json", async function (route) {
    this.metadataFetchCount += 1;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(validMetadata(version))
    });
  }.bind(this));
});

Given("deployment metadata fetch fails", async function () {
  this.metadataFetchCount = 0;
  await this.page.route("**/deployment.json", async function (route) {
    this.metadataFetchCount += 1;
    await route.abort("failed");
  }.bind(this));
});

Given("deployment metadata is invalid", async function () {
  this.metadataFetchCount = 0;
  await this.page.route("**/deployment.json", async function (route) {
    this.metadataFetchCount += 1;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        name: "WrongName",
        version: "not-a-version",
        branch: "develop",
        deployedAtUTC: "not-a-date"
      })
    });
  }.bind(this));
});

When("I open the About page", async function () {
  await this.page.goto(baseUrl + "/about.html", { waitUntil: "domcontentloaded" });
});

When("I open the not-found page", async function () {
  await this.page.route("**/QuietWaiter/**", async function (route) {
    const url = new URL(route.request().url());
    const file = url.pathname.slice("/QuietWaiter/".length);
    if (file === "deployment.json") {
      this.metadataFetchCount = (this.metadataFetchCount || 0) + 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(validMetadata(this.metadataVersion))
      });
      return;
    }
    if (!file) {
      await route.continue();
      return;
    }
    const response = await route.fetch({ url: baseUrl + "/" + file + url.search });
    await route.fulfill({ response: response });
  }.bind(this));
  await this.page.goto(baseUrl + "/404.html", { waitUntil: "domcontentloaded" });
});

When("I select the update available link", async function () {
  this.reloadCount = 0;
  this.page.once("framenavigated", function () {
    this.reloadCount += 1;
  }.bind(this));
  await Promise.all([
    this.page.waitForNavigation({ waitUntil: "domcontentloaded" }),
    this.page.getByRole("link", { name: "Update available - refresh" }).click()
  ]);
});

When("24 elapsed hours pass", async function () {
  await this.page.evaluate(function () {
    const current = Date.now();
    Date.now = function () {
      return current + (24 * 60 * 60 * 1000) + 1000;
    };
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await this.page.waitForTimeout(100);
});

Then("the footer version is {string}", async function (version) {
  await this.page.waitForFunction(function (expected) {
    return document.getElementById("version").textContent === "Version: " + expected;
  }, version);
});

Then("the update available link is visible", async function () {
  await this.page.getByRole("link", { name: "Update available - refresh" }).waitFor();
  assert.strictEqual(await this.page.locator("#deployment-update").isVisible(), true);
});

Then("the update available link is hidden", async function () {
  assert.strictEqual(await this.page.locator("#deployment-update").isHidden(), true);
});

Then("the footer shows an existing version fallback", async function () {
  assert.match(await this.page.locator("#version").textContent(), /^Version: \d{14}$/);
});

Then("the page reloads once", async function () {
  assert(this.reloadCount >= 1);
});

Then("deployment metadata has been fetched at least twice", async function () {
  assert(this.metadataFetchCount >= 2);
});

Then("the service worker app shell does not contain deployment JSON", async function () {
  const serviceWorker = fs.readFileSync(path.resolve(__dirname, "../../sw.js"), "utf8");
  assert(!serviceWorker.includes("\"./deployment.json\""));
  assert(serviceWorker.includes("\"./deployment.js\""));
});
