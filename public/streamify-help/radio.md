# Live radio

Put on a radio station and let it run. Your overlays show its songs, the visualizers move to it, and viewers can still request songs. It's in the Windows app and the Mac app.

Open **Radio** in the app's menu and press **Play** next to a station. That also makes the radio your music source.

---

## Find a station

- **Type a name** and press **Find**, or press a kind of music like Lofi, Synthwave or 80s.
- **Paste a stream link** if your station isn't in the list.
- Press **Keep** to add one to **Your stations**. Skip and back go through that list.

## Song requests

When a viewer's song comes up, the radio fades out, the song plays, and the radio fades back in. The station keeps running meanwhile, so you come back to what's on air now.

A station can't play requests itself, so at least one of these has to be set up. Press **Other sources** on the Radio page, or see [Requests from every source](every-source).

| Source | What it needs |
|------|------|
| SoundCloud | Nothing. It plays inside Streamify |
| YouTube Music | Pear Desktop, open and connected |
| Spotify | Your Spotify account, linked, with Premium |

Requests cut in right away. To let the station finish its song first, turn off **Play requests right away**. If the station doesn't say what it's playing, requests always cut in.

## A station for each game

Give a game or an OBS scene its own station, like synthwave for the racing game. On the Radio page, press **Add one** under **A station for each game**, pick the game and pick the station.

- The station changes when the game opens or the scene comes on, and changes back after.
- It only does this while the radio is playing. If you pick another station yourself in between, it leaves that one on.
- Start the game first and it's in the list. With [Lucado Booster](https://steamvaluechecker.com/booster) 1.5 open, the game you're in is filled in for you.

## What your overlays show

- **The song and artist**, when the station sends them. Many do, some never do. Then you see the station's name.
- **The cover**, when the song can be found.
- **The station's name** in the little box that says where a song is from.
- **Progress and synced lyrics** start with the first song that begins while you're listening. Nobody can tell how far along the song was when you tuned in.

## From chat, a button or a schedule

- `!skip` and the skip buttons go to your next station. While a request plays, they skip the request.
- [Actions](Actions) has a step **Play a radio station**, so a scene change or a raid can switch stations.
- A Stream Deck or script can send the [WebSocket command](WebSocket-commands) `radio`.
- Quick search (Ctrl+K) finds your stations by name.
- **Turn the radio on when Streamify opens** does what it says.

---

## Good to know

- Most stations play regular, copyrighted music. Twitch can mute your VODs for it, the same as with any other music.
- A station that drops out is tried again by itself, up to five times.
- Some stations only play in their own country.
- A few stations send their sound in small files (HLS). Those play too, but they never say what song is on.
- On a Mac, requests on the radio play through Spotify, so Spotify has to be connected and open. Quick search, Actions and the WebSocket command are only in the Windows app.
- Your [Game Junkies](https://steamvaluechecker.com/junkies) page can show the song. Turn on **Show what I'm listening to** under Decorate there.
- Station search uses Radio Browser, a free directory. Covers come from Apple's public music search.
