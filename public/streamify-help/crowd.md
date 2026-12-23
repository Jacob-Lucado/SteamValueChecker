# Crowd: quizzes, boss fights, pass the aux, song brackets and more

Ways to make your viewers part of the show. Open **Crowd** in the app's menu. It works in Twitch chat, and the **Crowd stage** overlay puts it on stream. It's part of the Windows app.


**No Streamify?** The Discord music bot has most of these for your voice channel: name that tune, boss fights, votes, a bracket, pass the aux, karaoke, bingo and walk-ups. Run `/together crowdgames` in your server, and add its Crowd stage overlay from Overlay studio.

---

## Put it on your stream

Press **Put it on my stream** on the Crowd page. It opens the Crowd stage overlay in Studio, where **Add to OBS** drops it into your scene. You need to be signed in. It's empty until something happens, so you can leave it in your scene.

## Name that tune

A music quiz with the music you're already playing. The song stays a secret on your overlays, in the text files and in `!song` until someone types its name.

- The title is worth 3 points, 5 when they're quick, and the artist 1.
- Typos are fine, and hints come by themselves.
- Whoever requested the song can't win with it.
- `!tune` shows the score.

Your music player still shows the cover and name, so keep it off the stream.

## Boss fights

A monster shows up and chat beats it together. Every message is a hit, and subs, cheers and raids hit harder. Whoever did the most damage types `!pick` and a song to choose what plays next. It gets tougher the more people are chatting.

There are six bosses. Start one with the button, your voice or an [Action](Actions), or let one show up by itself when chat's been calm for a while.

## Stream bingo

A board of things that could happen on your stream, like "Blames the lag" or "A raid".

1. On the Crowd page, pick 3 by 3 or 4 by 4 and press **Start a board**.
2. Viewers type `!bingo` and a number to call what happens next. They can change it until it happens.
3. When something happens, click its square. Mods can type `!bingo mark 7`.

Everyone who called a square in the first full line wins. After your square happens, you can call another one, so the more you get right, the better.

Press **Edit squares** to write your own. Each one can wait for your click, or tick itself when somebody raids, subs, cheers or follows, a song gets requested, chat goes wild or beats a boss, or one of your [counters](Counters) goes up. With voice on, say "Streamify, bingo square seven".

On stream the board can stay up the whole game, or show only when something happens. Pick that in the Crowd stage options in Overlay studio.

## Chat picks the next song

Three songs from your favorites, and chat types 1, 2 or 3. The winner goes in the queue. Start a vote on the Crowd page, or let the [co-host's DJ](Co-host#a-dj-that-reads-the-room) run one near the end of every song.

## Pass the aux

One viewer at a time picks the music, until chat says pass.

1. Press **Start** on the Crowd page. Viewers type `!aux` to put their name in the hat.
2. After 30 seconds a name comes out. That viewer has the aux, and sends a song with `!ssr`. It goes to the front of the queue.
3. While it plays, chat types `keep` or `pass`.
4. If chat likes it, they get another song, up to the number you pick. If not, the aux goes to someone else in the hat.

With **Chat can end a song early** on, a song that gets booed is skipped after 30 seconds. Mods can type `!aux start`, `!aux next`, `!aux give name` and `!aux stop`.

With Spotify as your player, the song can't jump ahead of ones already in Spotify's queue, so clear the queue first.

## Song bracket

Your songs go head to head, and chat types `1` or `2` until one is left. Pick 4, 8 or 16 songs, where they come from, and how long each match lasts. The winner goes in the queue, and the Crowd page remembers your champions.

Songs can come from your favorites, one of your lists, what chat loves, or all your own music, SoundCloud likes included.

## Hit or miss

At the start of each song, chat bets play coins on whether the room will love it. How lively chat gets while it plays decides.

1. Turn on **Hit or miss** on the Crowd page.
2. Viewers type `!hit 100` or `!miss 100`, or `all` for everything they have.
3. When the song ends, the right side gets double their bet back.

Everyone starts with 500 coins and never runs out completely. Coins can't be bought and aren't worth anything. `!coins` shows yours, and `!rich` shows the top five. If chat was too quiet to tell, all bets go back.

## Karaoke

Sing over your music and earn stars while chat claps. See [Karaoke night](Karaoke).

## Taste match

After three requests, viewers can type `!taste` to see how close their music is to yours, or `!twin` to find the viewer with the most similar taste.

## Play from a phone

Votes, brackets, the aux, bets, bingo and claps are buttons on [your music page](Request-page) too. Put the **Scan to join** code on your stream, and viewers can join without typing.

## Walk-up music

Like a fighter coming to the ring: the first time a viewer chats in a stream, their own sound plays.

1. Add some sounds on the [Soundboard](Soundboard).
2. On the Crowd page, type a viewer's name, pick their sound, and add a hello if you want one.

Or let viewers pick their own with `!walkup` and the name of a sound. You choose who can: VIPs, subs or everyone.

## Your regulars

Streamify counts who comes back, how many streams in a row, and what they did in the games. Big streaks get a shout in chat and on stream. Viewers type `!me` for their own card and `!regulars` for the top five. The list is only kept on your PC.

## What your chat loves

It learns which songs get chat going, and the co-host's DJ plays those more often. Give it a few streams.
