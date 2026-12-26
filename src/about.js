(function () {
  "use strict";

  const emailLink = document.getElementById("email-link");
  const versionElement = document.getElementById("version");
  const footerStatus = document.getElementById("footer-status");

  function displayLocalVersion() {
    if (!versionElement.textContent.includes("__APP_VERSION__")) return;

    const now = new Date();
    const version = [
      now.getUTCFullYear(),
      String(now.getUTCMonth() + 1).padStart(2, "0"),
      String(now.getUTCDate()).padStart(2, "0"),
      String(now.getUTCHours()).padStart(2, "0"),
      String(now.getUTCMinutes()).padStart(2, "0"),
      String(now.getUTCSeconds()).padStart(2, "0")
    ].join("");
    versionElement.textContent = "Version: " + version;
  }

  const emailParts = ["ignatandrei", "yahoo", "com"];
  const emailAddress = emailParts[0] + "@" + emailParts[1] + "." + emailParts[2];
  emailLink.textContent = emailAddress;
  emailLink.href = "mailto:" + emailAddress;
  emailLink.hidden = false;

  displayLocalVersion();

  if (window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true) {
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
})();
