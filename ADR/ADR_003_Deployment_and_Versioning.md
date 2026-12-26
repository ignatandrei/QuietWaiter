# ADR 003: Deployment and versioning

## Status

Accepted

## Context

QuietWaiter must deploy to GitHub Pages.
Each deployment needs one version value for the app and its PWA cache.

## Decision

Use a GitHub Actions workflow to deploy the app to GitHub Pages.
Run the workflow after each push to the `main` branch.
Generate one UTC deployment timestamp in `yyyyMMddHHmmss` format.
Use that timestamp in the visible version and the PWA cache name.

## Consequences

Each deployment has a timestamp-based version.
The visible version and PWA cache use the same value.
The cache name changes when the deployment timestamp changes.
