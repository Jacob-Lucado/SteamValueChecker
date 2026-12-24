// The Streamify page: the streamer's desktop music app (now playing, Twitch song requests) linked to their account here.
// Link the app with a token, see what's playing and the queue, top songs and requesters, a day-by-day recap, and its overlays.
// app.js hands over its helpers (ctx) and calls StreamifyUI.view(ctx).
(function (root) {
  "use strict";
  async function view(ctx) {
    const { api, app, busy, h, pageHead, toast } = ctx;
    const ago = ms => { const s = Math.round((Date.now() - ms) / 1000); if (s < 60) return "just now"; const m = Math.round(s / 60); if (m < 60) return m + " min ago"; const hr = Math.round(m / 60); if (hr < 48) return hr + " h ago"; return Math.round(hr / 24) + " days ago"; };
    const art = (src, cls) => src ? h("img", { src, alt: "", class: cls, loading: "lazy", referrerpolicy: "no-referrer" }) : h("div", { class: cls + " sfy-noart", text: "♪" });
    let d = null, poll = 0, recapDay = null;

    const hero = h("div", { class: "panel sfy-hero" });
    const linkBox = h("div", { class: "panel" });
    const nowBox = h("div", { class: "panel sfy-now" });
    const queueBox = h("div", { class: "panel" });
    const statsBox = h("div", { class: "panel" });
    const recapBox = h("div", { class: "panel" });
    const aboutBox = h("div", { class: "panel sfy-about" });
    const chatBox = h("div", { class: "panel" }), ovBox = h("div", { class: "panel" }), reqBox = h("div", { class: "panel" });
    const viewersBox = h("div", { class: "panel" }), logBox = h("div", { class: "panel" }), setBox = h("div", { class: "panel" }), statsBig = h("div");
    const IN_APP = document.documentElement.classList.contains("in-app"); // open inside the Streamify app
    // one thing per tab. The app's Studio page opens these by name, so keep the names in step with it.
    const TABS = [["", "Now playing"], ["requests", "Song requests"], ["chat", "Chat commands"], ["viewers", "Viewers"], ["stats", "Stats"], ["setlists", "Setlists"], ["account", "App link"]];
    const wanted = new URLSearchParams(location.search).get("tab") || "";
    let tab = TABS.some(t => t[0] === wanted) ? wanted : "", statDays = 30;
    const copyText = async (text, said) => { try { await navigator.clipboard.writeText(text); toast(said, "ok"); } catch { toast("Your browser didn't allow copying.", "error"); } };

    // The big download button: Windows logo, "Download for Windows", and the version and size underneath
    function downloadButton(r) {
      const NS = "http://www.w3.org/2000/svg";
      const logo = document.createElementNS(NS, "svg"); logo.setAttribute("viewBox", "0 0 24 24"); logo.setAttribute("class", "sfy-dl-icon"); logo.setAttribute("aria-hidden", "true");
      for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) { const q = document.createElementNS(NS, "rect"); q.setAttribute("x", x); q.setAttribute("y", y); q.setAttribute("width", "9"); q.setAttribute("height", "9"); q.setAttribute("rx", "1.2"); logo.append(q); }
      const mb = r.size ? (r.size / 1048576).toFixed(0) + " MB" : null;
      const sub = [r.tag || r.name, "64-bit", mb, r.published ? new Date(r.published).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : null].filter(Boolean).join(" · ");
      const a = h("a", { class: "sfy-dl", href: r.download, download: "", "aria-label": "Download Streamify for Windows" }, logo,
        h("span", { class: "sfy-dl-text" }, h("b", { text: "Download for Windows" }), h("small", { text: sub })));
      return h("div", { class: "sfy-dl-wrap" }, a, h("span", { class: "muted small", text: r.exe ? "One file, nothing to install. Just run it." : "Unzip it anywhere and run Streamify.exe." }));
    }

    // The Mac download: Apple Silicon by default, with a link for Intel Macs
    function macButton(sizeBytes) {
      const NS = "http://www.w3.org/2000/svg";
      const logo = document.createElementNS(NS, "svg"); logo.setAttribute("viewBox", "0 0 24 24"); logo.setAttribute("class", "sfy-dl-icon"); logo.setAttribute("aria-hidden", "true");
      const path = document.createElementNS(NS, "path"); path.setAttribute("d", "M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.87-.76-1.47.02-2.83.86-3.59 2.18-1.53 2.66-.39 6.6 1.1 8.76.73 1.06 1.6 2.24 2.73 2.2 1.1-.04 1.51-.71 2.84-.71 1.32 0 1.7.71 2.86.69 1.18-.02 1.93-1.07 2.65-2.13.84-1.22 1.18-2.41 1.2-2.47-.03-.01-2.27-.87-2.29-3.47zM14.2 6.13c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.54 1.31-.56.64-1.05 1.68-.92 2.67.97.08 1.96-.49 2.56-1.22z"); logo.append(path);
      const sub = ["macOS 12 or newer", sizeBytes ? (sizeBytes / 1048576).toFixed(0) + " MB" : null].filter(Boolean).join(" · ");
      return h("div", { class: "sfy-dl-wrap" },
        h("a", { class: "sfy-dl sfy-dl-mac", href: "/streamify/download/mac", "aria-label": "Download Streamify for Mac" }, logo, h("span", { class: "sfy-dl-text" }, h("b", { text: "Download for Mac" }), h("small", { text: sub }))),
        h("span", { class: "muted small" }, "Apple Silicon (M1 and newer). ", h("a", { href: "/streamify/download/mac?arch=intel", text: "Intel Mac?" }), " First open: macOS blocks it once. Go to System Settings, Privacy & Security, and click Open Anyway."));
    }

    function drawHero() {
      const r = d.release;
      hero.replaceChildren(
        h("img", { src: "/streamify/logo.png", alt: "", class: "sfy-logo", width: "72", height: "72" }),
        h("div", { class: "sfy-hero-text" },
          h("h2", { text: "Your music, on stream." }),
          h("p", { class: "muted", text: "Shows what's playing from Spotify, Apple Music, SoundCloud, YouTube Music and more, takes Twitch song requests from chat and channel points, and feeds your overlays here." }),
          h("div", { class: "row" }, h("a", { class: "btn gray", href: "/streamify/help/", target: "_blank", rel: "noopener", text: "Setup guides" }))),
        h("div", { class: "dl-rail" },
          r && r.download ? downloadButton(r) : h("span", { class: "chip dim", text: "Download back in a minute" }),
          r && r.mac ? macButton(r.macSize) : null));
    }

    function steps() {
      return h("ol", { class: "sfy-steps" },
        h("li", {}, "Download Streamify and open it. It walks you through Spotify and Twitch."),
        h("li", {}, "Click Sign in in Streamify (Settings → Config), check the code matches and click Link this PC. Or copy a token below and paste it under Settings → Config → Streamify token."),
        h("li", {}, "Turn on \"Upload song info\" under Settings → Output. Your song and queue show up here and in your overlays."));
    }

    function drawLink(fresh) {
      if (fresh) {
        const box = h("input", { type: "text", readonly: true, value: fresh, class: "sfy-token", "aria-label": "Your Streamify token" });
        const copy = h("button", { class: "btn small", type: "button", text: "Copy" });
        copy.addEventListener("click", async () => { try { await navigator.clipboard.writeText(fresh); toast("Copied. Paste it into Streamify.", "ok"); } catch { box.select(); toast("Select it and copy it by hand.", "warn"); } });
        linkBox.replaceChildren(h("h3", { text: "Your Streamify token" }),
          h("div", { class: "notice warn", text: "This is the only time you'll see it. Treat it like a password: anyone with it can post to your overlays." }),
          h("div", { class: "row" }, box, copy), steps());
        box.addEventListener("focus", () => box.select());
        return;
      }
      const make = h("button", { class: "btn", type: "button", text: d.linked ? "Make a new token" : "Create my token" });
      make.addEventListener("click", () => busy(make, async () => {
        if (d.linked && !confirm("Make a new token? The one in Streamify stops working until you paste the new one.")) return;
        const r = await api("/api/streamify/token", {}); d = { ...d, ...r }; drawAll(); drawLink(r.token);
      }));
      if (!d.linked) { linkBox.replaceChildren(h("h3", { text: "Link the app" }), h("p", { class: "muted", text: "Streamify talks to your account with a token. Make one, then paste it into the app." }), h("div", { class: "row" }, make), steps()); return; }
      const off = h("button", { class: "btn gray small", type: "button", text: "Unlink" });
      off.addEventListener("click", () => busy(off, async () => {
        if (!confirm("Unlink Streamify? Your overlays stop updating until you link it again. Your history stays.")) return;
        d = { ...d, ...(await api("/api/streamify/unlink", {})) }; drawAll(); toast("Unlinked.", "ok");
      }));
      const l = d.link;
      linkBox.replaceChildren(h("h3", { text: "Linked" }),
        h("p", { class: "muted", text: `Token ending in …${l.hint}, made ${new Date(l.created).toLocaleDateString()}. ` + (l.lastSeen ? `Streamify last checked in ${ago(l.lastSeen)}.` : "Streamify hasn't checked in yet. Paste the token into the app.") }),
        h("div", { class: "row" }, make, off));
    }

    function drawNow() {
      const n = d.now;
      if (!n) { nowBox.replaceChildren(h("h3", { text: "Now playing" }), h("p", { class: "muted", text: d.linked ? "Nothing yet. Play something with Streamify open and \"Upload song info\" on." : "Link Streamify to see what's playing." })); return; }
      nowBox.replaceChildren(h("h3", {}, "Now playing ", n.live ? h("span", { class: "chip sfy-live", text: "● Live" }) : h("span", { class: "chip dim", text: "Last played " + ago(n.at) })),
        h("div", { class: "sfy-np" }, art(n.cover, "sfy-np-art"),
          h("div", { class: "sfy-np-text" }, h("strong", { class: "sfy-np-title", text: n.title }), h("span", { class: "muted", text: n.artist || "" }),
            n.requester ? h("span", { class: "sfy-req", text: "Requested by " + n.requester }) : null,
            n.next && n.next.title ? h("span", { class: "muted small", text: "Up next: " + n.next.title + (n.next.artist ? " · " + n.next.artist : "") }) : null)));
    }

    function drawQueue() {
      const clear = h("button", { class: "btn gray small", type: "button", text: "Clear the list" });
      clear.addEventListener("click", () => busy(clear, async () => { d = { ...d, ...(await api("/api/streamify/queue/clear", {})) }; drawQueue(); toast("Cleared from your overlays.", "ok"); }));
      queueBox.replaceChildren(h("div", { class: "row sfy-head" }, h("h3", { text: `Song requests (${d.queue.length})` }), d.queue.length ? clear : null),
        d.queue.length ? h("ol", { class: "sfy-queue" }, ...d.queue.map(q => h("li", {}, art(q.cover, "sfy-q-art"),
          h("div", { class: "sfy-q-text" }, h("strong", { text: q.title }), h("span", { class: "muted small", text: [q.artist, q.requester ? "requested by " + q.requester : null].filter(Boolean).join(" · ") }))))) :
          h("p", { class: "muted", text: "No open requests. Viewers can ask with !sr in your Twitch chat or with a channel point reward." }),
        h("p", { class: "muted small" }, "Put your requests and the current song on stream with ", h("a", { href: "/overlays", text: "Overlay studio" }), ": add \"Now playing (Streamify)\" or \"Song requests (Streamify)\"."));
    }

    function drawStats() {
      const s = d.stats;
      const list = (rows, fmt) => rows.length ? h("ol", { class: "sfy-top" }, ...rows.map(fmt)) : h("p", { class: "muted small", text: "Nothing yet." });
      statsBox.replaceChildren(h("h3", { text: "Last 30 days" }),
        h("div", { class: "sfy-tiles" }, h("div", { class: "sfy-tile" }, h("b", { text: s.plays30.toLocaleString() }), h("span", { class: "muted small", text: "songs played" })),
          h("div", { class: "sfy-tile" }, h("b", { text: s.playsAll.toLocaleString() }), h("span", { class: "muted small", text: "all time" }))),
        h("div", { class: "sfy-cols" },
          h("div", {}, h("h4", { text: "Top songs" }), list(s.songs, r => h("li", {}, h("strong", { text: r.title }), h("span", { class: "muted small", text: (r.artist ? r.artist + " · " : "") + r.plays + "×" })))),
          h("div", {}, h("h4", { text: "Top requesters" }), list(s.requesters, r => h("li", {}, h("strong", { text: r.name }), h("span", { class: "muted small", text: r.plays + " song" + (r.plays === 1 ? "" : "s") }))))));
    }

    async function drawRecap() {
      const days = d.days || [];
      if (!days.length) { recapBox.replaceChildren(h("h3", { text: "Stream recap" }), h("p", { class: "muted", text: "Each day you play music with Streamify shows up here, with every song and who asked for it." })); return; }
      recapDay = recapDay && days.some(x => x.day === recapDay) ? recapDay : days[0].day;
      const chips = h("div", { class: "chips sfy-days" }, ...days.slice(0, 30).map(x => h("button", { type: "button", class: "tab small" + (x.day === recapDay ? " active" : ""),
        text: new Date(x.day + "T12:00:00Z").toLocaleDateString(undefined, { month: "short", day: "numeric" }) + " · " + x.plays, onclick: () => { recapDay = x.day; drawRecap(); } })));
      const body = h("div", { class: "muted", text: "Loading…" });
      const wipe = h("button", { class: "btn gray small", type: "button", text: "Delete my history" });
      wipe.addEventListener("click", () => busy(wipe, async () => { if (!confirm("Delete every song in your Streamify history? Stats and the recap start over.")) return; d = { ...d, ...(await api("/api/streamify/history/clear", {})) }; drawStats(); drawRecap(); toast("History deleted.", "ok"); }));
      const tools = h("div", { class: "row" });
      recapBox.replaceChildren(h("div", { class: "row sfy-head" }, h("h3", { text: "Stream recap" }), wipe), chips, tools, body);
      try {
        const r = await api("/api/streamify/recap?day=" + encodeURIComponent(recapDay));
        const line = p => `${p.artist ? p.artist + " - " : ""}${p.title}`;
        const copy = h("button", { type: "button", class: "btn gray small", text: "Copy setlist" });
        copy.addEventListener("click", () => copyText(r.plays.map((p, i) => `${i + 1}. ${line(p)}${p.requester ? ` (${p.requester})` : ""}`).join("\n"), "Setlist copied."));
        const stamps = h("button", { type: "button", class: "btn gray small", text: "Copy with timestamps", title: "Times from the first song, ready for a YouTube description" });
        const at = ms => { const t = Math.round((ms - r.plays[0].at) / 1000), p2 = n => String(n).padStart(2, "0"); return `${Math.floor(t / 3600)}:${p2(Math.floor(t / 60) % 60)}:${p2(t % 60)}`; };
        stamps.addEventListener("click", () => copyText(r.plays.map(p => `${at(p.at)} ${line(p)}`).join("\n"), "Copied. The times count from your first song."));
        const cell = v => { const t = String(v ?? ""); return `"${(/^[=+\-@]/.test(t) ? "'" + t : t).replace(/"/g, '""')}"`; };
        const csv = h("a", { class: "btn gray small", download: `setlist-${recapDay}.csv`, href: URL.createObjectURL(new Blob(["Time,Title,Artist,Requested by\n" + r.plays.map(p => [new Date(p.at).toLocaleString(), p.title, p.artist, p.requester].map(cell).join(",")).join("\n")], { type: "text/csv" })), text: "Download as a spreadsheet" });
        if (r.plays.length) tools.replaceChildren(copy, stamps, csv);
        body.className = "";
        body.replaceChildren(
          r.requesters.length ? h("p", { class: "muted small", text: "Most requests: " + r.requesters.slice(0, 5).map(p => `${p.name} (${p.plays})`).join(", ") }) : null,
          h("ol", { class: "sfy-recap" }, ...r.plays.map(p => h("li", {}, h("span", { class: "muted small sfy-time", text: new Date(p.at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) }),
            h("strong", { text: p.title }), h("span", { class: "muted small", text: [p.artist, p.requester ? "requested by " + p.requester : null].filter(Boolean).join(" · ") })))));
      } catch (e) { body.className = ""; body.replaceChildren(h("div", { class: "notice warn", text: e.message })); }
    }

    function drawChat() {
      const c = d.chat || {};
      const tog = h("input", { type: "checkbox", checked: Boolean(c.on) });
      tog.addEventListener("change", () => busy(tog, async () => { try { d = { ...d, ...(await api("/api/streamify/chat", { on: tog.checked })) }; drawChat(); toast(tog.checked ? "Song commands on." : "Song commands off.", "ok"); } catch (e) { toast(e.message, "error"); tog.checked = !tog.checked; } }));
      chatBox.replaceChildren(h("h3", { text: "Chat commands" }),
        h("label", { class: "ovs-check" }, tog, " Answer song commands in my Twitch chat"),
        h("ul", { class: "sfy-cmds" },
          h("li", {}, h("code", { text: "!song" }), " what's playing now, and who asked for it"),
          h("li", {}, h("code", { text: "!lastsong" }), " the song before this one"),
          h("li", {}, h("code", { text: "!queue" }), " the next few requests"), h("li", {}, h("code", { text: "!setlist" }), " a link to today's setlist (if it's public)"), h("li", {}, h("code", { text: "!requestpage" }), " a link to your song request page (if it's open)")),
        c.channel ? h("p", { class: "muted small", text: `The bot joins twitch.tv/${c.channel} while Streamify is playing music and leaves when you stop. Each command has a short cooldown so it can't be spammed.` })
          : h("p", { class: "muted small" }, "Link your Twitch channel first with ", h("code", { text: "/stream link" }), " in your Discord server, so the bot knows which chat is yours."),
      );
      setBox.replaceChildren(setlistPart());
    }

    function drawWebReq() {
      const w = d.webreq || {}, url = w.path ? location.origin + w.path : null;
      const tog = h("input", { type: "checkbox", checked: Boolean(w.on) });
      const save = async body => { try { d = { ...d, ...(await api("/api/streamify/requests", body)) }; drawWebReq(); } catch (e) { toast(e.message, "error"); } };
      tog.addEventListener("change", () => busy(tog, async () => { await save({ on: tog.checked }); toast(tog.checked ? "Your request page is open." : "Your request page is closed.", "ok"); }));
      const lim = h("select", {}, ...[1, 2, 3, 5, 10].map(n => h("option", { value: String(n), text: n + " an hour", selected: n === (w.limit || 3) })));
      lim.addEventListener("change", () => save({ limit: Number(lim.value) }));
      reqBox.replaceChildren(h("h3", { text: "Your music page" }),
        h("p", { class: "muted small", text: "Viewers open it on their phone to find a song, see the queue, and join your votes and games. Requests follow the same rules as chat. Put the Scan to join code from Overlay studio on your stream, so they can get here fast." }),
        h("label", { class: "ovs-check" }, tog, " Take requests from my request page"),
        url ? h("div", { class: "row" }, h("input", { type: "text", readonly: true, value: url, class: "ovs-url" }), h("button", { type: "button", class: "btn gray small", text: "Copy", onclick: async () => { try { await navigator.clipboard.writeText(url); toast("Copied", "ok"); } catch { toast("Copy it from the box", "warn"); } } }), h("a", { class: "btn gray small", href: url, target: "_blank", rel: "noopener", text: "Open" })) : h("p", { class: "muted small", text: "Link the app first to get your page." }),
        h("label", { class: "ovs-row" }, h("span", { text: "Each viewer can send" }), lim),
        noteRow(w),
        w.pending ? h("div", { class: "row" }, h("span", { class: "muted small", text: `${w.pending} waiting for Streamify` }), h("button", { type: "button", class: "btn gray small", text: "Clear them", onclick: () => save({ clear: true }) })) : null,
        h("p", { class: "muted small" }, "Viewers sign in with Discord to request, so you can see who asked and spam stays out. Requests only go through while Streamify is open and playing. Needs the latest Streamify release. With chat commands on, ", h("code", { text: "!requestpage" }), " posts the link."));
    }

    // A line viewers see at the top of the request page
    function noteRow(w) {
      const note = h("input", { type: "text", maxlength: "200", value: w.note || "", placeholder: "Pick something good!" });
      const save = h("button", { type: "button", class: "btn gray small", text: "Save" });
      save.addEventListener("click", () => busy(save, async () => { d = { ...d, ...(await api("/api/streamify/requests", { note: note.value })) }; toast("Saved.", "ok"); }));
      return h("label", { class: "sfy-note" }, h("span", { text: "Message to viewers" }), h("div", { class: "row" }, note, save));
    }

    const STATUS = { pending: "Waiting", taken: "Adding", ok: "In the queue", failed: "Didn't make it" };
    function drawLog() {
      const w = d.webreq || {}, log = w.log || [], out = new Set((w.blocked || []).map(b => b.id));
      const act = (b, body, said) => b.addEventListener("click", () => busy(b, async () => { d = { ...d, ...(await api("/api/streamify/requests", body)) }; drawLog(); toast(said, "ok"); }));
      logBox.replaceChildren(h("h3", { text: "From your request page" }),
        log.length ? h("ul", { class: "sfy-log" }, ...log.map(r => {
          const b = h("button", { type: "button", class: "btn gray small", text: out.has(r.by) ? "Unblock" : "Block" });
          act(b, out.has(r.by) ? { unblock: r.by } : { block: r.by }, out.has(r.by) ? `${r.name} can request again.` : `${r.name} can't use your request page.`);
          return h("li", {}, h("div", {}, h("strong", { text: r.track }), h("span", { class: "muted small", text: `${r.name}, ${ago(r.at)}${r.message && r.status === "failed" ? ": " + r.message : ""}` })), h("span", { class: "chip sfy-st-" + r.status, text: STATUS[r.status] || r.status }), b);
        })) : h("p", { class: "muted", text: "Requests viewers send from the web page land here, with whether each one made it into your queue." }),
        (w.blocked || []).length ? h("details", {}, h("summary", { text: `Blocked viewers (${w.blocked.length})` }), h("ul", { class: "sfy-log" }, ...w.blocked.map(v => {
          const b = h("button", { type: "button", class: "btn gray small", text: "Unblock" }); act(b, { unblock: v.id }, `${v.name} can request again.`);
          return h("li", {}, h("div", {}, h("strong", { text: v.name })), b);
        }))) : null);
    }

    // The Stats tab: pick a stretch of time and see what got played, when, and who asked
    async function drawBigStats() {
      const pick = h("div", { class: "chips" }, ...[[7, "7 days"], [30, "30 days"], [90, "90 days"], [0, "All time"]].map(([n, label]) => h("button", { type: "button", class: "tab small" + (n === statDays ? " active" : ""), text: label, onclick: () => { statDays = n; drawBigStats(); } })));
      const body = h("div", { class: "muted", text: "Loading…" });
      statsBig.replaceChildren(pick, body);
      let s;
      try { s = await api(`/api/streamify/stats?days=${statDays}&tz=${-new Date().getTimezoneOffset()}`); }
      catch (e) { body.className = ""; body.replaceChildren(h("div", { class: "notice warn", text: e.message })); return; }
      body.className = "sfy-stats";
      if (!s.plays) { body.replaceChildren(h("div", { class: "panel" }, h("p", { class: "muted", text: "Nothing played in this stretch yet. Leave Streamify open while you stream and it fills in by itself." }))); return; }
      const tile = (n, label) => h("div", { class: "sfy-tile" }, h("b", { text: typeof n === "number" ? n.toLocaleString() : n }), h("span", { class: "muted small", text: label }));
      const hourName = x => new Date(2020, 0, 1, x).toLocaleTimeString(undefined, { hour: "numeric" });
      const bars = (vals, name, every) => { const max = Math.max(1, ...vals); return h("div", { class: "sfy-bars", role: "img", "aria-label": "Busiest: " + name(vals.indexOf(max)) }, ...vals.map((v, i) => h("div", { class: "sfy-bar" + (v === max ? " top" : ""), title: `${name(i)}: ${v} song${v === 1 ? "" : "s"}` }, h("i", { style: `height:${Math.max(2, Math.round(v / max * 100))}%` }), h("small", { text: i % every ? "" : name(i) })))); };
      const ranked = (rows, main, sub, n) => { const max = Math.max(1, ...rows.map(n)); return rows.length ? h("ol", { class: "sfy-rank" }, ...rows.map(r => h("li", { style: `--w:${Math.round(n(r) / max * 100)}%` }, h("strong", { text: main(r) }), sub(r) ? h("span", { class: "muted small", text: sub(r) }) : null, h("b", { text: n(r).toLocaleString() })))) : h("p", { class: "muted small", text: "Nothing yet." }); };
      const card = (title, ...kids) => h("div", { class: "panel" }, h("h3", { text: title }), ...kids);
      const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      body.replaceChildren(
        h("div", { class: "sfy-tiles" }, tile(s.plays, "songs played"), tile(s.songs, "different songs"), tile(Math.round(s.requests / s.plays * 100) + "%", "picked by viewers"), tile(s.people, "viewers who asked"), tile(s.days, "days with music")),
        h("div", { class: "sfy-grid even" },
          card("What time you play music", bars(s.hours, hourName, 6)), card("Which days", bars(s.weekdays, i => DAYS[i].slice(0, 3), 1)),
          card("Top songs", ranked(s.top, r => r.title, r => r.artist, r => r.plays)), card("Top artists", ranked(s.artists, r => r.name, () => "", r => r.plays)),
          card("Who asks the most", ranked(s.requesters, r => r.name, () => "", r => r.plays)),
          card("Chat's favorites", s.loved.length ? ranked(s.loved, r => r.title, r => r.artist, r => r.likes) : h("p", { class: "muted small" }, "Put the song vote overlay on stream and the songs chat likes most show up here."))));
    }

    function setlistPart() {
      const sl = d.setlist || {};
      const tog = h("input", { type: "checkbox", checked: Boolean(sl.on) });
      tog.addEventListener("change", () => busy(tog, async () => { try { d = { ...d, ...(await api("/api/streamify/setlist", { on: tog.checked })) }; drawChat(); toast(tog.checked ? "Your setlist is public." : "Your setlist is private again.", "ok"); } catch (e) { toast(e.message, "error"); tog.checked = !tog.checked; } }));
      const url = sl.path ? location.origin + sl.path : null;
      return h("div", { class: "sfy-setlist" }, h("h3", { text: "Public setlist" }),
        h("label", { class: "ovs-check" }, tog, " Let viewers see every song I played each stream"),
        sl.on && url ? h("div", { class: "row" }, h("input", { type: "text", readonly: true, value: url, class: "ovs-url" }), h("button", { type: "button", class: "btn gray small", text: "Copy", onclick: async () => { try { await navigator.clipboard.writeText(url); toast("Copied", "ok"); } catch { toast("Copy it from the box", "warn"); } } }), h("a", { class: "btn gray small", href: url, target: "_blank", rel: "noopener", text: "Open" })) : null,
        h("p", { class: "muted small" }, sl.path ? "A page with each day's songs, who requested them and Spotify and YouTube links. With chat commands on, " : "Link the app first. ", sl.path ? h("code", { text: "!setlist" }) : null, sl.path ? " posts the link in chat." : ""));
    }

    function drawOverlays() {
      const add = (kind, label, cfg) => { const b = h("button", { class: "btn gray small", type: "button", text: "+ " + label }); b.addEventListener("click", () => busy(b, async () => { try { await api("/api/overlays", { action: "create", kind, config: cfg || {} }); toast(`Added. Find it in the Overlay studio.`, "ok"); } catch (e) { toast(e.message, "error"); } })); return b; };
      ovBox.replaceChildren(h("h3", { text: "Put it on stream" }),
        h("p", { class: "muted small", text: "One click adds an overlay to your Overlay studio, already hooked up to Streamify. Style it there and copy its link into OBS as a browser source." }),
        h("div", { class: "row wrap" }, add("requests", "Song requests"), add("history", "Recently played"), add("topsongs", "Top songs"), add("ticker", "Ticker with the song", { withSong: true, messages: ["Request a song with !sr"] })),
        h("p", { class: "muted small" }, "For the animated now-playing card (29 looks, seasonal colors, colors that match each cover and 18 visualizer shapes), the full-screen visualizer with 92 scenes, 16 of them set in our own Arcade games, and the dancing music pet, open the Now playing section of the ", h("a", { href: "/overlays", text: "Overlay studio" }), " and pick Streamify as the music source."));
    }

    function drawAbout() {
      aboutBox.replaceChildren(h("h3", { text: "Your data" }),
        h("p", { class: "muted small", text: "Your song history is kept for about a year so stats and the recap work. Delete it any time above; unlinking keeps it, deleting your account removes it." }));
    }

    async function publicView() {
      const SIGN = "/auth/login?next=streamify";
      app.replaceChildren(pageHead("Streamify", "Now playing and song requests for your stream. Free."), h("div", { class: "muted", text: "Loading…" }));
      try { d = await api("/api/streamify/public"); } catch { d = { release: null }; }
      drawHero();
      const lock = text => h("a", { class: "sfy-lock", href: SIGN }, "🔒 ", text);
      const feat = (icon, title, text, locked) => h("div", { class: "sfy-feat" }, h("div", { class: "sfy-feat-ic", text: icon }), h("h3", { text: title }), h("p", { class: "muted", text }), locked ? lock(locked) : null);
      const signBar = h("div", { class: "sfy-signbar" },
        h("div", {}, h("b", { text: "Sign in to unlock the dashboard" }), h("div", { class: "muted small", text: "Link the app, get your request page and setlist, add overlays in one click and see your stats. Free, with your Discord account." })),
        h("a", { class: "btn blue", href: SIGN, text: "Sign in with Discord" }));
      app.replaceChildren(pageHead("Streamify", "Now playing and song requests for your stream. Free."), hero,
        signBar,
        h("h2", { class: "sfy-h", text: "Make it look like yours" }),
        h("p", { class: "muted", text: "Seventeen themes, and most turn Home into something else. Pick one, mix them, or make your own. Four come with a supporter pass, and the Mac app has twelve of them as colors." }),
        h("div", { class: "sfy-looks" }, ...[["house", "Full house", "Viewers hold up the songs they want"], ["front", "Front row", "A crowd that waves signs"], ["setlist", "Set list", "Tonight on paper"], ["desk", "Mixing desk", "Faders and sound pads"], ["record", "Record shop", "The cover spins"], ["neon", "Neon arcade", "Front row at the club"]]
          .map(([id, name, text]) => h("figure", {}, h("img", { src: `/streamify/theme-${id}.webp`, alt: `Streamify with the ${name} theme`, width: "960", height: "512", loading: "lazy" }), h("figcaption", {}, h("b", { text: name }), h("span", { class: "muted", text }))))),
        h("p", {}, h("a", { href: "/streamify/help/themes", text: "See all the themes" })),
        h("h2", { class: "sfy-h", text: "What it does" }),
        h("div", { class: "sfy-feats" },
          feat("🎵", "Now playing on stream", "Shows the song you're playing from Spotify, YouTube Music or SoundCloud, with the cover and a progress bar. Works in OBS, Streamlabs, Meld and other streaming apps.", "Sign in to add the overlay"),
          feat("💬", "Song requests from chat", "Viewers type !sr with a song name or link, or spend channel points. Streamify finds it, checks your rules and lines it up.", null),
          feat("🔀", "Every source, one queue", "Viewers send Spotify, YouTube Music or SoundCloud links, whichever player you use. Your music pauses for their song and carries on after, and the overlay says where it's from. On Windows.", null),
          feat("🏁", "Games your chat plays", "Viewers race karts with !race, fight a boss, build a tower or shake a snow globe on your stream, all from Twitch chat.", "Sign in to add them"),
          feat("📻", "Live radio", "Put on a station and let it run. Your overlays show its songs and move to it, and a request fades the radio out until it's done. On Windows and Mac.", null),
          feat("🏎️", "Music for the game you're in", "Give each game or OBS scene its own station. With Lucado Booster open, chat can ask for your FPS and your PC too.", null),
          feat("🔎", "Find any song", "One search over your SoundCloud likes, favorites, history, YouTube Music and Spotify. Viewers can ask for your SoundCloud songs by name too. On Windows.", null),
          feat("🔗", "Any music link", "Apple Music, Deezer, TIDAL, Shazam or Bandcamp: viewers send what they have, and the same song plays on your Spotify or YouTube Music. They can take turns, and songs don't have to repeat. On Windows.", null),
          feat("📺", "Video requests", "Viewers send a YouTube video with !video, you say yes, and it plays on your stream. It can show the video of your YouTube Music songs too. On Windows.", "Sign in to show it on stream"),
          feat("🌐", "A music page for your viewers", "They open it on their phone, search for a song, see their place in line, and vote and bet with buttons. Put its code on your stream so they can scan it.", "Sign in to get your page"),
          feat("🎤", "Karaoke night", "Big lyrics on stream while you sing, chat claps, and you earn up to five stars. It only measures how loud your mic is. On Windows.", "Sign in to show it on stream"),
          feat("🎲", "Hit or miss", "Chat bets play coins on whether the room will love each song. How lively it gets decides. On Windows.", "Sign in to show it on stream"),
          feat("🎬", "Stream plan", "Starting soon, main show, be right back. One press changes the music, the scene, the timer and the requests. On Windows.", null),
          feat("📋", "Public setlists", "Every stream gets a page with each song you played, who asked for it, and chat's ratings.", "Sign in to turn it on"),
          feat("📊", "Stats and recaps", "Your top songs, top requesters and a day-by-day recap of every stream.", "Sign in to see yours"),
          feat("☁️", "SoundCloud between requests", "Play your own likes or playlists while nobody's requesting, with crossfade and shuffle.", null),
          feat("🎙️", "Quieter while you talk", "The music turns itself down when you speak and comes back when you stop. On Windows. It only measures how loud your mic is, and never records it.", null),
          feat("🎮", "Made for gaming", "A mini player that stays on top of your game, keyboard shortcuts for play, skip and volume, and pop-ups for new songs and requests. On Windows, with the mini player on Mac too.", null),
          feat("🔊", "Soundboard", "Search for sounds in the app, paste a link, upload or record your own, and trim them. Every pad gets a color and a shortcut, the music gets quieter while one plays, and chat can set them off with !sound or channel points. On Windows.", null),
          feat("✅", "Approve requests first", "Let every request wait until you say yes, right from your game. Decline one and the viewer gets their channel points back, if you made the reward in Streamify. On Windows.", null),
          feat("❤️", "Favorites and history", "Keep songs from any source with one press, search everything you've played, and put any of it back in the queue. On Windows.", null),
          feat("🎙️", "Do it by voice", "Say \"Streamify, skip this song\" and your hands stay on the game. It knows your sounds, counters and Actions by name, works offline and never records you. English, on Windows.", null),
          feat("🎧", "A DJ that reads the room", "Give it a list for calm, steady and hype. It feels how lively chat is and picks the next song to match, and learns which ones your chat loves. On Windows.", null),
          feat("💡", "Lights that follow the music", "Your room takes on the colors of the album cover, pulses softly with the beat, and glows for raids and subs. WLED, Philips Hue and Govee. On Windows.", null),
          feat("🔌", "Pass the aux", "One viewer picks the music while chat types keep or pass. Loved songs earn another turn, and boos send the aux to someone else. On Windows.", "Sign in to show it on stream"),
          feat("🏆", "Song brackets", "Your songs go head to head on stream, and chat votes until one is champion. On Windows.", "Sign in to show it on stream"),
          feat("📼", "Theme hours", "80s only, metal only, or one artist all night. Every request is checked, whatever app it's from. On Windows.", null),
          feat("💌", "Dedications", "Viewers add a message to a request, and it shows on stream when their song starts. On Windows.", "Sign in to show it on stream"),
          feat("🎆", "Your year in music", "Top songs, top artists and your numbers in one picture, ready to post. On Windows.", null),
          feat("⚔️", "Boss fights", "A monster shows up on stream and chat takes it down together. Every message is a hit, subs and cheers hit harder, and the top fighter picks the next song. On Windows.", "Sign in to show it on stream"),
          feat("🔲", "Stream bingo", "Chat calls what happens next on a board of your own running jokes. Raids, subs and your death counter tick squares by themselves. On Windows.", "Sign in to show it on stream"),
          feat("🎯", "Name that tune", "A music quiz with your own music. The song hides on your overlays until someone in chat gets it, with points, hints and a scoreboard. On Windows.", null),
          feat("🥊", "Walk-up music", "Your regulars get an entrance on stream: their name in lights and their own sound the first time they chat. On Windows.", null),
          feat("🕹️", "Music that follows your game", "Give each game or OBS scene its own list, and the music switches when it opens or goes live. On Windows.", null),
          feat("🗳️", "Chat picks what's next", "Three songs from your favorites with covers and live bars on stream, and chat votes 1, 2 or 3. On Windows.", "Sign in to show it on stream"),
          feat("💜", "Know your regulars", "Streaks, ranks and a card for every viewer with !me, so the people who always show up get noticed. On Windows.", null),
          feat("🖼️", "A poster for every stream", "A picture of the night with the top songs, the hype and who won the games, ready for your Discord. On Windows.", null),
          feat("📌", "Chapters that write themselves", "Every song and highlight with its time, marked when chat goes wild and ready to paste under your video. On Windows.", null),
          feat("🔢", "Counters and timers", "Deaths, wins, countdowns and stopwatches in OBS, run from the app, a shortcut, chat or an Action. On Windows.", null),
          feat("🔖", "Picks up where you left off", "Your page, searches, open windows and waiting requests are still there after a restart. On Windows.", null),
          feat("🛟", "Help inside the app", "Report a problem or ask a question without leaving Streamify, and read the answer right there. On Windows.", null),
          feat("🚫", "You stay in control", "Block artists, songs or users, skip explicit songs, cap song length and set limits per viewer.", null),
          feat("🎤", "Synced lyrics on stream", "The words to whatever's playing, in time with the song, in seven styles from karaoke fill to a neon sign.", "Sign in to add it"),
          feat("👾", "Your chat, as characters", "Everyone who chats walks on as their own little character with their message over their head. They dance to the beat, cheer when their song comes on, and raids march a crowd on.", "Sign in to add it"),
          feat("🔥", "Hype meter and song votes", "A meter that fills as chat gets louder and the music hits harder, and chat rating each song 1 to 5.", "Sign in to add them"),
          feat("🌌", "A visualizer that's really in time", "92 full-screen scenes, 16 of them worlds from our own Arcade games, and a camera frame that pulse to the music you're hearing, straight from your PC.", "Sign in to add them"),
          feat("🎬", "Credits at the end", "Every song from the stream rolls past like movie credits, with who asked for each and the top requesters.", "Sign in to add it"),
          feat("🎨", "Theme packs and 29 looks", "One click styles every overlay to match, from Synthwave Drive to Lo-fi Café, and Add to OBS drops them straight into your scene.", "Sign in to open the studio")),
        h("h2", { class: "sfy-h", text: "How it works" }),
        h("ol", { class: "sfy-steps sfy-steps-big" },
          h("li", {}, h("b", { text: "Download and open Streamify." }), " It walks you through connecting your music and Twitch."),
          h("li", {}, h("b", { text: "Click Sign in in Streamify." }), " Approve the code here and the app links itself to your account."),
          h("li", {}, h("b", { text: "Pick a theme pack and add your overlays." }), " In the app's Studio, Add to OBS puts each one in your scene. Your chat starts picking the music.")),
        h("div", { class: "sfy-signbar sfy-signbar-end" },
          h("div", {}, h("b", { text: "Ready when you are" }), h("div", { class: "muted small", text: "Download the app, then sign in to link it." })),
          h("div", { class: "row" }, d.release && d.release.download ? h("a", { class: "btn gray", href: d.release.download, text: "Download for Windows" }) : null, h("a", { class: "btn blue", href: SIGN, text: "Sign in with Discord" }))));
    }

    // Viewer memory: everyone who got a song played, what they like, and your own notes and tags on them.
    const TAGS = ["Regular", "VIP", "Mod", "Friend", "New"];
    function drawViewers(q = "") {
      const search = h("input", { type: "search", placeholder: "Find a viewer", value: q, "aria-label": "Find a viewer" });
      const list = h("div", { class: "sfy-viewers" }, h("div", { class: "muted small", text: "Loading…" }));
      const detail = h("div", { class: "sfy-vdetail" });
      let t = 0;
      search.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => fill(search.value.trim()), 250); });
      viewersBox.replaceChildren(h("h3", { text: "Your viewers" }),
        h("p", { class: "muted small" }, "Everyone who's had a song played, with what they like. Add notes and tags only you can see. In chat, viewers can type ", h("code", { text: "!mysongs" }), " to see their own top picks."),
        search, list, detail);
      async function fill(term) {
        try {
          const r = await api("/api/streamify/viewers?q=" + encodeURIComponent(term));
          if (!r.viewers.length) { list.replaceChildren(h("div", { class: "muted small", text: term ? "Nobody by that name yet." : "When requested songs play, the people who asked show up here." })); return; }
          list.replaceChildren(...r.viewers.map(v => {
            const b = h("button", { type: "button", class: "sfy-vrow" }, h("b", { text: v.name }),
              h("span", { class: "muted small", text: `${v.n} song${v.n === 1 ? "" : "s"} · last ${ago(v.last)}` }),
              h("span", { class: "sfy-vtags" }, ...v.tags.map(x => h("i", { text: x }))));
            b.addEventListener("click", () => open(v.name));
            return b;
          }));
        } catch (e) { list.replaceChildren(h("div", { class: "notice warn", text: e.message })); }
      }
      async function open(name) {
        detail.replaceChildren(h("div", { class: "muted small", text: "Loading…" }));
        try {
          const v = (await api("/api/streamify/viewer?name=" + encodeURIComponent(name))).viewer;
          const note = h("textarea", { rows: "3", maxlength: "1000", placeholder: "Notes only you can see, like \"loves synthwave\" or \"raided us in May\"" }); note.value = v.note || "";
          const chosen = new Set(v.tags);
          const tagRow = h("div", { class: "row wrap" }, ...TAGS.map(x => { const c = h("button", { type: "button", class: "chip" + (chosen.has(x) ? " on" : ""), text: x }); c.addEventListener("click", () => { chosen.has(x) ? chosen.delete(x) : chosen.add(x); c.classList.toggle("on"); }); return c; }));
          const save = h("button", { type: "button", class: "btn small", text: "Save" });
          save.addEventListener("click", () => busy(save, async () => { await api("/api/streamify/viewer", { name: v.name, note: note.value, tags: [...chosen] }); toast("Saved.", "ok"); fill(search.value.trim()); }));
          const day = ms => new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
          detail.replaceChildren(
            h("div", { class: "sfy-vhead" }, h("h3", { text: v.name }), h("span", { class: "muted small", text: `First request ${day(v.first)} · ${v.n} songs over ${v.days} stream day${v.days === 1 ? "" : "s"}` })),
            v.artists.length ? h("p", { class: "small" }, h("b", { text: "Favorite artists: " }), v.artists.map(a => a.artist).join(", ")) : null,
            h("div", { class: "sfy-vcols" },
              h("div", {}, h("h4", { text: "Most requested" }), ...v.top.map(x => h("div", { class: "sfy-vsong" }, art(x.cover, "sfy-vart"), h("span", { text: `${x.title}${x.artist ? " · " + x.artist : ""}` }), h("b", { class: "muted small", text: x.n > 1 ? `×${x.n}` : "" })))),
              h("div", {}, h("h4", { text: "Recent" }), ...v.recent.slice(0, 6).map(x => h("div", { class: "sfy-vsong" }, art(x.cover, "sfy-vart"), h("span", { text: `${x.title}${x.artist ? " · " + x.artist : ""}` }), h("span", { class: "muted small", text: ago(x.at) }))))),
            h("h4", { text: "Your notes" }), tagRow, note, h("div", { class: "row" }, save));
        } catch (e) { detail.replaceChildren(h("div", { class: "notice warn", text: e.message })); }
      }
      fill(q);
    }

    function drawAll() { drawViewers(); drawHero(); drawLink(); drawNow(); drawQueue(); drawStats(); drawChat(); drawWebReq(); drawLog(); drawOverlays(); drawAbout(); }

    const pageBody = h("div", { class: "sfy-page" });
    const tabRow = h("div", { class: "tabs sfy-tabs", role: "tablist" }, ...TABS.map(([id, label]) => h("button", { type: "button", role: "tab", class: "tab", "data-tab": id, text: label, onclick: () => show(id, true) })));
    function show(id, push) {
      tab = id;
      for (const b of tabRow.children) { const on = b.dataset.tab === id; b.classList.toggle("active", on); b.setAttribute("aria-selected", String(on)); }
      if (push) { const u = new URL(location.href); if (id) u.searchParams.set("tab", id); else u.searchParams.delete("tab"); history.replaceState(history.state, "", u); }
      const two = (l, r) => h("div", { class: "sfy-grid" }, h("div", {}, ...l), h("div", {}, ...r));
      pageBody.replaceChildren(...({
        "": () => [IN_APP ? null : hero, d.linked ? null : linkBox, two([nowBox, ovBox], [queueBox, statsBox])].filter(Boolean),
        requests: () => [two([queueBox, logBox], [reqBox])],
        chat: () => [chatBox],
        viewers: () => [viewersBox],
        stats: () => { drawBigStats(); return [statsBig]; },
        setlists: () => [two([recapBox], [setBox])],
        account: () => [two([linkBox], [aboutBox])]
      })[id]());
    }

    async function load(first) {
      try {
        d = await api("/api/streamify");
        if (first) { drawAll(); drawRecap(); }
        else { drawNow(); drawQueue(); if (tab === "requests" && !logBox.contains(document.activeElement)) drawLog(); }
      } catch (e) { if (first) app.replaceChildren(pageHead("Streamify", ""), h("div", { class: "notice warn", text: e.message })); }
      clearTimeout(poll);
      poll = setTimeout(() => { if (document.body.contains(pageBody)) load(false); }, 15_000); // keeps the song and queue fresh while the page is open
    }

    // Not signed in: show what Streamify does, with the download, and a nudge to sign in on each part that needs an account.
    if (!ctx.state || !ctx.state.me) return publicView();

    app.replaceChildren(pageHead("Streamify", "Now playing and Twitch song requests for your stream, with overlays and stats here."), h("div", { class: "muted", text: "Loading…" }));
    await load(true);
    if (d) app.replaceChildren(...(IN_APP ? [] : [pageHead("Streamify", "Now playing and Twitch song requests for your stream, with overlays and stats here."), tabRow]), pageBody);
    if (d) show(tab, false);
  }
  // Approving the Streamify app's sign-in: the app shows a code and opens this page; you check the code matches and link it.
  async function linkView(ctx) {
    const { api, app, busy, h, pageHead, state } = ctx;
    const code = String(new URLSearchParams(location.search).get("code") || "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 9);
    const head = pageHead("Sign in to Streamify", "Link the Streamify app on your PC to your account.");
    const card = h("div", { class: "panel sfy-link" });
    app.replaceChildren(head, card);
    const big = h("div", { class: "sfy-code", text: code || "????-????" });
    if (!/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) { card.replaceChildren(h("h3", { text: "No code here" }), h("p", { class: "muted", text: "Click Sign in in the Streamify app and it opens this page with your code." })); return; }
    if (!state.me) {
      card.replaceChildren(h("img", { src: "/streamify/logo.png", alt: "", class: "sfy-logo", width: "64", height: "64" }), h("h3", { text: "Sign in to link the app" }), big,
        h("p", { class: "muted", text: "Make sure this code matches the one in the app, then sign in with Discord to link it." }),
        h("a", { class: "btn blue", href: "/auth/login?next=sfylink-" + code, text: "Sign in with Discord" }));
      return;
    }
    let info;
    try { info = await api("/api/streamify/link-app?code=" + encodeURIComponent(code)); }
    catch (e) { card.replaceChildren(h("h3", { text: "This code didn't work" }), h("p", { class: "muted", text: e.message })); return; }
    const booster = info.app === "booster", name = booster ? "Lucado Booster" : "Streamify", logo = booster ? "/booster-logo.png" : "/streamify/logo.png";
    const go = h("button", { class: "btn blue", type: "button", text: "Link this PC" });
    const who = state.me.globalName || state.me.username || state.me.name || "your account";
    go.addEventListener("click", () => busy(go, async () => {
      await api("/api/streamify/link-app", { code });
      card.replaceChildren(h("div", { class: "sfy-done", text: "✓" }), h("h3", { text: name + " is signed in" }),
        h("p", { class: "muted", text: `${info.device} is linked to ${who}. Head back to ${name}, it picks this up by itself in a second or two. You can close this page.` }));
    }));
    card.replaceChildren(h("img", { src: logo, alt: "", class: "sfy-logo", width: "64", height: "64" }), h("h3", { text: `Link ${info.device} to ${who}?` }), big,
      h("p", { class: "muted", text: `Check this code matches the one showing in ${name}. If you didn't just press Sign in in ${name}, close this page.` }),
      h("div", { class: "row" }, go),
      h("p", { class: "muted small", text: booster ? "Your Game Junkies page can then show the game you're in and your PC. You pick what's shared in the app." : "Signing in a new PC signs out any other PC using your Streamify account. Your history, overlays and links stay the same." }));
  }
  root.StreamifyUI = { view, linkView };
})(window);
