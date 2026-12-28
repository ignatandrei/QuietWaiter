# ADR 002: Offline access and updates

## Status

Accepted

## Context

QuietWaiter must work when the user has no network connection.
The app must also receive new app files and phrase data after deployment.
The selected language must remain unchanged across updates and user-triggered refreshes.

## Decision

Use a cache-first strategy for the app shell and phrase JSON.
Activate downloaded service worker updates immediately.
Store the selected language in local storage.
Download PWA app-shell updates without automatically reloading the app.
Do not reload from a service-worker `controllerchange` event.
When deployment metadata reports a newer or different app version, show a persistent
`Update available - refresh` link in the footer.
Reload once only when the user selects that refresh link.
Exclude `src/deployment.json` from the PWA app-shell cache.

## Consequences

The app can load its cached files when the user has no network connection.
Downloaded updates become available without interrupting the current page.
Local storage preserves the selected language across a user-triggered refresh.
The user chooses when to reload for a new deployment.
