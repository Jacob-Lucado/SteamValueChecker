// Starts the game, and says so when something in the browser stopped one of its files.
import("./install.js").catch(() => {}); // early, so the browser's offer to install isn't missed
import("./app.js").catch(e => {
  console.error(e); const p = document.querySelector("#app .fbox p"); if (!p) return;
  p.textContent = "Part of the game didn't load. If you use an ad blocker, let this site through and try again."; const b = document.createElement("button"); b.type = "button"; b.className = "btn"; b.textContent = "Try again"; b.addEventListener("click", () => location.reload()); p.after(b);
});
