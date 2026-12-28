(function () {
  "use strict";

  const languageKey = "quietwaiter-language";
  const tagsKey = "quietwaiter-tags";
  const card = document.querySelector(".phrase-card");
  const phraseElement = document.getElementById("phrase");
  const languageSelect = document.getElementById("language");
  const tagOptions = document.getElementById("tag-options");
  const tagSummary = document.getElementById("tag-summary");
  const tagPanel = document.getElementById("tag-panel");
  const tagSearch = document.getElementById("tag-search");
  const tagClear = document.getElementById("tag-clear");
  const tagCount = document.getElementById("tag-count");
  const phraseTotal = document.getElementById("phrase-total");
  const nextButton = document.getElementById("next");
  const retryButton = document.getElementById("retry");
  const installButton = document.getElementById("install");
  const footerStatus = document.getElementById("footer-status");
  const versionElement = document.getElementById("version");

  let phrases = [];
  let currentLanguage = "english";
  let shownIndices = new Set();
  let lastShownIndex = null;
  let selectedTags = new Set();
  let availableTags = [];
  let deferredInstallPrompt = null;

  function randomIndex(indices) {
    return indices[Math.floor(Math.random() * indices.length)];
  }

  function setLoading() {
    card.classList.remove("is-error");
    card.setAttribute("aria-busy", "true");
    phraseElement.textContent = "Loading phrases...";
    phraseTotal.textContent = "";
    retryButton.hidden = true;
    languageSelect.disabled = true;
    setTagPanelOpen(false);
    setTagControlsDisabled(true);
    nextButton.disabled = true;
  }

  function setError() {
    card.classList.add("is-error");
    card.setAttribute("aria-busy", "false");
    phraseElement.textContent = "Offline: phrases could not be loaded.";
    phraseTotal.textContent = "";
    retryButton.hidden = false;
    languageSelect.disabled = true;
    setTagPanelOpen(false);
    setTagControlsDisabled(true);
    nextButton.disabled = true;
  }

  function setAvailable() {
    card.classList.remove("is-error");
    card.setAttribute("aria-busy", "false");
    retryButton.hidden = true;
    languageSelect.disabled = false;
    setTagControlsDisabled(false);
    updateAvailableState();
  }

  function setTagControlsDisabled(disabled) {
    tagSummary.disabled = disabled;
    tagSearch.disabled = disabled;
    tagClear.disabled = disabled;
    tagOptions.querySelectorAll("button").forEach(function (button) {
      button.disabled = disabled;
    });
  }

  function setTagPanelOpen(open) {
    if (!open && tagPanel.contains(document.activeElement)) {
      tagSummary.focus();
    }
    tagPanel.hidden = !open;
    tagSummary.setAttribute("aria-expanded", open ? "true" : "false");
  }

  function updateTagCount() {
    const count = selectedTags.size;
    tagCount.textContent = String(count);
    tagCount.setAttribute(
      "aria-label",
      count === 1 ? "1 tag selected" : count + " tags selected"
    );
  }

  function getFilteredIndices() {
    return phrases
      .map(function (_, index) { return index; })
      .filter(function (index) {
        const item = phrases[index];
        if (!Array.isArray(item.tags)) return false;
        if (selectedTags.size === 0) return true;
        return item.tags.some(function (tag) { return selectedTags.has(tag); });
      });
  }

  function updateAvailableState() {
    const pool = getFilteredIndices();
    card.classList.remove("is-empty");
    if (pool.length === 0) {
      card.classList.add("is-empty");
      card.setAttribute("aria-busy", "false");
      phraseElement.textContent = "No phrases match these tags.";
      nextButton.disabled = true;
      return;
    }
    card.setAttribute("aria-busy", "false");
    nextButton.disabled = false;
  }

  function startNewCycle(excludeIndex) {
    const available = getFilteredIndices()
      .filter(function (index) { return index !== excludeIndex; });
    const pool = available.length ? available : getFilteredIndices();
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
    const pool = getFilteredIndices();
    if (pool.length === 0) {
      updateAvailableState();
      return;
    }
    showPhrase(randomIndex(pool));
  }

  function showNextPhrase() {
    const available = getFilteredIndices()
      .filter(function (index) { return !shownIndices.has(index); });

    if (getFilteredIndices().length === 0) {
      updateAvailableState();
      return;
    }

    if (available.length === 0) {
      showPhrase(startNewCycle(lastShownIndex));
      return;
    }

    showPhrase(randomIndex(available));
  }

  function saveSelectedTags() {
    try {
      localStorage.setItem(tagsKey, JSON.stringify(Array.from(selectedTags)));
    } catch (error) {
      // Continue changing tags when browser storage is unavailable.
    }
  }

  function renderTagOptions() {
    tagOptions.replaceChildren();
    availableTags.forEach(function (tag) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "tag-option";
      const tagPhraseCount = phrases.filter(function (item) {
        return Array.isArray(item.tags) && item.tags.includes(tag);
      }).length;
      button.setAttribute("aria-label", tag);
      button.setAttribute("aria-description", tagPhraseCount + (tagPhraseCount === 1 ? " phrase" : " phrases"));
      button.setAttribute("aria-pressed", selectedTags.has(tag) ? "true" : "false");
      button.disabled = false;
      const check = document.createElement("span");
      check.className = "tag-option-check";
      check.setAttribute("aria-hidden", "true");
      check.textContent = "\u2713";
      const label = document.createElement("span");
      label.className = "tag-option-label";
      label.textContent = tag;
      const count = document.createElement("span");
      count.className = "tag-option-count";
      count.setAttribute("aria-label", tagPhraseCount + (tagPhraseCount === 1 ? " phrase" : " phrases"));
      count.textContent = String(tagPhraseCount);
      button.append(check, label, count);
      button.addEventListener("click", function () {
        if (selectedTags.has(tag)) {
          selectedTags.delete(tag);
        } else {
          selectedTags.add(tag);
        }
        saveSelectedTags();
        button.setAttribute("aria-pressed", selectedTags.has(tag) ? "true" : "false");
        updateTagCount();
        if (selectedTags.size === availableTags.length) {
          setTagPanelOpen(false);
        }
        const previousIndex = lastShownIndex;
        const pool = getFilteredIndices();
        if (pool.length === 0) {
          updateAvailableState();
          return;
        }
        shownIndices = new Set();
        const index = startNewCycle(previousIndex);
        showPhrase(index);
      });
      tagOptions.appendChild(button);
    });
    updateTagCount();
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
      availableTags = Array.from(new Set(
        phrases.flatMap(function (item) {
          return Array.isArray(item.tags) ? item.tags : [];
        })
      )).sort(function (left, right) {
        return left.localeCompare(right);
      });
      phraseTotal.textContent = phrases.length + (phrases.length === 1 ? " phrase" : " phrases");
      let savedTags = [];
      try {
        savedTags = JSON.parse(localStorage.getItem(tagsKey) || "[]");
      } catch (error) {
        savedTags = [];
      }
      if (Array.isArray(savedTags)) {
        selectedTags = new Set(savedTags.filter(function (tag) {
          return availableTags.includes(tag);
        }));
      }
      renderTagOptions();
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
    const pool = getFilteredIndices();
    if (pool.length === 0) {
      updateAvailableState();
      return;
    }
    const index = startNewCycle(previousIndex);
    showPhrase(index);
  });

  tagSummary.addEventListener("click", function () {
    const open = tagPanel.hidden;
    if (open) {
      tagSearch.value = "";
      tagOptions.querySelectorAll(".tag-option").forEach(function (button) {
        button.hidden = false;
      });
    }
    setTagPanelOpen(open);
  });

  tagClear.addEventListener("click", function () {
    selectedTags.clear();
    saveSelectedTags();
    updateTagCount();
    tagOptions.querySelectorAll(".tag-option").forEach(function (button) {
      const label = button.querySelector(".tag-option-label").textContent;
      button.setAttribute("aria-pressed", selectedTags.has(label) ? "true" : "false");
    });
    const previousIndex = lastShownIndex;
    const pool = getFilteredIndices();
    if (pool.length > 0) {
      shownIndices = new Set();
      showPhrase(startNewCycle(previousIndex));
    }
    setTagPanelOpen(false);
  });

  tagSearch.addEventListener("input", function () {
    const query = tagSearch.value.trim().toLocaleLowerCase();
    tagOptions.querySelectorAll(".tag-option").forEach(function (button) {
      const label = button.querySelector(".tag-option-label").textContent;
      button.hidden = !label.toLocaleLowerCase().includes(query);
    });
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !tagPanel.hidden) {
      setTagPanelOpen(false);
      tagSummary.focus();
    }
  });

  document.addEventListener("pointerdown", function (event) {
    if (!tagPanel.hidden &&
        !tagPanel.contains(event.target) &&
        !tagSummary.contains(event.target)) {
      setTagPanelOpen(false);
    }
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

  loadPhrases();
})();
