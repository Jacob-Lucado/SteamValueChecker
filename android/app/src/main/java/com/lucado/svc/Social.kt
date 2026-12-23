package com.lucado.svc

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.shape.RoundedCornerShape
import org.json.JSONObject

@Composable fun SocialScreen() = Hub(Tab.Social, listOf("feed" to "Feed", "junkies" to "Game Junkies", "servers" to "Communities", "lfg" to "Find a group", "now" to "Playing now", "calendar" to "Calendar", "friends" to "Friends")) {
    when (it) { "junkies" -> Junkies(); "servers" -> Servers(); "lfg" -> Lfg(); "now" -> PlayingNow(); "calendar" -> CalendarPage(); "friends" -> Friends(); else -> FeedPage() }
}

private val reacts = listOf("👍", "🔥", "😂", "🎮", "❤️", "😮")

@Composable private fun FeedPage() {
    var scope by rememberSaveable { mutableStateOf("everyone") }; val l = rememberLoad("/api/social/feed?scope=$scope"); val go = rememberCoroutineScope(); var text by rememberSaveable { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }
    val more = remember(scope, l.data) { mutableStateListOf<JSONObject>() }; var end by remember(scope, l.data) { mutableStateOf(l.data?.b("more") != true) }; var loading by remember { mutableStateOf(false) }
    Feed(l, top = { Choices(listOf("everyone" to "Everyone", "following" to "Following", "mine" to "Mine"), scope) { scope = it }
        Panel { Field(text, { text = it.take(500) }, "What are you playing?", lines = 2); if (text.isNotBlank()) Primary("Post", Modifier.align(Alignment.End).padding(top = 10.dp), busy) { go.act("Posted.", { busy = it }) { Api.post("/api/social/post", obj("body" to text)); text = ""; l.reload() } } } }) { d ->
        val list = d.list("items") + more
        if (list.isEmpty()) one { Empty("Quiet in here", if (scope == "following") "Follow people on their profile page and their posts show up here." else "Say something and get it going.") }
        many(list, { it.i("id") }) { PostCard(it, { Nav.open(Page.Post(it.i("id").toLong())) }) { l.reload() } }
        if (!end && list.isNotEmpty()) one("more") { Second(if (loading) "Loading…" else "Show more", Modifier.fillMaxWidth(), !loading) { go.act(null, { loading = it }) { val r = Api.get("/api/social/feed?scope=$scope&before=${list.last().i("id")}", false); val have = list.map { it.i("id") }.toSet(); more.addAll(r.list("items").filter { it.i("id") !in have }); end = !r.b("more") } } }
    }
}

