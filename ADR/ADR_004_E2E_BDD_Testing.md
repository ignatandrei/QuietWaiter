# ADR 004: End-to-end testing and BDD reports

## Status

Accepted

## Context

QuietWaiter is a dependency-free browser application and PWA.
It has behavior that should be verified in a real browser, including phrase selection,
language changes, repeat-free cycling, local storage, offline loading, installation UI,
and service worker updates.

The test suite needs readable scenarios and durable test results.
The runtime application must not gain framework or test-runner dependencies.

## Decision

Use Playwright for browser-based end-to-end tests.
Use Cucumber.js with Gherkin feature files for behavior-driven test specifications.

- Store feature files under `src/tests/features/`.
- Implement Gherkin steps with Playwright in `src/tests/steps/`.
- Run desktop and mobile browser coverage from a single Playwright configuration.
- Test the app through its public UI rather than implementation details.
- Generate and retain Cucumber JSON and HTML reports.
- Run the E2E suite in GitHub Actions and upload the reports and Playwright traces
  as workflow artifacts.
- Test offline behavior and PWA update behavior with real browser contexts and
  service workers.
- Keep Playwright, Cucumber.js, browsers, and report formatters as development-only
  dependencies.

The BDD feature files are the human-readable specification.
The generated Cucumber HTML report is the human-readable test result.
The generated JSON report is the machine-readable test result.

## Alternatives

- **Playwright test files without Gherkin:** They provide strong browser automation
  and reporting, but do not express behavior in a domain-oriented BDD format.
- **Cypress:** It is suitable for browser testing, but it is unnecessary when
  Playwright provides required Chromium, Firefox, and WebKit coverage.
- **Runtime test dependencies:** Adding testing packages to the app would violate
  the dependency-free runtime decision in ADR 001.
- **Testing only after deployment:** This would delay feedback and prevent reliable
  testing of failures in a local or pull-request environment.

## Consequences

The repository gains development-only testing dependencies and browser binaries.
Scenarios remain understandable to developers and other stakeholders.
Cucumber reports provide recorded pass/fail results for each scenario and step.
The Playwright traces and screenshots help diagnose browser failures.
Test execution can run independently of the static app deployment.
