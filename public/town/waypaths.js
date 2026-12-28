// Finding a way on foot: a map of where you can stand in one part of the island, one meter at a time, and the shortest walk across it.
const { hypot, floor, max, min, abs, round } = Math;
/** can(x, z): the height of the ground there, or null when nobody could stand there. dear(x, z): how much they'd rather not (0 is fine). */
export function footMap(cx, cz, r, can, dear = () => 0) {
  const n = round(r * 2) + 1, H = new Float32Array(n * n).fill(NaN), W = new Uint8Array(n * n), x0 = cx - r, z0 = cz - r; let done = 0, edged = false;
  const map = {
    n, get ready() { return edged; }, H,
    /** Looks at the next few spots. True once the whole map's drawn. */
    scan(count) { for (; count-- > 0 && done < n * n; done++) { const i = done % n, j = floor(done / n), x = x0 + i, z = z0 + j; if (hypot(x - cx, z - cz) > r) continue; const y = can(x, z); if (y !== null) { H[done] = y; W[done] = min(200, dear(x, z)); } } if (done >= n * n && !edged) { edged = true; for (let k = 0; k < n * n; k++) if (H[k] === H[k]) { let c = 0; for (const o of [1, -1, n, -n]) if (!(H[k + o] === H[k + o]) || abs(H[k + o] - H[k]) > 0.6) c++; if (c) W[k] = min(200, W[k] + 3); } } return edged; },
    /** The closest spot to stand, within reach. */
    near(x, z, reach = 4) { const i = round(x - x0), j = round(z - z0); let best = -1, bd = 1e9; for (let a = -reach; a <= reach; a++) for (let b = -reach; b <= reach; b++) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= n || v >= n) continue; const k = v * n + u; if (H[k] === H[k]) { const d = hypot(x0 + u - x, z0 + v - z); if (d < bd) { bd = d; best = k; } } } return best; },
    at: k => [x0 + k % n, z0 + floor(k / n)],
    /** A straight line with nothing in the way. */
    clear(a, b) { const [ax, az] = map.at(a), [bx, bz] = map.at(b), d = hypot(bx - ax, bz - az), m = max(1, Math.ceil(d * 2)); let was = H[a], w0 = max(W[a], W[b]) + 1; for (let i = 1; i <= m; i++) { const k = round(az + (bz - az) * i / m - z0) * n + round(ax + (bx - ax) * i / m - x0); if (!(H[k] === H[k]) || abs(H[k] - was) > 0.6 || W[k] > w0) return false; was = H[k]; } return true; },
    /** The way from one spot to another: [[x, z], ...], or null. */
    path(a, b) {
      if (a < 0 || b < 0) return null; const G = new Float32Array(n * n).fill(1e9), from = new Int32Array(n * n).fill(-1), heap = [], F = []; const [bx, bz] = map.at(b), h = k => hypot(x0 + k % n - bx, z0 + floor(k / n) - bz), up = (k, f) => { let i = heap.length; heap.push(k); F.push(f); while (i) { const p = (i - 1) >> 1; if (F[p] <= f) break; heap[i] = heap[p]; F[i] = F[p]; i = p; } heap[i] = k; F[i] = f; }, pop = () => { const k = heap[0], q = heap.pop(), f = F.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && F[c + 1] < F[c]) c++; if (F[c] >= f) break; heap[i] = heap[c]; F[i] = F[c]; i = c; } heap[i] = q; F[i] = f; } return k; };
      G[a] = 0; up(a, h(a)); const N = [[1, 1], [-1, 1], [n, 1], [-n, 1], [n + 1, 1.414], [n - 1, 1.414], [1 - n, 1.414], [-n - 1, 1.414]], shut = new Uint8Array(n * n); while (heap.length) { const k = pop(); if (k === b) break; if (shut[k]) continue; shut[k] = 1; for (const [o, d] of N) { const q = k + o; if (q < 0 || q >= n * n || !(H[q] === H[q]) || shut[q] || abs(H[q] - H[k]) > 0.6 * d) continue; if (d > 1 && (!(H[k + (o > 0 ? n : -n)] === H[k + (o > 0 ? n : -n)]) || !(H[q - (o > 0 ? n : -n)] === H[q - (o > 0 ? n : -n)]))) continue; const g = G[k] + d * (1 + W[q] * 0.35); if (g < G[q]) { G[q] = g; from[q] = k; up(q, g + h(q)); } } }
      if (from[b] < 0 && a !== b) return null; const L = [b]; for (let k = b; k !== a && from[k] >= 0;) L.push(k = from[k]); L.reverse(); const S = [L[0]]; for (let i = 0; i < L.length - 1;) { let j = min(L.length - 1, i + 24); while (j > i + 1 && !map.clear(L[i], L[j])) j--; S.push(L[j]); i = j; } let P = S.map(map.at);
      for (let t = 0; t < 2 && P.length > 2; t++) { const Q = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const [px, pz] = P[i], [qx, qz] = P[i + 1], l = hypot(qx - px, qz - pz) || 1, c = min(0.25, 1.2 / l); if (i) Q.push([px + (qx - px) * c, pz + (qz - pz) * c]); if (i < P.length - 2) Q.push([qx - (qx - px) * c, qz - (qz - pz) * c]); } Q.push(P.at(-1)); P = Q; } return P;
    }
  };
  return map;
}
