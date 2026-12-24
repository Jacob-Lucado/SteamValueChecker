package com.lucado.svc

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.widget.MediaController
import android.widget.VideoView
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File

/** One message. Long press for what you can do with it. */
@OptIn(ExperimentalFoundationApi::class)
@Composable fun Said(mine: Boolean, who: String?, text: String, at: Long?, pic: String? = null, quote: String? = null, under: String? = null, extra: (@Composable () -> Unit)? = null, menu: (@Composable ColumnScope.(() -> Unit) -> Unit)? = null) {
    var open by remember { mutableStateOf(false) }; val ctx = LocalContext.current
    Row(Modifier.fillMaxWidth(), if (mine) Arrangement.End else Arrangement.Start) {
        Column(Modifier.widthIn(max = 330.dp).clip(RoundedCornerShape(18.dp)).background(if (mine) P.accent.copy(alpha = .24f) else P.panel).combinedClickable(onClick = { }, onLongClickLabel = "More", onLongClick = { open = true }).padding(horizontal = 14.dp, vertical = 10.dp), Arrangement.spacedBy(4.dp)) {
            if (who != null) T(who, size = 12.5.sp, bold = true, color = if (mine) P.muted else P.accent)
            if (quote != null) Small(quote, lines = 2)
            if (pic != null) Photo(pic)
            if (text.isNotEmpty()) T(text, size = 15.5.sp)
            extra?.invoke()
            Small(listOfNotNull(dayTime(at).ifEmpty { null }, under).joinToString("   "))
            DropdownMenu(open, { open = false }) { DropdownMenuItem({ Text("Copy") }, { open = false; ctx.copy(text) }); menu?.invoke(this) { open = false } }
        }
    }
}
@Composable fun Note(text: String) = T(text, Modifier.fillMaxWidth().padding(horizontal = 24.dp, vertical = 2.dp), 13.sp, P.muted, align = TextAlign.Center)

/** Saved answers: a tap puts one in the box, ready to change. */
@Composable fun Ready(list: List<JSONObject>, use: (String) -> Unit) { if (list.isNotEmpty()) Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp), Arrangement.spacedBy(8.dp)) { list.forEach { c -> SuggestionChip({ use(c.s("body") ?: "") }, { Text(c.s("title") ?: c.s("name") ?: "Saved answer") }) } } }

