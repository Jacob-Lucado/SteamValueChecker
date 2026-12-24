package com.lucado.svc

import android.annotation.SuppressLint
import android.app.KeyguardManager
import android.content.Intent
import android.net.Uri
import android.os.PowerManager
import android.provider.Settings
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CardGiftcard
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material.icons.outlined.Flag
import androidx.compose.material.icons.outlined.Gavel
import androidx.compose.material.icons.outlined.Language
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.delay
import org.json.JSONObject

@Composable fun kindColor(k: String?): Color = when (k) { "live" -> P.good; "bug", "down" -> P.bad; "report", "appeal" -> P.warn; "idea", "apply" -> P.accent2; else -> P.accent }

@Composable fun DutyCard() { val ctx = LocalContext.current; val on = Desk.duty
    Panel(onClick = { Desk.setDuty(ctx, !on) }) { Row(verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f).padding(end = 14.dp)) { T(if (on) "You're on duty" else "You're off duty", size = 18.sp, bold = true, color = if (on) P.good else P.text); Small(if (on) "A live chat rings within a few seconds, and visitors see that someone's here." else "Turn this on to be told right away. Off, the phone looks every 15 minutes.") }
        Switch(on, { Desk.setDuty(ctx, it) }) } }
}

@Composable fun InboxScreen() { var only by rememberSaveable { mutableStateOf("") }; val all = Desk.items.filter { it.s("kind") != "team" || only == "team" }; val kinds = Desk.items.mapNotNull { it.s("kind") }.distinct()
    LaunchedEffect(kinds) { if (only.isNotEmpty() && only !in kinds) only = "" }
    val waiting = Desk.items.filter { it.s("kind") == "live" }.mapNotNull { it.s("id") }.toSet(); val chats = rememberAll(listOf("/api/admin/chat/live?status=open", "/api/admin/chat/live?status=ended")).flatMap { it.data?.list("chats").orEmpty() }.filter { it.s("id") !in waiting }.distinctBy { it.i("id") }.sortedByDescending { it.l("last_at") ?: 0 }
    val list = if (only.isEmpty()) all else Desk.items.filter { it.s("kind") == only }
    Feed(null) {
        one("duty") { DutyCard(); if (Desk.error != null) Small(Desk.error!!, color = P.warn); if (kinds.size > 1) Choices(listOf("" to "All") + kinds.map { k -> k to "${kindName(k)} ${Desk.items.count { it.s("kind") == k }}" }, only) { only = it } }
        if (!Desk.loaded) one("wait") { LinearProgressIndicator(Modifier.fillMaxWidth()) }
        else if (list.isEmpty()) one("none") { Empty("All caught up", "Nobody is waiting for you. New chats, tickets, ideas and reports land here.") }
        many(list, { it.s("kind") + it.s("id") }) { x -> Panel(onClick = { Nav.to(x) }, pad = 14.dp) {
            Row(verticalAlignment = Alignment.CenterVertically) { Box(Modifier.size(9.dp).clip(CircleShape).background(kindColor(x.s("kind")))); Small(kindName(x.s("kind")), Modifier.weight(1f).padding(start = 8.dp), kindColor(x.s("kind"))); Small(ago(x.l("at"))) }
            T(x.s("title") ?: "", Modifier.padding(top = 6.dp), 16.sp, bold = true, lines = 2); x.s("body")?.let { Small(plain(it), Modifier.padding(top = 3.dp), lines = 3) }
            listOfNotNull(x.s("who"), x.s("page")?.let { "on $it" }, x.i("n").takeIf { it > 1 }?.let { "$it new messages" }).joinToString(", ").ifEmpty { null }?.let { Small(it, Modifier.padding(top = 6.dp), P.text) }
        } }
        if (only.isEmpty() || only == "live") { if (chats.isNotEmpty()) one("ch") { Head("Other live chats") { Nav.go(Tab.All) } }; many(chats.take(15), { "c" + it.i("id") }) { LiveLine(it) } }
    } }

