(function () {
  "use strict";

  const emailLink = document.getElementById("email-link");
  const versionElement = document.getElementById("version");
  const footerStatus = document.getElementById("footer-status");

  const emailParts = ["ignatandrei", "yahoo", "com"];
  const emailAddress = emailParts[0] + "@" + emailParts[1] + "." + emailParts[2];
  emailLink.textContent = emailAddress;
  emailLink.href = "mailto:" + emailAddress;
  emailLink.hidden = false;

  if (window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true) {
    footerStatus.textContent = "Installed offline";
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
})();