@Composable fun PostCard(p: JSONObject, open: (() -> Unit)?, changed: () -> Unit) {
    val by = p.o("by"); val go = rememberCoroutineScope(); val ctx = LocalContext.current; var mine by remember(p) { mutableStateOf(p.s("mine")) }; val counts = remember(p) { mutableStateMapOf<String, Int>().apply { p.o("reactions")?.let { r -> r.keys().forEach { put(it, r.optInt(it)) } } } }; var pick by remember { mutableStateOf(false) }; var ask by remember { mutableStateOf(false) }
    fun react(e: String) { pick = false; val was = mine; val now = if (was == e) null else e; was?.let { counts[it] = ((counts[it] ?: 1) - 1).coerceAtLeast(0) }; now?.let { counts[it] = (counts[it] ?: 0) + 1 }; mine = now
        go.act { try { Api.post("/api/social/react", obj("id" to p.i("id"), "emoji" to now)) } catch (x: ApiError) { now?.let { counts[it] = ((counts[it] ?: 1) - 1).coerceAtLeast(0) }; was?.let { counts[it] = (counts[it] ?: 0) + 1 }; mine = was; throw x } } }
    Panel(onClick = open) {
        Row(Modifier.clip(RoundedCornerShape(10.dp)).clickable(by?.s("slug") != null) { ctx.web("/u/" + by?.s("slug")) }, verticalAlignment = Alignment.CenterVertically) { Face(by?.s("avatar"), by?.s("name") ?: "?", 38.dp); Column(Modifier.weight(1f).padding(start = 11.dp)) { T(by?.s("name") ?: "Someone", bold = true, lines = 1); Small(ago(p.l("at"))) }; if (p.b("own")) IconButton({ ask = true }) { Icon(Icons.Outlined.Delete, "Delete this post", tint = P.muted) } }
        if (p.s("game") != null) Pill(p.s("game")!!, modifier = Modifier.padding(top = 10.dp))
        if (p.s("body") != null) T(p.s("body")!!, Modifier.padding(top = 10.dp), 15.sp)
        if (p.i("image") > 0) Photo("/fimg/${p.i("image")}", Modifier.padding(top = 10.dp)) else if (p.s("art") != null) Art(p.i("appid"), p.s("game") ?: "", Modifier.fillMaxWidth().padding(top = 10.dp), p.s("art"))
        FlowRow(Modifier.padding(top = 10.dp), Arrangement.spacedBy(8.dp), Arrangement.spacedBy(8.dp), itemVerticalAlignment = Alignment.CenterVertically) {
            for (e in if (pick) reacts else reacts.filter { (counts[it] ?: 0) > 0 }) Text(e + (counts[e]?.takeIf { it > 0 }?.let { " $it" } ?: ""), Modifier.clip(RoundedCornerShape(12.dp)).clickable { react(e) }.background(if (mine == e) P.accent.copy(alpha = .2f) else P.panel2).padding(horizontal = 10.dp, vertical = 9.dp), color = P.text, fontSize = 15.sp)
            if (!pick) TextButton({ pick = true }) { Text("React") }
            if (open != null) TextButton(open) { Icon(Icons.Outlined.ChatBubbleOutline, null, Modifier.size(17.dp)); Spacer(Modifier.width(6.dp)); Text(if (p.i("replies") > 0) plural(p.i("replies"), "reply", "replies") else "Reply") }
        }
    }
    if (ask) AlertDialog({ ask = false }, { TextButton({ ask = false; go.act("Deleted.") { Api.post("/api/social/delete", obj("id" to p.i("id"))); changed() } }) { Text("Delete", color = P.bad) } }, dismissButton = { TextButton({ ask = false }) { Text("Keep it") } }, title = { Text("Delete this post?") }, text = { Text("Its replies and reactions go too. This can't be undone.") })
}
@Composable fun PostScreen(id: Long) { val l = rememberLoad("/api/social/item?id=$id"); val go = rememberCoroutineScope(); var text by rememberSaveable { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxSize()) {
        Box(Modifier.weight(1f)) { Feed(l) { d -> d.o("item")?.let { p -> one { PostCard(p, null) { Nav.back() } } }; many(d.list("replies"), { it.i("id") }) { PostCard(it, null) { l.reload() } } } }
        Composer(text, { text = it.take(500) }, "Write a reply", busy) { go.act(null, { busy = it }) { Api.post("/api/social/post", obj("body" to text, "parent" to id)); text = ""; l.reload() } }
    } }

/** The box at the bottom of a conversation. */
@Composable fun Composer(text: String, set: (String) -> Unit, hint: String, busy: Boolean, send: () -> Unit) = Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.Bottom) {
    OutlinedTextField(text, set, Modifier.weight(1f), placeholder = { Text(hint, color = P.muted) }, maxLines = 5, shape = RoundedCornerShape(16.dp), colors = OutlinedTextFieldDefaults.colors(unfocusedBorderColor = P.line, focusedBorderColor = P.accent, unfocusedContainerColor = P.panel, focusedContainerColor = P.panel))
    Spacer(Modifier.width(8.dp)); Primary("Send", busy = busy, enabled = text.isNotBlank(), onClick = send)
}

