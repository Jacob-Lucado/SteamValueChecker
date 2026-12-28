// Working out what somebody wants from Bolt when they just say it: "bolt, build a red cabin with a pool".
const FETCH = { wood: /\b(wood|logs?|lumber|timber)\b/, stone: /\b(stones?|rocks?)\b/, iron: /\b(iron|metal|ore)\b/, crystal: /\b(crystals?|gems?)\b/, food: /\b(food|vegetables?|veg|dinner|groceries)\b/ };
export const hey = t => /^\s*(hey |ok |okay |yo )?bolt\b[\s,:!.]*/i.exec(String(t ?? ""))?.[0] ?? null;
export function order(text) {
  const s = String(text ?? "").trim(), l = s.toLowerCase(); if (!l) return null;
  if (/\b(undo|take (it|that) (back )?down|tear (it|that) down|remove (it|that))\b/.test(l)) return { do: "undo" };
  if (/\b(water|harvest|pick|look after|tend)\b.*\b(garden|plants?|crops?|flowers|farm)\b/.test(l) || /^(garden|farm)( time)?$/.test(l)) return { do: "garden" };
  if (/^(stay|wait|sit|stop)\b/.test(l)) return { do: "stay", on: true }; if (/^(come|follow|heel|let'?s go|here)\b/.test(l)) return { do: "stay", on: false };
  if (/\b(dance|boogie)\b/.test(l)) return { trick: "dance" }; if (/\b(wave|say hi|hello|hi)\b/.test(l) && l.length < 22) return { trick: "wave" }; if (/\b(good (boy|job|bot)|thanks|thank you|nice)\b/.test(l)) return { trick: "thumbsup" };
  if (/\b(fetch|get|grab|find|bring|gather|collect|go for|chop|mine)\b/.test(l)) for (const [k, r] of Object.entries(FETCH)) if (r.test(l)) return { do: "fetch", k };
  const b = l.match(/\b(build|make|put up|add|create)\b\s*(me |us )?/); if (b) { const rest = s.slice(b.index + b[0].length).trim(); return rest.length > 2 ? { do: "build", text: rest, clear: /\b(start over|from scratch|instead)\b/.test(l) } : null; }
  return null;
}
