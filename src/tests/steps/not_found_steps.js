"use strict";

const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { Given, When, Then } = require("@cucumber/cucumber");

const baseUrl = "http://127.0.0.1:4173";
const notFoundPage = fs.readFileSync(path.resolve(__dirname, "../../404.html"), "utf8");

Given("GitHub Pages serves the not-found page for a missing nested route", async function () {
  await this.page.route("**/QuietWaiter/**", async function (route) {
    const url = new URL(route.request().url());
    const file = url.pathname.slice("/QuietWaiter/".length);
    if (file === "missing/nested/path") {
      await route.fulfill({ status: 404, contentType: "text/html", body: notFoundPage });
      return;
    }
    const response = await route.fetch({ url: baseUrl + "/" + file + url.search });
    await route.fulfill({ response: response });
  });
  const response = await this.page.goto(baseUrl + "/QuietWaiter/missing/nested/path");
  assert.strictEqual(response.status(), 404);
});

Then("the branded not-found page is displayed", async function () {
  assert.strictEqual(await this.page.getByRole("heading", { name: "QuietWaiter" }).isVisible(), true);
  assert.strictEqual(await this.page.getByRole("heading", { name: "Page not found" }).isVisible(), true);
  assert.match(await this.page.locator("#version").textContent(), /^Version: (?:__APP_VERSION__|\d{14})$/);
  assert.strictEqual(await this.page.locator(".about-content").evaluate(function (element) {
    return getComputedStyle(element).borderRadius;
  }), "24px");
});

When("I follow the not-found page's back link", async function () {
  await this.page.getByRole("link", { name: "Back to QuietWaiter" }).click();
});

Then("I return to the QuietWaiter project home", async function () {
  assert.strictEqual(new URL(this.page.url()).pathname, "/QuietWaiter/index.html");
  await this.page.getByRole("heading", { name: "QuietWaiter" }).waitFor();
  await this.page.getByRole("button", { name: "Next phrase" }).waitFor();
});

Then("the not-found page is available from the app shell", async function () {
  const result = await this.page.evaluate(async function () {
    const response = await fetch("./404.html");
    return { status: response.status, text: await response.text() };
  });
  assert.strictEqual(result.status, 200);
  assert(result.text.includes("Page not found"));
});
