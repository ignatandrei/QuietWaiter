Create QuietWaiter as a simple, dependency-free, mobile-first web frontend and PWA. Do not create a backend.

## Data

- Load phrases from `src/data/quiet-dining-phrases.json`.
- Each phrase must support display in English and Romanian.
- Use future-ready language handling because more languages may be added later.
- Timing metadata remains data-only. Tags are display and filter metadata derived dynamically from `src/data/quiet-dining-phrases.json`.

## Phrase behavior

- Show one phrase by default.
- Select a random English phrase on the initial page load.
- Add a prominent "Next phrase" control.
- Cycle through phrases without repeating a phrase until all phrases for the selected language have been shown.
- Reset the repeat-free cycle when the language changes.
- Add a compact language dropdown.
- English is the initial language.
- Remember the selected language in local storage across visits.
- Show a compact `Tags` button above the phrase card, with the number of selected tags.
- Open a menu with accessible tag toggles, a `Search tags` field, and a `Clear` control.
- Filter the tag list as the user types, without changing the selected tags. Reset the search when the menu reopens.
- Make the tag list scrollable and usable on mobile devices, including when there are 50 or more tags.
- Close the menu when the user selects all available tags, selects `Clear`, presses Escape, selects the `Tags` button again, or clicks or taps outside the menu.
- `Clear` removes all tag selections and restores the full phrase pool.
- Expose the menu's expanded state, selected count, and each tag's selected state to assistive technology. Return focus to the `Tags` button when closing the menu with Escape or while focus is inside the menu.
- Derive all available tags from the loaded phrase JSON instead of hard-coding the tag vocabulary.
- Each phrase may have 2 to 4 tags. A 0-selection state means the full phrase pool.
- Multiple selected tags use union semantics: include a phrase when it has any selected tag.
- Remember selected tags in local storage across visits and reloads.
- Reset the repeat-free cycle when tags or language change.
- Show a random phrase from the newly filtered pool immediately after a tag or language change.
- A new filtered cycle must not begin with the phrase shown immediately before the reset when alternatives exist.
- If no phrase matches the selected tags and language, show `No phrases match these tags.` and disable Next phrase.
- Keep tag, language, and Next phrase controls disabled during phrase loading or data failure.

## Interface

- Keep the design calm, light, and high-contrast.
- Use a soft neutral background and avoid dark mode.
- Make the phrase the primary visual focus in a prominent, vertically centered card.
- Keep the header small and use "QuietWaiter".
- Use large touch targets.
- Support keyboard navigation and visible focus.
- Show only the install and version UI when appropriate.
- Show a clear loading or offline error if the JSON file cannot load.
- Disable phrase and language controls while phrase data is unavailable.
- In `index.html` and `about.html`, add a calm, consistent `<noscript>` fallback that explains that JavaScript is required for phrase selection and About-page links.
- Keep JavaScript-disabled fallbacks usable and do not expose the email address as plain HTML.

## PWA and installation

- Include a web manifest, app icons, and a service worker.
- Include install-ready 192x192 and 512x512 PNG icons and an Apple touch icon.
- Include a maskable icon variant and reference the correct icon files in the manifest and HTML head metadata.
- Cache the app shell and `src/data/quiet-dining-phrases.json` for offline use.
- Use a simple quiet-speech-bubble or plate-style icon matching the calm light theme.
- Show an "Install offline" button only when the browser exposes PWA installation support.
- After successful installation, hide the install button and show "Installed offline".
- Download and activate PWA app-shell updates, but do not reload the app automatically.
- When deployment metadata reports a newer or different app version, show a small footer link labeled "Update available - refresh".
- Keep the selected language in local storage across a user-triggered refresh.
- Add `src/404.html` in the existing calm visual style with a clear "Back to QuietWaiter" link and consistent header, footer, and version layout.
- Include `404.html` in the PWA app-shell cache.

## Version and deployment

- Generate the PWA version at deployment time from the UTC deployment timestamp.
- Use the `yyyyMMddHHmmss` format.
- Display the version in the footer as `Version: yyyyMMddHHmmss`.
- Use the same version value in the visible UI and PWA cache name.
- Generate `src/deployment.json` during deployment with exactly these fields:
  - `name`: `QuietWaiter`
  - `version`: the same 14-digit UTC deployment version
  - `branch`: `github.ref_name`
  - `deployedAtUTC`: an ISO 8601 UTC timestamp that ends with `Z`
