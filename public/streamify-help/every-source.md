# Requests from every source

Viewers can send a Spotify, YouTube Music or SoundCloud link, whichever player you use. They all go in one queue and play in the order they came in. It's part of the Windows app.

---

## How it works

Your own player is still the one you picked on **Home**. A song from somewhere else is a **guest**:

1. Your music fades out at the end of its song.
2. The guest plays.
3. Your music carries on with its next song.

Song requests, channel points, your request page, `!skip`, `!song`, `!queue`, `!remove`, volume, favorites and the overlays all work with guests. If nothing's playing when a guest comes in, it starts right away. If you paused your music yourself, a guest that was already waiting stays put until you play again.

## Choose which sources you take

Open **Queue** and press **Request sources**. Switch YouTube Music, SoundCloud and Spotify on or off, and set how loud guests from SoundCloud are.

| Your player | Guests it can take |
|------|------|
| Spotify | YouTube Music and SoundCloud |
| YouTube Music (Pear) | SoundCloud and Spotify |
| SoundCloud | YouTube Music and Spotify |
| VLC, foobar2000, Qobuz, Windows Playback | YouTube Music, SoundCloud and Spotify |

The browser companion can't be paused, so it can't take guests.

## What each one needs

- **YouTube Music:** Pear Desktop, open, with its **API Server** plugin on. Press **Request sources**, switch YouTube Music off and on, and allow Streamify in Pear. See [Pear (YouTube Music)](Pear-YouTube-Music). A normal YouTube link works too and plays as a song. To show videos on stream, use [Video requests](Videos).
- **SoundCloud:** nothing. It plays out of sight inside Streamify.
- **Spotify:** link it in Settings, keep the Spotify app open, and have Premium. Spotify only lets Premium accounts be controlled by other apps.

## What viewers send

A link goes to where it's from. If that source is off, or it's a link from Apple Music, Deezer or TIDAL, the same song plays on Spotify or YouTube Music: see [Queue rules](Queue-rules). A song's name, without a link, goes to your own player. If your player can't look up names (SoundCloud, VLC and so on), [your own music](Find-a-song) is tried first, then Spotify when that's linked, or YouTube Music when Pear is open.

Streamify tells the viewer in chat when a song can't play. Some SoundCloud songs are only 30-second previews, for example. Another upload of the same song often works. If a player gets closed, its requests wait in the queue until it's open again.

## Show where a song is from

The now playing card, the full-screen visualizer, the album art wall and request alerts show a small box with the source, like "SoundCloud". To hide it on the now playing card, untick **Where it's from** in Overlay studio. On the others, add `&src=0` to the end of the overlay's link.

For the text file, put `{source}` in your output format.

---

## Good to know

- To hear guests on stream, capture your desktop sound, or add Streamify as an audio source in OBS.
- Your blocked songs, artists and users, the length limit and the request limits count for guests too.
- With crossfade on in Spotify, a guest can start a moment late, because Spotify moves on early.
