# Video requests

Viewers send a YouTube video, you say yes, and it goes up on your stream. It's separate from song requests, with its own command and its own list. Open **Videos** in the app's menu. It's part of the Windows app.

---

## Turn it on

1. On **Videos**, turn on **Viewers can ask for videos**.
2. Pick who can, how long a video can be, and how many each viewer can have waiting.
3. Press **Put the screen on my stream**. It opens the Video screen overlay in Studio, where **Add to OBS** drops it into your scene. Make it as big as you want the video.

Viewers type `!video` and a YouTube link. You can change the command.

## You decide what goes on screen

**Ask me before anything goes on screen** is on from the start. New videos wait in the list with **Watch first**, **Approve**, **Play now** and **Remove**. Only turn it off if you trust everyone in your chat, because anything they send would go straight to your stream.

Mods can type `!video skip` to take one down. Viewers can type it too: that counts as a vote, the count shows on stream, and the video goes when enough people agree. Pick how many with **Votes to skip one**, or leave it to your mods.

## What happens when one plays

Your music pauses at the end of its song, the video plays, and your music carries on. Turn on **Play them right away** if you don't want to wait for the song. When songs and videos are both waiting, they take turns.

The video plays with sound in a small window on your PC, because YouTube wants its videos to be seen. Drag it where you like, and it remembers the spot. The overlay shows the same video in step with it, without sound, so nothing is heard twice.

## The music video of every song

**Show the music video of every song** is on from the start. When a song comes on, Streamify looks for its official video on YouTube Music and puts it on the Video screen without sound. That goes for:

- the songs you play yourself in Pear
- song requests from chat, with the viewer's name on it
- songs from Spotify and SoundCloud too, as long as Pear is open, because it does the searching

A song without a video shows its cover. **In step with the music.** The overlay follows the song and catches up by itself after a skip or a pause. A video that's exactly as long as the song goes first, because that one lines up. Some music videos have an extra intro. If that's all there is, move it with the **back** and **ahead** buttons on **Videos** while it plays, and Streamify remembers it for that video.

Rather have the real music video every time? Turn on **Always the real music video**.

Only want the videos viewers send? Turn it off on **Videos**.

## Make it look good

The Video screen in Studio has eight looks: a clean frame, a neon sign, an old television, a cinema with curtains, a photo, an arcade machine, glass, or just the video. You can also let a glow in the video's own colors fill the screen behind it, show or hide the progress bar, and pick how it comes in. Copy the link again after you change something.

## From a channel point reward

Make an [Action](Actions) with the reward as its trigger and the step **Show a YouTube video**, with `%input%` as the link.

---

## Good to know

- Some uploaders don't let their videos play outside YouTube. Streamify checks first and tells the viewer.
- YouTube's own ads can play in the window and on the overlay.
- Showing somebody else's video on stream can get it muted or claimed, so pick with care.
