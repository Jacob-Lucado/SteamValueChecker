# Twitch commands

Each command uses a **`!trigger`** in Twitch chat. Commands support **responses** and **user level** restrictions (configured in **Bot commands** / **Bot responses**).

---

## User levels

| Level | Role |
|-------|------|
| 0 | Viewer |
| 1 | Follower |
| 2 | Subscriber |
| 3 | Subscriber T2 |
| 4 | Subscriber T3 |
| 5 | VIP |
| 6 | Moderator |

---

## Commands from the feature pages

These work once the feature is set up on its own page in the app.

| Command | What it does | Set up on |
|------|------|------|
| `!sound airhorn` | Plays a sound. `!sounds` lists them | [Soundboard](Soundboard) |
| `!deaths` | Says a counter's number. Mods add `+`, `-`, a number or `reset` | [Counters](Counters) |
| `!tune` | The name that tune score | [Crowd](Crowd) |
| `!pick` and a song | The boss winner picks the next song | [Crowd](Crowd) |
| `1`, `2` or `3` | Votes for the next song | [Crowd](Crowd) |
| `!bingo` and a number | Calls a square on the bingo board. Mods type `!bingo mark 7` when it happens | [Crowd](Crowd) |
| `!aux` | Puts your name in the hat for the aux. Mods add `start`, `next`, `give name` or `stop` | [Crowd](Crowd) |
| `keep` or `pass` | Says if the viewer with the aux gets another song | [Crowd](Crowd) |
| `1` or `2` | Votes in a song bracket match | [Crowd](Crowd) |
| `!ssr` with a song, a line and a message | Dedicates a song, and the message shows on stream | [Queue rules](Queue-rules) |
| `!theme` | What the theme is right now | [Queue rules](Queue-rules) |
| `!hit` or `!miss` | Bets play coins on the song. Add a number, or `all` | [Crowd](Crowd#hit-or-miss) |
| `!coins` | How many coins you have. `!rich` shows the top five | [Crowd](Crowd#hit-or-miss) |
| `clap` | Bonus points while the streamer sings | [Karaoke](Karaoke) |
| `!taste` | How close your music is to the streamer's. `!twin` finds the viewer most like you | [Crowd](Crowd#taste-match) |
| `!memory` | What happened the last time this song played | [Co-host](Co-host#song-memories) |
| `!fact` | When the song came out, its genre and album | [Queue rules](Queue-rules) |
| `!video` and a YouTube link | Asks for a video on stream. Mods type `!video skip` | [Videos](Videos) |
| `!walkup` and a sound | A viewer picks their walk-up sound | [Crowd](Crowd) |
| `!me` | A viewer's own card: streams, streak and rank | [Crowd](Crowd) |
| `!regulars` | The five who come by the most | [Crowd](Crowd) |
| `!specs` | What's in your PC. `!game` says what you're playing and your FPS | Lucado Booster, on its Game Junkies page |
| `!fps` | Your game, FPS and how long you've been playing | [Actions](Actions), from the ready-made ones |
| `!moment` and a name | Marks this moment (you, and mods if you allow it) | [Co-host](Co-host) |

---

## Commands

### `!ssr` — Song request

- **Default response:** `{artist} - {title} requested by @{user} has been added to the queue.`
- **User levels:** Viewer through Moderator (default; adjust in app)

---

### `!next` — Next

- **Response:** `@{user} {song}`

---

### `!play` — Play

- **Response:** `Playback resumed.`
- **User levels:** Moderator (default)

---

### `!pause` — Pause

- **Response:** `Playback stopped.`
- **User levels:** Moderator (default)

---

### `!pos` — Position in queue

- **Response:** `@{user} {songs}{pos} {song}{/songs}`

---

### `!queue` — Queue

- **Response:** `{queue}`

---

### `!remove` — Remove own request

- **Response:** `{user} your previous request ({song}) will be skipped.`

---

### `!skip` — Skip

- **Response:** `@{user} skipped the current song.`
- **User levels:** Moderator (default)

---

### `!voteskip` — Vote skip

- **Response:** `@{user} voted to skip the current song. ({votes})`
- **Note:** `SkipCount` (e.g. votes needed) is configurable in the app.

---

### `!song` — Current song

- **Response:** `@{user} {single_artist} - {title} {{requested by @{req}}}`

---

### `!songlike` — Add song to playlist

- **Response:** `The Song {song} has been added to the playlist {playlist}.`
- **User levels:** Moderator (default)

---

### `!vol` — Volume

- **Response:** `Spotify volume at {vol}%`
- **Set response:** `Spotify volume set to {vol}%`
- **User levels:** Moderator (default)

---

### `!cmds` — List commands

- **Response:** `Active Streamify commands: {commands}`

---

Triggers and responses can be customized in Streamify. This page reflects common defaults.