@OptIn(ExperimentalLayoutApi::class)
@Composable fun About(a: JSONObject, changed: () -> Unit) {
    val p = a.o("person") ?: return; val id = p.s("id") ?: return; val go = rememberCoroutineScope(); val ctx = LocalContext.current; var more by rememberSaveable { mutableStateOf(false) }; var ask by remember { mutableStateOf(false) }; var why by remember { mutableStateOf("") }
    val held = p.b("restricted")
    Panel(onClick = { more = !more }, pad = 13.dp) {
        Row(verticalAlignment = Alignment.CenterVertically) { Face(p.s("avatar"), p.s("name") ?: "?", 42.dp); Column(Modifier.weight(1f).padding(horizontal = 12.dp)) { T(p.s("name") ?: "Someone", bold = true, lines = 1); Small(listOfNotNull(p.s("handle")?.let { "@$it" }, a.o("server")?.s("name")).joinToString(" in ").ifEmpty { "Tap for more" }, lines = 1) }; if (held) Pill("Restricted", P.bad) else if (p.b("supporter")) Pill("Supporter", P.warn) }
        if (more) Column(Modifier.padding(top = 12.dp), Arrangement.spacedBy(7.dp)) {
            fun line(k: String, v: String?) = if (v.isNullOrEmpty()) null else k to v
            val rec = a.o("record"); val servers = a.list("servers")
            listOfNotNull(line("On Discord since", day(p.l("made"))), line("Uses the bot since", day(p.l("since"))), line("Last seen", p.l("seen")?.let { dayTime(it) }), line("Servers", servers.mapNotNull { s -> s.s("name")?.let { n -> n + (s.s("role")?.let { " ($it)" } ?: "") } }.joinToString().ifEmpty { null }), line("Region", p.s("region")),
                line("Steam", p.o("steam")?.let { if (it.b("verified")) "Linked and verified" else "Linked" }), line("Wishlist", p.i("wishlist").takeIf { it > 0 }?.let { plural(it, "game") }), line("Library", p.i("library").takeIf { it > 0 }?.let { plural(it, "game") }), line("Giveaways", rec?.let { "${it.i("entered")} entered, ${it.i("won")} won" }),
                line("DMs", if (p.b("dms_failing")) "Closed or failing" else null), line("Tickets", a.o("tickets")?.i("total")?.takeIf { it > 1 }?.let { "$it in total" }), line("Opened from", a.o("opened")?.s("from"))).forEach { (k, v) -> Row { Small(k, Modifier.width(128.dp)); T(v, Modifier.weight(1f), 14.sp) } }
            a.o("tickets")?.list("others")?.filter { it.i("id") > 0 }?.forEach { t -> TextButton({ Nav.open(Page.Ticket(t.l("id") ?: 0)) }, contentPadding = PaddingValues(0.dp)) { Text("#${t.i("id")} ${t.s("subject")} (${t.s("status")})", maxLines = 1) } }
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) { Second("Copy ID") { ctx.copy(id) }; if (!p.b("app")) { if (held) Second("Lift the restriction") { go.act("They can use everything again.") { Api.post("/api/admin/ban", obj("id" to id, "ban" to false)); changed() } } else Second("Restrict", color = P.bad) { ask = true } } }
        }
    }
    if (ask) AlertDialog({ ask = false }, { TextButton({ ask = false; go.act("They're restricted and signed out.") { Api.post("/api/admin/ban", obj("id" to id, "reason" to why)); changed() } }) { Text("Restrict", color = P.bad) } }, dismissButton = { TextButton({ ask = false }) { Text("Cancel") } }, title = { Text("Restrict ${p.s("name") ?: "this person"}?") }, text = { Column(verticalArrangement = Arrangement.spacedBy(10.dp)) { T("They lose the bot and the site until you lift it, and can send an appeal."); Field(why, { why = it.take(200) }, "Reason") } })
}

/** Makes a photo small enough to send, the right way up. */
private suspend fun shrink(c: Context, u: Uri): ByteArray = withContext(Dispatchers.IO) {
    val b: Bitmap = if (Build.VERSION.SDK_INT >= 28) ImageDecoder.decodeBitmap(ImageDecoder.createSource(c.contentResolver, u)) { d, i, _ -> d.allocator = ImageDecoder.ALLOCATOR_SOFTWARE; val m = maxOf(i.size.width, i.size.height); if (m > 1800) d.setTargetSize((i.size.width * 1800L / m).toInt().coerceAtLeast(1), (i.size.height * 1800L / m).toInt().coerceAtLeast(1)) }
    else { val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }; c.contentResolver.openInputStream(u).use { BitmapFactory.decodeStream(it, null, o) }; var s = 1; while (maxOf(o.outWidth, o.outHeight) / s > 1800) s *= 2; c.contentResolver.openInputStream(u).use { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = s }) } ?: throw ApiError(0, "I couldn't open that picture.") }
    var q = 88; var out: ByteArray; do { out = ByteArrayOutputStream().also { b.compress(Bitmap.CompressFormat.JPEG, q, it) }.toByteArray(); q -= 14 } while (out.size > 2_400_000 && q > 30); out
}

