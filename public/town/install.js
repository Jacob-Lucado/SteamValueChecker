// Puts Hometown on your desktop or home screen. The browser offers this once, early on, so it's caught here and kept until somebody presses the button.
import { $, icon } from "./kit.js";
let offer = null; const told = new Set(), tell = () => { for (const f of told) f(); };
addEventListener("beforeinstallprompt", e => { e.preventDefault(); offer = e; tell(); }); addEventListener("appinstalled", () => { offer = null; tell(); });
/** Already running as an app of its own. */
const inApp = () => navigator.standalone === true || matchMedia("(display-mode: standalone), (display-mode: fullscreen) and (not (display-mode: browser))").matches && !document.fullscreenElement;
/** How it's done where there's no button for it. */
function how() {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1), mac = /Mac/.test(ua) && !ios, safari = /Safari/.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|Edg/.test(ua);
  if (ios) return ["Tap the Share button in your browser.", "Pick Add to Home Screen, then Add.", "Open Hometown from your home screen."]; if (mac && safari) return ["Open the File menu at the top of the screen.", "Pick Add to Dock, then Add."]; if (/Firefox|FxiOS/.test(ua)) return /Android/.test(ua) ? ["Open the browser's menu.", "Pick Add to Home screen."] : ["Firefox can't install apps on a computer.", "Open this page in Chrome or Edge and press the button there."];
  return /Android/.test(ua) ? ["Open the browser's menu.", "Pick Install app or Add to Home screen."] : ["Look for the install icon at the right end of the address bar.", "Or open the browser's menu and pick Install Hometown.", "If it's not there, it's probably installed already. Look for Hometown among your apps."];
}
export function installButton() {
  const btn = $("button", { type: "button", onclick: async () => { if (offer) { const o = offer; offer = null; o.prompt(); const r = await o.userChoice.catch(() => null); if (r?.outcome !== "accepted") offer = null; return; } card(); } }, icon("down", 19), $("span", { text: "Install as an app" })), see = () => { btn.hidden = inApp(); }; told.add(see); see(); return btn;
}
function card() {
  document.querySelector(".instc")?.remove(); const shut = () => { d.close(); d.remove(); }, d = $("dialog", { class: "instc", "aria-label": "Install Hometown", onclick: e => { if (e.target === d) shut(); } }, $("img", { src: "/hometown-192.png", alt: "", width: "84", height: "84" }), $("h2", { text: "Install Hometown" }), $("ol", {}, how().map(t => $("li", { text: t }))), $("button", { type: "button", onclick: shut, text: "Got it" })); document.body.append(d); d.addEventListener("close", () => d.remove()); d.showModal();
}
