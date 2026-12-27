# ADR 005: Deployment metadata and update notices

## Status

Accepted

## Context

QuietWaiter needs a deployment-specific way to identify the running application version.
The app already receives a UTC deployment timestamp as the PWA cache and footer version.
Users should be able to discover a new deployment without an automatic page reload.

## Decision

- Generate `src/deployment.json` for each GitHub Pages deployment.
- Use one 14-digit UTC deployment timestamp for `version`, the visible UI, and the PWA cache name.
- Set `name` to `QuietWaiter`, `branch` to `github.ref_name`, and `deployedAtUTC` to an ISO 8601 UTC timestamp ending in `Z`.
- Require the deployment branch to be `main`.
- Fetch the metadata directly on every launch and every 24 elapsed hours while the app remains open.
- Use `cache: "no-store"` and exclude `deployment.json` from the PWA app-shell cache.
- Validate all metadata fields. Ignore invalid metadata.
- Keep the existing footer version fallback after fetch failure or invalid metadata.
- Replace the footer version with valid deployed metadata.
- Show `Update available - refresh` as a persistent footer link when the remote version differs from the running app version.
- Reload only when the user selects the refresh link.
- Do not reload automatically on service-worker `controllerchange`.
- Use the same footer behavior on the main app, About page, and 404 page.

## Alternatives

- **Automatic update reload:** It could discard in-progress app interaction and conflicts with the decision to give users a visible update choice.
- **Embedding metadata in the HTML:** It would not provide a single runtime endpoint that all pages can check consistently.
- **Polling service-worker metadata:** It would depend on cache behavior and could miss the server version until PWA update activation.
- **Caching deployment metadata:** It could prevent the app from seeing a newly deployed version promptly.

## Consequences

The app can compare its running version with the deployed version without interrupting the user.
Metadata failures do not remove the existing version fallback or cause an immediate retry loop.
The user decides when to reload for a new deployment.
The GitHub Actions workflow becomes the source of one consistent deployment version and metadata file.
