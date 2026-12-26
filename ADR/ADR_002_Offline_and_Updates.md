# ADR 002: Offline access and updates

## Status

Accepted

## Context

QuietWaiter must work when the user has no network connection.
The app must also receive new app files and phrase data after deployment.
The selected language must remain unchanged after an update reloads the app.

## Decision

Use a cache-first strategy for the app shell and phrase JSON.
Activate downloaded service worker updates immediately.
Reload the app once after an update.
Store the selected language in local storage.

## Consequences

The app can load its cached files when the user has no network connection.
An update reloads the app so it can use the new files.
Local storage preserves the selected language across the reload.
