// The crowd prank: fills an island with people who aren't there. They drop in, walk the roads, drive, dance, sit about, throw
// snowballs and talk, and one of them leaves whenever somebody real needs the room.
import { I, height } from "../public/town/land.js";
import { heart, here, onPlanet } from "../public/town/worldspots.js";
import { byDim } from "../public/town/planets.js";
import * as G from "../public/town/gear.js";
import { ARRIVE } from "../public/town/far.js";
import { wayTo } from "../public/town/route.js";
import { groundAt, push } from "../public/town/solid.js";
import { DANCES } from "../public/town/dances.js";

export const FULL = 80, RIDES = 9;
const A = Object.fromEntries(G.MOVES.map((k, i) => [k, i])), pick = (L, r = Math.random) => L[Math.floor(r() * L.length)], { hypot, min, max, atan2, sin, cos } = Math;
const NAMES = "mossy_kev,TacoTuesdayy,Nyxx,brennan04,lil_waffle,DadOf3Gaming,Quinnzel,ghostpepper,SleepyJess,marcus.exe,OhNoItsBo,kay_dee,Rustbucket,PixelPenny,tj_the_dj,Bogwitch,CoachRay,zoomies,Hollis,ItsJustMeg,ramen4breakfast,Dizzy,NotAPlumber,ellie_b,Cardboard,WrongTurn,TheRealGary,soupseason,Mika,jaybird77,Fennel,crunchwrap,LadyLag,benji__,OneMoreGame,Tater,velvetmoth,Sir Naps,kiki,HotDogWater,Dexter R,plumcake,Skid,AuntieAim,noodle_arm,Wes,buttonmash,Lark,Dusty P,mild_salsa,Juno,GrassToucher,Otis,peachfuzz,Bricks,sunny.d,Goose,AFK_Andy,Rook22,mangojay,Tilly,Big Steve,lowbattery,Cleo,socks_only,Harvey,PotatoAim,nightowl_nat,Frankie,Beans,crisp,Marlow,snack_attack,Remi,Tuck,laggin_larry,Opal,Biscuit Bandit,Vinny,wobbles,Hazel,Clutch Karen,Iggy,toast.,Maude,Sprocket".split(",");
const LINES = ["anyone wanna race?", "where do you get the good glider", "this place is huge", "lol", "who's building over there", "nice", "brb", "how do i get to the volcano", "I found a chest!!", "ok who threw that", "anybody selling wood", "the view from the peak is so good", "wait there's a DUNGEON?", "haha", "following you", "meet at the plaza?", "my house is almost done", "I keep falling in the lake", "gg", "how much is the crown", "is there fishing here", "that car is sick", "one sec", "the train goes everywhere btw", "somebody dance with me", "ooh what's that", "my cat just walked on the keyboard", "first time here, this is great", "how do you open the map", "press M", "ty!", "who wants to do the Underkeep", "I'm so lost", "same", "look behind you", "new year's is gonna be good here"];
const HELLOS = ["hey", "hi!", "yo", "hello hello", "heyy", "sup", "hey, what's up"], BACK = ["lol", "true", "haha yeah", "fr", "wait what", "same", "nice", "ok ok", "sure", "one sec", "I was just thinking that"], EMOTES = ["wave", "cheer", "clap", "laugh", "think", "point", "flex"];
const feet = (x, z, y) => { const g = groundAt(x, z, y); return g < -0.9 ? -0.95 : g; }, turn = (a, b, k) => a + atan2(sin(b - a), cos(b - a)) * min(1, k);

