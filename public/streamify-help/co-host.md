# Co-host: voice, DJ and moments

An extra pair of hands while you're live. It does what you say, picks music that fits the room, and keeps the good parts. Open **Co-host** in the app's menu. It all runs on your PC, and it's part of the Windows app.

---

## Do it by voice

1. Turn on voice on the Co-host page.
2. Say the wake word, then what you want: "Streamify, skip this song."
3. Press **What can I say?** to see every sentence it knows.
4. Pick your **microphone** and say something. The bar turns green when it hears you.

**Teach it your voice.** Press **Teach it my voice** and say each command three times. It then goes by how you say it, so it works with any accent or language. At the end you talk normally for a few seconds, and that's how it learns what to ignore. When you're done, say a command in that window to try it: it shows what it heard without doing it.

**Hold a key instead.** Press **Hold a key to talk instead** and then a key or a mouse button. Streamify only hears you while you hold it, and you leave out the word in front: "skip this song" is enough. That's the best choice in a loud room or with game sound on speakers. Did you teach it your voice before? Teach it again, because the sentences are shorter now.

**Make your own commands.** Press **My own commands**, type what you want to say and pick what it does: anything on the list, one of your Actions, a message in chat or a note on your screen.

**It doesn't hear me, or it does the wrong thing**

- Check the microphone and the bar first. If it says the microphone sends silence, it's muted or it's the wrong one.
- Use a longer word than "bot". "Hey bot" or "Streamify" is much easier to tell apart. If you change the word, teach the commands again.
- Teach the commands you use most. If it still mixes up two of them, teach one of them with other words.
- Did it do the wrong thing with a command you taught it? Press **That was wrong** and it learns from it.

What it learns is kept on your PC as numbers, never as a recording.


| Say | What happens |
|------|------|
| "Streamify, skip this song" | Next song |
| "Streamify, add a death" | Your Deaths counter goes up |
| "Streamify, play airhorn" | The Airhorn pad plays |
| "Streamify, play something from Chill" | Queues a song from that list |
| "Streamify, mark that" | Marks the moment |
| "Streamify, bingo square seven" | Ticks number 7 on the bingo board |
| "Streamify, let chat pick" | Starts a song vote |

Your own sounds, counters, timers, lists and Actions show up in the list by themselves. You can change the wake word, and give any [Action](Actions) its own sentence with the **I say something** trigger.

Windows does the listening without the internet. It only knows the sentences on its list, and nothing is recorded or sent. English only for now.

**It doesn't hear you?** Windows needs its English speech pack (Settings, Time and language, Speech), and desktop apps need to be allowed to use the microphone (Settings, Privacy, Microphone). The Co-host page says which one is missing. If it hears things you didn't say, make it pickier on the same page.

## A DJ that reads the room

It watches how lively chat is compared to your usual, and counts subs, cheers and raids.

1. On **Favorites**, make a list or two, like "Chill" and "Hype".
2. On **Co-host**, turn on the DJ and pick a list for calm, steady and hype.

Near the end of a song it adds one that fits. Song requests always go first. Turn on **Let chat vote between three** and [chat picks the song](Crowd#chat-picks-the-next-song) instead.

## Music for a game or a scene

Boss music for one game, quiet songs on your starting screen. With the DJ on:

1. On **Co-host**, press **Add a game or scene**.
2. Pick a game that's open right now, or one of your OBS scenes. Scenes need OBS connected on the Actions page.
3. Pick the favorites list to play from.

While it's on, that list goes before the mood. A scene wins over a game. Turn on **Change the song right away** if you don't want to wait for the current song to finish. Song requests are never skipped for it.

A game you added also becomes a chapter in your moments when you open it while live.

## Stream plan

Write down the parts of your stream, and one press changes the music, the scene, the timer and the requests. See [Stream plan](Stream-plan).

## Moments

Every song and highlight of your stream, with the time it happened. It starts by itself when you go live, and marks a moment when chat goes wild. You can mark one too, with the button, a shortcut, your voice, or `!moment` and a name in chat (you, and mods if you allow it).

- **YouTube chapters:** after the stream, copy the list and paste it into your video's description.
- **OBS replay:** with OBS connected on the Actions page and the replay buffer running, it saves the clip for each moment.

## Song memories

When a song comes back that was on during a big moment, viewers can type `!memory` and Streamify tells them what happened the last time it played.

## A poster for each stream

After you go offline, press **Make a poster** for a picture of the stream: the songs with their covers, how many people came by, the hype through the night and who won the games. Copy it, save it, or post it to your Discord with a webhook.
