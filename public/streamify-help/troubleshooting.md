# Troubleshooting

### Streamify won’t start or behaves oddly after an update

- Install the [latest version](https://steamvaluechecker.com/streamify/download).
- As a last resort, reset local data (this removes settings): delete the folder  
  `%AppData%\Streamify.Rocks`  
  **Warning:** Backup/export config first if you use **Settings → Config → Export**.

---

### No song info

- Confirm the correct **player** is selected (main window dropdown).
- For **Spotify**, ensure the account is **linked** (Settings → Spotify; status icons in the footer).
- If **Enable live gate / test mode** is on and you are offline, Home shows that fetching is paused until you go live or turn on **Test Mode**. See [Spotify fetching, Test Mode, and live gating](Spotify-fetching-Test-Mode-and-live-gating).
- For **Browser Companion**, try increasing the fetch interval under **Settings → System** to reduce missed updates / CPU load.

---

### No album cover

- Enable **Download album cover** under **Settings → Output**.
- Covers need a source that provides art (e.g. Spotify API). Some sources only provide title text.

---

### Song requests not working

- **Spotify Premium** is required for Spotify-based requests.
- Complete [Spotify setup](Spotify-setup) and [Twitch setup](Twitch-setup).
- Bot must be **connected**; reward/command toggles must be enabled under **Song requests**.
- See [Song requests](Song-requests).

---

### High CPU with Browser Companion / Chrome

Streamify reads browser tab information on an interval. **Lower the polling rate** (increase seconds between fetches) under **Settings → System → Chrome fetch rate** (or similarly named option).

---

### `INVALID CLIENT: Failed to get client` (Spotify)

Usually wrong **Client ID** or **Client Secret**. Recreate them on the [Spotify Dashboard](https://developer.spotify.com/dashboard/applications) and paste again under **Settings → Spotify**.

---

### `INVALID_CLIENT: Invalid redirect URI` (Spotify)

Add the redirect URI to your Spotify app (**Edit settings → Redirect URIs → Save**):

`http://127.0.0.1:4002/auth`

If it still fails, also add:

`http://localhost:4002/auth`

See [Spotify setup](Spotify-setup).

---

### Web server won’t start

- Pick a different **port** (another app may be using it).
- For another device on the LAN: run Streamify as administrator (it binds the LAN IP and adds a TCP firewall rule for the port). Localhost does not need a firewall rule.

---

### Logs

Logs: `%AppData%\Streamify.Rocks\Logs` — attach the newest log when you ask for help (see below).

---

## Still stuck?

On Windows, open **Help → Report a problem or ask for help** in Streamify. It can send the details we need along with your message, shows you exactly what they are first, and the answer comes back in the app. You don't have to be signed in.

You can also ask in the [Steam Value Checker Discord](https://discord.gg/uCqSXgwSCQ). Say which music player you use and what you tried, and attach your newest log file from `%AppData%\Streamify.Rocks\Logs`.

---

### Where Streamify keeps its files

Settings, history and the OBS text files are in **`Documents\Streamify`**, so `Streamify.exe` can sit anywhere (Downloads, Desktop, wherever). Open it from **Help → Streamify Folder**. If you'd rather keep everything next to the exe (for example on a USB stick), put an empty file named `portable.txt` beside `Streamify.exe`.

