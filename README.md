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

## Run the site locally

The site is static. Use any of the following tools to serve the `src` folder.
Then open `http://127.0.0.1:4173`.

<details>
<summary>Python</summary>

Python includes a static file server:

```powershell
python -m http.server 4173 --directory src
```

</details>

<details>
<summary>.NET</summary>

Install `dotnet-serve` once, then serve the `src` folder:

```powershell
dotnet tool install --global dotnet-serve
dotnet serve --directory src --port 4173
```

</details>

<details>
<summary>npm</summary>

Use the repository's npm start script:

```powershell
cd src
npm install
npm start
```

To use a port other than `4173`, set `PORT`:

```powershell
$env:PORT=4174
cd src
npm start
```

</details>

<details>
<summary>Java</summary>

Use the JDK static web server (JDK 18 or later):

```powershell
jwebserver -d src -p 4173 -b 127.0.0.1
```

</details>

Stop a running server with `Ctrl+C`.

## Run the tests

Install the test dependencies and Playwright Chromium browser:

```powershell
cd src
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

