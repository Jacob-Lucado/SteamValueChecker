# Spotify setup

Streamify talks to Spotify through your own Spotify developer app. It takes about five minutes and you only do it once. You end up with a **Client ID** and a **Client Secret** to paste into Streamify.

**Before you start:** Spotify only lets developer apps run for accounts with **Spotify Premium**. The app has to be made on the same Premium account you stream with. Spotify also limits each account to **one** developer app (one Client ID), so if you already made one for something else, you can reuse it.

---

## 1. Open the Spotify Developer Dashboard

1. Go to the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) and log in with your normal Spotify account.
2. The first time, Spotify asks you to accept the Developer Terms. Check the box and accept.
3. If it asks you to verify your email, do that first. You can't make an app until your email is verified.

---

## 2. Create the app

1. Click **Create app**.
2. Fill it in like this:
   - **App name:** anything you like, for example `Streamify`
   - **App description:** anything, for example `Now playing for my stream`
   - **Website:** leave it empty
   - **Redirect URIs:** type `http://127.0.0.1:4002/auth` and click **Add**
3. Under **Which API/SDKs are you planning to use?**, check **Web API**.
4. Check the box to agree to Spotify's terms and click **Save**.

The redirect address has to match exactly, including `http` (not `https`), the port `4002` and `/auth` at the end. Streamify listens on that address when you link your account.

---

## 3. Copy your Client ID and Client Secret

1. On your new app's page, click **Settings** (top right).
2. Under **Basic Information** you'll see your **Client ID**. Copy it.
3. Click **View client secret** right under it, then copy the **Client Secret**.

Keep the Client Secret private. Anyone who has it can pretend to be your app. If it ever leaks, click **Rotate client secret** in the same spot and paste the new one into Streamify.

---

## 4. Paste them into Streamify

1. In Streamify, open **Settings → Spotify**.
2. Paste the **Client ID** and **Client Secret**.
3. Turn on **Use own App ID**.
4. Restart Streamify if it asks you to.
5. Click **Link** and log in to Spotify in the browser window that opens. Click **Agree**.

When it works, your Spotify name shows up in Settings and the song you're playing appears on Home.

---

## If linking doesn't work

**"INVALID_CLIENT: Invalid redirect URI"**
The redirect address in your Spotify app doesn't match. Open your app's **Settings** on the dashboard, click **Edit**, and make sure `http://127.0.0.1:4002/auth` is in the Redirect URIs list exactly. If it still fails, add `http://localhost:4002/auth` as well (Spotify treats those as two different addresses). Click **Save** at the bottom.

**"INVALID_CLIENT: Invalid client"**
The Client ID was pasted wrong. Copy it again from the dashboard. Watch for spaces at the start or end.

**"User not registered in the Developer Dashboard"** or a 403 error
The Spotify account you're linking isn't the one that made the app. Either link with the account that owns the app, or open the app on the dashboard, go to **User Management**, and add that account's name and email. Spotify allows up to five people per app.

**It worked before and suddenly stopped**
Check that your Spotify Premium is still active. Spotify pauses developer apps when the owner's Premium lapses, and they start working again once it's back.

More fixes are on the [Troubleshooting](Troubleshooting) page.

---

## Fetch rate and live gating

**Spotify fetch rate** (Settings → Spotify) is how often Streamify checks what's playing.

**Enable live gate / test mode** is **off** by default, so Streamify checks even while you're offline. Turn it **on** to only check while you're live on Twitch, or use **Test Mode** on Home or in the status bar for two minutes. Details: [Spotify fetching, Test Mode, and live gating](Spotify-fetching-Test-Mode-and-live-gating).

---

## Song requests

Song requests through Spotify need **Spotify Premium** on the account that plays the music. See [Song requests](Song-requests).
