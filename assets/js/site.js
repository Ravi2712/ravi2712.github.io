// Runs on every page: theme button, external links, and the puppet easter egg.
(function () {
  var root = document.documentElement;

  // Theme: follows the system until the visitor picks one.
  var toggle = document.querySelector(".theme-toggle");
  var systemDark = matchMedia("(prefers-color-scheme: dark)");
  function isDark() {
    return root.dataset.theme ? root.dataset.theme === "dark" : systemDark.matches;
  }
  function announceTheme() {
    toggle.setAttribute("aria-pressed", String(isDark()));
    window.dispatchEvent(new Event("themechange"));
  }
  toggle.addEventListener("click", function () {
    root.dataset.theme = isDark() ? "light" : "dark";
    try { localStorage.setItem("theme", root.dataset.theme); } catch (e) { /* private mode: choice lasts for this page */ }
    announceTheme();
  });
  systemDark.addEventListener("change", announceTheme);
  toggle.setAttribute("aria-pressed", String(isDark()));

  // Links that leave this site open in a new tab. Theme links can be absolute, so list every own host.
  var ownHosts = [location.hostname, "mrjaypatel.com", "localhost", "127.0.0.1"];
  document.querySelectorAll("a[href]").forEach(function (a) {
    if (/^https?:/.test(a.protocol) && ownHosts.indexOf(a.hostname) === -1) {
      a.target = "_blank";
      a.rel = "noopener";
    }
  });

  // Puppet mode: type "puppet", or click the puppet drawing or the word in the footer.
  var toast;
  function setPuppet(on) {
    root.classList.toggle("is-puppet", on);
    if (toast) { toast.remove(); toast = null; }
    if (!on) return;
    toast = document.createElement("div");
    toast.className = "puppet-toast";
    toast.setAttribute("role", "status");
    toast.innerHTML = '<span>Puppet mode. This page is now aligned with gravity.</span><button type="button">Cut the strings</button>';
    toast.querySelector("button").addEventListener("click", function () { setPuppet(false); });
    document.body.appendChild(toast);
  }
  document.querySelectorAll("[data-puppet]").forEach(function (b) {
    b.addEventListener("click", function () { setPuppet(!root.classList.contains("is-puppet")); });
  });
  var typed = "";
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") return setPuppet(false);
    if (e.key.length !== 1 || e.metaKey || e.ctrlKey || e.altKey) return;
    typed = (typed + e.key.toLowerCase()).slice(-6);
    if (typed === "puppet") setPuppet(true);
  });

  console.log(
    "%cHi, fellow source reader.%c\nNo model runs on this site, only hand-steered arrows.\nTry typing: puppet",
    "font: 700 18px sans-serif", "font: 14px sans-serif"
  );
})();
