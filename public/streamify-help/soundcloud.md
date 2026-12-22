# SoundCloud

SoundCloud doesn't let other apps see what you're listening to, so Streamify plays SoundCloud itself, in a small player
window that runs SoundCloud's official embedded player. That way Streamify always knows the exact song, artist, cover,
link and position, and viewers can request songs.

## Setting it up

1. Pick **SoundCloud** in the player dropdown on Streamify's main window. The SoundCloud player opens.
2. Paste a playlist, a profile, a likes page or a single track, and press **Play now**. That becomes your music between requests.
   - A **profile** (`soundcloud.com/name`, or just the name) plays that account's **likes**. It works for anyone's public likes, not just yours.
   - A **playlist** or album plays in order (or shuffled).
3. Leave the window open (minimized is fine) while you stream. Closing it stops the music.

Under the address box you'll find previous, play/pause, skip and **shuffle**, a volume slider, a **seek bar** you can click or drag, and **Crossfade between songs** (off, or 2 to 12 seconds). The volume slider is Streamify's own and doesn't change your Windows volume.

Streamify remembers where you were in your playlist, so after a restart it picks up on the same song. At the end of a playlist it starts over from the top.

### Capturing the sound in OBS

The music plays inside the player window, so capture it with **Application Audio Capture** pointed at the SoundCloud player window, or with your **Desktop Audio**. (Capturing Streamify's main window won't pick it up.)

You need the Microsoft Edge WebView2 Runtime, which comes with Windows 10 and 11 (if it's missing, the player tells you where to get it).

## My playlists

Press **Save** to keep what's in the address box in **My playlists**: a playlist, or a profile's likes (saved as "*Name*'s likes"). Pick one from the list and press **Play** to switch to it, or the trash button to take it off the list. Up to 50 can be saved.

## Song requests

Viewers request with a SoundCloud link: `!sr https://soundcloud.com/artist/song` (short `on.soundcloud.com` links work too). A song's name works too when it's in your own music: see [Find a song](Find-a-song).
Channel point rewards and Bits requests work the same way.

- The next request is loaded and waiting before your current song ends, so it starts right away (with the crossfade, if you turned it on). Several requests play in order, back to back.
- Your playlist stays loaded the whole time, so when the requests run out it picks up on the next song, never from the top. With shuffle on, it picks a random song instead. If your music was a single track that already played, the player waits instead of repeating it.
- Because each request is loaded early, Streamify can tell when SoundCloud would only play a 30-second preview (Go+ tracks) or a track is blocked in your region. Those are skipped before their turn, and the bot tells the viewer why in chat.
- `!skip`, vote skip, `!pause`, `!play` and `!vol` work as with other players.
- Playlists, private tracks and removed tracks can't be requested. SoundCloud doesn't let apps search it, so a song that isn't in your own music needs a link, unless [Spotify or YouTube Music](Every-source) is on.

The usual checks apply: already in the queue, per-user limits and refunds for channel points.

## Queueing tracks yourself

Paste a track link in the player window and press **Add to queue**. It joins the same queue as viewer requests (so it shows on your web queue and overlays too) and plays after the songs already waiting.

The **Up next** list at the bottom of the player window shows the request playing now and everything waiting, in order. Click the **×** on a song to take it out. Taking out the one that's playing skips it.

If the queue ever stops moving, press skip. Requests that can't play (private, removed, preview-only or blocked in your country) are skipped by themselves.

## Overlays

The song, cover and requester go to your overlays like any other source: Steam Value Checker's Overlay studio, the
text and cover files, and the local web server and WebSocket API.
