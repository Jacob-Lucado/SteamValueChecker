# Counters and timers

Count deaths, wins or anything else, and run a "Starting in 4:59" for your opening screen. Open **Counters** in the app's menu. It's part of the Windows app.

---

## Add a counter

1. Open **Counters** and add a counter. Give it a name, like Deaths.
2. Pick a chat command if you want one, like `!deaths`, and keyboard shortcuts for plus and minus.
3. Press the big plus and minus buttons, or use the shortcuts from inside your game.

A counter can go back to 0 by itself every time you go live.

## Add a timer

A timer counts down, or up like a stopwatch. Give it a line to show when it ends, like "Here we go!", and an Action to run then, like switching to your main scene.

## Show it in OBS

There are two ways:

- **With OBS connected** (on the Actions page): type the name of a text source in the counter's settings. The text updates right away.
- **With a file:** right-click the card and pick **Show its file**. In OBS, add a **Text** source, tick **Read from file** and choose that file.

## Change it from chat

| Type | What it does | Who |
|------|------|------|
| `!deaths` | Says the number | Everyone |
| `!deaths +` or `!deaths -` | One up or down | You and mods |
| `!deaths 12` | Sets it to 12 | You and mods |
| `!deaths reset` | Back to 0 | You and mods |

The command is whatever you typed in the counter's settings.

## Use it elsewhere

- Say "Streamify, add a death" with [voice control](Co-host#do-it-by-voice).
- Put `%counter:Deaths%` or `%timer:Break%` in any message in [Actions](Actions).
- Actions can change a counter, start a timer, or run when a countdown ends.
