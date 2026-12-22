# Getting started

## Install

1. Download Streamify from [your Streamify page](https://steamvaluechecker.com/streamify).
2. Run **`Streamify.exe`**. It's one file, nothing to unzip or install.

On first launch, **Getting started** walks through player, accounts, song requests, the OBS text file, and widgets. You can skip any step and finish later from **Home** or **Help → Getting started**.

For a reliable Spotify setup, use your own Spotify API application—see [Spotify setup](Spotify-setup).

---

## Quick start (in the app)

The wizard asks, in order:

1. **Language** and **player** (Spotify is the usual choice).
2. **Spotify** — Client ID and account link (if you picked Spotify).
3. **Twitch** — Broadcaster login if you want song requests. Skip for overlay-only.
4. **Song requests** — Channel points, chat commands (`!ssr`), or both.
5. **Rewards** (if you chose channel points) — Create a reward or check existing ones that should add a song. **Refunds only work for rewards created in Streamify**, not ones made in the Twitch dashboard (those show the Streamify icon when they are refundable).
6. **Request rules** — Who can redeem channel points, and a per-user queue limit. The wizard also lists where to change this later:
   - **Settings → Song requests** — user levels, queue limits per badge, cooldowns
   - **Settings → Rewards** — which rewards add a song, skip rewards, refund conditions
   - **Settings → Commands** — `!ssr` and other chat commands, triggers, who may use them
   - **Settings → Responses** — what the bot says in chat
7. **Streamify API token** — Needed to upload now playing and the queue to web widgets.
8. **Song output file** — `Streamify.txt` for an OBS Text source.
9. **Stream widget** — Optional browser overlay. **Browse widgets** opens Overlay studio on Steam Value Checker, where you add *Now playing (Streamify)* and paste its link into OBS.
10. **The fun part** — Take songs from every source, take video requests, and switch on voice control, moments, quieter music while you talk, pop-ups, chat sounds and boss fights. All of it can be changed later.

Home keeps a **Getting started** checklist until the important items are done (or you dismiss it), plus a **Stream widget** card so overlays are easy to find. **Things to try** on Home shows features you haven't used yet, with a button to open each one and a link to its guide.

---

## Main window

- **Left navigation** — Home, Queue, Favorites, Soundboard, Counters, Co-host, Crowd, Actions, Studio and more, then Settings, Help, About. Help includes getting started, support links, folders, and the live log. When the pane is collapsed, hover an icon to see its name.
- **Tools** — Widget gallery, Widget generator, queue/console pop-out windows, local web server, queue website.
- **Player dropdown (Home)** — Where Streamify reads “now playing” from: Spotify, Windows Playback API, foobar2000, VLC, Browser Companion, or Pear Desktop. See [Music sources](Music-sources).
- **Center** — Current track and album art (when supported).
- **Footer** — Status icons (Twitch chat, Twitch API, PubSub, Spotify, web server), info text, version, website link.

---

## Common tasks

| Goal | Where to start |
|------|----------------|
| Link Spotify | [Spotify setup](Spotify-setup) |
| Twitch bot & song requests | [Twitch setup](Twitch-setup), [Song requests](Song-requests) |
| Overlay in OBS | [Widget and OBS](Widget-and-OBS) |
| YouTube Music (Pear) | [Pear (YouTube Music)](Pear-YouTube-Music) |
| Play sounds on stream | [Soundboard](Soundboard) |
| Count deaths, run a countdown | [Counters and timers](Counters) |
| Control it by voice | [Co-host](Co-host) |
| Play games with chat | [Crowd](Crowd) |
| Make things happen by themselves | [Actions](Actions) |
| Local API / automation | [Web server and API](Web-server-and-API) |

---

## Logs

**Help → Log folder** opens the log directory. Logs are stored under:

`%AppData%\Streamify.Rocks\Logs`

Useful when reporting bugs or diagnosing connection issues.

---

## Next steps

- Full UI and settings breakdown: [Settings reference](Settings-reference)
- Chat commands: [Twitch commands](Twitch-commands)
