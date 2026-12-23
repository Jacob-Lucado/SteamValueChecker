package com.lucado.svc

import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import androidx.annotation.OptIn
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Radio
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.outlined.StarOutline
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.net.toUri
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Metadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.extractor.metadata.icy.IcyInfo
import androidx.media3.session.MediaController
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import androidx.media3.session.SessionToken
import coil3.compose.AsyncImage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/** Keeps the station playing with the screen off, and puts it on the lock screen with the song that's on. */
@OptIn(UnstableApi::class)
class RadioService : MediaSessionService() {
    private var session: MediaSession? = null
    private val work = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var looking: Job? = null; private var telling: Job? = null; private var again: Job? = null; private var tries = 0; private var told = false

    override fun onCreate() {
        super.onCreate()
        val p = ExoPlayer.Builder(this).setAudioAttributes(AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build(), true)
            .setHandleAudioBecomingNoisy(true).setWakeMode(C.WAKE_MODE_NETWORK).build()
        p.addListener(object : Player.Listener {
            override fun onMetadata(metadata: Metadata) { for (i in 0 until metadata.length()) (metadata[i] as? IcyInfo)?.title?.let { heard(p, it) } }
            override fun onIsPlayingChanged(on: Boolean) { if (on) { tries = 0; tell(p) } else if (!p.playWhenReady) hush() }
            override fun onMediaItemTransition(item: MediaItem?, reason: Int) { if (reason != Player.MEDIA_ITEM_TRANSITION_REASON_PLAYLIST_CHANGED || item?.mediaMetadata?.title == null) hush() }
            // stations drop out now and then, so it tries again a few times before giving up
            override fun onPlayerError(error: PlaybackException) { again?.cancel(); if (++tries > 4) { hush(); return }; again = work.launch { delay(1500L * tries * tries); p.prepare(); p.play() } }
        })
        val open = PendingIntent.getActivity(this, 7, Intent(this, MainActivity::class.java).putExtra("go", "radio"), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        session = MediaSession.Builder(this, p).setSessionActivity(open).build()
    }

    private fun heard(p: Player, raw: String) {
        val item = p.currentMediaItem ?: return; val old = item.mediaMetadata; val s = Song.read(raw, old.station?.toString() ?: ""); looking?.cancel()
        fun put(m: MediaMetadata) { if (p.currentMediaItem?.mediaId == item.mediaId) { p.replaceMediaItem(p.currentMediaItemIndex, item.buildUpon().setMediaMetadata(m).build()); tell(p) } }
        val bare = MediaMetadata.Builder().setStation(old.station).setIsBrowsable(false).setIsPlayable(true)
        if (s == null) { put(bare.setTitle(old.station).setArtist(old.albumTitle ?: "Live radio").setAlbumTitle(old.albumTitle).build()); return }
        looking = work.launch { val art = Song.cover(s); put(bare.setTitle(s.title).setArtist(s.artist).setAlbumTitle(old.albumTitle).setArtworkUri(art?.toUri()).build()) }
    }

    /** What's on goes to your Game Junkies page, only if you turned that on. */
    private fun tell(p: Player) {
        telling?.cancel(); if (!Api.radioShown || !Api.signedIn) return
        telling = work.launch {
            while (true) {
                val m = p.mediaMetadata; if (!p.isPlaying || m.artworkUri == null && m.artist == (m.albumTitle ?: "Live radio")) return@launch // only a station's name so far
                try { Api.post("/api/junkies/listening", obj("title" to m.title.toString(), "artist" to (m.artist ?: "").toString(), "cover" to (m.artworkUri?.toString() ?: ""), "from" to (m.station ?: "").toString())); told = true } catch (_: Exception) { }
                delay(7 * 60_000)
            }
        }
    }
    private fun hush() { telling?.cancel(); if (told) { told = false; work.launch { try { Api.post("/api/junkies/listening", obj("off" to true)) } catch (_: Exception) { } } } }

    override fun onGetSession(info: MediaSession.ControllerInfo) = session
    override fun onTaskRemoved(rootIntent: Intent?) { if (session?.player?.playWhenReady != true) stopSelf() }
    override fun onDestroy() { hush(); session?.run { player.release(); release() }; session = null; work.cancel(); super.onDestroy() }
}

/** A song a station named, and its cover. */
data class Song(val artist: String, val title: String) {
    companion object {
        private val http by lazy { OkHttpClient.Builder().callTimeout(6, TimeUnit.SECONDS).build() }
        private val notSong = Regex("\\b(advert(isement|ising)?|ad ?break|commercials?|station id|jingle|promo|news|weather|traffic|www\\.|https?:|\\.com\\b|unknown|untitled)\\b", RegexOption.IGNORE_CASE)
        private val covers = object : LinkedHashMap<String, String?>() { override fun removeEldestEntry(e: MutableMap.MutableEntry<String, String?>?) = size > 200 }
        private fun flat(s: String) = s.lowercase().filter { it.isLetterOrDigit() }
        private fun nice(s: String) = if (s.length > 3 && (s == s.uppercase() || s == s.lowercase())) s.lowercase().split(" ").joinToString(" ") { w -> w.replaceFirstChar { it.uppercase() } } else s

        fun read(raw: String, station: String): Song? {
            val all = raw.replace(Regex("\\s+"), " ").trim(); fun part(k: String) = Regex("$k=\\\\?\"([^\"\\\\]*)", RegexOption.IGNORE_CASE).find(all)?.groupValues?.get(1)?.trim().orEmpty()
            val spot = part("song_spot"); if (spot.isNotEmpty() && !spot.startsWith("m", true)) return null
            var a = part("artist"); var t = part("title")
            if (a.isEmpty() || t.isEmpty()) { val m = Regex("\\s+[-–—]\\s+").find(all) ?: return null; if (m.range.first < 1) return null; a = all.substring(0, m.range.first).trim(); t = all.substring(m.range.last + 1).trim() }
            t = t.replace(Regex("\\s*[\\[(](official|radio edit|clean|explicit|main|album version|remaster)[^\\])]*[\\])]", RegexOption.IGNORE_CASE), "").trim()
            if (a.isEmpty() || t.isEmpty() || a.length > 90 || t.length > 120 || notSong.containsMatchIn("$a $t")) return null
            val s = flat(station); if (flat(a).isEmpty() || flat(t).isEmpty() || s.isNotEmpty() && (flat(a) == s || flat(t) == s)) return null
            return Song(nice(a), nice(t))
        }

        suspend fun cover(s: Song): String? {
            val key = flat(s.artist) + "|" + flat(s.title); if (key in covers) return covers[key]
            val url = withContext(Dispatchers.IO) { try {
                http.newCall(Request.Builder().url("https://itunes.apple.com/search?media=music&entity=song&limit=6&term=" + android.net.Uri.encode("${s.artist} ${s.title}")).build()).execute().use { r ->
                    val l = JSONObject(r.body.string()).optJSONArray("results") ?: return@use null
                    (0 until l.length()).map { l.getJSONObject(it) }.firstOrNull { x -> val t = flat(x.optString("trackName")); val a = flat(x.optString("artistName")); val mt = flat(s.title); val ma = flat(s.artist); (t.contains(mt) || mt.contains(t)) && (a.contains(ma) || ma.contains(a)) }
                        ?.optString("artworkUrl100")?.replace("100x100bb", "600x600bb")?.takeIf { it.startsWith("https://") }
                }
            } catch (_: Exception) { null } }
            covers[key] = url; return url
        }
    }
}

/** The app's side of the radio: what's on, and the buttons. */
object Radio {
    var station by mutableStateOf<String?>(null); private set
    var url by mutableStateOf<String?>(null); private set
    var title by mutableStateOf<String?>(null); private set
    var artist by mutableStateOf<String?>(null); private set
    var art by mutableStateOf<String?>(null); private set
    var playing by mutableStateOf(false); private set
    var waiting by mutableStateOf(false); private set
    var problem by mutableStateOf<String?>(null); private set
    private var c: MediaController? = null