@Composable private fun Line(title: String, sub: String?, at: Long?, pill: @Composable () -> Unit = {}, onClick: () -> Unit) = Panel(onClick = onClick, pad = 13.dp) { Row(verticalAlignment = Alignment.CenterVertically) { T(title, Modifier.weight(1f).padding(end = 10.dp), 15.5.sp, bold = true, lines = 2); Small(ago(at)) }; if (sub != null) Small(sub, Modifier.padding(top = 3.dp), lines = 2); Row(Modifier.padding(top = 7.dp), Arrangement.spacedBy(7.dp)) { pill() } }

@Composable private fun LiveLine(x: JSONObject) = Line(x.s("name") ?: "Guest", x.s("last"), x.l("last_at"), { Pill("Live chat", P.good); if (x.s("status") == "ended") Pill("Ended", P.muted) else if (x.b("needs")) Pill("Wants a person", P.warn) else Pill("Open"); if (x.i("unread") > 0) Pill("${x.i("unread")} new", P.good); x.s("page")?.let { Pill(it, P.muted) } }) { Nav.open(Page.Live(x.l("id") ?: 0)) }
@Composable private fun TicketLine(x: JSONObject) = Line("#${x.i("id")} ${x.s("subject")}", listOfNotNull(x.s("user_name"), x.s("server")).joinToString(" in ").ifEmpty { null }, x.l("updated_at"), { State(x.s("status")); if (x.b("bug")) Pill("Bug", P.bad); if (x.b("isNew")) Pill("New", P.good) }) { Nav.open(Page.Ticket(x.l("id") ?: 0)) }

/** Several pages of the site as one list, kept fresh while it's on the screen. */
@Composable private fun rememberAll(paths: List<String>): List<Loader> { val ls = paths.map { key(it) { rememberLoad(it) } }; val owner = LocalLifecycleOwner.current
    LaunchedEffect(paths) { owner.repeatOnLifecycle(Lifecycle.State.STARTED) { while (true) { delay(15_000); ls.forEach { it.reload() } } } }; return ls }

/** Every conversation there is: waiting or not, open or over, answered by you or by the helper. */
@Composable fun AllScreen() { var kind by rememberSaveable { mutableStateOf("all") }; var st by rememberSaveable { mutableStateOf("") }; var q by rememberSaveable { mutableStateOf("") }
    val live = when (st) { "active" -> listOf("open"); "" -> listOf("open", "ended"); else -> listOf("ended") }.map { "/api/admin/chat/live?status=$it" }; val states = if (st.isEmpty()) listOf("active", "resolved", "closed") else listOf(st)
    val tickets = states.map { "/api/admin/chat/tickets?status=$it" }; val staff = states.map { "/api/admin/chat/tickets?tab=staff&status=$it" }
    val paths = when (kind) { "all" -> live + tickets + staff; "live" -> live; "tickets" -> tickets; "apply" -> staff; else -> listOf("/api/admin/chat/requests") }
    val ls = rememberAll(paths); val main = ls.first()
    Feed(main, top = { Choices(listOf("all" to "All", "live" to "Live chats", "tickets" to "Tickets and bugs", "apply" to "Staff applications", "ideas" to "Ideas"), kind) { if ((it == "ideas") != (kind == "ideas") || it == "live" && st == "resolved") st = ""; kind = it }
        Choices(when (kind) { "live" -> listOf("" to "All", "active" to "Open", "ended" to "Ended"); "ideas" -> listOf("" to "All", "open" to "Under review", "planned" to "Planned", "in_development" to "In development", "shipped" to "Shipped"); else -> listOf("" to "All", "active" to "Open", "resolved" to "Solved", "closed" to "Closed") }, if (kind != "live" && st == "ended") "closed" else if (kind == "live" && st == "closed") "ended" else st) { st = it }
        Find(q, { q = it.take(40) }, "Find a person or a subject"); if (ls.size > 1 && main.data != null) ls.drop(1).firstOrNull { it.error != null && it.data == null }?.let { Small("Part of this list didn't load. ${it.error}", color = P.warn) } }) {
        fun fits(vararg t: String?) = q.isBlank() || t.any { it?.contains(q.trim(), true) == true }
        if (kind == "ideas") { val r = main.data!!.list("requests").filter { (st.isEmpty() || it.s("status") == st) && fits(it.s("title"), it.s("body"), it.s("user_name")) }; if (r.isEmpty()) one { Empty("Nothing here", "No idea fits that.") }; many(r, { "i" + it.i("id") }) { x -> Line(x.s("title") ?: "", x.s("body"), x.l("created_at"), { Pill(plural(x.i("votes"), "vote")); x.s("user_name")?.let { Pill(it, P.muted) } }) { Nav.open(Page.Idea(x.l("id") ?: 0)) } }; return@Feed }
        val chats = ls.flatMap { it.data?.list("chats").orEmpty() }.filter { fits(it.s("name"), it.s("last"), it.s("page")) }.map { Triple("l" + it.i("id"), it.l("last_at") ?: 0, it) }
        val rest = ls.flatMap { it.data?.list("tickets").orEmpty() }.filter { fits(it.s("subject"), it.s("user_name"), it.s("server"), "#${it.i("id")}") }.map { Triple("t" + it.i("id"), it.l("updated_at") ?: 0, it) }
        val all = (chats + rest).distinctBy { it.first }.sortedByDescending { it.second }
        if (all.isEmpty() && ls.none { it.busy && it.data == null }) one { if (q.isBlank()) Empty("Nothing here", "Every live chat and ticket shows up in this list, answered or not.") else Empty("Nothing found", "No chat fits \"${q.trim()}\".") }
        many(all, { it.first }) { (k, _, x) -> if (k[0] == 'l') LiveLine(x) else TicketLine(x) }
    } }

