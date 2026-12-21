# Linking Steam Value Checker

Streamify's online side lives on [Steam Value Checker](https://steamvaluechecker.com/streamify). Linking it is free and
turns on:

- **Overlays** in [Overlay studio](https://steamvaluechecker.com/overlays): now playing, synced lyrics, the visualizer, the pet and chat crew, the hype meter, song votes, request alerts, up next, a camera frame and end-of-stream credits. See [Music overlays](Music-overlays).
- **Your Streamify page**: the current song, the request queue, top songs and requesters, and a day-by-day stream recap.
- **Cloud sync** of your settings (Settings → Config), so another PC is set up in seconds.

The app, song requests, Twitch commands, local history, text files and the local web server all work without linking.

## Link it

1. In Streamify, click **Sign in** (under **Settings → Config**, in the setup wizard, or on the Overview checklist).
2. Streamify shows a short code and opens steamvaluechecker.com. Sign in with Discord if it asks.
3. Check the code matches the one in Streamify and click **Link this PC**. Streamify picks it up by itself in a second or two and shows who it's signed in as.
4. Turn on **Upload song info** under **Settings → Output**.

Codes last ten minutes and work once. Signing in a new PC signs out any other PC on your account.

**Prefer a token?** Press **Create my token** on [your Streamify page](https://steamvaluechecker.com/streamify), copy it (it's shown only once) and paste it under **Settings → Config → Streamify token**.

## Your sign-in

Treat a token like a password: anyone with it can post songs to your overlays. If it leaks, press **Make a new token** on your
Streamify page (or sign in again from the app); the old one stops working at once. **Unlink** removes the link but keeps your
history, which you can delete from the same page.

## Limits

A signed-in app gets 600 calls a minute, far more than it normally uses, and [supporters](https://steamvaluechecker.com/tip)
get three times that. Song changes are never limited.

## What's stored

The songs Streamify reports (title, artist, cover, who requested it and when) for about a year, your open request queue,
and the last 10 copies of your synced settings. Your Spotify and Twitch logins are never uploaded: cloud sync leaves them out.
