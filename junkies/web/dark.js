// Dark is the look here. Light only shows for someone who picked it.
(() => {
  "use strict";
  const picked = () => { try { return localStorage.getItem("svc_theme"); } catch { return null; } }, dark = () => { if (picked() !== "light" && document.documentElement.getAttribute("data-theme") !== "dark") document.documentElement.setAttribute("data-theme", "dark"); };
  dark(); window.addEventListener("svc-theme", dark);
})();
