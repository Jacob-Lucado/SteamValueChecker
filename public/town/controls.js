// Which key or button does what. The game only ever hears about its own keys: this file turns whatever you've picked into those.
export const ACTIONS = [
  ["Moving", [["KeyW", "Forward"], ["KeyS", "Back"], ["KeyA", "Left"], ["KeyD", "Right"], ["Space", "Jump, open the glider, swim up"], ["ShiftLeft", "Sprint"], ["KeyC", "Roll out of the way, slide when sprinting, dive"], ["KeyH", "Hoverboard"], ["KeyY", "Call your ride"], ["KeyX", "Up to the sky whale, or call your ship on a planet"]]],
  ["Doing", [["KeyE", "Use, talk, get in"], ["KeyR", "Reload, turn a piece"], ["KeyQ", "Build a fort"], ["KeyF", "Put up a torch, change wood or stone"], ["KeyB", "Fly and build on your land"], ["KeyG", "Emotes and dances"], ["KeyZ", "Point something out"], ["KeyN", "Join what's starting"], ["AltLeft", "Free the mouse, or take it back"]]],
  ["Talking", [["KeyU", "Voice: mute, or hold to talk"], ["Slash", "Type in chat (Shift and Enter tells every planet)"], ["KeyT", "Type in chat too"], ["Backslash", "Mute the music near you, only for you"]]],
  ["Windows", [["KeyM", "Map"], ["Tab", "Bag"], ["Comma", "Crafting"], ["Period", "Wildlings"], ["Backquote", "Wildling: tap to send out or for its big move, hold to call it back"], ["Backspace", "Pick up a station you put down"], ["KeyJ", "Quests"], ["KeyO", "Wardrobe and companions"], ["Quote", "Your profile"], ["KeyV", "Big screen and radio"], ["KeyL", "Runs, races, levels"], ["KeyP", "Take a picture"], ["KeyI", "Hold to see everything"], ["KeyK", "Full screen"], ["F8", "Report a bug"], ["Semicolon", "Open the gates from anywhere, once every door's yours"]]]
];
const FIXED = new Set(["Escape", "Enter", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0"]);
const NICE = { Space: "Space", ShiftLeft: "Shift", ShiftRight: "Right Shift", ControlLeft: "Ctrl", ControlRight: "Right Ctrl", AltLeft: "Alt", AltRight: "Right Alt", Tab: "Tab", CapsLock: "Caps", Backquote: "`", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/", Backslash: "\\", Backspace: "Back", ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right", MetaLeft: "Win", Mouse3: "Mouse 4", Mouse4: "Mouse 5" };
export const keyText = c => NICE[c] ?? c.replace(/^Key|^Digit/, "").replace(/^Numpad/, "Num ");
export const PAD_DO = [[7, "Use what you're holding"], [6, "Aim, block with a blade, fill in a hole"], [0, "Jump, open the glider, swim up"], [1, "Roll, slide, dive, back"], [2, "Use, talk, reload"], [3, "Build a fort"], [4, "Last item"], [5, "Next item"], [10, "Sprint"], [11, "Hoverboard"], [12, "Emotes and dances"], [13, "Point something out"], [14, "Bag"], [15, "Voice: mute, or hold to talk"], [8, "Map"], [9, "Menu"]];
const GLYPHS = {
  xbox: ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "View", "Menu", "L3", "R3", "Up", "Down", "Left", "Right", "Home"],
  ps: ["✕", "○", "□", "△", "L1", "R1", "L2", "R2", "Create", "Options", "L3", "R3", "Up", "Down", "Left", "Right", "PS"],
  nintendo: ["B", "A", "Y", "X", "L", "R", "ZL", "ZR", "-", "+", "L3", "R3", "Up", "Down", "Left", "Right", "Home"]
};
export const LAYOUTS = { usual: ["The usual", {}], jumper: ["Jump on a bumper", { 0: 5, 5: 0, 1: 11, 11: 1 }], paddles: ["Slide on a stick", { 1: 11, 11: 1 }], lefty: ["Swap the triggers", { 6: 4, 4: 6, 7: 5, 5: 7 }] };
export function makeControls(opts, save) {
  let map = {}, kind = "xbox"; const binds = () => (opts.binds ??= {}), pads = () => (opts.pad ??= {});
  const build = () => { map = {}; for (const [game, real] of Object.entries(binds())) { map[real] = game; if (!(game in map) && !Object.values(binds()).includes(game)) map[game] = null; } }; build();
  return {
    /** The game's name for the key you pressed, or null when that key does nothing now. */
    code: c => (c in map ? map[c] : c), keyFor: g => binds()[g] ?? g, name: g => keyText(binds()[g] ?? g),
    /** Puts an action on another key. If something else was on it, the two swap. */
    bind(game, real) { if (FIXED.has(real)) return "That key's taken for good. Pick another."; const B = binds(), was = B[game] ?? game, other = ACTIONS.flatMap(a => a[1]).map(a => a[0]).find(a => a !== game && (B[a] ?? a) === real); B[game] = real; if (other) B[other] = was; for (const k of Object.keys(B)) if (B[k] === k) delete B[k]; build(); save(); return other ? ACTIONS.flatMap(a => a[1]).find(a => a[0] === other)[1] : null; },
    reset() { opts.binds = {}; build(); save(); }, resetPad() { opts.pad = {}; opts.layout = "usual"; save(); },
    padBind(does, button) { const P = pads(), at = i => P[i] ?? i, other = PAD_DO.map(p => p[0]).find(i => i !== does && at(i) === button), was = at(does); P[does] = button; if (other !== undefined) P[other] = was; opts.layout = "own"; save(); }, layout(k) { opts.pad = { ...LAYOUTS[k][1] }; opts.layout = k; save(); },
    /** The buttons in the game's order, whatever you've moved where. */
    order: b => b.map((v, i) => b[pads()[i] ?? i] ?? false), padName: i => GLYPHS[kind][pads()[i] ?? i], raw: i => GLYPHS[kind][i] ?? `Button ${i + 1}`,
    see(id) { kind = /054c|dualsense|dualshock|playstation|ps[345]|sony/i.test(id) || /^wireless controller/i.test(id) ? "ps" : /057e|nintendo|pro controller|joy-con/i.test(id) ? "nintendo" : "xbox"; }, get kind() { return kind; }
  };
}
/** Shortens the dead part in the middle of a stick to what you've set, and evens out the rest. */
export const stick = (x, y, dead) => { const l = Math.hypot(x, y); if (l < dead) return [0, 0]; const k = Math.min(1, (l - dead) / (0.97 - dead)) / l; return [x * k, y * k]; };
