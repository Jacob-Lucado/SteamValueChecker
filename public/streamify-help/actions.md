# Actions

Make things happen by themselves. An Action has something that starts it and a list of things to do: "when someone raids, switch the scene, play a sound and thank them." Open **Actions** in the app's menu. It's part of the Windows app.

---

## Make your first one

1. Open **Actions** and make a new one.
2. Add a **trigger**, the thing that starts it.
3. Add **steps**, the things it does, in order.
4. Press **Test** to try it.

## What can start one

- **Chat:** a command, a word in a message, a viewer's first message, a growing streak, chat's mood, a bingo, or beating a boss
- **Twitch:** channel point rewards, follows, subs, gift subs, cheers, raids, going live and going offline
- **Music:** a new song, a song request, or a song that wins a bracket
- **You:** a keyboard shortcut, something you say, or a Stream Deck
- **Time:** every few minutes, or when a countdown ends
- **Games:** a game or program opens or closes
- **OBS:** when the scene changes
- **Hometown:** you drop into a storm run, win it, go out, win gold in a race, or climb ten levels

## What it can do

- **Chat:** send messages, announcements and shoutouts
- **OBS:** switch scenes, show or hide sources, change text, mute, turn filters on or off, record, and save a replay
- **Music:** play a radio station, skip, pause, volume, fade, queue a song, open or close requests, move a viewer's song to the front, and start a song vote, a bracket or pass the aux
- **Shows:** start [karaoke](Karaoke) or hit or miss, or go to the next part of your [stream plan](Stream-plan)
- **Fun:** play sounds, make your [lights](Lights) glow, show a YouTube video, read text out loud, start a boss fight, bingo or name that tune
- **Counters:** change a counter, start a timer, mark a moment
- **More:** post to Discord, open a program, wait, run another Action, or only continue some of the time

## Put names and songs in messages

| Write | You get |
|------|------|
| `%user%` | Who did it |
| `%input%` | What they typed after the command |
| `%song%` and `%artist%` | What's playing |
| `%raider%` and `%viewers%` | Who raided, and with how many |
| `%game%` | The game that opened or closed |
| `%gamestats%` | Your game, your FPS and how long you've been in it, or that no game is running |
| `%specs%` | Your graphics card, processor and memory |
| `%fps%` and `%playtime%` | Your FPS, and how long you've been in the game |
| `%gpu%`, `%cpu%`, `%ram%` and `%temp%` | What's in your PC, and how warm the graphics card is |
| `%town%` | How you're doing in [Hometown](https://steamvaluechecker.com/town): your level, your wins, or the storm run you're in |
| `%townlevel%`, `%townwins%` and `%townplace%` | Just the level, the wins, or where you are on the island |
| `%news%` | What just happened, for the Hometown triggers |
| `%counter:Deaths%` | A counter's number |
| `%timer:Break%` | A timer's time |

The FPS and PC words come from [Lucado Booster](https://steamvaluechecker.com/booster) 1.5 or newer, open on the same PC. It also fills in `%game%` for any launcher, and lets **A game or program opens** work for every game when you leave it blank. Nothing to connect. Try the ready-made **!specs**, **!fps** and **Say what I'm playing**.

If you use these, leave the `!specs and !game` switch in Lucado Booster off, or chat gets two answers.

The Hometown words and triggers need Streamify 2.10 or newer, signed in, with **Upload song info** on under Settings → Output. Try the ready-made **!town**, **Hometown news** and **Storm run music**.

## Connect OBS

In OBS, open **Tools → WebSocket Server Settings** and turn the server on. Then put the port and password into the OBS part of the Actions page. The same connection is used for **Add to OBS**, counters and replays.