@Composable fun IdeaScreen(id: Long) { val l = rememberLoad("/api/admin/chat/requests"); val go = rememberCoroutineScope(); var pick by rememberSaveable { mutableStateOf<String?>(null) }; var note by rememberSaveable { mutableStateOf<String?>(null) }; var tell by rememberSaveable { mutableStateOf(true) }; var busy by remember { mutableStateOf(false) }
    Feed(l) { d -> val r = d.list("requests").firstOrNull { it.l("id") == id }; if (r == null) { one { Empty("It's gone", "This request was deleted.") }; return@Feed }; val names = d.o("statuses"); val now = pick ?: r.s("status") ?: "open"
        one("what") { T(r.s("title") ?: "", size = 20.sp, bold = true); Small("${r.s("user_name") ?: "Someone"}, ${day(r.l("created_at"))}, ${plural(r.i("votes"), "vote")}"); Panel { T(r.s("body") ?: "They didn't add more than the title.", size = 15.5.sp) } }
        one("do") { Panel { T("Where it stands", bold = true); Choices(names?.keys()?.asSequence()?.map { it to (names.s(it) ?: it) }?.toList().orEmpty(), now, Modifier.padding(vertical = 12.dp)) { pick = it }; Field(note ?: r.s("note") ?: "", { note = it.take(500) }, "A note they'll see (optional)", lines = 3); Toggle("Send them a DM", "Only when the status changes.", tell) { tell = it }
            Primary("Save", Modifier.fillMaxWidth().padding(top = 8.dp), busy) { go.act(null, { busy = it }) { val x = Api.post("/api/admin/requests/status", obj("id" to id, "status" to now, "note" to (note ?: r.s("note") ?: ""), "notify" to tell)); Say(if (x.b("notified")) "Saved, and they got a DM." else "Saved."); l.reload() } } } }
    } }

