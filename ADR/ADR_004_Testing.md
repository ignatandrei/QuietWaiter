# ADR 004: Testing core behavior

## Status

Accepted

## Context

QuietWaiter needs automated tests for its main functionality without testing the GUI.
The app is dependency-free and runs directly in the browser.

## Decision

Use the Node.js built-in test runner and assertions.
Run the app and service worker scripts with controlled browser API substitutes.
Test phrase selection, language persistence, data loading and offline caching.
Run the tests on pushes and pull requests.

## Consequences

Tests need Node.js 20 or later but no packages or build step.
The substitutes test application logic, not browser rendering or real browser integration.
