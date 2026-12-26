(function () {
  "use strict";

  const languageKey = "quietwaiter-language";
  const card = document.querySelector(".phrase-card");
  const phraseElement = document.getElementById("phrase");
  const languageSelect = document.getElementById("language");
  const nextButton = document.getElementById("next");
  const retryButton = document.getElementById("retry");
  const installButton = document.getElementById("install");
  const footerStatus = document.getElementById("footer-status");
  const versionElement = document.getElementById("version");

  let phrases = [];
  let currentLanguage = "english";
  let shownIndices = new Set();
  let lastShownIndex = null;
  let deferredInstallPrompt = null;

  function randomIndex(indices) {
    return indices[Math.floor(Math.random() * indices.length)];
  }

  function setLoading() {
    card.classList.remove("is-error");
    card.setAttribute("aria-busy", "true");
    phraseElement.textContent = "Loading phrases...";
    retryButton.hidden = true;
    languageSelect.disabled = true;
    nextButton.disabled = true;
  }

  function setError() {
    card.classList.add("is-error");
    card.setAttribute("aria-busy", "false");
    phraseElement.textContent = "Offline: phrases could not be loaded.";
    retryButton.hidden = false;
    languageSelect.disabled = true;
    nextButton.disabled = true;
  }

  function setAvailable() {
    card.classList.remove("is-error");
    card.setAttribute("aria-busy", "false");
    retryButton.hidden = true;
    languageSelect.disabled = false;
    nextButton.disabled = false;
  }

  function startNewCycle(excludeIndex) {
    const available = phrases
      .map(function (_, index) { return index; })
      .filter(function (index) { return index !== excludeIndex; });
    const pool = available.length ? available : phrases.map(function (_, index) { return index; });
    shownIndices = new Set();
    return randomIndex(pool);
  }

  function showPhrase(index) {
    if (!phrases[index]) return;
    lastShownIndex = index;
    shownIndices.add(index);
    const translation = document.createElement("span");
    translation.lang = currentLanguage === "romanian" ? "ro" : "en";
    translation.textContent = phrases[index][currentLanguage];
    phraseElement.replaceChildren(translation);
  }

  function showInitialPhrase() {
    shownIndices = new Set();
    const index = randomIndex(phrases.map(function (_, phraseIndex) { return phraseIndex; }));
    showPhrase(index);
  }

  function showNextPhrase() {
    const available = phrases
      .map(function (_, index) { return index; })
      .filter(function (index) { return !shownIndices.has(index); });

    if (available.length === 0) {
      showPhrase(startNewCycle(lastShownIndex));
      return;
    }

    showPhrase(randomIndex(available));
  }

  async function loadPhrases() {
    setLoading();
    try {
      const response = await fetch("data/quiet-dining-phrases.json", { cache: "no-store" });
      if (!response.ok) throw new Error("Phrase file unavailable");
      const data = await response.json();
      if (!Array.isArray(data) || data.length === 0) throw new Error("Phrase file is empty");

      const supportedLanguage = currentLanguage;
      if (!data.every(function (item) { return typeof item[supportedLanguage] === "string"; })) {
        throw new Error("Phrase file is missing translated text");
      }

      phrases = data;
      setAvailable();
      showInitialPhrase();
    } catch (error) {
      phrases = [];
      setError();
    }
  }

  languageSelect.addEventListener("change", function () {
    if (!phrases.length) return;
    currentLanguage = languageSelect.value;
    try {
      localStorage.setItem(languageKey, currentLanguage);
    } catch (error) {
      // Continue changing the language when it cannot be saved.
    }

    const previousIndex = lastShownIndex;
    const index = startNewCycle(previousIndex);
    showPhrase(index);
  });

  nextButton.addEventListener("click", showNextPhrase);
  retryButton.addEventListener("click", loadPhrases);

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferredInstallPrompt = event;
    if (!isInstalled()) installButton.hidden = false;
  });

  installButton.addEventListener("click", async function () {
    if (!deferredInstallPrompt) return;
    await deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    installButton.hidden = true;
  });

  window.addEventListener("appinstalled", markInstalled);

  function isInstalled() {
    return window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
  }

  function markInstalled() {
    installButton.hidden = true;
    footerStatus.textContent = "Installed offline";
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {});

    let reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    });
  }

  let savedLanguage = null;
  try {
    savedLanguage = localStorage.getItem(languageKey);
  } catch (error) {
    // Use English when browser storage is unavailable.
  }
  currentLanguage = savedLanguage === "romanian" ? "romanian" : "english";
  languageSelect.value = currentLanguage;

  if (isInstalled()) markInstalled();

  if (versionElement.textContent.includes("__APP_VERSION__")) {
    const now = new Date();
    const localVersion = [
      now.getUTCFullYear(),
      String(now.getUTCMonth() + 1).padStart(2, "0"),
      String(now.getUTCDate()).padStart(2, "0"),
      String(now.getUTCHours()).padStart(2, "0"),
      String(now.getUTCMinutes()).padStart(2, "0"),
      String(now.getUTCSeconds()).padStart(2, "0")
    ].join("");
    versionElement.textContent = "Version: " + localVersion;
  }

  loadPhrases();
})();