@OptIn(ExperimentalLayoutApi::class)
@Composable fun ReportsScreen() { val l = rememberLoad("/api/admin/junkies/reports"); val p = rememberLoad("/api/admin/profiles"); val go = rememberCoroutineScope(); val ctx = LocalContext.current; var sure by remember { mutableStateOf<Triple<String, String, suspend () -> Unit>?>(null) }
    fun does(path: String, body: JSONObject, said: String) = go.act(said) { Api.post(path, body); l.reload(); p.reload() }
    Feed(l) { d -> val posts = d.list("reports"); val dms = d.list("dms"); val pages = p.data?.list("reports").orEmpty(); if (posts.isEmpty() && dms.isEmpty() && pages.isEmpty()) one { Empty("No reports", "Nobody has reported a post, a message or a page.") }
        many(posts, { "f" + it.i("feed_id") }) { r -> val who = r.o("by")?.s("name") ?: r.s("slug") ?: "Someone"; Panel { Row(verticalAlignment = Alignment.CenterVertically) { Face(r.o("by")?.s("avatar"), who, 34.dp); T(who, Modifier.weight(1f).padding(horizontal = 10.dp), bold = true, lines = 1); Pill(plural(r.i("reports"), "report"), P.warn) }
            T(r.s("snapshot") ?: "(a post without words)", Modifier.padding(vertical = 10.dp), 15.5.sp); r.o("item")?.s("image")?.let { Photo(it) }; r.s("reasons")?.let { Small("Said: $it", Modifier.padding(bottom = 10.dp)) }
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) { Second("Keep it") { does("/api/admin/junkies/report", obj("id" to r.i("feed_id"), "action" to "keep"), "It stays up.") }; Second("Delete", color = P.bad) { sure = Triple("Delete this post?", "It's gone for good.") { Api.post("/api/admin/junkies/report", obj("id" to r.i("feed_id"), "action" to "delete")) } }; if (!r.b("banned")) Second("Delete and stop them posting", color = P.bad) { sure = Triple("Stop $who from posting?", "This post is deleted and they can't post again until you allow it on the site.") { Api.post("/api/admin/junkies/report", obj("id" to r.i("feed_id"), "action" to "ban")) } } } } }
        many(dms, { "d" + it.i("id") }) { r -> val who = r.o("by")?.s("name") ?: "Someone"; Panel { Small("A message from $who, reported by ${r.o("from")?.s("name") ?: "someone"}, ${ago(r.l("at"))}"); T(r.s("body") ?: "", Modifier.padding(vertical = 10.dp), 15.5.sp); r.s("reason")?.let { Small("Said: $it", Modifier.padding(bottom = 10.dp)) }
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) { Second("It's fine") { does("/api/admin/junkies/report", obj("dm" to r.i("id"), "action" to "keep"), "Done.") }; Second("Stop them posting", color = P.bad) { sure = Triple("Stop $who from posting?", "They can't post again until you allow it on the site.") { Api.post("/api/admin/junkies/report", obj("dm" to r.i("id"), "action" to "ban")) } } } } }
        many(pages, { "p" + it.i("id") }) { r -> val slug = r.s("slug") ?: ""; Panel { T("The page $slug", bold = true); Small("Said: ${r.s("reason")}", Modifier.padding(vertical = 8.dp)); FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) { Second("Look at it") { ctx.web("/u/$slug") }; Second("It's fine") { does("/api/admin/profiles", obj("slug" to slug, "action" to "dismiss"), "Done.") }; if (r.b("hidden")) Second("Show it again") { does("/api/admin/profiles", obj("slug" to slug, "action" to "show"), "It's back.") } else Second("Hide the page", color = P.bad) { does("/api/admin/profiles", obj("slug" to slug, "action" to "hide"), "It's hidden.") } } } }
    }
    sure?.let { (t, s, f) -> AlertDialog({ sure = null }, { TextButton({ sure = null; go.act("Done.") { f(); l.reload() } }) { Text("Yes", color = P.bad) } }, dismissButton = { TextButton({ sure = null }) { Text("Cancel") } }, title = { Text(t) }, text = { T(s) }) } }