@Composable fun LiveScreen(id: Long) {
    val go = rememberCoroutineScope(); val ctx = LocalContext.current; val owner = LocalLifecycleOwner.current; val list = rememberLazyListState()
    val msgs = remember(id) { mutableStateListOf<JSONObject>() }; var chat by remember(id) { mutableStateOf<JSONObject?>(null) }; var about by remember(id) { mutableStateOf<JSONObject?>(null) }; var typing by remember { mutableStateOf(false) }; var err by remember { mutableStateOf<String?>(null) }
    var text by rememberSaveable { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }; var tick by remember { mutableIntStateOf(0) }; var told by remember { mutableLongStateOf(0) }; val saved = rememberLoad("/api/admin/help?status=active", false).data?.list("canned").orEmpty(); var end by remember { mutableStateOf(false) }
    LaunchedEffect(id, tick) { owner.repeatOnLifecycle(Lifecycle.State.STARTED) { while (true) { try { val r = Api.get("/api/admin/chat/live/one?id=$id&after=" + (msgs.lastOrNull()?.i("id") ?: 0), false); chat = r.o("chat"); r.o("about")?.let { about = it }; typing = r.b("typing"); val have = msgs.map { it.i("id") }.toSet(); msgs.addAll(r.list("messages").filter { it.i("id") !in have }); err = null } catch (e: ApiError) { err = e.message }; delay(2500) } } }
    LaunchedEffect(msgs.size, typing) { if (msgs.isNotEmpty()) list.animateScrollToItem(maxOf(0, list.layoutInfo.totalItemsCount - 1)) }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { u -> if (u != null) go.act(null, { busy = it }) { val data = try { shrink(ctx, u) } catch (e: ApiError) { throw e } catch (_: Exception) { throw ApiError(0, "I couldn't open that picture.") }; Api.upload("/api/admin/chat/live/pic?id=$id", data); tick++ } }
    val c = chat; val over = c?.s("status") == "ended"
    Column(Modifier.fillMaxSize()) {
        Box(Modifier.weight(1f)) { Feed(null, list) {
            one("who") {
                about?.let { About(it) { tick++ } }
                if (c != null) Panel(pad = 12.dp) { Row(verticalAlignment = Alignment.CenterVertically) { Column(Modifier.weight(1f)) { if (about == null) T(c.s("name") ?: "Guest", bold = true); Small(listOfNotNull(if (over) "This chat has ended" else if (c.b("here")) "On the site now" else "Left the page. Your answer " + (if (c.s("user_id") != null) "also goes to their DMs" else "waits for them"), c.s("page")?.let { "Asked on $it" }).joinToString(". ") + ".") }; c.l("ticket_id")?.let { t -> TextButton({ Nav.open(Page.Ticket(t)) }) { Text("Ticket #$t") } } } 
                    if (!over) Row(Modifier.padding(top = 10.dp), Arrangement.spacedBy(8.dp)) { if (c.s("user_id") != null && c.l("ticket_id") == null) Second("Make it a ticket") { go.act { val r = Api.post("/api/admin/chat/live/ticket", obj("id" to id)); (r.l("id") ?: r.l("ticket") ?: r.l("ticket_id"))?.let { Nav.back(); Nav.open(Page.Ticket(it)) }; tick++ } }; Second("End chat") { end = true } } }
                if (err != null) Small(err!!, color = P.warn)
            }
            many(msgs, { it.i("id") }) { m -> val role = m.s("role"); val pic = m.s("pic")?.let { "/api/admin/chat/live/pic?id=$it" }
                if (role == "system") Note(m.s("body") ?: "") else Said(role != "user", when (role) { "user" -> null; else -> m.s("name") }, m.s("body") ?: "", m.l("at"), pic) }
            if (typing) one("typing") { Small("${c?.s("name") ?: "They"} is typing…") }
        } }
        Ready(saved) { text = it }
        Row(verticalAlignment = Alignment.Bottom) { IconButton({ pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }, Modifier.padding(start = 6.dp, bottom = 12.dp)) { Icon(Icons.Outlined.Image, "Send a picture", tint = P.accent) }
            Box(Modifier.weight(1f)) { Composer(text, { text = it.take(1000); val t = System.currentTimeMillis(); if (it.isNotEmpty() && t - told > 3000) { told = t; go.act { try { Api.post("/api/admin/chat/live/typing", obj("id" to id)) } catch (_: ApiError) { } } } }, if (over) "Write to open it again" else "Write an answer", busy) { go.act(null, { busy = it }) { Desk.answer("live", "$id", text.trim()); text = ""; tick++ } } } }
    }
    if (end) AlertDialog({ end = false }, { TextButton({ end = false; go.act("The chat is over.") { Api.post("/api/admin/chat/live/end", obj("id" to id)); Nav.back() } }) { Text("End it") } }, dismissButton = { TextButton({ end = false }) { Text("Keep it open") } }, title = { Text("End this chat?") }, text = { T("They see that it ended, and can start a new one.") })
}

