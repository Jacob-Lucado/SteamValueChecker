// The Grindstone: where it is, how big the sand is, and what comes out in each wave. Shared by the server and the browser.
export const ARENA = { x: 380, z: 244, r: 13.6, out: 31, top: 3.4 };
/** What a wave is made of: [monster, how many]. It never runs out; it just gets worse. */
export function waveOf(n, people = 1) {
  const more = Math.max(0, people - 1), k = (a, b = 0) => Math.min(9, Math.round(a + n * b + more * 0.8)); if (n % 10 === 0) return [["emberking", 1], ["husk", k(1, 0.1)]]; if (n % 5 === 0) return [[n % 15 === 5 ? "king" : "golem", 1], ["hound", k(1, 0.1)]];
  const L = [[["slime", k(4, 0.4)]], [["bones", k(2, 0.3)], ["mite", k(2, 0.2)]], [["hound", k(2, 0.3)]], [["husk", k(2, 0.25)], ["wisp", k(1, 0.08)]], [["magma", k(3, 0.2)], ["bloat", k(1, 0.1)]], [["brute", Math.min(3, 1 + Math.floor(n / 9))], ["bones", k(1, 0.2)]]]; return L[(n - 1) % L.length];
}
export const payOf = n => 6 + n * 3 + (n % 5 === 0 ? 40 : 0);