@Composable fun AppealsScreen() { val l = rememberLoad("/api/admin/appeals"); val go = rememberCoroutineScope(); var pick by remember { mutableStateOf<Pair<Int, Boolean>?>(null) }; var note by remember { mutableStateOf("") }
    Feed(l) { d -> val a = d.list("appeals"); if (a.isEmpty()) one { Empty("No appeals", "When someone you restricted asks to be let back in, it shows up here.") }
        many(a, { it.i("id") }) { x -> Panel { Small("From ${x.s("user_id")}, ${ago(x.l("created_at"))}"); x.s("reason")?.let { Small("Restricted for: $it") }; T(x.s("text") ?: "", Modifier.padding(vertical = 12.dp), 15.5.sp); Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { Primary("Let them back") { note = ""; pick = x.i("id") to true }; Second("Say no", color = P.bad) { note = ""; pick = x.i("id") to false } } } } }
    pick?.let { (id, yes) -> AlertDialog({ pick = null }, { TextButton({ pick = null; go.act(if (yes) "They're back in." else "They were told no.") { Api.post("/api/admin/appeals/decide", obj("id" to id, "accept" to yes, "note" to note)); l.reload() } }) { Text(if (yes) "Let them back" else "Say no") } }, dismissButton = { TextButton({ pick = null }) { Text("Cancel") } }, title = { Text(if (yes) "Lift the restriction?" else "Turn this down?") }, text = { Field(note, { note = it.take(300) }, "A note for them (optional)", lines = 2) }) } }

private fun num(o: JSONObject?, k: String) = count(o?.i(k) ?: 0)
@Composable fun StatusScreen() { val l = rememberLoad("/api/admin/stats"); val a = rememberLoad("/api/admin/attention"); val s = rememberLoad("/api/admin/system"); val g = rememberLoad("/api/admin/giveaways/all"); val ctx = LocalContext.current
    LaunchedEffect(l.busy) { if (l.busy && l.data != null) { a.reload(); s.reload(); g.reload() } }
    Feed(l) { d -> val st = d.o("stats"); val need = a.data?.list("items").orEmpty(); val bot = s.data?.o("bot"); val pr = s.data?.o("process"); val t = g.data?.o("totals")
        one("need") { if (a.data != null) Panel { T(if (need.isEmpty()) "Everything's running" else "Worth a look", size = 17.sp, bold = true, color = if (need.isEmpty()) P.good else P.text); need.forEach { n -> Row(Modifier.padding(top = 9.dp)) { Box(Modifier.padding(top = 6.dp).size(9.dp).clip(CircleShape).background(when (n.s("level")) { "bad" -> P.bad; "warn" -> P.warn; else -> P.accent })); T(n.s("text") ?: "", Modifier.padding(start = 10.dp)) } } } }
        one("nums") { Tiles(listOf({ m -> Tile(num(st, "users"), "People", m) }, { m -> Tile(num(st, "alerts24h"), "Alerts today", m) }, { m -> Tile(bot?.let { count(it.i("servers")) } ?: "–", "Servers", m) }, { m -> Tile(num(st, "wishlistGames"), "Wishlisted games", m) }, { m -> Tile(t?.let { count(it.i("running")) } ?: "–", "Giveaways running", m) { Nav.open(Page.Simple("giveaways", "Giveaways")) } }, { m -> Tile(num(st, "usersFailingDm"), "Closed DMs", m) })) }
        if (pr != null) one("bot") { Panel { T("The bot", bold = true); val up = pr.i("uptimeS"); listOfNotNull("Running for" to if (up < 3600) "${up / 60} min" else if (up < 172800) "${up / 3600} h" else "${up / 86400} days", bot?.i("pingMs")?.takeIf { it > 0 }?.let { "Discord answers in" to "$it ms" }, "Memory" to "${pr.i("rssMb")} MB", s.data?.o("sessions")?.let { "Signed in on the site" to count(it.i("signedIn")) }, bot?.s("version")?.let { "Version" to it }).forEach { (k, v) -> Row(Modifier.fillMaxWidth().padding(top = 8.dp)) { Small(k, Modifier.weight(1f)); T(v) } } } }
        one("more") { Panel(pad = 8.dp) { Item(Icons.Outlined.CardGiftcard, "Giveaways", "Every server's, with who won and what's claimed") { Nav.open(Page.Simple("giveaways", "Giveaways")) }; Item(Icons.Outlined.Flag, "Reports", "Posts, messages and pages", Desk.items.count { it.s("kind") == "report" }) { Nav.open(Page.Simple("reports", "Reports")) }; Item(Icons.Outlined.Gavel, "Appeals", null, Desk.items.count { it.s("kind") == "appeal" }) { Nav.open(Page.Simple("appeals", "Appeals")) }; Item(Icons.Outlined.ErrorOutline, "Errors", "What the bot logged lately") { Nav.open(Page.Simple("errors", "Errors")) }; Item(Icons.Outlined.Language, "The full panel", "For everything else", web = true) { ctx.web("https://admin.steamvaluechecker.com") } } }
    } }