@OptIn(ExperimentalLayoutApi::class)
@Composable fun TicketScreen(id: Long) {
    val l = rememberLoad("/api/admin/chat/ticket?id=$id"); val go = rememberCoroutineScope(); val owner = LocalLifecycleOwner.current; val list = rememberLazyListState(); var text by rememberSaveable { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }; var done by remember { mutableStateOf<String?>(null) }; var note by remember { mutableStateOf("") }
    LaunchedEffect(l) { owner.repeatOnLifecycle(Lifecycle.State.STARTED) { while (true) { delay(6000); try { val r = Api.get("/api/admin/chat/ticket?id=$id"); if (r.list("messages").size != l.data?.list("messages")?.size || r.o("ticket")?.s("status") != l.data?.o("ticket")?.s("status")) l.data = r } catch (_: ApiError) { } } } }
    val d = l.data; val n = d?.list("messages")?.size ?: 0; LaunchedEffect(n) { if (n > 2) list.animateScrollToItem(maxOf(0, n)) }
    fun set(s: String, said: String) = go.act(said) { Api.post("/api/admin/tickets/status", obj("id" to id, "status" to s, "note" to note.ifBlank { null })); note = ""; l.reload() }
    Column(Modifier.fillMaxSize()) {
        Box(Modifier.weight(1f)) { Feed(l, list) { r -> val t = r.o("ticket") ?: return@Feed; val st = t.s("status"); val over = st == "resolved" || st == "closed"
            one("top") {
                T(t.s("subject") ?: "", size = 19.sp, bold = true); FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp), itemVerticalAlignment = Alignment.CenterVertically) { State(st); t.words("tags").forEach { Pill(it.replace('-', ' '), P.muted) }; Small("Opened ${ago(t.l("created_at"))}".let { if (it.endsWith("now")) "Opened just now" else "$it ago" }) }
                r.o("about")?.let { About(it) { l.reload() } }
                r.o("about")?.o("giveaway")?.let { g -> Panel(pad = 12.dp, onClick = g.l("id")?.let { x -> { Nav.open(Page.Giveaway(x)) } }) { T(g.s("title") ?: "Giveaway", bold = true); Small("From this giveaway. Tap to see its prizes.") }; if (!over) Second("Remind the host to send a new key") { go.act("They got a reminder.") { Api.post("/api/admin/tickets/nudge", obj("id" to id)); l.reload() } } }
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) { if (over) Second("Open it again") { set("open", "It's open again.") } else { Second("Solved", color = P.good) { done = "resolved" }; Second("Close") { done = "closed" } } }
            }
            many(r.list("messages"), { it.i("id") }) { m -> val role = m.s("role"); if (role == "system") Note(m.s("body") ?: "") else Said(role == "staff", if (role == "staff") "You" else t.s("user_name"), m.s("body") ?: "", m.l("at")) }
            val e = r.list("errors"); if (e.isNotEmpty()) one("errs") { Panel(pad = 12.dp) { T("What the bot logged lately", bold = true); e.take(5).forEach { Small("${ago(it.l("at"))}: ${it.s("text")}", Modifier.padding(top = 6.dp), lines = 3) } } }
        } }
        Ready(d?.list("canned").orEmpty()) { text = it }
        Composer(text, { text = it.take(1500) }, "Write an answer", busy) { go.act(null, { busy = it }) { Desk.answer("ticket", "$id", text.trim()); text = ""; l.reload() } }
    }
    done?.let { s -> AlertDialog({ done = null }, { TextButton({ done = null; set(s, if (s == "resolved") "Marked as solved." else "Closed.") }) { Text(if (s == "resolved") "Mark as solved" else "Close it") } }, dismissButton = { TextButton({ done = null }) { Text("Cancel") } }, title = { Text(if (s == "resolved") "Mark this as solved?" else "Close this ticket?") }, text = { if (s == "resolved") Field(note, { note = it.take(500) }, "A last note for them (optional)", lines = 2) else T("They can still open a new one.") }) }
}
@Composable fun State(s: String?) = when (s) { "open" -> Pill("Open", P.warn); "waiting" -> Pill("Waiting for them", P.accent); "resolved" -> Pill("Solved", P.good); "closed" -> Pill("Closed", P.muted); else -> Pill(s ?: "", P.muted) }

