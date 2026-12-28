// The shops, what's on the menus, what each animal is good at, and what a shift behind the counter looks like.
// The server and the browser both read this.
export const MEALS = {
  slice: { name: "Pepperoni slice", price: 12, model: "f_pizza", buff: "dmg", mins: 5 }, wholepie: { name: "The whole pie", price: 28, model: "f_pizza", buff: "dmg", mins: 14 },
  noodles: { name: "House noodles", price: 14, model: "f_noodles", buff: "regen", mins: 5 }, spicy: { name: "Dragon's breath noodles", price: 18, model: "f_noodles", buff: "speed", mins: 6 },
  burger: { name: "Moon burger", price: 14, model: "f_burger", buff: "tough", mins: 5 }, shake: { name: "Strawberry shake", price: 10, model: "f_shake", buff: "jump", mins: 5 },
  coffee: { name: "Flat white", price: 6, model: "f_coffee", buff: "speed", mins: 3 }, cake: { name: "Birthday cake", price: 12, model: "f_cake", buff: "xp", mins: 6 }, cone: { name: "Three scoops", price: 9, model: "f_icecream", buff: "luck", mins: 5 }
};
export const BUFFS = { dmg: ["Hits 15% harder", "g_sword", 1.15], regen: ["Heals all the time", "heart", 1.5], speed: ["Runs faster", "run", 1.28], tough: ["Takes 20% less damage", "shield", 0.8], jump: ["Jumps higher", "up", 1.35], xp: ["25% more XP", "star", 1.25], luck: ["Sometimes finds double", "leaf", 0.25] };
export const GOODS = {
  wood: { name: "Bundle of wood", price: 7, give: { wood: 50 }, icon: "wood" }, stone: { name: "Sack of stone", price: 7, give: { stone: 50 }, icon: "stone" }, iron: { name: "Iron bars", price: 12, give: { iron: 20 }, icon: "iron" }, crystal: { name: "Crystals", price: 15, give: { crystal: 8 }, icon: "crystal" }, slime: { name: "Jar of goo", price: 9, give: { slime: 8 }, icon: "slime" },
  bandage: { name: "Two bandages", price: 6, give: { bandage: 2 }, icon: "g_bandage" }, potion: { name: "Shield drink", price: 9, give: { potion: 1 }, icon: "g_potion" }, bomb: { name: "Two boom barrels", price: 12, give: { bomb: 2 }, icon: "g_bomb" }, torch: { name: "Eight torches", price: 5, give: { torch: 8 }, icon: "g_torch" },
  bubble: { name: "Five friend bubbles", price: 9, give: { bubble: 5 }, icon: "g_bubble" }, bubble2: { name: "Three strong bubbles", price: 22, give: { bubble2: 3 }, icon: "g_bubble" },
  coal: { name: "Bucket of coal", price: 8, give: { coal: 15 }, icon: "coal" }, herb: { name: "Bunch of herbs", price: 8, give: { herb: 8 }, icon: "herb" }, hide: { name: "Hides", price: 14, give: { hide: 5 }, icon: "hide" }, treats: { name: "Bag of treats", price: 12, treats: 5, icon: "bone" }
};
/** How many of something buys one credit, and the most a day. */
export const SELLS = { wood: 25, stone: 25, iron: 6, crystal: 3, gold: 0.5, slime: 6, bone: 6, ember: 2, void: 1 }, SELL_MOST = 80;
export const SHOPS = {
  pizza: { name: "Slice of the Bay", npc: "marco", sells: ["slice", "wholepie"], job: 1, sign: "Hot, cheesy, slightly too big." }, noodles: { name: "Slurp Noodles", npc: "miso", sells: ["noodles", "spicy"], job: 1, sign: "The broth's been going since Tuesday." }, diner: { name: "Moon Diner", npc: "dot", sells: ["burger", "shake"], job: 1, sign: "Open all night. It's always night here." }, bean: { name: "The Daily Bean", npc: "olive", sells: ["coffee", "cake"], job: 1, sign: "Sit down, it's on its way." },
  cone: { name: "Pier Scoops", npc: "gelo", sells: ["cone"], sign: "Pick three. Everybody picks three." }, bits: { name: "Bits and Bobs", npc: "bitsy", sells: ["wood", "stone", "iron", "crystal", "slime", "coal", "herb", "hide", "bandage", "potion", "bomb", "torch", "bubble", "bubble2"], buys: 1, sign: "If it fits on a shelf, it's here." }, pals: { name: "Good Company", npc: "paige", sells: ["treats"], pals: 1, sign: "They pick you, not the other way round." }
};
/** Three things a day are a third off at Bits and Bobs. */
export function dealsOf(day) { let h = 7; for (const c of String(day)) h = (h * 31 + c.charCodeAt(0)) >>> 0; const L = [...SHOPS.bits.sells], out = []; for (let i = 0; i < 3; i++) { h = (h * 1103515245 + 12345) >>> 0; out.push(L.splice(Math.floor(h / 65536) % L.length, 1)[0]); } return out; }
export const priceOf = (id, day) => { const q = MEALS[id] ?? GOODS[id]; return !q ? null : GOODS[id] && dealsOf(day).includes(id) ? Math.max(1, Math.round(q.price * 0.67)) : q.price; };

