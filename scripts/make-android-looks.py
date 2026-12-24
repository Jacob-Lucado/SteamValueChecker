"""Writes the phone apps' themes from the colors in make-looks.py: python3 scripts/make-android-looks.py"""
import os, re, sys
here = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(here, "make-looks.py")).read(); ns = {"__file__": os.path.join(here, "make-looks.py")}
exec(src[:src.index("out = []")], ns); L, mix, until, contrast = ns["L"], ns["mix"], ns["until"], ns["contrast"]
NAMES = dict(road="Rainbow road", woods="Mushroom woods", lava="Cinder pit", snow="Snow day", neon="Neon club", crystal="Crystal cave", setlist="Set list", desk="Mixing desk", pit="Pit garage", crt="Night terminal", bubble="Bubblegum", vinyl="Record shop", midnight="Midnight", blueprint="Blueprint", holo="Holo card", beige="Beige box")
LOCK = {"road", "lava", "crt", "vinyl", "holo"}; PLACE = {"road", "woods", "lava", "snow", "neon", "crystal"}; ORDER = "pit holo woods crt snow road setlist neon vinyl blueprint bubble lava crystal desk beige midnight".split()
c = lambda h, a="FF": f"Color(0x{a}{h[1:].upper()})"; rows = []
for id in ORDER:
    base, bg, panel, text, muted, acc, acc2, font = L[id]; dark = base == "dark"; p2 = mix(panel, text, .07); muted = until(muted, p2, 4.6); acc = until(acc, panel, 4.5); two = until(acc2, panel, 3); on = "#ffffff" if contrast(acc, "#ffffff") >= 4.5 else mix(acc, "#000000", .88)
    if contrast(two, on) < 4: two = acc
    rows.append(f'    Look("{id}", "{NAMES[id]}", {str(id in LOCK).lower()}, {"R.drawable.look_" + id if id in PLACE else 0}, Paint({str(dark).lower()}, {c(bg)}, {c(mix(bg, acc2, .16))}, {c(panel)}, {c(p2)}, {c(text, "29")}, {c(text)}, {c(muted)}, {c(acc)}, {c(two)}, {c(until("#3ddc97", panel, 4.5))}, {c(until("#f2b84b", panel, 4.5))}, {c(until("#ff6b6b", panel, 4.5))}, {c(on)})),')
f = os.path.join(here, "../android/app/src/main/java/com/lucado/svc/Looks.kt"); s = open(f).read(); a, b = "    // looks:start\n", "    // looks:end"; s = s[:s.index(a) + len(a)] + "\n".join(rows) + "\n" + s[s.index(b):]; open(f, "w").write(s); print(len(rows), "themes")
