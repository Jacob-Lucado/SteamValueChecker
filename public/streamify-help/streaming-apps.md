# Streamlabs, XSplit and other apps

Every Steam Value Checker overlay (Overlay studio, the now-playing card, the giveaway overlay and the deals card) is a web page with a see-through background. Any streaming app that can show a web page can use it, not just OBS.

---

## Adding an overlay

Copy the overlay's link from [Overlay studio](https://steamvaluechecker.com/overlays). Pick your app under **I stream with** and the studio shows the exact steps and the size to use.

| App | Where to add it |
|---|---|
| **OBS Studio** | Sources → **+** → **Browser**. Or use **Download an OBS scene** to add every overlay at once. |
| **Streamlabs Desktop** | **+** (add source) → **Browser Source** |
| **XSplit Broadcaster** | **Add Source** → **Webpage**, then set the resolution in Properties |
| **Meld Studio** | Add a layer → **Browser** |
| **vMix** | **Add Input** → **Web Browser** (put it on an overlay channel) |
| **PRISM Live Studio** | **+** → **Web (Browser)** |
| **TikTok LIVE Studio** | Add a source → **Link** (or Browser) |
| **Lightstream Studio** | Add a layer → **Web Page** |

Set the width and height the studio shows. Full-screen overlays (stream screens, the emote wall and chat welcome) are 1920 × 1080.

---

## Check your app

Not sure your app's browser can handle it? Add **https://steamvaluechecker.com/ov?check=1** as a browser source the same way. It shows:

- which browser engine your app uses
- whether live chat overlays (Twitch chat, emote wall, hype meter, chat vote, wheel) can connect
- whether alert sounds will play
- whether the background is see-through (you'll see your scene around the box)

Older apps and older OBS versions don't support some newer styling. The overlays notice that and work around it on their own, so colors and glows still look right.

---

## Sounds

Alerts, the wheel and chat welcome play short sounds. In OBS, Streamlabs and Meld they play right away. In some apps (XSplit and vMix especially), turn on audio for the browser source in its settings, or click the source once in preview so the browser is allowed to play sound.

---

## Stream Deck and hotkeys

The **Counter**, **Wheel**, **Chat vote** and **Stream screen** overlays have private control links in the studio. Point a Stream Deck **Website** button (set to open in the background), Touch Portal, Loupedeck, or any tool that can open a web address at them to bump the count, spin the wheel, open or close a vote, or start a countdown, whichever app you stream with.

---

## Control panel (phone or dock)

**steamvaluechecker.com/dock** has big buttons for every overlay you steer live: counters and goals, the wheel, chat votes, stream screen countdowns, the subathon timer, the focus timer, and test buttons for alerts.

- **On your phone:** open it and sign in with Discord.
- **In OBS:** Docks → Custom Browser Docks, name it, paste the link, then sign in once inside the dock.
- **In other apps:** add it wherever your app lets you open a web page in a panel, or keep it open in a browser window.
