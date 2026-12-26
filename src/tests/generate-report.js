"use strict";

const fs = require("fs");
const path = require("path");

const resultsDirectory = path.resolve(__dirname, "results");
const jsonFile = path.join(resultsDirectory, "cucumber.json");
const htmlFile = path.join(resultsDirectory, "cucumber.html");

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

if (!fs.existsSync(jsonFile)) {
  console.error("Cucumber JSON report was not generated: " + jsonFile);
  process.exitCode = 1;
} else {
  const reports = JSON.parse(fs.readFileSync(jsonFile, "utf8"));
  let passed = 0;
  let failed = 0;
  let skipped = 0;

  const features = reports.map(function (feature) {
    const scenarios = (feature.elements || []).map(function (scenario) {
      const statuses = (scenario.steps || []).map(function (step) {
        const status = step.result ? step.result.status : "skipped";
        if (status === "passed") passed += 1;
        else if (status === "failed") failed += 1;
        else skipped += 1;
        return '<li class="' + status + '">' +
          '<strong>' + escapeHtml(step.keyword + " " + step.name) + '</strong> ' +
          '<span>' + escapeHtml(status) + '</span></li>';
      }).join("");

      const stepStatuses = (scenario.steps || []).map(function (step) {
        return step.result ? step.result.status : "skipped";
      });
      const scenarioStatus = stepStatuses.some(function (status) {
        return status !== "passed" && status !== "skipped";
      }) ? "failed" : stepStatuses.length > 0 && stepStatuses.every(function (status) {
        return status === "passed";
      }) ? "passed" : "skipped";

      return '<section class="scenario ' + scenarioStatus + '">' +
        '<h3>' + escapeHtml(scenario.name) + ' <span>' + scenarioStatus + '</span></h3>' +
        '<ol>' + statuses + '</ol></section>';
    }).join("");

    return '<section class="feature"><h2>' + escapeHtml(feature.name) + '</h2>' + scenarios + '</section>';
  }).join("");

  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>QuietWaiter BDD test report</title>' +
    '<style>body{font-family:system-ui,sans-serif;max-width:900px;margin:2rem auto;padding:0 1rem;color:#20231f;background:#f7f5ef}' +
    'section.feature{margin:2rem 0;padding:1rem;border:1px solid #ddd;background:#fff}' +
    '.scenario{margin:1rem 0;padding:.75rem;border-left:.35rem solid #6a7b61}.scenario.failed{border-left-color:#a33}' +
    '.scenario h3 span,.passed{color:#315b2b}.failed span,.failed{color:#9b2c2c}.skipped{color:#766}' +
    'ol{padding-left:1.5rem}li{margin:.35rem 0}li span{float:right}</style></head><body>' +
    '<h1>QuietWaiter BDD test report</h1>' +
    '<p>Passed steps: ' + passed + ' | Failed steps: ' + failed + ' | Skipped steps: ' + skipped + '</p>' +
    features + '</body></html>';

  fs.writeFileSync(htmlFile, html);
  console.log("BDD HTML report: " + htmlFile);
}