@Composable private fun Servers() { val l = rememberLoad("/api/social/servers"); val ctx = LocalContext.current; val go = rememberCoroutineScope()
    Feed(l) { d -> many(d.list("servers"), { it.s("id") ?: it.hashCode() }) { s -> Panel { T(s.s("name") ?: "", bold = true, size = 16.sp); Small(listOfNotNull(s.i("members").takeIf { it > 0 }?.let { plural(it, "member") }, s.i("active").takeIf { it > 0 }?.let { "$it active this week" }).joinToString(", ")); s.s("about")?.let { T(it, Modifier.padding(top = 6.dp), lines = 4) }
        if (s.b("member") || s.s("invite") != null) FlowRow(Modifier.padding(top = 10.dp), Arrangement.spacedBy(10.dp), Arrangement.spacedBy(8.dp)) { if (s.b("member")) { Pill("You're in", P.good, Modifier.align(Alignment.CenterVertically)); val ready = (s.l("nextBump") ?: 0) <= System.currentTimeMillis(); Second("Bump", enabled = ready) { go.act("Bumped to the top.") { Api.post("/api/social/bump", obj("guild" to s.s("id"))); l.reload() } } } else if (s.s("invite") != null) Primary("Join on Discord") { ctx.web(s.s("invite")) } } } } }
    }

/** The server picker for pages that are about one server. */
@Composable private fun ServerPick(picked: String, pick: (String) -> Unit) { val me = rememberLoad("/api/me", fresh = false); val list = me.data?.list("servers").orEmpty().filter { it.b("bot") }
    LaunchedEffect(list.size) { if (picked.isEmpty() && list.isNotEmpty()) pick(me.data?.o("settings")?.s("guild_id")?.takeIf { g -> list.any { it.s("id") == g } } ?: list[0].s("id")!!) }
    if (list.isEmpty()) Empty("No shared servers", "This works in Discord servers that have the bot.") else Choices(list.map { it.s("id")!! to (it.s("name") ?: "") }, picked) { pick(it) } }

@Composable private fun Lfg() { var g by rememberSaveable { mutableStateOf("") }; val l = rememberLoad(if (g.isEmpty()) null else "/api/lfg?guild=$g"); val go = rememberCoroutineScope()
    Feed(l.takeIf { it.path != null }, top = { ServerPick(g) { g = it } }) { d -> if (g.isEmpty()) return@Feed; val posts = d.list("posts")
        if (posts.isEmpty()) one { Empty("Nobody's looking right now", "Start a group with /together lfg in Discord and it shows up here for everyone.") }
        many(posts, { it.i("id") }) { p -> Panel { T(p.s("game") ?: "", bold = true, size = 17.sp); Small("${dayTime(p.l("starts_at"))}, hosted by ${p.s("host")}"); p.s("note")?.let { T(it, Modifier.padding(top = 6.dp)) }; Small("${p.words("members").size} of ${p.i("slots")} in: ${p.words("members").joinToString(", ")}", Modifier.padding(top = 6.dp))
            val on = p.b("joined"); Row(Modifier.padding(top = 10.dp)) { if (on) Second("Leave") { go.act("You left.") { Api.post("/api/lfg/leave", obj("guild_id" to g, "id" to p.i("id"))); l.reload() } } else Primary("Join") { go.act("You're in.") { Api.post("/api/lfg/join", obj("guild_id" to g, "id" to p.i("id"))); l.reload() } } } } } }
    }

@Composable private fun PlayingNow() { var g by rememberSaveable { mutableStateOf("") }; val l = rememberLoad(if (g.isEmpty()) null else "/api/nowplaying?guild=$g")
    Feed(l.takeIf { it.path != null }, top = { ServerPick(g) { g = it } }) { d -> if (g.isEmpty()) return@Feed; val list = d.list("games")
        if (list.isEmpty()) one { Empty("Nobody's playing", "Members show up here when they turn on Now playing in their alert settings.") }
        many(list) { x -> GameRow(x.s("game") ?: "", x.i("appid"), {}) { Small(x.list("players").joinToString(", ") { it.s("name") ?: "" }, lines = 3) } } }
    }

