# QuietWaiter

QuietWaiter shows short phrases for restaurant staff.
Use the phrases to set a quiet dining preference.
The app does not collect personal data.

Open the app: https://ignatandrei.github.io/QuietWaiter/

## Screenshots

### Desktop - English

![QuietWaiter on a desktop computer in English](docs/screenshots/desktop-en.png)

### Desktop - Romanian

![QuietWaiter on a desktop computer in Romanian](docs/screenshots/desktop-ro.png)

### Mobile - English

![QuietWaiter on a mobile device in English](docs/screenshots/mobile-en.png)

## Use the app

1. Open the app.
2. Select English or Romanian.
3. Select **Next phrase** to show another phrase.

The app does not show the same phrase again until it shows all phrases in the selected language.

## Work offline

QuietWaiter works as a progressive web app.
The browser can save the app and its phrase data for offline use.
Install support depends on the browser and device.

To install:

1. Open the app in a supported browser.
2. Select **Install offline** when the browser shows the button.
3. Open QuietWaiter from the home screen or app menu.

## Development

The app uses HTML, CSS, and JavaScript.
The source files are in the `src` folder.

## Run the tests

Install the test dependencies and Playwright Chromium browser:

```powershell
npm install
npx playwright install chromium
```

Run the end-to-end BDD tests:

```powershell
npm run test:e2e
```

Generate the human-readable BDD report after a test run:

```powershell
npm run test:e2e:report
```

The JSON report is written to `src/tests/results/cucumber.json`.
The HTML report is written to `src/tests/results/cucumber.html`.

