# ADR 001: Frontend language

## Status

Accepted

## Context

QuietWaiter is a dependency-free, mobile-first web app and PWA.
It has one main screen and loads phrase data from a JSON file.
It needs browser features such as local storage, offline caching, and installation.

## Decision

Build the app with plain HTML, CSS, and JavaScript.
Do not add a frontend framework.

## Alternatives

- **React:** It adds framework code that this app does not need.
- **Angular:** It adds more structure and tooling than this app needs.
- **Astro:** It can build static pages, but this app does not need its build tools.
- **Docusaurus:** It targets documentation sites, not this app.

## Consequences

The app has no framework dependency.
The browser provides the APIs that the app needs.
The project has less setup and fewer build tools.
