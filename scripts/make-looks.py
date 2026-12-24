"""Writes the color part of public/looks.css. Run it after changing a theme's colors here: python3 scripts/make-looks.py"""
import colorsys, re, os
# id: base, bg, panel, text, muted, accent, second accent, display font
L = {
 "road":     ("dark",  "#100b26", "#1b1540", "#e4defa", "#a79fd0", "#ff6bcb", "#7b6bff", ""),
 "woods":    ("dark",  "#1f150e", "#302118", "#f3e2c9", "#c9ad8c", "#ffb454", "#ff7466", ""),
 "lava":     ("dark",  "#1c0c09", "#2f1612", "#fbdfd3", "#d5a493", "#ff7a3c", "#ff3f4f", "poster"),
 "snow":     ("light", "#d5e6f2", "#f7fbfe", "#17354e", "#456176", "#c2253a", "#1d6f9c", ""),
 "neon":     ("dark",  "#120a2a", "#201246", "#ece2ff", "#b3a0e6", "#35e2ea", "#ff4fb8", ""),
 "crystal":  ("dark",  "#0a1a34", "#122b50", "#dcefff", "#97bbda", "#5fe0e4", "#6f8dff", ""),
 "setlist":  ("light", "#c9ced3", "#fbfcfc", "#1b2126", "#55606a", "#1f4fd8", "#101418", "poster"),
 "desk":     ("light", "#b7c1bc", "#dfe5e2", "#1c2321", "#414d49", "#b0360d", "#1c2321", "desk"),
 "pit":      ("dark",  "#17131a", "#221c26", "#f0e6e4", "#b9aab6", "#ffb02e", "#ff6a3d", ""),
 "crt":      ("dark",  "#050b08", "#0a1711", "#a9f5c4", "#6bb98b", "#5dff9b", "#b7ff5d", "dots"),
 "bubble":   ("light", "#ffd0e4", "#fff4f9", "#4e1638", "#874064", "#b4176f", "#7a46c9", ""),
 "vinyl":    ("dark",  "#2b0d13", "#40161e", "#fbe3d6", "#d9a99b", "#f4b740", "#e8604c", "poster"),
 "midnight": ("dark",  "#000000", "#0d0e12", "#d9dbe3", "#9b9fae", "#8ea2ff", "#c08bff", ""),
 "blueprint":("dark",  "#123a78", "#174689", "#e3eeff", "#b4cdf3", "#ffd84d", "#ffffff", "desk"),
 "holo":     ("dark",  "#131320", "#1d1d30", "#eceaf8", "#aeabc9", "#a8f0e0", "#f0a8e8", ""),
 "beige":    ("light", "#c8c3b4", "#e2decf", "#23221c", "#54513f", "#0b3f8f", "#0b6b5e", "desk"),
}
rgb = lambda h: tuple(int(h[i:i+2], 16) for i in (1, 3, 5))
hexs = lambda c: "#%02x%02x%02x" % tuple(max(0, min(255, round(v))) for v in c)
mix = lambda a, b, t: hexs([x + (y - x) * t for x, y in zip(rgb(a), rgb(b))])
def light(h):
    f = lambda v: v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4
    r, g, b = (f(v / 255) for v in rgb(h)); return .2126 * r + .7152 * g + .0722 * b
def contrast(a, b): x, y = sorted((light(a), light(b))); return (y + .05) / (x + .05)
def until(c, back, want):
    to = "#000000" if light(back) > .18 else "#ffffff"
    for _ in range(30):
        if contrast(c, back) >= want: break
        c = mix(c, to, .06)
    return c
alpha = lambda h, a: "rgba(%d, %d, %d, %s)" % (*rgb(h), a)
FONT = {"poster": '"Anybody", "Bricolage", system-ui, sans-serif', "desk": '"Barlow Semi", "Inter Var", system-ui, sans-serif', "dots": '"Doto", ui-monospace, monospace'}
out = []
for id, (base, bg, panel, text, muted, acc, acc2, font) in L.items():
    dark = base == "dark"; far = "#ffffff" if dark else "#000000"
    muted = until(muted, mix(panel, text, .06), 4.6); white = mix(text, far, .75); acc = until(acc, panel, 4.5); on = "#ffffff" if contrast(acc, "#ffffff") >= 4.5 else mix(acc, "#000000", .88)
    v = {"--bg": bg, "--bg-glow": mix(bg, acc2, .16), "--nav": alpha(bg, .86), "--panel": panel, "--panel-2": mix(panel, text, .06), "--line": alpha(text, .15), "--line-strong": alpha(text, .27), "--text": text, "--muted": muted, "--white": white,
         "--accent": acc, "--accent-2": until(acc2, panel, 3), "--accent2": until(acc2, panel, 3), "--on-accent": on, "--accent-hover": mix(acc, far, .22), "--good": until("#3ddc97", panel, 4.5), "--good-bg": alpha(until("#3ddc97", panel, 4.5), .14), "--warn": until("#f2b84b", panel, 4.5), "--bad": until("#ff6b6b", panel, 4.5),
         "--input-bg": mix(bg, "#000000", .2) if dark else mix(panel, "#ffffff", .7), "--glow-2": alpha(acc2, .12), "--hover-row": alpha(acc, .08), "--soft": alpha(text, .08), "--soft-2": alpha(text, .14), "--sb-a": acc, "--sb-b": until(acc2, panel, 3), "--sb-track": alpha(text, .08),
         "--shadow": "0 10px 30px rgba(0, 0, 0, .28)" if dark else "0 8px 24px " + alpha(mix(text, bg, .2), .1), "color-scheme": base}
    if font: v["--font-display"] = FONT[font]
    if font == "desk": v["--font-body"] = FONT[font]
    out.append(f':root:not([data-contrast])[data-look="{id}"], .lk-pic[data-look="{id}"] {{ ' + " ".join(f"{k}: {x};" for k, x in v.items()) + " }")
p = os.path.join(os.path.dirname(__file__), "..", "public", "looks.css"); s = open(p).read()
a, b = "/* colors:start */", "/* colors:end */"; s = s[:s.index(a) + len(a)] + "\n" + "\n".join(out) + "\n" + s[s.index(b):]; open(p, "w").write(s); print(len(out), "themes")