    private fun with(ctx: Context, run: (MediaController) -> Unit) {
        c?.takeIf { it.isConnected }?.let { run(it); return }
        val f = MediaController.Builder(ctx.applicationContext, SessionToken(ctx.applicationContext, ComponentName(ctx, RadioService::class.java))).buildAsync()
        f.addListener({ try { val m = f.get(); c = m; m.addListener(object : Player.Listener { override fun onEvents(p: Player, e: Player.Events) = sync(p) }); sync(m); run(m) } catch (_: Exception) { problem = "The radio couldn't start. Try again." } }, ctx.mainExecutor)
    }
    private fun sync(p: Player) {
        val m = p.mediaMetadata; url = p.currentMediaItem?.mediaId; station = m.station?.toString(); title = m.title?.toString(); artist = m.artist?.toString(); art = m.artworkUri?.toString()
        playing = p.isPlaying; waiting = p.playWhenReady && !p.isPlaying && p.playbackState == Player.STATE_BUFFERING; problem = if (p.playerError != null) "That station isn't answering right now." else null
    }
    fun play(ctx: Context, name: String, kind: String?, at: String) = with(ctx) { m ->
        m.setMediaItem(MediaItem.Builder().setMediaId(at).setUri(at).setMediaMetadata(MediaMetadata.Builder().setStation(name).setTitle(name).setArtist(kind ?: "Live radio").setAlbumTitle(kind).setIsBrowsable(false).setIsPlayable(true).build()).build()); m.prepare(); m.play()
    }
    fun stop() { c?.let { it.stop(); it.clearMediaItems() } }
}

@Composable private fun Cover(url: String?, size: Dp) = Box(Modifier.size(size).clip(RoundedCornerShape(12.dp)).background(P.brand), Alignment.Center) { Icon(Icons.Filled.Radio, null, Modifier.size(size / 2), tint = androidx.compose.ui.graphics.Color.White); if (url != null) AsyncImage(url, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop) }

/** The strip above the tabs while the radio's on. */
@Composable fun RadioBar() {
    if (Radio.station == null) return
    Row(Modifier.fillMaxWidth().background(P.panel).clickable { Nav.simple("radio", "Radio") }.padding(horizontal = 14.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Cover(Radio.art, 40.dp); Column(Modifier.weight(1f).padding(horizontal = 12.dp)) { T(Radio.title ?: Radio.station ?: "", bold = true, lines = 1); Small(Radio.problem ?: if (Radio.waiting) "Tuning in…" else listOfNotNull(Radio.artist, Radio.station.takeIf { it != Radio.title }).joinToString(", "), lines = 1) }
        IconButton({ Radio.stop() }) { Icon(Icons.Filled.Stop, "Stop the radio", tint = P.text) }
    }
}

@Composable fun RadioScreen() {
    val l = rememberLoad("/api/music/stations", fresh = false); val ctx = LocalContext.current; val go = rememberCoroutineScope()
    var cat by rememberSaveable { mutableStateOf("") }; var q by rememberSaveable { mutableStateOf("") }; var kept by remember { mutableStateOf(Api.radioKept) }; var shown by remember { mutableStateOf(Api.radioShown) }
    Feed(l, top = {
        if (Radio.station != null) Panel {
            Row(verticalAlignment = Alignment.CenterVertically) { Cover(Radio.art, 84.dp); Column(Modifier.weight(1f).padding(horizontal = 14.dp), Arrangement.spacedBy(3.dp)) { T(Radio.title ?: "", size = 17.sp, bold = true, lines = 2); Small(Radio.artist ?: "", lines = 1); if (Radio.station != Radio.title) Small(Radio.station ?: "", color = P.accent, lines = 1) } }
            if (Radio.problem != null) T(Radio.problem!!, Modifier.padding(top = 10.dp), color = P.warn); Second("Stop", Modifier.fillMaxWidth().padding(top = 12.dp), icon = Icons.Filled.Stop) { Radio.stop() }
        } else Small("Live stations that keep playing with your screen off. The song shows up when the station names it.")
        Panel { Toggle("Show it on my Game Junkies page", "People see the song you're listening to. Off means nobody does.", shown) { on -> go.act(if (on) "Your music shows on your page now." else "Your music is hidden.") { Api.post("/api/junkies/page", obj("hear" to on)); shown = on; Api.radioShown = on; if (!on) try { Api.post("/api/junkies/listening", obj("off" to true)) } catch (_: Exception) { } } } }
        Find(q, { q = it.take(40) }, "Find a station")
    }) { d ->
        val all = d.list("stations"); val cats = d.list("categories").map { (it.s("id") ?: "") to (it.s("name") ?: "") }
        one("cats") { Choices(listOf("" to "All") + (if (kept.isNotEmpty()) listOf("*" to "Starred") else emptyList()) + cats, cat) { cat = it } }
        val show = all.filter { s -> (cat == "" || cat == "*" && s.s("url") in kept || s.s("cat") == cat) && (q.isBlank() || "${s.s("title")} ${s.s("genre")}".contains(q.trim(), true)) }
        if (show.isEmpty()) one("none") { Empty("No stations here", "Try another kind of music, or clear the search.") }
        many(show, { it.s("url") ?: it.hashCode() }) { s -> val at = s.s("url") ?: ""; val on = Radio.url == at
            Panel(onClick = { if (on) Radio.stop() else Radio.play(ctx, s.s("title") ?: "Radio", s.s("genre"), at) }, pad = 10.dp) { Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(if (on) Icons.Filled.Stop else Icons.Filled.PlayArrow, if (on) "Stop" else "Play", Modifier.padding(start = 4.dp), tint = if (on) P.accent else P.text)
                Column(Modifier.weight(1f).padding(horizontal = 12.dp)) { T(s.s("title") ?: "", bold = true, lines = 1, color = if (on) P.accent else P.text); Small(s.s("genre") ?: "", lines = 1) }
                IconButton({ kept = if (at in kept) kept - at else kept + at; Api.radioKept = kept; if (kept.isEmpty() && cat == "*") cat = "" }) { Icon(if (at in kept) Icons.Filled.Star else Icons.Outlined.StarOutline, if (at in kept) "Unstar" else "Star", tint = if (at in kept) P.warn else P.muted) }
            } }
        }
    }
}