- Require `branch` to be `main`. Do not generate or deploy metadata for another branch.
- Do not include `src/deployment.json` in the PWA app-shell cache.
- Fetch `deployment.json` on every page launch with `cache: "no-store"`.
- Check `deployment.json` again after 24 elapsed hours while the app remains open.
- Use elapsed wall-clock time for the 24-hour check. Do not require an immediate check when the page becomes visible; check only if 24 hours have elapsed.
- If a launch or scheduled check fails, keep the existing version fallback and perform no immediate retry. Retry at the next 24-hour check.
- Validate `name`, `version`, `branch`, and `deployedAtUTC`. Ignore invalid metadata.
- `name` must be `QuietWaiter`.
- `version` must contain exactly 14 UTC digits in `yyyyMMddHHmmss` format.
- `branch` must be `main`.
- `deployedAtUTC` must be a valid ISO 8601 UTC timestamp ending with `Z`.
- Replace the visible footer version with the validated deployed version.
- Keep the existing version fallback visible if `deployment.json` cannot load or is invalid.
- Apply deployment metadata and footer behavior to `index.html`, `about.html`, and `404.html`.
- If the validated remote version differs from the running app version, show `Update available - refresh` as a clickable footer link.
- Keep the mismatch notice visible until the page reloads. Do not auto-hide or allow dismissal.
- The refresh link must reload the page once. Do not automatically reload from a service-worker `controllerchange` event.
- Add a GitHub Actions YAML workflow that deploys the app to GitHub Pages.
- Deploy automatically from pushes to the `main` branch.
- Add `src/robots.txt` with the production canonical host.
- Add `src/sitemap.xml` containing the main and About pages.
- Deploy both crawler discovery files with GitHub Pages and verify their URLs locally and in deployment.

## Testing

- Test the app's main functionality rather than visual appearance.
- Use Playwright and Cucumber.js for browser-based behavior specifications.
- Run desktop and mobile browser coverage and retain readable BDD reports and browser failure artifacts.
- Test tag union selection, no-selection behavior, tag persistence, tag/language filtering, cycle reset, and empty-pool behavior.
- Test opening and closing the tag menu, searching tags, clearing selections, the selected count, and automatic closing after selecting every tag.
- Test menu dismissal with Escape and an outside click or tap, keyboard focus, and mobile use with a scrollable large tag list.
- After selecting a phrase, wait for the displayed phrase text to change before recording it or continuing; a completed click does not guarantee that the app has rendered the new phrase.
- Block service workers in scenarios that do not test PWA behavior. Allow them only in scenarios that explicitly verify offline behavior or service worker updates, to prevent unexpected controller-takeover reloads.
- Test deployment metadata on page launch and on the 24-hour elapsed check.
- Test valid metadata updates across `index.html`, `about.html`, and `404.html`.
- Test mismatch notices and the user-triggered refresh link.
- Test metadata fetch failures, invalid metadata, and retry behavior at the next 24-hour check.
- Test that `deployment.json` is not included in the PWA app-shell cache.

## Search and social sharing

- Add canonical URLs to the main and About pages.
- Add Open Graph title, description, URL, type, and image metadata to both pages.
- Add Twitter Card metadata to both pages.
- Include a 1200x630 sharing image at `src/icons/share-image.png`.
- Include the sharing image in the PWA app-shell cache.
- Verify canonical and social metadata on both deployed pages.

## Confirmed implementation decisions

- Choose the next phrase randomly from the phrases not yet shown in the selected language.
- On a language change, reset the repeat-free cycle and show a random phrase in the new language.
- A new cycle must not begin with the phrase shown last in the previous cycle.
- Use native dropdown labels: `English` and `Română`. Keep the rest of the interface in English.
- While phrase JSON is loading, show `Loading phrases...` in the card and disable the language and phrase controls.
- If phrase JSON cannot load, show an offline-style error and a `Retry` control.
- Place `Install offline` below the phrase card. After installation, replace it with `Installed offline` in the footer.
- Download PWA updates without an automatic reload. Preserve the selected language in local storage.
- Fetch deployment metadata on launch and at 24-hour elapsed intervals. Show a footer mismatch notice instead of an automatic reload.
- Generate the deployment UTC timestamp once, in `yyyyMMddHHmmss` format. Inject it into both the visible UI and PWA cache name.
- Use a cache-first strategy for the app shell and phrase JSON. PWA updates provide newly deployed data.
- Use a soft light plate icon with a quiet speech bubble as the primary mark.

## About page

- Add a separate `about.html` page.
- Link to the About page from the footer of the main app.
- Use “Back to QuietWaiter” as a clear link at the top of the About page.
- Use the existing calm light visual style, header, footer, version layout, and mobile-first card treatment.
- Describe QuietWaiter briefly and state that it has no backend or tracking.
- Add a link labeled `Download phrase data` that downloads `src/data/quiet-dining-phrases.json` as `quiet-dining-phrases.json`.
- Add a link labeled `Add an issue` that opens `https://github.com/ignatandrei/QuietWaiter/issues/new` in a new browser tab.
- Display `ignatandrei@yahoo.com` as a mail link assembled and rendered in JavaScript. Do not write the address as plain text in HTML.
- Include `about.html` and its required assets in the PWA app-shell cache.