@Composable fun ErrorsScreen() { val l = rememberLoad("/api/admin/errors"); val ctx = LocalContext.current; Feed(l) { d -> val g = d.list("groups"); if (g.isEmpty()) one { Empty("No errors", "The bot hasn't logged one lately.") }; many(g) { e -> Panel(onClick = { ctx.copy("${e.s("where")}: ${e.s("message")}") }, pad = 13.dp) { Row { T(e.s("where") ?: "", Modifier.weight(1f), bold = true); Pill("${e.i("count")} times", if (e.i("count") > 20) P.bad else P.warn) }; T(e.s("message") ?: "", Modifier.padding(vertical = 5.dp)); Small("Last ${dayTime(e.l("last"))}") } } } }

@Composable private fun GiveState(s: String?) = when (s) { "running" -> Pill("Running", P.good); "scheduled" -> Pill("Scheduled", P.accent); "attention" -> Pill("Broken key", P.bad); "waiting" -> Pill("Waiting on winners", P.warn); "empty" -> Pill("Nobody won", P.muted); "cancelled" -> Pill("Cancelled", P.muted); else -> Pill("Done", P.muted) }
@Composable fun GiveawaysScreen() { val l = rememberLoad("/api/admin/giveaways/all"); var f by rememberSaveable { mutableStateOf("") }; var q by rememberSaveable { mutableStateOf("") }
    Feed(l, top = { Find(q, { q = it.take(40) }, "Find a giveaway or a server"); Choices(listOf("" to "All", "running" to "Running", "waiting" to "Waiting", "attention" to "Broken key", "done" to "Done", "empty" to "Nobody won"), f) { f = it } }) { d ->
        val g = d.list("list").filter { (f.isEmpty() || it.s("state") == f) && (q.isBlank() || "${it.s("title")} ${it.o("server")?.s("name")}".contains(q.trim(), true)) }; if (g.isEmpty()) one { Empty("Nothing here", "No giveaway fits that.") }
        many(g, { it.i("id") }) { x -> val c = x.o("counts"); Line(x.s("title") ?: "", "${x.o("server")?.s("name")}, by ${x.o("host")?.s("name") ?: "someone"}", x.l("ended_at") ?: x.l("starts_at"), { GiveState(x.s("state")); Pill("${c?.i("claimed") ?: 0} of ${c?.i("total") ?: 0} claimed", P.muted); Pill(plural(x.i("entries"), "entry", "entries"), P.muted) }) { Nav.open(Page.Giveaway(x.l("id") ?: 0)) } } } }
