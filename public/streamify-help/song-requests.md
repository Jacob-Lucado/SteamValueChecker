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

## Put songs in the order you want

On the **Queue** page, drag a song up or down. You can also right-click it for **Play next**, **Move up** and **Move down**. Songs that are already in Spotify's own queue can't be moved, because Spotify doesn't allow it.

The top of the page says how long the queue will take.

## Your music page (from the browser)

Viewers can find and send songs from a web page on their phone, with no chat needed. They see the queue and their place in it, and can vote in your games there too.

Turn it on at your [Streamify page](https://steamvaluechecker.com/streamify), then share the link or put the **Scan to join** code on your stream. [Your music page](Request-page) has the steps.
