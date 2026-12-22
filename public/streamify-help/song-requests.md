# Song requests

Viewers can request songs via **Twitch channel points** and/or **chat commands** (depending on your settings). They can send Spotify, YouTube Music and SoundCloud links, whichever player you use. See [Requests from every source](Every-source). Links from Apple Music, Deezer and TIDAL work too, and you can let viewers take turns: see [Queue rules](Queue-rules).

**Getting started** (first launch, Home, or Help) asks whether you want channel points, commands, or both, lets you **create or select** song-request rewards, and sets who can redeem plus a queue limit.

Refunds for failed requests only work when the channel-point reward was **created in Streamify**. Rewards created in the Twitch dashboard cannot be cancelled by Streamify. Tune refund conditions later under **Settings → Rewards**.

User levels, per-badge queue limits, and cooldowns live under **Settings → Song requests**. Chat command triggers and who may use `!ssr` live under **Settings → Commands**.

---

## Requirements

1. A player that takes requests: Spotify, [Pear (YouTube Music)](Pear-YouTube-Music) or [SoundCloud](SoundCloud).  
2. For Spotify, **[Spotify setup](Spotify-setup)** completed, and **Premium** on the account that plays.  
3. **[Twitch setup](Twitch-setup)** — API login, bot connected, correct channel.  
4. In **Settings → Song requests**, enable the sources you want (channel points, commands).

---

## Channel point rewards

1. In **Settings → Rewards**, use **Create new reward** (or select an existing compatible reward).
2. Adjust the reward on the Twitch dashboard if needed.
3. **Refresh rewards** in Streamify and select the reward in the dropdown.
4. Enable **song requests via channel points** under Song requests settings.

Rewards created through Streamify can work with **automatic refunds** under conditions you configure (refund section in settings).

---

## Chat command requests

The default song request command is **`!ssr`** (configurable under **Bot commands**). Enable the command and set user levels, cooldowns, and per-user limits in Streamify settings.

Full command list: [Twitch commands](Twitch-commands).

---

## Queue window

**Song requests → Queue** shows pending requests. Removing an entry in Streamify does not always remove the same item from Spotify’s own queue—behavior depends on version and player; treat the in-app queue as Streamify’s request list.

---

## Blocklist

Use **Song requests → Blocklist** to block **artists**, **songs**, or **users** from requesting.

---

## WebSocket / API

External tools can add to the queue via the local WebSocket API. See [WebSocket commands](WebSocket-commands).


---

## Request page (from the browser)

Viewers can also send requests from a web page, on their phone or computer, no chat needed.

1. On your [Streamify page](https://steamvaluechecker.com/streamify), turn on **Take requests from my request page** and copy your link.
2. Share it in your panels, Discord or chat. With chat commands on, `!requestpage` posts it for you.
3. Viewers sign in with Discord, paste a song link (or type the song and artist) and hit **Request**.

Streamify picks requests up within a few seconds and adds them exactly like `!sr`, with the same rules you set in the app (length limits, blocked songs and artists, and so on). The viewer sees whether it was added or why it wasn't. Requests only go through while Streamify is open and playing, and you choose how many each viewer can send per hour.
