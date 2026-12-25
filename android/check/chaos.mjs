// Stands between the app and the stand-in site and makes things go wrong on purpose: GET /__mode?m=ok|fail|slow|empty|odd|drop|long
import http from "node:http";
const to = Number(process.argv[2] || 3000), port = Number(process.argv[3] || 3002); let mode = "ok";
const every = (v, f, k) => Array.isArray(v) ? f(v.map(x => every(x, f)), k) : v && typeof v === "object" ? f(Object.fromEntries(Object.entries(v).map(([n, x]) => [n, every(x, f, n)])), k) : f(v, k);
const bend = {
    empty: d => every(d, v => Array.isArray(v) ? [] : v),
    odd: d => every(d, (v, k) => v && typeof v === "object" ? v : /^(id|slug|itad_id|signedIn|joined)$/.test(k ?? "") ? v : null),
    twice: d => every(d, v => Array.isArray(v) ? [...v, ...v] : v),
    long: d => every(d, (v, k) => typeof v === "string" && !/id|url|slug|image|art|path|cover|avatar|kind|status|state|store|code|currency|region|tz|theme|key|at$/i.test(k ?? "") && !/^(https?:|\/|#)/.test(v) ? (v + " and a very long rest of the name that nobody planned for ").repeat(4).trim() : typeof v === "number" && !/id|at$|t$|start|end|expir|date|year/i.test(k ?? "") ? v * 1e6 + .123 : v)
};
http.createServer(async (q, s) => {
    const u = new URL(q.url, "http://x"); if (u.pathname === "/__mode") { mode = u.searchParams.get("m"); s.end(mode); return; }
    const chunks = []; for await (const c of q) chunks.push(c); const data = q.method === "GET", vital = /\/(me|token)$/.test(u.pathname);
    if (mode === "fail" && !vital) { s.writeHead(500, { "Content-Type": "application/json" }); return s.end('{"error":"The server had a problem. Try again in a minute."}'); }
    if (mode === "slow" && !vital) await new Promise(r => setTimeout(r, 12000));
    const up = http.request({ port: to, path: q.url, method: q.method, headers: { ...q.headers, host: "localhost:" + to, "accept-encoding": "identity" } }, r => {
        const got = []; r.on("data", c => got.push(c)); r.on("end", () => {
            let b = Buffer.concat(got); const h = { ...r.headers }; delete h["content-length"]; delete h["transfer-encoding"];
            if (data && bend[mode] && !vital && r.statusCode === 200 && /json/.test(h["content-type"] ?? "")) try { b = Buffer.from(JSON.stringify(bend[mode](JSON.parse(b)))); } catch { /* as it was */ }
            if (mode === "drop" && !vital && data) { s.writeHead(200, { ...h, "content-length": b.length + 500 }); s.write(b.subarray(0, Math.ceil(b.length / 2))); return setTimeout(() => s.destroy(), 150); } // the connection goes in the middle of an answer
            s.writeHead(r.statusCode, h); s.end(b);
        });
    }); up.on("error", () => { s.writeHead(502); s.end(); }); up.end(Buffer.concat(chunks));
}).listen(port, () => console.log("chaos ready"));