@Composable fun TeamScreen() { val l = rememberLoad("/api/admin/chat/state"); val owner = LocalLifecycleOwner.current; val go = rememberCoroutineScope(); val ctx = LocalContext.current; var fresh by remember { mutableStateOf<String?>(null) }; var drop by remember { mutableStateOf<Pair<String, String>?>(null) }
    LaunchedEffect(Unit) { owner.repeatOnLifecycle(Lifecycle.State.STARTED) { while (true) { delay(4000); try { l.data = Api.get("/api/admin/chat/state") } catch (_: ApiError) { } } } }
    Feed(l) { d -> val unread = d.o("unread"); val last = d.o("last") ?: d.o("latest"); val me = d.o("me")?.s("key") ?: ""; val calls = d.o("mentions")
        one("h1") { Head("Channels") }
        many(d.list("channels"), { "c" + it.s("id") }) { c -> val id = c.s("id") ?: ""; val name = c.s("name") ?: id; val n = unread?.i(id) ?: 0; val m = last?.o(id); Panel(onClick = { Nav.open(Page.Room(id, "#$name")) }, pad = 13.dp) { Row(verticalAlignment = Alignment.CenterVertically) { Column(Modifier.weight(1f)) { T("#$name", bold = true, size = 16.sp); Small(m?.let { "${it.s("name")}: ${it.s("body")}" } ?: c.s("topic") ?: "Nothing said yet", lines = 1) }; if ((calls?.i(id) ?: 0) > 0) Pill("You were mentioned", P.warn, Modifier.padding(end = 8.dp)); if (n > 0) Badge { Text("$n") }; if (id !in setOf("general", "support")) IconButton({ drop = id to name }) { Icon(Icons.Outlined.DeleteOutline, "Remove #$name", tint = P.muted) } } } }
        one("new") { Second("New channel") { fresh = "" } }
        val people = d.list("people").filter { it.s("key") != me }
        one("h2") { Head("Direct messages") }
        if (people.isEmpty()) one("alone") { Empty("Nobody else is on the team yet", "Let someone into the admin panel on the site, and you can message them here.", "Open the panel") { ctx.web("https://admin.steamvaluechecker.com") } }
        many(people, { "p" + it.s("key") }) { p -> val room = "dm:" + listOf(me, p.s("key") ?: "").sorted().joinToString(":"); val n = unread?.i(room) ?: 0; val m = last?.o(room); Panel(onClick = { Nav.open(Page.Room(room, p.s("name") ?: "Someone")) }, pad = 11.dp) { Row(verticalAlignment = Alignment.CenterVertically) { Face(p.s("avatar"), p.s("name") ?: "?", 42.dp); Column(Modifier.weight(1f).padding(horizontal = 12.dp)) { T(p.s("name") ?: "", bold = true); Small((if (p.b("online")) "Here now" else "Away") + (m?.let { ". ${it.s("name")}: ${it.s("body")}" } ?: ""), color = if (p.b("online")) P.good else P.muted, lines = 1) }; if (n > 0) Badge { Text("$n") } } } }
    }
    fresh?.let { v -> AlertDialog({ fresh = null }, { TextButton({ fresh = null; go.act { val r = Api.post("/api/admin/chat/channel", obj("name" to v)); l.reload(); r.s("id")?.let { Nav.open(Page.Room(it, "#$it")) } } }, enabled = v.isNotBlank()) { Text("Make it") } }, dismissButton = { TextButton({ fresh = null }) { Text("Cancel") } }, title = { Text("New channel") }, text = { Field(v, { fresh = it.take(24) }, "Name, like giveaways") }) }
    drop?.let { (id, name) -> AlertDialog({ drop = null }, { TextButton({ drop = null; go.act("It's gone.") { Api.post("/api/admin/chat/channel/delete", obj("id" to id)); l.reload() } }) { Text("Remove", color = P.bad) } }, dismissButton = { TextButton({ drop = null }) { Text("Cancel") } }, title = { Text("Remove #$name?") }, text = { T("Everything said in it is deleted for the whole team.") }) }
}