@Composable private fun CalendarPage() { val l = rememberLoad("/api/calendar?days=120"); val ctx = LocalContext.current; val go = rememberCoroutineScope()
    Feed(l) { d -> val list = d.list("entries"); if (list.isEmpty()) one { Empty("Nothing planned", "Wishlist releases, Steam sales and your servers' events land here.") }
        many(list) { e -> val kind = e.s("kind"); val ev = kind == "event"; Panel(onClick = { if (e.s("itad_id") != null) Nav.open(Page.Game(e.s("itad_id")!!, (e.s("title") ?: "").removeSuffix(" releases"))) else ctx.web(e.s("url")) }) { Row(verticalAlignment = Alignment.CenterVertically) { Column(Modifier.weight(1f)) { T(e.s("title") ?: "", bold = true, lines = 2); Small(listOfNotNull(if (e.b("allDay")) day(e.l("start")) + (e.l("end")?.let { " to ${day(it)}" } ?: "") else dayTime(e.l("start")), e.s("server")).joinToString(", ")) }; Pill(when (kind) { "release" -> "Release"; "sale" -> "Sale"; "lfg" -> "Group"; else -> "Event" }, when (kind) { "release" -> P.good; "sale" -> P.warn; else -> P.accent }) }; e.s("notes")?.takeIf { kind != "release" }?.let { Small(it, Modifier.padding(top = 6.dp), lines = 3) }
            if (ev) FlowRow(Modifier.padding(top = 10.dp), Arrangement.spacedBy(8.dp)) { for ((k, n) in listOf("going" to "Going", "maybe" to "Maybe", "no" to "Can't")) Second(n) { go.act("Got it.") { Api.post("/api/calendar/rsvp", obj("id" to e.i("id"), "choice" to k)); l.reload() } } } } } }
    }

@Composable private fun Friends() { val l = rememberLoad("/api/friends"); val go = rememberCoroutineScope(); var name by rememberSaveable { mutableStateOf("") }; var page by rememberSaveable { mutableStateOf("") }; var add by rememberSaveable { mutableStateOf(false) }; val ctx = LocalContext.current
    Feed(l) { d -> val list = d.list("friends"); if (list.isEmpty()) one { Empty("No friends added", "Add friends to remember birthdays and see what's on sale from their wishlist when you need a gift.") }
        many(list, { it.i("id") }) { f -> Panel { Row(verticalAlignment = Alignment.CenterVertically) { Face(null, f.s("name") ?: "?"); Column(Modifier.weight(1f).padding(start = 12.dp)) { T(f.s("name") ?: "", bold = true); if (!f.isNull("daysToBirthday")) Small(if (f.i("daysToBirthday") == 0) "Birthday today!" else "Birthday in ${plural(f.i("daysToBirthday"), "day")}", color = P.accent) }; IconButton({ go.act("Removed.") { Api.post("/api/friends/remove", obj("name" to f.s("name"))); l.reload() } }) { Icon(Icons.Outlined.Delete, "Remove ${f.s("name")}", tint = P.muted) } }
            if (f.s("slug") != null) FlowRow(Modifier.padding(top = 8.dp), Arrangement.spacedBy(8.dp)) { Second("Gift ideas") { ctx.web("/#/friends") }; Second("Their page") { ctx.web("/u/" + f.s("slug")) } } } }
        one { if (add) Panel { Field(name, { name = it.take(40) }, "Name"); Spacer(Modifier.height(10.dp)); Field(page, { page = it.take(60) }, "Their profile page name, if they have one"); Primary("Add friend", Modifier.padding(top = 12.dp), enabled = name.isNotBlank()) { go.act("Added.") { Api.post("/api/friends/add", obj("name" to name, "page" to page.ifBlank { null })); name = ""; page = ""; add = false; l.reload() } } } else Second("Add a friend", Modifier.fillMaxWidth()) { add = true } } }
    }
