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

  /** Tidies a processor name from Steam or DxDiag: "AMD Ryzen 5 5600X 6-Core Processor (12 CPUs), ~3.7GHz" → "AMD Ryzen 5 5600X". */
  const tidyCpu = s => String(s).replace(/\((R|TM|tm|r)\)/g, "").replace(/\(\d+ CPUs\).*$/, "").replace(/\s+CPU\s*@.*$/i, "").replace(/\s+@.*$/, "").replace(/\s+\d+-Core Processor.*$/i, "").replace(/\s+(Processor|with Radeon.*)$/i, "").replace(/,.*$/, "").replace(/\s+/g, " ").trim();
  const tidyGpu = s => String(s).replace(/\((R|TM)\)/gi, "").replace(/\s+/g, " ").trim();
  const ramFrom = mb => { const gb = mb / 1024; const steps = [2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128]; return steps.reduce((best, x) => (Math.abs(x - gb) < Math.abs(best - gb) ? x : best), steps[0]); };

  /**
   * Reads the text from Steam's System Information (Help → System Information) or a saved DxDiag report.
   * Returns whatever it could find: { cpu, gpu, ramGB, os, bits, directx, freeGB, threads, from }.
   */
  function parseSystemInfo(text) {
    const t = String(text || "").replace(/\r/g, "");
    const one = re => { const m = t.match(re); return m ? m[1].trim() : null; };
    const out = {};
    if (/Processor Information:|Operating System Version:|Video Card:/i.test(t)) { // Steam
      out.from = "Steam";
      const brand = one(/CPU Brand:\s*(.+)/i); if (brand) out.cpu = tidyCpu(brand);
      const logical = one(/Logical Processors:\s*(\d+)/i); if (logical) out.threads = Number(logical);
      const os = one(/Operating System Version:\s*\n\s*(.+)/i); if (os) { out.os = os.replace(/\s*\((\d+) bit\)/i, ""); const b = os.match(/\((\d+) bit\)/i); if (b) out.bits = Number(b[1]); }
      const gpu = one(/Video Card:\s*\n\s*Driver:\s*(.+)/i); if (gpu) out.gpu = tidyGpu(gpu);
      const ram = one(/RAM:\s*(\d+)\s*M[bB]/); if (ram) out.ramGB = ramFrom(Number(ram));
      const free = one(/Largest Free Hard Disk Block:\s*(\d+)\s*MB/i); if (free) out.freeGB = Math.floor(Number(free) / 1024);
      const dx = one(/DirectX[^\n]*?Version[^\n]*?:\s*(?:DirectX\s*)?(\d+)/i); if (dx) out.directx = Number(dx);
    } else if (/DxDiag|System Information|Card name:/i.test(t)) { // DxDiag's "Save All Information" text file
      out.from = "DxDiag";
      const cpu = one(/^\s*Processor:\s*(.+)$/im); if (cpu) out.cpu = tidyCpu(cpu);
      const cpus = t.match(/\((\d+) CPUs\)/); if (cpus) out.threads = Number(cpus[1]);
      const os = one(/^\s*Operating System:\s*(.+)$/im); if (os) { out.os = os.replace(/\s*\(.*$/, "").replace(/\s+\d+-bit$/i, ""); const b = os.match(/(\d+)-bit/i); if (b) out.bits = Number(b[1]); }
      const gpu = one(/^\s*Card name:\s*(.+)$/im); if (gpu) out.gpu = tidyGpu(gpu);
      const ram = one(/^\s*Memory:\s*(\d+)\s*MB RAM/im); if (ram) out.ramGB = ramFrom(Number(ram));
      const dx = one(/^\s*DirectX Version:\s*DirectX\s*(\d+)/im); if (dx) out.directx = Number(dx);
      const frees = [...t.matchAll(/Free Space:\s*([\d.,]+)\s*(GB|MB|TB)/gi)].map(m => Number(m[1].replace(/,/g, "")) * (m[2].toUpperCase() === "TB" ? 1024 : m[2].toUpperCase() === "MB" ? 1 / 1024 : 1));
      if (frees.length) out.freeGB = Math.floor(Math.max(...frees));
    }
    return out;
  }

  /** One PowerShell line that reads the PC and opens this page with the answers after the #, which never reaches the server. Read-only, installs nothing. */
  const psCommand = origin => [
    "$c=Get-CimInstance Win32_Processor|Select-Object -First 1",
    "$g=Get-CimInstance Win32_VideoController|Sort-Object {$_.Name -match 'NVIDIA|Radeon|AMD|Arc'} -Descending|Select-Object -First 1",
    "$o=Get-CimInstance Win32_OperatingSystem",
    "$m=[math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory/1MB)",
    "$f=[math]::Floor((Get-PSDrive -PSProvider FileSystem|Measure-Object Free -Maximum).Maximum/1GB)",
    "$j=@{cpu=$c.Name.Trim();t=$c.NumberOfLogicalProcessors;gpu=$g.Name;mb=$m;os=$o.Caption;b=$o.OSArchitecture;free=$f}|ConvertTo-Json -Compress",
    `Start-Process ("${origin}/can-i-run#pc="+[uri]::EscapeDataString($j))`
  ].join(";");

  /** The answers the PowerShell line put after the #, checked and tidied, in the same shape as parseSystemInfo. */
  function fromHash(hash) {
    const m = /^#pc=(.+)$/.exec(hash || ""); if (!m) return null;
    let j; try { j = JSON.parse(decodeURIComponent(m[1])); } catch { return null; }
    if (!j || typeof j !== "object") return null;
    const str = v => (typeof v === "string" ? v.slice(0, 120) : null), num = v => (Number.isFinite(Number(v)) ? Number(v) : null);
    const out = { from: "PowerShell" };
    if (str(j.cpu)) out.cpu = tidyCpu(j.cpu);
    if (str(j.gpu)) out.gpu = tidyGpu(j.gpu);
    if (num(j.mb) > 0) out.ramGB = ramFrom(num(j.mb));
    if (num(j.t) > 0) out.threads = num(j.t);
    if (str(j.os)) { out.os = j.os.replace(/^Microsoft\s+/i, "").replace(/\s+(Home|Pro|Education|Enterprise|N)\b.*$/i, "").trim(); if (/^Windows 1[01]/.test(out.os)) out.directx = 12; }
    if (/64/.test(str(j.b) || "")) out.bits = 64; else if (/32/.test(str(j.b) || "")) out.bits = 32;
    if (num(j.free) >= 0 && j.free !== null) out.freeGB = num(j.free);
    return out;
  }

  /** What the browser itself will say: Windows version and bits, threads, screen and refresh rate. Never the processor model or free space. */
  async function detectBrowser() {
    const out = { threads: navigator.hardwareConcurrency || null, screen: `${Math.round(screen.width * devicePixelRatio)}×${Math.round(screen.height * devicePixelRatio)}` };
    try {
      const ua = navigator.userAgentData;
      if (ua && ua.getHighEntropyValues) {
        const v = await ua.getHighEntropyValues(["platformVersion", "bitness"]);
        if (ua.platform === "Windows") { const major = Number(String(v.platformVersion || "0").split(".")[0]); out.os = major >= 13 ? "Windows 11" : major > 0 ? "Windows 10" : "Windows 8 or older"; }
        else if (ua.platform) out.os = ua.platform === "macOS" ? "macOS" : ua.platform;
        if (v.bitness) out.bits = Number(v.bitness);
      } else if (/Windows NT 10/.test(navigator.userAgent)) { out.os = "Windows 10 or 11"; out.bits = /Win64|WOW64|x64/.test(navigator.userAgent) ? 64 : null; }
      else if (/Mac OS X/.test(navigator.userAgent)) out.os = "macOS";
      else if (/Linux/.test(navigator.userAgent)) out.os = "Linux";
    } catch { /* fine without */ }
    if (/^Windows 1[01]/.test(out.os || "")) out.directx = 12; // every Windows 10 and 11 install has DirectX 12
    // Refresh rate: time a burst of frames.
    out.hz = await new Promise(res => { let n = 0, first = 0; const tick = ts => { if (!first) first = ts; if (++n < 31) requestAnimationFrame(tick); else { const hz = 30000 / (ts - first); const common = [30, 50, 60, 75, 90, 100, 120, 144, 165, 170, 180, 240, 280, 360]; res(common.reduce((b, x) => (Math.abs(x - hz) < Math.abs(b - hz) ? x : b), 60)); } }; requestAnimationFrame(tick); setTimeout(() => res(null), 1500); });
    return out;
  }

  /** Compares the extra parts (Windows, storage, DirectX) that the server doesn't: "rec", "min", "below" or null for can't tell. */
  function extraStatus(kind, min, rec, x) {
    const meets = req => {
      if (!req) return null;
      if (kind === "storage") { const m = String(req).match(/([\d.]+)\s*(GB|MB|TB)/i); if (!m || x.freeGB == null) return null; const need = Number(m[1]) * (m[2].toUpperCase() === "TB" ? 1024 : m[2].toUpperCase() === "MB" ? 1 / 1024 : 1); return x.freeGB >= need; }
      if (kind === "directx") { const m = String(req).match(/(\d+)/); return m && x.directx ? x.directx >= Number(m[1]) : null; }
      if (kind === "os") {
        const r = String(req).toLowerCase();
        if (/64/.test(r) && x.bits === 32) return false;
        const vers = [...r.matchAll(/windows\s*(\d+)/g)].map(m => Number(m[1])).filter(v => v >= 7);
        const mine = (String(x.os || "").match(/Windows (\d+)/) || [])[1];
        if (!vers.length || !mine) return null;
        return Number(mine) >= Math.min(...vers);
      }
      return null;
    };
    const a = meets(min), b = meets(rec);
    if (a === false) return "below";
    if (b === true || (a === true && !rec)) return "rec";
    if (a === true) return "min";
    return null;
  }

  async function view(ctx) {
    const { api, app, busy, h, state, toast } = ctx;
    const params = new URLSearchParams(location.search);
    const gameIn = h("input", { type: "search", class: "fd-search cir-game", placeholder: "A game, like Elden Ring, or a Steam store link", "aria-label": "Game", value: params.get("game") || "" });
    const go = h("button", { type: "button", class: "btn green", text: "Check" });
    const cpu = h("input", { type: "text", maxlength: "80", list: "cir-cpus", placeholder: "Ryzen 5 5600 or Core i5-12400F", "aria-label": "Processor" });
    const gpu = h("input", { type: "text", maxlength: "80", list: "cir-gpus", placeholder: "RTX 3060 or RX 6600", "aria-label": "Graphics card" });
    const ram = h("select", { "aria-label": "Memory" }, ["", "4", "8", "12", "16", "24", "32", "48", "64", "96", "128"].map(v => h("option", { value: v, text: v ? v + " GB" : "Memory (RAM)" })));
    const detect = h("button", { type: "button", class: "btn gray small", text: "🔍 Detect it" });
    const pasteBtn = h("button", { type: "button", class: "btn blue small", "aria-expanded": "false", "aria-controls": "cir-paste", text: "⚡ Fill in my PC for me" });
    let extra = (local.get() && local.get().extra) || {};
    const chips = h("div", { class: "cir-chips", "aria-live": "polite" });
    const drawChips = () => {
      const c = [];
      if (extra.os) c.push(["System", extra.os + (extra.bits ? `, ${extra.bits}-bit` : "")]);
      if (extra.threads) c.push(["Processor threads", String(extra.threads)]);
      if (extra.freeGB != null) c.push(["Free space", extra.freeGB >= 1024 ? (extra.freeGB / 1024).toFixed(1) + " TB" : extra.freeGB + " GB"]);
      if (extra.directx) c.push(["DirectX", String(extra.directx)]);
      if (extra.screen) c.push(["Screen", extra.screen + (extra.hz ? ` at ${extra.hz} Hz` : "")]);
      chips.replaceChildren(...c.map(([k, v]) => h("span", { class: "cir-chip" }, h("span", { class: "k", text: k }), h("b", { text: v }))), extra.from ? h("span", { class: "muted small", text: `from ${extra.from}` }) : null);
    };
    drawChips();
    // Steam's System Information or a saved DxDiag report: the only places that know the exact processor, memory and free space.
    const pasteBox = h("textarea", { rows: "6", placeholder: "Paste it here", "aria-label": "Steam System Information or DxDiag text", spellcheck: "false" });
    const pasteFile = h("input", { type: "file", accept: ".txt,text/plain", "aria-label": "DxDiag text file" });
    const usePaste = (text, parsed) => {
      const got = parsed || parseSystemInfo(text);
      const found = [];
      if (got.gpu) { gpu.value = got.gpu; found.push("graphics card"); }
      if (got.cpu) { cpu.value = got.cpu; found.push("processor"); }
      if (got.ramGB) { ram.value = String(got.ramGB); found.push("memory"); }
      for (const k of ["os", "bits", "threads", "freeGB", "directx"]) if (got[k] != null) extra[k] = got[k];
      if (got.os) found.push(got.os); if (got.freeGB != null) found.push("free space"); if (got.directx) found.push("DirectX");
      if (!found.length) { if (parsed) return; toast("I couldn't read that. Copy all of Steam's System Information, or upload DxDiag's saved text file.", "error"); return; }
      extra.from = got.from; drawChips();
      local.set({ ...specs(), extra });
      toast(`Filled in from ${got.from}: ${found.join(", ")}.`, "ok");
      pastePanel.hidden = true; pasteBtn.setAttribute("aria-expanded", "false"); pasteBox.value = ""; pasteFile.value = "";
      if (gameIn.value.trim()) check();
    };
    pasteBox.addEventListener("paste", () => setTimeout(() => usePaste(pasteBox.value), 0));
    pasteFile.addEventListener("change", async () => { const f = pasteFile.files[0]; if (!f) return; if (f.size > 3_000_000) { toast("That file is too big for a DxDiag report.", "error"); return; } let txt = await f.text(); if (/\u0000/.test(txt.slice(0, 200))) txt = new TextDecoder("utf-16le").decode(await f.arrayBuffer()); usePaste(txt); });
    const readBtn = h("button", { type: "button", class: "btn blue small", text: "Read it", onclick: () => usePaste(pasteBox.value) });
    const cmd = psCommand(location.origin);
    const cmdBox = h("textarea", { class: "cir-cmd", readonly: "", rows: "3", "aria-label": "PowerShell command", spellcheck: "false" }); cmdBox.value = cmd;
    const copyCmd = h("button", { type: "button", class: "btn green small", text: "Copy the command" });
    copyCmd.addEventListener("click", async () => { try { await navigator.clipboard.writeText(cmd); toast("Copied. Now paste it into PowerShell and press Enter.", "ok"); } catch { cmdBox.select(); toast("Press Ctrl+C to copy it.", "error"); } });
    // Four ways to fill in the PC, side by side, each saying what it can see. Typing it in yourself always works too.
    const way = (n, title, gets, ...kids) => h("section", { class: "cir-way" }, h("div", { class: "cir-way-head" }, h("span", { class: "cir-way-n", text: n }), h("h4", { text: title })), h("p", { class: "cir-gets", text: "Fills in: " + gets }), ...kids);
    const pastePanel = h("div", { class: "cir-paste", id: "cir-paste", hidden: true },
      h("div", { class: "cir-ways" },
        way("1", "One command (Windows)", "everything",
          h("ol", {}, h("li", { text: "Copy the command." }), h("li", { text: "Press Windows + X, open Terminal or PowerShell." }), h("li", { text: "Paste it (right-click), press Enter. This page reopens filled in." })),
          cmdBox, h("div", { class: "chips" }, copyCmd),
          h("p", { class: "muted small", text: "Only reads your parts, Windows version and free space. Installs nothing; the answers stay in your browser." })),
        way("2", "Steam's System Information", "everything (any system Steam runs on)",
          h("ol", {}, h("li", { text: "In Steam: Help → System Information." }), h("li", { text: "Right-click it, pick Copy all text to clipboard." }), h("li", { text: "Paste below." })),
          pasteBox, h("div", { class: "chips" }, readBtn)),
        way("3", "A DxDiag report", "everything, plus DirectX",
          h("ol", {}, h("li", { text: "Press Windows + R, type dxdiag, press Enter." }), h("li", { text: "Press Save All Information." }), h("li", { text: "Upload the file here." })),
          pasteFile),
        way("4", "Ask the browser", "graphics card, Windows version, threads and screen",
          h("p", { class: "muted small", text: "Quickest, but browsers won't share the processor model or free space." }), detect)),
      h("p", { class: "muted small", text: "Or just type your parts in the boxes above. Everything you add here is read in your browser, and only the parts are kept." }));
    pasteBtn.addEventListener("click", () => { pastePanel.hidden = !pastePanel.hidden; pasteBtn.setAttribute("aria-expanded", String(!pastePanel.hidden)); if (!pastePanel.hidden) pasteBox.focus(); });
    const save = h("button", { type: "button", class: "btn blue small", text: state.me ? "Save my PC" : "Remember on this device" });
    const out = h("div", { class: "cir-out" });
    const lists = [h("datalist", { id: "cir-gpus" }, GPUS.map(v => h("option", { value: v }))), h("datalist", { id: "cir-cpus" }, CPUS.map(v => h("option", { value: v })))];
    const specs = () => ({ cpu: cpu.value.trim(), gpu: gpu.value.trim(), ramGB: Number(ram.value) || null });
    const fill = s => { if (!s) return; cpu.value = s.cpu || ""; gpu.value = s.gpu || ""; ram.value = s.ramGB ? String(s.ramGB) : ""; };
    fill(local.get());

    detect.addEventListener("click", () => busy(detect, async () => {
      const name = detectGpu();
      const b = await detectBrowser();
      const found = [];
      if (name) { gpu.value = name; found.push(name); }
      if (!ram.value && navigator.deviceMemory >= 8) { ram.value = "8"; found.push("at least 8 GB memory"); } // browsers cap this at 8, so it's only a floor
      for (const k of ["os", "bits", "threads", "directx", "screen", "hz"]) if (b[k] != null && (extra[k] == null || extra.from !== "Steam" && extra.from !== "DxDiag" || k === "screen" || k === "hz")) extra[k] = b[k];
      if (b.os) found.push(b.os);
      if (b.threads) found.push(`${b.threads} threads`);
      if (!extra.from) extra.from = "your browser";
      drawChips(); local.set({ ...specs(), extra });
      toast(found.length ? `Found ${found.join(", ")}. Browsers won't share the processor model or free space, so use Steam's System Information for those.` : "Your browser won't share much. Fill in from Steam's System Information instead.", found.length ? "ok" : "error");
    }));
    save.addEventListener("click", () => busy(save, async () => {
      local.set({ ...specs(), extra });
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
      const you = (st, yours) => h("td", { "data-label": "Yours", class: "cir-you s-" + (st || "unknown") }, yours ? h("span", {}, h("span", { "aria-hidden": "true", text: STATUS[st || "unknown"][0] + " " }), yours, h("span", { class: "sr-only", text: " (" + STATUS[st || "unknown"][1] + ")" })) : h("span", { class: "muted", text: "–" }));
      // Windows, storage and DirectX are compared here, from what Steam, DxDiag or the browser told us.
      const xtra = {
        os: extra.os ? { yours: extra.os + (extra.bits ? `, ${extra.bits}-bit` : ""), status: extraStatus("os", d.min?.os, d.rec?.os, extra) } : null,
        storage: extra.freeGB != null ? { yours: `${extra.freeGB.toLocaleString()} GB free`, status: extraStatus("storage", d.min?.storage, d.rec?.storage, extra) } : null,
        directx: extra.directx ? { yours: `Version ${extra.directx}`, status: extraStatus("directx", d.min?.directx, d.rec?.directx, extra) } : null
      };
      const warn = [["os", "Your Windows version is older than the game asks for."], ["storage", "You don't have enough free space for it right now."], ["directx", "Your DirectX is older than the game needs."]].filter(([k]) => xtra[k]?.status === "below").map(([, t]) => t);
      const row = (label, key, partKey) => {
        const p = r?.parts?.[partKey];
        return h("tr", {}, h("th", { scope: "row", text: label }), h("td", { "data-label": "Minimum", text: d.min?.[key] || "–" }), h("td", { "data-label": "Recommended", text: d.rec?.[key] || "–" }),
          partKey ? you(p?.status, p?.yours) : xtra[key] ? you(xtra[key].status || "unknown", xtra[key].yours) : h("td", { class: "muted cir-none", text: "" }));
      };
      return h("div", { class: "panel cir-result" },
        h("div", { class: "cir-head" }, art, h("div", {}, h("h2", { text: d.game.name }), h("a", { href: `https://store.steampowered.com/app/${d.game.appid}/`, target: "_blank", rel: "noopener noreferrer", class: "small", text: "Steam store page ↗" }))),
        verdict,
        warn.length ? h("div", { class: "notice warn", text: "Heads-up: " + warn.join(" ") }) : null,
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
        chips,
        h("div", { class: "chips" }, pasteBtn, save), pastePanel, ...lists),
      out);
    if (!cpu.value && !gpu.value && !ram.value && !fromHash(location.hash)) { pastePanel.hidden = false; pasteBtn.setAttribute("aria-expanded", "true"); }
    const viaHash = fromHash(location.hash);
    if (viaHash) { try { history.replaceState(history.state, "", location.pathname + location.search); } catch { /* fine */ } usePaste(null, viaHash); }
    if (gameIn.value) check();
  }
  root.CanIRunUI = { view };
})(window);
