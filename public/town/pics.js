// A picture that doesn't come the first time gets asked for again: a bad connection or a restart shouldn't leave holes in the game.
const WAIT = [1200, 3500, 9000, 25_000];
/** Watches every picture on the page. Ones that never come are hidden, so there's no broken frame. */
export function keepPictures(doc = document) {
  doc.addEventListener("error", e => {
    const n = e.target; if (n?.tagName !== "IMG") return; let u; try { u = new URL(n.currentSrc || n.src, location.href); } catch { return; } if (u.origin !== location.origin) return; const k = Number(n.dataset.tries ?? 0);
    if (k >= WAIT.length) { n.classList.add("nopic"); return; } n.dataset.tries = String(k + 1); setTimeout(() => { if (!n.isConnected || n.naturalWidth) return; u.searchParams.set("again", String(k + 1)); n.src = u.pathname + u.search; }, WAIT[k]);
  }, true);
  doc.addEventListener("load", e => { if (e.target?.tagName === "IMG") e.target.classList.remove("nopic"); }, true);
}
