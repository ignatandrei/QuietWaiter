(function () {
  "use strict";

  const versionElement = document.getElementById("version");
  const updateLink = document.getElementById("deployment-update");
  const intervalMs = 24 * 60 * 60 * 1000;
  let nextCheckAt = Date.now() + intervalMs;

  function fallbackVersion() {
    if (!versionElement || versionElement.textContent.includes("__APP_VERSION__")) return null;
    const match = versionElement.textContent.match(/(\d{14})/);
    return match ? match[1] : null;
  }

  function displayLocalFallback() {
    if (!versionElement || !versionElement.textContent.includes("__APP_VERSION__")) return;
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

  function validMetadata(metadata) {
    if (!metadata || typeof metadata !== "object") return false;
    if (metadata.name !== "QuietWaiter") return false;
    if (typeof metadata.version !== "string" || !/^\d{14}$/.test(metadata.version)) return false;
    const versionTimestamp = metadata.version.replace(
      /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/,
      "$1-$2-$3T$4:$5:$6.000Z"
    );
    const versionDate = new Date(versionTimestamp);
    if (!Number.isFinite(versionDate.getTime()) || versionDate.toISOString() !== versionTimestamp) return false;
    if (metadata.branch !== "main") return false;
    if (typeof metadata.deployedAtUTC !== "string") return false;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(metadata.deployedAtUTC)) return false;
    const timestamp = Date.parse(metadata.deployedAtUTC);
    if (!Number.isFinite(timestamp)) return false;
    const datePart = metadata.deployedAtUTC.slice(0, 10);
    return new Date(datePart + "T00:00:00Z").toISOString().slice(0, 10) === datePart;
  }

  let checkInProgress = false;

  async function checkDeployment() {
    if (checkInProgress) return;
    checkInProgress = true;
    const runningVersion = fallbackVersion();
    try {
      const response = await fetch("deployment.json", { cache: "no-store" });
      if (!response.ok) return;
      const metadata = await response.json();
      if (!validMetadata(metadata)) return;

      if (versionElement) {
        versionElement.textContent = "Version: " + metadata.version;
      }

      if (runningVersion && runningVersion !== metadata.version && updateLink) {
        updateLink.hidden = false;
      }
    } catch (error) {
      // Keep the existing fallback and retry after the elapsed interval.
    } finally {
      nextCheckAt = Date.now() + intervalMs;
      checkInProgress = false;
    }
  }

  function maybeCheck() {
    if (Date.now() >= nextCheckAt) {
      checkDeployment();
    }
  }

  displayLocalFallback();

  if (updateLink) {
    updateLink.addEventListener("click", function (event) {
      event.preventDefault();
      window.location.reload();
    });
  }

  checkDeployment();
  window.setInterval(maybeCheck, 60 * 1000);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) maybeCheck();
  });
})();
