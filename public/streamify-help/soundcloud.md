# SoundCloud

SoundCloud doesn't let other apps see what you're listening to, so Streamify plays SoundCloud itself, in a small player
window that runs SoundCloud's official embedded player. That way Streamify always knows the exact song, artist, cover,
link and position, and viewers can request songs.

## Setting it up

1. Pick **SoundCloud** in the player dropdown on Streamify's main window. The SoundCloud player opens.
2. Paste the address of a playlist, your likes (`soundcloud.com/yourname/likes`) or a single track, and press **Play now**. That becomes your music between requests.
3. Leave the window open (minimized is fine) while you stream. Closing it stops the music.

Use the play/pause and skip buttons under the address box to control the music. The volume slider in the player window is Streamify's own and doesn't change your Windows volume.

You need the Microsoft Edge WebView2 Runtime, which comes with Windows 10 and 11 (if it's missing, the player tells you where to get it).

## Song requests

Viewers request with a SoundCloud link: `!sr https://soundcloud.com/artist/song` (short `on.soundcloud.com` links work too).
Channel point rewards and Bits requests work the same way.

- A request plays as soon as the current song ends. Several requests play in order.
- When the requests run out, your playlist picks up at the next song. If your music was a single track that already played, the player waits instead of repeating it.
- `!skip`, vote skip, `!pause`, `!play` and `!vol` work as with other players.
- Playlists, private tracks and removed tracks can't be requested. Text search isn't available for SoundCloud, so a link is needed.

The usual checks apply: already in the queue, per-user limits and refunds for channel points.

## Queueing tracks yourself

Paste a track link in the player window and press **Add to queue**. It joins the same queue as viewer requests (so it shows on your web queue and overlays too) and plays after the songs already waiting.

The **Up next** list at the bottom of the player window shows the request playing now and everything waiting, in order. Click the **×** on a song to take it out. Taking out the one that's playing skips it.

If the queue ever stops moving, press skip. Requests that can't play (private, removed or blocked in your country) are skipped by themselves.

## Overlays

The song, cover and requester go to your overlays like any other source: Steam Value Checker's Overlay studio, the
text and cover files, and the local web server and WebSocket API.