// ---------- companions ----------
export const PALS = {
  bolt: { does: "Builds what you tell him to", say: l => `${3 + Math.floor(l / 2)} builds a day. Fetches wood, stone and more, and looks after your garden`, icon: "hammer" },
  dog: { does: "Bites whatever you're fighting", say: l => `${6 + l * 2} damage a bite`, icon: "bone" }, dragon: { does: "Spits fire at whatever you're fighting", say: l => `${12 + l * 3} damage a shot`, icon: "ember" }, cat: { does: "Saves you from being knocked out", say: l => `Once every ${Math.round(6 - l * 0.35)} minutes`, icon: "heart" }, fox: { does: "Smells treasure", say: l => `Chests within ${80 + l * 20} m show on your compass`, icon: "star" },
  owl: { does: "Sees everything coming", say: l => `Monsters within ${60 + l * 12} m show on your compass`, icon: "eye" }, bunny: { does: "Puts a spring in your step", say: l => `Jump ${8 + l * 2}% higher`, icon: "up" }, penguin: { does: "Keeps you moving", say: l => `Run ${4 + l}% faster`, icon: "run" }, duck: { does: "Teaches you to swim", say: l => `Swim ${20 + l * 5}% faster`, icon: "pearl" },
  frog: { does: "Catches bugs with you", say: l => `${1 + Math.ceil(l / 2)} more credits a critter`, icon: "critter" }, capybara: { does: "Calms everything down", say: l => `Heals ${(0.6 + l * 0.15).toFixed(1)} a second out of a fight`, icon: "heart2" }, robot: { does: "Lends a hand", say: l => `${8 + l * 2}% chance to find double`, icon: "gear" }, slime: { does: "Soaks up hits", say: l => `Take ${5 + l}% less damage`, icon: "slime" },
  pug: { does: "Cheers you on", say: l => `${5 + l * 2}% more XP from everything`, icon: "star" }, pig: { does: "Makes a good meal last", say: l => `Food keeps working ${10 + l * 4}% longer`, icon: "food" }, sheep: { does: "Wraps you up in wool", say: l => `Fills your shield up to ${15 + l * 3} between fights`, icon: "shield" }, llama: { does: "Carries the heavy stuff", say: l => `${10 + l * 3}% more wood and stone`, icon: "wood" }
};
/** What people call them. */
export const PALNAME = { bolt: "Bolt", dog: "Dog", dragon: "Baby dragon", cat: "Cat", fox: "Fox", owl: "Owl", bunny: "Bunny", penguin: "Penguin", duck: "Duck", frog: "Frog", capybara: "Capybara", robot: "Tin robot", slime: "Slime", pug: "Pug", pig: "Pig", sheep: "Sheep", llama: "Llama" };
export const PAL_TOP = 10, FED_MS = 4 * 3600_000;
export const palLevel = x => { const l = Math.min(PAL_TOP, 1 + Math.floor(Math.sqrt((x ?? 0) / 45))); return { l, have: (x ?? 0) - 45 * (l - 1) ** 2, need: l >= PAL_TOP ? 0 : 45 * (l * l - (l - 1) ** 2) }; };
/** Hungry animals still help, at half strength. */
export const palPower = (q, now = Date.now()) => { const { l } = palLevel(q?.x); return now - (q?.fed ?? 0) < FED_MS ? l : Math.max(1, Math.floor(l / 2)); };