/** A clip from the staff chat. It comes with your sign-in, so it's fetched first and played from the phone. */
@Composable private fun Clip(id: String, close: () -> Unit) { val ctx = LocalContext.current; var file by remember { mutableStateOf<File?>(null) }
    LaunchedEffect(id) { try { val b = Api.bytes("/api/admin/chat/media?id=$id"); file = withContext(Dispatchers.IO) { File(ctx.cacheDir, "clip").apply { writeBytes(b) } } } catch (e: ApiError) { Say(e.message); close() } }
    DisposableEffect(id) { onDispose { File(ctx.cacheDir, "clip").delete() } }
    Dialog(close, DialogProperties(usePlatformDefaultWidth = false)) { Box(Modifier.fillMaxSize().background(Color.Black), Alignment.Center) { val f = file; if (f == null) CircularProgressIndicator() else AndroidView({ c -> VideoView(c).apply { val bar = MediaController(c); bar.setAnchorView(this); setMediaController(bar); setOnPreparedListener { start() }; setOnErrorListener { _, _, _ -> Say("This phone can't play that clip."); close(); true }; setVideoPath(f.path) } }, Modifier.fillMaxWidth())
        IconButton(close, Modifier.align(Alignment.TopEnd).safeDrawingPadding()) { Icon(Icons.Outlined.Close, "Close", tint = Color.White) } } } }

