# Queue rules

How your viewers share the request queue, and what they can ask for: theme hours, taking turns, skipping the line, dedications and more. It's part of the Windows app.

Open **Queue** and press **Queue rules**.

---

## Theme hours

For a while, only songs that fit can be requested. Pick a decade, a genre, an artist, or any mix of them, like 80s rock. Set how long it lasts, and press **Start the theme**.

It works for every source, because Streamify looks up when a song came out and its genre. A song that doesn't fit gets a friendly reply that says why. Viewers can type `!theme` to see what's on, and the Crowd stage overlay shows it in the corner. Add `&theme=0` to the overlay's link to hide it there.

Small artists and remixes often can't be looked up. **Let songs in when nothing is known about them** decides what happens to those. Songs you add yourself always get in.

## Dedications

With **Dedications** on, viewers can add a message after a line: `!ssr slow burn | happy birthday Mom`. When the song starts, the message shows on the Crowd stage overlay and in chat. Messages with links are left out, and Twitch's own filters check it like any other chat message.

## Skip the line

Pick how many bits it takes, and a cheer of that size moves that viewer's next song to the front.

For channel points, make an [Action](Actions): the trigger is your reward, and the step is **Move a viewer's song to the front**.

## Take turns

With **Take turns** on, someone's second song waits until everyone else's first has played. One viewer can send five songs without filling up the queue.

If Kira sends three songs, and then Moss and Juno send one each, they play in this order: Kira, Moss, Juno, Kira, Kira.

The song that's up next never changes, and **Play next** still puts a song at the front.

It works with SoundCloud and YouTube Music as your player, and for every [song from another source](Every-source). Spotify's own queue can't be rearranged by other apps, so with Spotify as your player, songs that are already in it stay in the order they came in. That goes for skipping the line too.

## How soon a song can come back

Pick **Any time**, **After 1 hour**, **After 3 hours** or **After 12 hours**. It counts every song that played, not only requests. The viewer hears in chat when they can ask for it again. You can always add any song yourself.

A song that's playing or waiting can't be added twice, even when someone sends the YouTube link and someone else the Spotify link. A remix or a live version counts as a different song.

## No explicit songs

Turns away songs marked explicit, from any source. A song that nothing is known about still gets in, so it isn't a promise.

## Song facts

Viewers type `!fact` to hear when the song came out, its genre and album, and how often it played on your channel.

## Any music link works

Viewers don't need the same music app as you. Streamify reads the song's name from the link and plays the same song on Spotify or YouTube Music, whichever you use.

| Link | What happens |
|------|------|
| Apple Music, Deezer, TIDAL, Shazam, Bandcamp | Plays as the same song on Spotify or YouTube Music |
| Spotify, YouTube, SoundCloud | Plays from there when that source is on. If it isn't, it plays as the same song on what you have |
| Amazon Music | Its links can't be read, so the viewer is asked to type the song's name |

A link to an album, a playlist or an artist gets a reply asking for one song.

This works best with Spotify or YouTube Music on, as your player or as a [request source](Every-source). With only SoundCloud, the song has to be in [your own music](Find-a-song). Now and then the name finds another version of the song. To stop looking songs up, switch off **Any music link works**.

---

## Good to know

- Your blocked songs and artists, the length limit and the limit per viewer still count.
- With channel points, a refused song gives the points back if you turned on refunds for that in **Settings → Rewards**.
