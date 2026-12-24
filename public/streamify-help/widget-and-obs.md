# Widget and OBS

Streamify can drive overlays through **Overlay studio** on Steam Value Checker, **text and image files**, or **your own HTML** using the local JSON API.

---

## Overlay studio (recommended)

1. Link Streamify to Steam Value Checker (see [Linking Steam Value Checker](Steam-Value-Checker-link)) and turn on **Upload song info** under **Settings → Output**.
2. Open [Overlay studio](https://steamvaluechecker.com/overlays) (or **Tools → Widget** in Streamify) and add **Now playing (Streamify)** or **Song requests (Streamify)**.
3. Style it (themes, colors, fonts, size), then copy its link into an OBS **Browser** source.

Both overlays can also go into a **Scene**, which rotates through several overlays on one link.

### More music overlays

Overlay studio has a few more that read from Streamify (you can also add them in one click on your [Streamify page](https://steamvaluechecker.com/streamify)):

- **Song requests**: the request queue in order, with who asked for each song.
- **Recently played**: the last few songs with covers and how long ago they played.
- **Top songs**: the most played songs, artists or requesters this stream, this week or this month.
- **Ticker**: scrolling messages along the bottom of the screen, with the current song mixed in.

### Chat commands

Turn on **Chat commands** on your [Streamify page](https://steamvaluechecker.com/streamify) and the Steam Value Checker bot answers these in your Twitch chat while Streamify is playing:

| Command | What it says |
|---|---|
| `!song` | What's playing now, and who requested it |
| `!lastsong` | The song before this one |
| `!queue` | The next few requests |
| `!setlist` | A link to today's setlist, if you made it public |

Your Twitch channel needs to be linked in your Discord server first (`/server stream link`).

### Public setlist

Turn on **Public setlist** on your Streamify page and viewers get a page with every song you played each stream: the time, who requested it, and Spotify and YouTube links to find it. It's private until you turn it on.

### Chat-driven overlays

Overlay studio also has overlays that react to your Twitch chat directly: **Twitch chat**, **Emote wall** (emotes fly across the screen), **Hype meter** (fills up as chat gets busy) and **Chat vote** (viewers type 1, 2, 3 to vote).

---

## OBS — Text and cover files

Output files are written to your **Output directory** (Settings → Output). Getting started can pick this folder for you.

- **Text:** Add a **Text (GDI+)** or similar source → enable **Read from file** → point to `Streamify.txt` (in `Documents\Streamify` unless you picked another output folder), or `Artist.txt` / `Title.txt` if you use split output.
- **Cover:** Add an **Image** source → `cover.png` (when cover download is enabled and the source provides art).

---

## Custom visuals / JSON

The **local web server** (Settings → Web server) exposes JSON with current track data for your own HTML/CSS/JS. See [Web server and API](Web-server-and-API).

Example shape (fields may vary by version):

```json
{
  "Artists": "",
  "Title": "",
  "albums": [
    { "Url": "", "Width": 640, "Height": 640 }
  ],
  "SongID": "",
  "DurationMS": 0,
  "isPlaying": true,
  "url": "",
  "DurationPercentage": 0,
  "DurationTotal": 0,
  "Progress": 0
}
```
