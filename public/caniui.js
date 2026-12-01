// The "Can I run it?" page: a game's Steam requirements next to your PC, with a clear verdict.
// app.js hands over its helpers (ctx) and calls CanIRunUI.view(ctx).
(function (root) {
  "use strict";
  const GPUS = ["RTX 5090", "RTX 5080", "RTX 5070 Ti", "RTX 5070", "RTX 5060 Ti", "RTX 4090", "RTX 4080 Super", "RTX 4070 Ti Super", "RTX 4070 Super", "RTX 4070", "RTX 4060 Ti", "RTX 4060",
    "RTX 3090", "RTX 3080", "RTX 3070", "RTX 3060 Ti", "RTX 3060", "RTX 3050", "RTX 2080 Ti", "RTX 2080 Super", "RTX 2070 Super", "RTX 2070", "RTX 2060 Super", "RTX 2060",
    "GTX 1660 Super", "GTX 1660 Ti", "GTX 1660", "GTX 1650", "GTX 1080 Ti", "GTX 1080", "GTX 1070", "GTX 1060", "GTX 1050 Ti", "GTX 970", "GTX 960",
    "RX 9070 XT", "RX 7900 XTX", "RX 7800 XT", "RX 7700 XT", "RX 7600", "RX 6950 XT", "RX 6800 XT", "RX 6700 XT", "RX 6600 XT", "RX 6600", "RX 5700 XT", "RX 5600 XT", "RX 580", "RX 570",
    "Arc B580", "Arc A770", "Arc A750", "Iris Xe", "UHD Graphics 630", "Radeon 780M", "Steam Deck"];
  const CPUS = ["Ryzen 7 9800X3D", "Ryzen 7 7800X3D", "Ryzen 5 7600X", "Ryzen 7 5800X3D", "Ryzen 5 5600X", "Ryzen 5 5600", "Ryzen 5 3600", "Ryzen 5 2600", "Ryzen 5 1600",
    "Core i9-14900K", "Core i7-14700K", "Core i5-14600K", "Core i5-13400F", "Core i5-12400F", "Core i7-12700K", "Core i5-11400F", "Core i7-10700K", "Core i5-10400F", "Core i7-9700K", "Core i5-9600K", "Core i7-8700K", "Core i5-8400", "Core i7-4790K", "Core i5-4460"];
  const STATUS = { rec: ["✅", "Recommended or better"], min: ["👍", "Meets the minimum"], below: ["❌", "Below the minimum"], unknown: ["❔", "Couldn't compare"] };
  const LS = "svc_pc_specs";
  const local = { get() { try { return JSON.parse(localStorage.getItem(LS) || "null"); } catch { return null; } }, set(v) { try { localStorage.setItem(LS, JSON.stringify(v)); } catch { /* fine without */ } } };

  /** The graphics card the browser reports, tidied ("NVIDIA GeForce RTX 3060"), or null. */
  function detectGpu() {
    try {
      const gl = document.createElement("canvas").getContext("webgl");
      const ext = gl && gl.getExtension("WEBGL_debug_renderer_info");
      let name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null;
      if (!name) return null;
      name = String(name).replace(/^ANGLE \(([^,]+),\s*/, "").replace(/\s+(Direct3D|vs_|ps_|D3D|OpenGL|\(0x).*$/i, "").replace(/\)$/, "").trim();
      return /swiftshader|llvmpipe|software/i.test(name) ? null : name;
    } catch { return null; }
  }

  async function view(ctx) {
    const { api, app, busy, h, state, toast } = ctx;
    const params = new URLSearchParams(location.search);
    const gameIn = h("input", { type: "search", class: "fd-search cir-game", placeholder: "A game, like Elden Ring, or a Steam store link", "aria-label": "Game", value: params.get("game") || "" });
    const go = h("button", { type: "button", class: "btn green", text: "Check" });
    const cpu = h("input", { type: "text", maxlength: "80", list: "cir-cpus", placeholder: "Ryzen 5 5600 or Core i5-12400F", "aria-label": "Processor" });
    const gpu = h("input", { type: "text", maxlength: "80", list: "cir-gpus", placeholder: "RTX 3060 or RX 6600", "aria-label": "Graphics card" });
    const ram = h("select", { "aria-label": "Memory" }, ["", "4", "8", "12", "16", "24", "32", "48", "64", "96", "128"].map(v => h("option", { value: v, text: v ? v + " GB" : "Memory (RAM)" })));
    const detect = h("button", { type: "button", class: "btn gray small", text: "🔍 Detect my graphics card" });
    const save = h("button", { type: "button", class: "btn blue small", text: state.me ? "Save my PC" : "Remember on this device" });
    const out = h("div", { class: "cir-out" });
    const lists = [h("datalist", { id: "cir-gpus" }, GPUS.map(v => h("option", { value: v }))), h("datalist", { id: "cir-cpus" }, CPUS.map(v => h("option", { value: v })))];
    const specs = () => ({ cpu: cpu.value.trim(), gpu: gpu.value.trim(), ramGB: Number(ram.value) || null });
    const fill = s => { if (!s) return; cpu.value = s.cpu || ""; gpu.value = s.gpu || ""; ram.value = s.ramGB ? String(s.ramGB) : ""; };
    fill(local.get());

    detect.addEventListener("click", () => {
      const name = detectGpu();
      if (!name) { toast("Your browser won't say which graphics card you have. Type it in instead.", "error"); return; }
      gpu.value = name; toast(`Found ${name}.`, "ok");
      if (!ram.value && navigator.deviceMemory >= 8) ram.value = "8"; // browsers cap this at 8, so it's only a floor
    });
    save.addEventListener("click", () => busy(save, async () => {
      local.set(specs());
      if (state.me) await api("/api/pcspecs", specs());
      toast(state.me ? "Saved. /games canirun in Discord uses it too." : "Remembered on this device.", "ok");
    }));

    async function check() {
      const q = gameIn.value.trim();
      if (!q) { toast("Type a game first.", "error"); return; }
      try { const u = new URL(location.href); u.searchParams.set("game", q); history.replaceState(history.state, "", u); } catch { /* fine */ }
      out.replaceChildren(h("p", { class: "muted", text: "Checking Steam…" }));
      const sp = specs();
      const qs = new URLSearchParams({ game: q });
      if (sp.cpu || sp.gpu || sp.ramGB) { qs.set("cpu", sp.cpu); qs.set("gpu", sp.gpu); qs.set("ram", sp.ramGB ? String(sp.ramGB) : ""); }
      let d;
      try { d = await api("/api/canirun?" + qs); } catch (e) { out.replaceChildren(h("div", { class: "notice warn", text: e.message })); return; }
      if (!sp.cpu && !sp.gpu && !sp.ramGB && d.specs) fill(d.specs);
      out.replaceChildren(result(d));
    }
    function result(d) {
      const art = d.game.header ? h("img", { class: "cir-art", src: d.game.header, alt: "" }) : null;
      if (d.noReqs) return h("div", { class: "panel" }, art, h("h2", { text: d.game.name }), h("p", { class: "muted", text: "Steam doesn't list PC requirements for this game." }));
      const r = d.result;
      const verdict = r ? h("div", { class: "cir-verdict v-" + r.verdict }, h("span", { class: "cir-big", text: r.label[0] }), h("div", {}, h("b", { text: r.label[1] }), h("p", { text: r.label[2] })))
        : h("div", { class: "cir-verdict v-unknown" }, h("span", { class: "cir-big", text: "🖥️" }), h("div", {}, h("b", { text: "Add your PC to compare" }), h("p", { text: "Fill in your graphics card, processor and memory above." })));
      const row = (label, key, partKey) => {
        const p = r?.parts?.[partKey];
        return h("tr", {}, h("th", { scope: "row", text: label }), h("td", { "data-label": "Minimum", text: d.min?.[key] || "–" }), h("td", { "data-label": "Recommended", text: d.rec?.[key] || "–" }),
          partKey ? h("td", { "data-label": "Yours", class: "cir-you s-" + (p?.status || "unknown") }, p?.yours ? h("span", {}, h("span", { "aria-hidden": "true", text: STATUS[p.status][0] + " " }), p.yours, h("span", { class: "sr-only", text: " (" + STATUS[p.status][1] + ")" })) : h("span", { class: "muted", text: "–" })) : h("td", { class: "muted cir-none", text: "" }));
      };
      return h("div", { class: "panel cir-result" },
        h("div", { class: "cir-head" }, art, h("div", {}, h("h2", { text: d.game.name }), h("a", { href: `https://store.steampowered.com/app/${d.game.appid}/`, target: "_blank", rel: "noopener noreferrer", class: "small", text: "Steam store page ↗" }))),
        verdict,
        h("div", { class: "cir-table-wrap" }, h("table", { class: "cir-table" },
          h("thead", {}, h("tr", {}, h("th", { text: "" }), h("th", { text: "Minimum" }), h("th", { text: "Recommended" }), h("th", { text: "Yours" }))),
          h("tbody", {}, row("Graphics", "gpu", "gpu"), row("Processor", "cpu", "cpu"), row("Memory", "memory", "ram"), row("Storage", "storage", null), row("OS", "os", null), d.min?.directx || d.rec?.directx ? row("DirectX", "directx", null) : null))),
        h("p", { class: "muted small", text: "A quick estimate from rough benchmark scores, not a guarantee. Laptop parts, drivers and settings make a difference." }));
    }
    go.addEventListener("click", check);
    gameIn.addEventListener("keydown", e => { if (e.key === "Enter") check(); });

    app.replaceChildren(
      h("div", { class: "gv-hero cir-hero" }, h("span", { class: "gv-orb o1" }), h("span", { class: "gv-orb o2" }),
        h("div", { class: "gv-hero-in" }, h("p", { class: "gv-eyebrow", text: "🖥️ Can I run it?" }), h("h1", { text: "Will it run on your PC?" }),
          h("p", { class: "gv-sub", text: "Pick a game and I'll put its Steam system requirements next to your PC, part by part." }),
          h("div", { class: "cir-search" }, gameIn, go))),
      h("div", { class: "panel cir-pc" }, h("h3", { text: "Your PC" }),
        h("div", { class: "cir-pc-row" }, h("label", { class: "field" }, h("span", { text: "Graphics card" }), gpu), h("label", { class: "field" }, h("span", { text: "Processor" }), cpu), h("label", { class: "field" }, h("span", { text: "Memory" }), ram)),
        h("div", { class: "chips" }, detect, save), ...lists),
      out);
    if (gameIn.value) check();
  }
  root.CanIRunUI = { view };
})(window);