export function makeCrowd({ emit, card, modes, rideView, clock = Date.now, rand = Math.random }) {
    const all = T => (T.crowd ? [...T.crowd.values()] : []), away = b => ({ x: b.x, z: b.z }), dance = Object.keys(DANCES).filter(k => !["phone", "chat", "foldarms"].includes(k));
    const spot = () => { for (let n = 0; n < 12; n++) { const q = pick(I.places, rand), [x, z] = ARRIVE[q.id] ?? [q.x, q.z + (q.flat ?? 6) * 0.9], a = rand() * 6.283, r = rand() * 9, u = x + sin(a) * r, w = z + cos(a) * r; if (height(u, w) > 1) return [u, w]; } return [0, 30]; };
    /** Which worlds have somebody on them to keep company. */
    const worlds = T => { const c = T.chaos?.get("crowd"), S = new Set([...T.players.values()].filter(p => !p.bot && onPlanet(p.dim)).map(p => p.dim)); return [...S].filter(d => here(c, d)); }, out_ = d => { const [x, z] = heart(d); for (let i = 0; i < 20; i++) { const a = rand() * 6.283, r = 6 + rand() * 46, u = x + sin(a) * r, w = z + cos(a) * r; if (abs_(height(u, w) - height(x, z)) < 9) return [u, w]; } return [x, z]; }, abs_ = Math.abs;
    function add(T, now) {
        const used = new Set([...T.players.values(), ...all(T)].map(p => p.name)), free = NAMES.filter(n => !used.has(n)), b = modes.islander(T.crowd.size, []), W = worlds(T), home = [...T.players.values()].some(p => !p.dim) && here(T.chaos?.get("crowd"), 0), dim = W.length && (!home || rand() < 0.5) ? pick(W, rand) : 0, [x, z] = dim ? out_(dim) : rand() < 0.45 ? [sin(rand() * 6.283) * 26, 12 + cos(rand() * 6.283) * 26] : spot();
        Object.assign(b, { id: `c${now.toString(36)}${T.crowdN = (T.crowdN ?? 0) + 1}`, name: pick(free.length ? free : NAMES, rand), bot: true, crowd: 1, ...(dim ? { dim } : {}), lv: 1 + Math.floor(rand() ** 2.2 * 46), x, z, y: height(x, z) + 130 + rand() * 60, vy: -24, sky: true, anim: A.dive, held: pick(["pick", "none", "none", "pick"], rand), pace: 0.85 + rand() * 0.3, path: [], rest: 0, side: (rand() - 0.5) * 5 });
        T.crowd.set(b.id, b); emit(T, { e: "join", ...card(T, b) });
    }
    function drop(T, b) { park(T, b); T.crowd.delete(b.id); emit(T, { e: "leave", id: b.id }); }
    function park(T, b) { const r = b.ride; if (!r) return; b.ride = null; if (T.rides[r.id] === r && r.by === b.id) { r.by = r.with; r.with = null; if (!r.by) { r.gone = true; emit(T, { e: "rideoff", id: r.id }); } else emit(T, { e: "ride", r: rideView(r) }); } }
    function drive(T, b) {
        let id = T.rides.findIndex(q => q.gone); if (id < 0) id = T.rides.length; const r = T.rides[id] = { id, k: "buggy", c: pick(["#ff5a4a", "#ffcf33", "#4da3ff", "#7ccf3f", "#ff6fae"], rand), x: b.x, y: b.y + 0.1, z: b.z, yaw: b.yaw, p: 0, r: 0, by: b.id, with: null, hx: b.x, hz: b.z, left: 0, staff: true }; b.ride = r; emit(T, { e: "ride", r: rideView(r) });
    }
    const say = (T, b, text) => { T.crowdSaid = clock(); emit(T, { e: "chat", d: b.dim ?? 0, id: b.id, name: b.name, text, r: 0 }); };
    /** What to do next, once somebody's got where they were going. */
    function plan(T, b, now) {
        const q = rand(), real = [...T.players.values()].filter(p => !p.dead && (p.dim ?? 0) === (b.dim ?? 0) && !p.ghost && hypot(p.x - b.x, p.z - b.z) < 60);
        if (q < 0.16) { emit(T, { e: "emote", id: b.id, k: pick(dance, rand) }); b.rest = now + 5000 + rand() * 9000; return; }
        if (q < 0.24) { emit(T, { e: "emote", id: b.id, k: pick(EMOTES, rand) }); b.rest = now + 2500 + rand() * 2000; return; }
        if (q < 0.3) { b.sit = true; b.rest = now + 6000 + rand() * 12000; return; }
        if (q < 0.36 && real.length) { const p = pick(real, rand), d = hypot(p.x - b.x, p.z - b.z) || 1; if (d < 24) { b.yaw = atan2(b.x - p.x, b.z - p.z); emit(T, { e: "throw", id: b.id, k: "ball", o: [b.x, b.y + 1.5, b.z], v: [(p.x - b.x) / d * 17, 4 + d * 0.16, (p.z - b.z) / d * 17] }); b.rest = now + 900 + rand() * 1500; return; } }
        const near = rand() < 0.5; let to; if (real.length && rand() < 0.3) { const p = pick(real, rand), a = rand() * 6.283; to = [p.x + sin(a) * 3, p.z + cos(a) * 3]; } else if (near || b.dim) { const a = rand() * 6.283, r = 6 + rand() * 24; to = [b.x + sin(a) * r, b.z + cos(a) * r]; } else to = spot();
        if (height(to[0], to[1]) < (b.dim ? (byDim(b.dim)?.sea ?? -99) + 0.6 : 0.6)) { b.rest = now + 500; return; } const d = hypot(to[0] - b.x, to[1] - b.z), P = d > 60 && !b.dim ? wayTo(b.x, b.z, ...to) : null; b.path = d < 60 ? [to] : [...(P?.p ?? P ?? [])].map(p => [p[0], p[1]]).concat([to]); b.stuck = 0; b.run = d > 25 || rand() < 0.4;
        if (d > 160 && !b.dim && !b.ride && all(T).filter(o => o.ride).length < RIDES && rand() < 0.7) drive(T, b); else if (d < 60) park(T, b);
    }
    function live(T, b, now, dt) {
        if (b.dead) { b.go = 0; if (now > (b.back ??= now + G.RESPAWN_MS)) { const [x, z] = b.dim ? out_(b.dim) : spot(); Object.assign(b, { x, z, y: feet(x, z, height(x, z) + 1), hp: G.HP, dead: false, back: null, path: [], safe: now + 4000 }); emit(T, { e: "up", id: b.id, x: b.x, y: b.y, z: b.z }); } return; }
        if (b.hp < G.HP && now - b.hurt > G.REGEN_AFTER) b.hp = min(G.HP, b.hp + 15 * dt);
        if (b.sky) { const g = feet(b.x, b.z, b.y), low = b.y - g < 55; b.vy += ((low ? -9 : -27) - b.vy) * min(1, dt * 3); b.y += b.vy * dt; b.anim = low ? A.glide : A.dive; if (low) { b.x += -sin(b.yaw) * 5 * dt; b.z += -cos(b.yaw) * 5 * dt; b.yaw += dt * 0.35; } if (b.y <= feet(b.x, b.z, b.y + 1.5)) { b.sky = false; b.y = feet(b.x, b.z, b.y + 2); b.rest = now + 400 + rand() * 1800; } return; }
        const step = b.path[0]; if (!step) { b.go = 0; if (b.ride && now > b.rest) park(T, b); b.anim = b.ride ? A.drive : b.y < -0.5 ? A.swim : b.sit ? A.floor : A.idle; if (now > b.rest) { b.sit = false; plan(T, b, now); } return; }
        const dx = step[0] - b.x, dz = step[1] - b.z, d = hypot(dx, dz), fast = b.ride ? 13 : (b.run ? 7.6 : 4.4) * b.pace * (b.y < -0.5 ? 0.55 : 1); if (d < (b.ride ? 5 : 1.4)) { b.path.shift(); if (!b.path.length) b.rest = now + 600 + rand() * 3500; return; }
        const want = atan2(-dx, -dz); b.yaw = turn(b.yaw, want, dt * (b.ride ? 3 : 8)); const s = fast * dt, p = { x: b.x - sin(b.yaw) * s, z: b.z - cos(b.yaw) * s }; push(p, b.y + 0.2, b.ride ? 1.1 : 0.4, 1.7); const y = feet(p.x, p.z, b.y + 1.3), gone = hypot(p.x - b.x, p.z - b.z);
        if (y - b.y > 1.25 || gone < s * 0.25) { b.stuck = (b.stuck ?? 0) + dt; b.yaw += (b.side > 0 ? 1 : -1) * dt * 5; if (b.stuck > 2.5) { park(T, b); b.path = []; b.rest = now + 300; b.side = -b.side; b.stuck = 0; } } else { b.stuck = max(0, (b.stuck ?? 0) - dt * 0.5); b.x = p.x; b.z = p.z; }
        const g = feet(b.x, b.z, b.y + 1.3); b.fall = g < b.y - 0.4 ? (b.fall ?? 0) + 26 * dt : 0; b.y = b.fall ? max(g, b.y - b.fall * dt) : g; b.go = fast; b.anim = b.ride ? A.drive : b.fall > 6 ? A.fall : b.y < -0.5 ? A.swim : A.move;
        if (b.ride) { const r = b.ride; if (T.rides[r.id] !== r || r.gone || r.by !== b.id) { b.ride = null; return; } const ahead = feet(b.x - sin(b.yaw) * 1.5, b.z - cos(b.yaw) * 1.5, b.y + 1.5); Object.assign(r, { x: b.x, y: b.y + 0.05, z: b.z, yaw: b.yaw, p: atan2(ahead - b.y, 1.5) * 0.7, moved: true }); }
    }
    return {
        bots: all, get: (T, id) => T.crowd?.get(id) ?? null,
        /** Somebody real said something nearby, so somebody might answer. */
        heard(T, p, text) { const L = all(T).filter(b => !b.sky && !b.dead && hypot(b.x - p.x, b.z - p.z) < 40).sort((a, b) => hypot(a.x - p.x, a.z - p.z) - hypot(b.x - p.x, b.z - p.z)), b = L[0], hi = /\b(hi|hey|hello|yo|sup|hiya)\b/i.test(text); if (!b || rand() > (hi ? 0.95 : 0.55) || T.crowdAnswer) return; T.crowdAnswer = { id: b.id, at: clock() + 1400 + rand() * 2200, text: hi ? pick(HELLOS, rand) : pick(BACK, rand), hi, p: away(p) }; },
        tick(T, now, dt) {
            const on = T.chaos?.has("crowd"); if (!on && !T.crowd) return; T.crowd ??= new Map(); const n = T.crowd.size;
            if (!on) { if (!n) { T.crowd = null; T.crowdAnswer = null; return; } if (now > (T.crowdAt ?? 0)) { T.crowdAt = now + 160; drop(T, T.crowd.values().next().value); } }
            else { const room = max(0, FULL - T.players.size - modes.bots(T).length); if (n > room) drop(T, pick(all(T), rand)); else if (n < room && now > (T.crowdAt ?? 0)) { T.crowdAt = now + (n < 25 ? 180 : 420) * (0.5 + rand()); add(T, now); } }
            for (const b of T.crowd.values()) live(T, b, now, dt); const q = T.crowdAnswer; if (q && now > q.at) { T.crowdAnswer = null; const b = T.crowd.get(q.id); if (b) { say(T, b, q.text); if (!b.path.length || rand() < 0.5) { b.path = []; b.rest = now + 3000; b.yaw = atan2(b.x - q.p.x, b.z - q.p.z); if (q.hi) emit(T, { e: "emote", id: b.id, k: "wave" }); } } }
            if (on && n && now > (T.crowdTalk ?? now - 1)) { if (T.crowdTalk) { const L = all(T).filter(b => !b.sky && !b.dead); if (L.length) say(T, pick(L, rand), pick(LINES.filter(x => x !== T.crowdLast), rand)); } T.crowdTalk = now + 5000 + rand() * 9000; }
        }
    };
}
