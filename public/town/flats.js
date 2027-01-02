// Some building models have two floors or ledges at exactly the same height, and they flicker through each other as you move.
// The smaller one goes up by less than a centimeter, which settles it.
import { geo } from "/activity/stickart.js";
const KINDS = ["townhall", "cafe", "boutique", "arcade", "house", "house2", "tower_a", "tower_b", "tower_c", "diner", "barn", "tea", "gamehall", "pizzeria", "noodlebar", "petshop", "bitsbobs", "checktable", "saloon", "crane", "warehouse", "lighthouse", "lab", "pitgarage", "tavern", "sv_rock_flat_grass", "wc_boat_house_a"], LIFT = 0.007;
function settle(g) {
  const p = g?.attributes?.position, c = g?.attributes?.tint; if (!p || !c || g.userData.settled) return; g.userData.settled = true; const ix = g.index, n = ix ? ix.count : p.count, at = new Map();
  for (let i = 0; i < n; i += 3) {
    const [a, b, d] = [0, 1, 2].map(q => (ix ? ix.getX(i + q) : i + q)), y = p.getY(a); if (Math.abs(p.getY(b) - y) > 0.002 || Math.abs(p.getY(d) - y) > 0.002) continue;
    const up = (p.getZ(b) - p.getZ(a)) * (p.getX(d) - p.getX(a)) - (p.getX(b) - p.getX(a)) * (p.getZ(d) - p.getZ(a)); if (up <= 0) continue;
    const k = Math.round(y * 200), t = [c.getX(a), c.getY(a), c.getZ(a)].map(v => v.toFixed(2)).join(), L = at.get(k) ?? at.set(k, new Map()).get(k), q = L.get(t) ?? L.set(t, { area: 0, v: new Set() }).get(t); q.area += up / 2; q.v.add(a).add(b).add(d);
  }
  for (const L of at.values()) [...L.values()].sort((a, b) => b.area - a.area).forEach((q, i) => { if (i) for (const v of q.v) p.setY(v, p.getY(v) + LIFT * Math.min(i, 3)); }); p.needsUpdate = true;
}
export function settleFloors() { for (const k of KINDS) try { settle(geo(k)); } catch { /* not loaded, so nobody can see it */ } }
