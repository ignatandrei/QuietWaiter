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
  const usesServiceWorker = scenario.pickle.steps.some(function (step) {
    return step.text === "the service worker is ready";
  });
  this.context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    // Service worker controller takeover reloads the app during non-PWA scenarios.
    // Allow workers only for scenarios that explicitly verify offline behavior.
    serviceWorkers: usesServiceWorker ? "allow" : "block"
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

async function openTagMenu(page) {
  const summary = page.locator("#tag-summary");
  if (await summary.getAttribute("aria-expanded") !== "true") {
    await summary.click();
  }
  await page.locator("#tag-panel").waitFor({ state: "visible" });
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
  // Wait for the phrase to change after each click: Playwright click completion
  // does not guarantee that the application's random selection has rendered.
  this.initialEnglish = await displayedText(this.page);
  this.seenEnglish.add(this.initialEnglish);
  for (let index = 0; index < count; index += 1) {
    const previousText = await displayedText(this.page);
    await this.page.getByRole("button", { name: "Next phrase" }).click();
    await this.page.waitForFunction(function (previous) {
      const phrase = document.getElementById("phrase");
      return phrase && phrase.textContent.trim() !== previous;
    }, previousText);
    this.seenEnglish.add(await displayedText(this.page));
  }
});

When("I select Next phrase once", async function () {
  this.previousPhrase = await displayedText(this.page);
  await this.page.getByRole("button", { name: "Next phrase" }).click();
  await this.page.waitForFunction(function (previous) {
    const phrase = document.getElementById("phrase");
    return phrase && phrase.textContent.trim() !== previous;
  }, this.previousPhrase);
});

When("I select Next phrase", async function () {
  const previousText = await displayedText(this.page);
  await this.page.getByRole("button", { name: "Next phrase" }).click();
  await this.page.waitForFunction(function (previous) {
    const phrase = document.getElementById("phrase");
    return phrase && phrase.textContent.trim() !== previous;
  }, previousText);
});

When("I select Romanian", async function () {
  await this.page.getByLabel("Language").selectOption("romanian");
});

When("I select the direct tag", async function () {
  await openTagMenu(this.page);
  const previousText = await displayedText(this.page);
  await this.page.getByRole("button", { name: "direct", exact: true }).click();
  await this.page.waitForFunction(function (previous) {
    return document.getElementById("phrase").textContent.trim() !== previous;
  }, previousText);
});

When("I select the formal tag", async function () {
  await openTagMenu(this.page);
  const previousText = await displayedText(this.page);
  await this.page.getByRole("button", { name: "formal", exact: true }).click();
  await this.page.waitForFunction(function (previous) {
    return document.getElementById("phrase").textContent.trim() !== previous;
  }, previousText);
});

When("I remove the direct tag", async function () {
  await openTagMenu(this.page);
  const previousText = await displayedText(this.page);
  await this.page.getByRole("button", { name: "direct", exact: true }).click();
  await this.page.waitForFunction(function (previous) {
    return document.getElementById("phrase").textContent.trim() !== previous;
  }, previousText);
});

When("I reload the app", async function () {
  await this.page.reload({ waitUntil: "domcontentloaded" });
  await waitForAvailable(this.page);
});

When("I open the tag menu", async function () {
  await openTagMenu(this.page);
});

When("I search for formal tags", async function () {
  await this.page.getByRole("searchbox", { name: "Search tags" }).fill("formal");
});

Then("only matching formal tags are shown", async function () {
  const visibleLabels = await this.page.locator(".tag-option:visible .tag-option-label").allTextContents();
  assert(visibleLabels.length > 0, "No formal tag search results");
  assert(visibleLabels.every(function (label) {
    return label.toLowerCase().includes("formal");
  }), "Tag search returned a non-matching tag");
});

Then("the total phrase count is displayed", async function () {
  assert.strictEqual(
    await this.page.locator("#phrase-total").textContent(),
    phrases.length + (phrases.length === 1 ? " phrase" : " phrases")
  );
});

Then("every tag displays its phrase count", async function () {
  await openTagMenu(this.page);
  const options = this.page.locator(".tag-option");
  const count = await options.count();
  for (let index = 0; index < count; index += 1) {
    const option = options.nth(index);
    const tag = (await option.locator(".tag-option-label").textContent()).trim();
    const expected = phrases.filter(function (phrase) {
      return Array.isArray(phrase.tags) && phrase.tags.includes(tag);
    }).length;
    assert.strictEqual(
      (await option.locator(".tag-option-count").textContent()).trim(),
      String(expected),
      "Incorrect phrase count for tag: " + tag
    );
  }
});

When("I clear tag selection", async function () {
  await this.page.getByRole("button", { name: "Clear", exact: true }).click();
});

Then("the tag menu is closed", async function () {
  await this.page.locator("#tag-panel").waitFor({ state: "hidden" });
  assert.strictEqual(await this.page.locator("#tag-summary").getAttribute("aria-expanded"), "false");
});

Then("the selected tag count is {int}", async function (count) {
  assert.strictEqual(await this.page.locator("#tag-count").textContent(), String(count));
});

When("I press Escape", async function () {
  await this.page.keyboard.press("Escape");
});

When("I select outside the tag menu", async function () {
  await this.page.locator(".app-header h1").click();
});

When("I select every tag", async function () {
  const options = this.page.locator(".tag-option");
  const count = await options.count();
  for (let index = 0; index < count; index += 1) {
    const option = options.nth(index);
    if (await option.getAttribute("aria-pressed") !== "true") {
      await option.click();
    }
  }
});

Then("the selected tag count equals the available tag count", async function () {
  await openTagMenu(this.page);
  const availableCount = await this.page.locator(".tag-option").count();
  const selectedCount = await this.page.locator(".tag-option[aria-pressed='true']").count();
  assert.strictEqual(selectedCount, availableCount);
  assert.strictEqual(await this.page.locator("#tag-count").textContent(), String(availableCount));
  await this.page.locator("#tag-summary").click();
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

Then("no tag selection is a phrase requirement", async function () {
  assert.strictEqual(await this.page.getByRole("button", { name: "direct", exact: true }).getAttribute("aria-pressed"), "true");
  assert.strictEqual(await this.page.getByRole("button", { name: "formal", exact: true }).getAttribute("aria-pressed"), "true");
});

Then("the displayed phrase has the direct or formal tag", async function () {
  const text = await displayedText(this.page);
  const matches = phrases.filter(function (phrase) {
    return phrase.english === text && phrase.tags.some(function (tag) {
      return tag === "direct" || tag === "formal";
    });
  });
  assert(matches.length > 0, "Displayed phrase is outside the selected tag union");
});

Then("the direct tag is selected", async function () {
  await openTagMenu(this.page);
  assert.strictEqual(await this.page.getByRole("button", { name: "direct", exact: true }).getAttribute("aria-pressed"), "true");
});

Then("the displayed phrase has the direct tag", async function () {
  const text = await displayedText(this.page);
  const matches = phrases.filter(function (phrase) {
    return phrase.english === text && phrase.tags.includes("direct");
  });
  assert(matches.length > 0, "Displayed phrase does not contain the direct tag");
});

Then("all 30 English phrases have been displayed", async function () {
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
  await this.page.getByRole("button", { name: "Retry" }).waitFor({ state: "visible" });
  assert.strictEqual(await this.page.getByRole("button", { name: "Retry" }).isVisible(), true);
});

Then("QuietWaiter is displayed", async function () {
  await this.page.getByRole("heading", { name: "QuietWaiter" }).waitFor();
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
