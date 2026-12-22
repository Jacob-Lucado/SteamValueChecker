# Requests from every source

Viewers can send a Spotify, YouTube or SoundCloud link, whichever player you use. They all go in one queue and play in the order they came in. It's part of the Windows app.

---

## How it works

Your own player is still the one you picked on **Home**. A song from somewhere else is a **guest**:

1. Your music pauses at the end of its song.
2. The guest plays.
3. Your music carries on with its next song.

Song requests, channel points, your request page, `!skip`, `!song`, `!queue`, `!remove`, volume, favorites and the overlays all work with guests. If nothing's playing when a guest comes in, it starts right away. If you paused your music yourself, a guest that was already waiting stays put until you play again.

## Choose which sources you take

Open **Queue** and press **Request sources**. Switch YouTube, SoundCloud and Spotify on or off, and set how loud guests are.

| Your player | Guests it can take |
|------|------|
| Spotify | YouTube and SoundCloud |
| YouTube Music (Pear) | SoundCloud and Spotify |
| SoundCloud | YouTube and Spotify |
| VLC, foobar2000, Qobuz, Windows Playback | YouTube, SoundCloud and Spotify |

The browser companion can't be paused, so it can't take guests.

## What each one needs

- **YouTube:** nothing. It plays in a small window in the corner of your screen, because YouTube wants its videos to be seen. Drag it where you like, and it remembers the spot. Closing it skips the song. YouTube's own ads can play in it.
- **SoundCloud:** nothing. It plays out of sight inside Streamify.
- **Spotify:** link it in Settings, keep the Spotify app open, and have Premium. Spotify only lets Premium accounts be controlled by other apps.

## What viewers send

A link always goes to where it's from. A song's name, without a link, goes to your own player. If your player can't look up names (SoundCloud, VLC and so on), it goes to Spotify when that's linked.

Streamify tells the viewer in chat when a song can't play. Some uploaders don't allow their videos outside YouTube, and some SoundCloud songs are only 30-second previews. Another upload of the same song often works.

## Show where a song is from

The now playing card, the full-screen visualizer, the album art wall and request alerts show a small box with the source, like "SoundCloud". To hide it on the now playing card, untick **Where it's from** in Overlay studio. On the others, add `&src=0` to the end of the overlay's link.

For the text file, put `{source}` in your output format.

---

## Good to know

- To hear guests on stream, capture your desktop sound, or add Streamify as an audio source in OBS.
- Your blocked songs, artists and users, the length limit and the request limits count for guests too.
- With crossfade on in Spotify, a guest can start a moment late, because Spotify moves on early.