@Composable fun GiveawayScreen(id: Long) { val l = rememberLoad("/api/admin/giveaways/one?id=$id"); val ctx = LocalContext.current; val go = rememberCoroutineScope(); var end by remember { mutableStateOf(false) }
    Feed(l) { g -> val over = g.l("ended_at") != null || (g.l("ends_at") ?: 0) < System.currentTimeMillis()
        one("top") { T(g.s("title") ?: "", size = 20.sp, bold = true); Panel { listOfNotNull("Server" to (g.o("server")?.s("name") ?: ""), "Host" to (g.o("host")?.s("name") ?: g.o("host")?.s("id") ?: ""), g.s("channel")?.let { "Channel" to "#$it" }, "Entries" to count(g.i("entries")), (if (over) "Ended" else "Ends") to dayTime(g.l("ended_at") ?: g.l("ends_at"))).forEach { (k, v) -> Row(Modifier.fillMaxWidth().padding(vertical = 4.dp)) { Small(k, Modifier.width(92.dp)); T(v, Modifier.weight(1f)) } }; g.words("rules").forEach { Small(it) } }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { g.s("link")?.let { u -> Second("Open in Discord") { ctx.web(u) } }; if (!over && g.b("network")) Second("End it now", color = P.bad) { end = true } } }
        one("ph") { Head("Prizes") }
        many(g.list("prizes"), { "k" + it.i("id") }) { k -> Panel(pad = 13.dp) { Row(verticalAlignment = Alignment.CenterVertically) { T(k.s("label") ?: "", Modifier.weight(1f).padding(end = 10.dp), bold = true); when (k.s("status")) { "delivered", "confirmed" -> Pill("Claimed", P.good); "assigned" -> Pill("Waiting", P.warn); "problem" -> Pill("Broken", P.bad); else -> Pill("Not won", P.muted) } }; Small(k.o("winner")?.let { w -> "Won by ${w.s("name") ?: w.s("id")}" + (k.l("deadline")?.takeIf { k.s("status") == "assigned" }?.let { ", ${left(it)} to claim" } ?: "") } ?: "No winner") } }
        val people = g.list("people"); if (people.isNotEmpty()) one("who") { Head("Who entered"); Panel { T(people.joinToString { it.s("name") ?: it.s("id") ?: "" } + if (g.i("entries") > people.size) " and ${g.i("entries") - people.size} more" else "") } }
    }
    if (end) AlertDialog({ end = false }, { TextButton({ end = false; go.act { val r = Api.post("/api/admin/giveaways/end", obj("id" to id)); Say("Ended with ${plural(r.i("winners"), "winner")}."); l.reload() } }) { Text("End it", color = P.bad) } }, dismissButton = { TextButton({ end = false }) { Text("Cancel") } }, title = { Text("End it and pick winners now?") }) }

@SuppressLint("BatteryLife")
@Composable fun SettingsScreen() { val ctx = LocalContext.current; val go = rememberCoroutineScope(); val owner = LocalLifecycleOwner.current; var quiet by remember { mutableStateOf(Desk.quiet) }; var lock by remember { mutableStateOf(Desk.lock) }; var free by remember { mutableStateOf(true) }
    LaunchedEffect(Unit) { owner.repeatOnLifecycle(Lifecycle.State.RESUMED) { free = ctx.getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(ctx.packageName) } }
    fun power(k: String, on: Boolean) = go.act { val r = Api.post("/api/admin/chat/live/power", obj(k to on)); Desk.live = r }
    Feed(null) {
        one("duty") { DutyCard(); if (!free) Panel { T("Let it run with the screen off", bold = true); Small("Android puts apps to sleep to save battery. Allow this one, so a live chat rings while the phone is in your pocket.", Modifier.padding(top = 3.dp, bottom = 12.dp)); Primary("Allow it") { try { ctx.startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:${ctx.packageName}"))) } catch (_: Exception) { ctx.startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) } } } }
        one("live") { Panel { T("Live chat on the site", size = 17.sp, bold = true); Toggle("Open for visitors", "Off, the site asks them to open a ticket instead.", Desk.live?.b("on") ?: true) { power("on", it) }; Toggle("Quick answers and the AI helper", "They answer first, and call you when they can't.", Desk.live?.b("bot") ?: true) { power("bot", it) } } }
        one("ring") { Panel { T("What rings", size = 17.sp, bold = true); listOf("live", "ticket", "bug", "apply", "idea", "report", "appeal", "team", "down").forEach { k -> Toggle(kindName(k), null, k !in quiet) { on -> quiet = if (on) quiet - k else quiet + k; Desk.quiet = quiet } }; TextButton({ ctx.startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, ctx.packageName)) }) { Text("Sounds and lock screen") } } }
        one("lock") { Panel { Toggle("Ask for the phone's screen lock", "After a minute away. Answering from a notification asks too.", lock) { on -> if (on && !ctx.getSystemService(KeyguardManager::class.java).isDeviceSecure) Say("Set a screen lock on the phone first.") else { lock = on; Desk.lock = on } } } }
        one("look") { Panel { LookPicker() } }
        one("out") { Second("Sign out", Modifier.fillMaxWidth(), color = P.bad) { go.act { Desk.setDuty(ctx, false); Alerts.stop(ctx); Api.signOut(); Desk.forget(); Nav.reset() } }; Small("Version ${BuildConfig.VERSION_NAME}. This app is yours alone and isn't offered anywhere.") }
    } }