@Composable fun RoomScreen(id: String) {
    val go = rememberCoroutineScope(); val owner = LocalLifecycleOwner.current; val list = rememberLazyListState(); val msgs = remember(id) { mutableStateListOf<JSONObject>() }; val me = rememberLoad("/api/admin/chat/state").data?.o("me")?.s("key"); var typing by remember { mutableStateOf<List<String>>(emptyList()) }; var err by remember { mutableStateOf<String?>(null) }; var ready by remember { mutableStateOf(false) }
    var text by rememberSaveable { mutableStateOf("") }; var reply by remember { mutableStateOf<JSONObject?>(null) }; var edit by remember { mutableStateOf<Int?>(null) }; var busy by remember { mutableStateOf(false) }; var tick by remember { mutableIntStateOf(0) }; var told by remember { mutableLongStateOf(0) }; val q = Uri.encode(id); val ctx = LocalContext.current; var clip by remember { mutableStateOf<String?>(null) }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { u -> if (u != null) go.act(null, { busy = it }) {
        val type = ctx.contentResolver.getType(u) ?: ""
        val data = try { if (type.startsWith("video/") || type == "image/gif") withContext(Dispatchers.IO) { val size = ctx.contentResolver.openAssetFileDescriptor(u, "r")?.use { it.length } ?: 0; if (size > 30_000_000) throw ApiError(0, "That's too big. Clips can be 30 MB."); ctx.contentResolver.openInputStream(u)?.use { it.readBytes() } ?: throw ApiError(0, "I couldn't open that.") } else shrink(ctx, u) } catch (e: ApiError) { throw e } catch (_: Exception) { throw ApiError(0, "I couldn't open that.") }
        val m = Api.upload("/api/admin/chat/upload", data).s("id"); Api.post("/api/admin/chat/send", obj("channel" to id, "body" to text.trim(), "media" to m, "reply" to reply?.i("id"))); text = ""; reply = null; tick++ } }
    // edits, reactions and deletes come with the whole page, so that's read again every few rounds
    LaunchedEffect(id, tick) { owner.repeatOnLifecycle(Lifecycle.State.STARTED) { var round = 0; while (true) { try { val whole = round++ % 5 == 0; val r = Api.get("/api/admin/chat/messages?channel=$q&after=" + if (whole) 0 else (msgs.lastOrNull()?.i("id") ?: 0), false); val got = r.list("messages"); if (whole) { if (got.toString() != msgs.toList().toString()) { msgs.clear(); msgs.addAll(got) } } else { val have = msgs.map { it.i("id") }.toSet(); msgs.addAll(got.filter { it.i("id") !in have }) }; typing = r.words("typing"); err = null; ready = true } catch (e: ApiError) { err = e.message }; delay(1500) } } }
    LaunchedEffect(msgs.size) { if (msgs.isNotEmpty()) list.animateScrollToItem(msgs.size) }
    Column(Modifier.fillMaxSize()) {
        Box(Modifier.weight(1f)) { Feed(null, list) { if (err != null) one("err") { Small(err!!, color = P.warn) }; if (ready && msgs.isEmpty()) one("none") { Small("Nothing here yet. Say something.") }
            many(msgs, { it.i("id") }) { m -> val mine = m.s("author") == me; val rx = m.o("reactions"); val media = m.o("media"); val pic = media?.s("id")?.takeIf { media.s("kind") == "image" }?.let { "/api/admin/chat/media?id=$it" }
                Said(mine, if (mine) null else m.s("name"), m.s("body")?.ifEmpty { null } ?: if (media != null && pic == null) "Sent a clip." else "", m.l("at"), pic, m.o("reply")?.let { "${it.s("name")}: ${it.s("body")}" }, listOfNotNull(if (m.i("edited") > 0) "edited" else null, rx?.keys()?.asSequence()?.map { k -> "$k ${rx.optJSONArray(k)?.length() ?: 1}" }?.joinToString("  ")?.ifEmpty { null }).joinToString("   ").ifEmpty { null }, extra = if (media != null && pic == null) { { Second("Play the clip") { clip = media.s("id") } } } else null) { close ->
                    Row(Modifier.padding(horizontal = 6.dp)) { listOf("👍", "❤️", "😂", "👀", "✅").forEach { e -> TextButton({ close(); go.act { Api.post("/api/admin/chat/react", obj("id" to m.i("id"), "emoji" to e)); tick++ } }, contentPadding = PaddingValues(4.dp), modifier = Modifier.width(46.dp)) { Text(e, fontSize = 20.sp) } } }
                    DropdownMenuItem({ Text("Reply") }, { close(); edit = null; reply = m })
                    if (mine) DropdownMenuItem({ Text("Edit") }, { close(); reply = null; edit = m.i("id"); text = m.s("body") ?: "" })
                    DropdownMenuItem({ Text("Delete", color = P.bad) }, { close(); go.act { Api.post("/api/admin/chat/delete", obj("id" to m.i("id"))); tick++ } })
                } }
            if (typing.isNotEmpty()) one("typing") { Small(typing.joinToString(" and ") + if (typing.size == 1) " is typing…" else " are typing…") }
        } }
        if (reply != null || edit != null) Row(Modifier.fillMaxWidth().padding(start = 18.dp, end = 8.dp), verticalAlignment = Alignment.CenterVertically) { Small(if (edit != null) "Editing your message" else "Replying to ${reply?.s("name")}", Modifier.weight(1f), lines = 1); TextButton({ if (edit != null) text = ""; reply = null; edit = null }) { Text("Cancel") } }
        Row(verticalAlignment = Alignment.Bottom) { if (edit == null) IconButton({ pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo)) }, Modifier.padding(start = 6.dp, bottom = 12.dp), enabled = !busy) { Icon(Icons.Outlined.Image, "Send a picture or clip", tint = P.accent) }
            Box(Modifier.weight(1f)) { Composer(text, { text = it.take(1000); val t = System.currentTimeMillis(); if (it.isNotEmpty() && t - told > 3000) { told = t; go.act { try { Api.post("/api/admin/chat/typing", obj("channel" to id)) } catch (_: ApiError) { } } } }, "Write to the team", busy) { go.act(null, { busy = it }) { val e = edit; if (e != null) Api.post("/api/admin/chat/edit", obj("id" to e, "body" to text.trim())) else Api.post("/api/admin/chat/send", obj("channel" to id, "body" to text.trim(), "reply" to reply?.i("id"))); text = ""; reply = null; edit = null; tick++ } } } }
    }
    clip?.let { Clip(it) { clip = null } }
}
