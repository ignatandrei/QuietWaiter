"use strict";

const assert = require("assert");
const { Given, When, Then } = require("@cucumber/cucumber");

const baseUrl = "http://127.0.0.1:4173";
const canonicalUrl = "https://ignatandrei.github.io/QuietWaiter";

Given("the local site is available", async function () {
  const response = await this.page.request.get(baseUrl);
  assert.strictEqual(response.status(), 200);
});

When("I request the crawler discovery files", async function () {
  const robotsResponse = await this.page.request.get(baseUrl + "/robots.txt");
  const sitemapResponse = await this.page.request.get(baseUrl + "/sitemap.xml");
  assert.strictEqual(robotsResponse.status(), 200);
  assert.strictEqual(sitemapResponse.status(), 200);
  this.robots = await robotsResponse.text();
  this.sitemap = await sitemapResponse.text();
});

Then("robots.txt points to the sitemap", function () {
  assert(this.robots.includes("Sitemap: " + canonicalUrl + "/sitemap.xml"));
});

Then("the sitemap lists the main and About pages", function () {
  assert(this.sitemap.includes("<loc>" + canonicalUrl + "/</loc>"));
  assert(this.sitemap.includes("<loc>" + canonicalUrl + "/about.html</loc>"));
});