// ---------- a shift ----------
export const SHIFT = { ms: 90_000, open: 4, late: 30_000, most: 40, day: 4 };
export const JOBS = {
  diner: { name: "Burger station", art: "stack", first: ["bun"], last: ["top"], mid: ["patty", "cheese", "lettuce", "tomato", "onion", "bacon"], n: [2, 5] }, pizza: { name: "Pizza oven", art: "round", first: ["dough", "sauce", "cheese"], last: [], mid: ["pepperoni", "mushroom", "olive", "pepper", "basil"], n: [1, 4] },
  noodles: { name: "Noodle pots", art: "bowl", first: ["broth", "noodle"], last: [], mid: ["egg", "pork", "greens", "corn", "seaweed", "chili"], n: [1, 4] }, bean: { name: "Coffee bar", art: "cup", first: ["espresso"], last: [], mid: ["milk", "choc", "caramel", "vanilla", "foam", "cream", "sprinkles"], n: [1, 4] }
};
export const PARTS = { bun: ["Bun", "#e0a04e"], top: ["Top bun", "#e8a850"], patty: ["Patty", "#6d3a22"], cheese: ["Cheese", "#ffc53a"], lettuce: ["Lettuce", "#6fc24a"], tomato: ["Tomato", "#e23c2e"], onion: ["Onion", "#e6cdf0"], bacon: ["Bacon", "#b8432f"], dough: ["Dough", "#f0cf94"], sauce: ["Sauce", "#d8412c"], pepperoni: ["Pepperoni", "#b32a22"], mushroom: ["Mushroom", "#d9c4a4"], olive: ["Olives", "#2c2a3a"], pepper: ["Peppers", "#4f9a3a"], basil: ["Basil", "#2f7a3a"], broth: ["Broth", "#c9803a"], noodle: ["Noodles", "#ffe3a0"], egg: ["Egg", "#ffb52a"], pork: ["Pork", "#e08a7a"], greens: ["Greens", "#4fa84a"], corn: ["Corn", "#ffd83a"], seaweed: ["Seaweed", "#1f5a3a"], chili: ["Chili", "#e8202f"], espresso: ["Espresso", "#4a2a18"], milk: ["Milk", "#fff3e0"], choc: ["Chocolate", "#7a4426"], caramel: ["Caramel", "#e09a3a"], vanilla: ["Vanilla", "#ffeaa8"], foam: ["Foam", "#fbf6ee"], cream: ["Cream", "#ffffff"], sprinkles: ["Sprinkles", "#ff6fae"] };
export const stationOf = s => { const J = JOBS[s]; return [...J.first, ...J.mid, ...J.last]; };
export function newOrder(s, rand = Math.random, step = 0) { const J = JOBS[s], [a, b] = J.n, n = Math.min(b, a + Math.floor(rand() * (1.6 + step * 0.35))), mid = []; while (mid.length < n) { const q = J.mid[Math.floor(rand() * J.mid.length)]; if (mid.filter(m => m === q).length < 1 + (J.art === "stack" ? 1 : 0)) mid.push(q); } return [...J.first, ...mid, ...J.last]; }
