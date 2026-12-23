package com.lucado.svc

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.automirrored.outlined.HelpOutline
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.automirrored.outlined.OpenInNew
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.delay
import org.json.JSONObject
import java.util.TimeZone

@Composable private fun Item(icon: ImageVector, title: String, sub: String? = null, badge: Int = 0, web: Boolean = false, onClick: () -> Unit) = Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable(onClick = onClick).padding(horizontal = 6.dp, vertical = 13.dp), verticalAlignment = Alignment.CenterVertically) {
    Icon(icon, null, tint = P.accent); Column(Modifier.weight(1f).padding(horizontal = 14.dp)) { T(title, size = 15.5.sp); if (sub != null) Small(sub, lines = 2) }
    if (badge > 0) Badge(Modifier.padding(end = 8.dp)) { Text("$badge") }; Icon(if (web) Icons.AutoMirrored.Outlined.OpenInNew else Icons.AutoMirrored.Filled.KeyboardArrowRight, if (web) "Opens the site" else null, Modifier.size(if (web) 17.dp else 24.dp), P.muted)
}

@Composable fun YouScreen(me: Loader) { val ctx = LocalContext.current; val go = rememberCoroutineScope(); val prof = rememberLoad("/api/profile"); var ask by remember { mutableStateOf(false) }; val o = Nav::simple
    Feed(me) { d -> val u = d.o("user")
        one { Panel { Row(verticalAlignment = Alignment.CenterVertically) { Face(u?.s("avatar"), u?.s("username") ?: "?", 60.dp); Column(Modifier.weight(1f).padding(start = 14.dp)) { T(u?.s("username") ?: "", size = 20.sp, bold = true, lines = 1); Small("${plural(d.i("library"), "game")}, ${count(d.i("games"))} on the wishlist") } }
            prof.data?.takeIf { it.b("public") && it.s("slug") != null }?.let { p -> FlowRow(Modifier.padding(top = 14.dp), Arrangement.spacedBy(10.dp)) { Second("My profile page") { ctx.web("/u/" + p.s("slug")) }; Second("Share it") { ctx.share("${Api.base}/u/${p.s("slug")}") } } } } }
        one { Panel(pad = 8.dp) { Item(Icons.Outlined.Radio, "Radio", "Live stations, also with your screen off") { o("radio", "Radio") }; Item(Icons.Outlined.Notifications, "Notifications", badge = d.i("unread")) { o("notifications", "Notifications") }; Item(Icons.Outlined.Tune, "Alert settings", "What you hear about, and when") { o("alerts", "Alert settings") }; Item(Icons.Outlined.Alarm, "Reminders") { o("reminders", "Reminders") }; Item(Icons.Outlined.History, "Alert history") { o("history", "Alert history") }; Item(Icons.Outlined.Link, "Short links") { o("links", "Short links") } } }
        one { Panel(pad = 8.dp) { Item(Icons.Outlined.SupportAgent, "Live chat", "Ask anything. A helper answers first, then a person.") { o("chat", "Live chat") }; Item(Icons.AutoMirrored.Outlined.HelpOutline, "Questions and answers") { o("faq", "Questions and answers") }; Item(Icons.Outlined.ConfirmationNumber, "Support tickets") { o("tickets", "Support tickets") }; Item(Icons.Outlined.NewReleases, "What's new") { o("news", "What's new") }; Item(Icons.Outlined.MonitorHeart, "Status") { o("status", "Status") } } }
        one { Head("On the site"); Small("These open in your browser. They need a bigger screen or are made for running a server.") }
        one { Panel(pad = 8.dp) { Item(Icons.Outlined.Dns, "My servers", web = true) { ctx.web("/#/servers") }; Item(Icons.Outlined.Palette, "Creator Studio", web = true) { ctx.web("/#/creator-studio") }; Item(Icons.Outlined.MusicNote, "Streamify and overlays", web = true) { ctx.web("/#/streamer") }; Item(Icons.Outlined.VideogameAsset, "Arcade, trivia and game nights", web = true) { ctx.web("/#/arcade") }; Item(Icons.Outlined.Badge, "Edit my profile page", web = true) { ctx.web("/#/profile") }; if (d.b("isOwner")) Item(Icons.Outlined.AdminPanelSettings, "Admin panel", web = true) { ctx.web(d.s("adminUrl")) } } }
        one { Panel { T("Look", bold = true); Choices(listOf("dark" to "Dark", "light" to "Light", "system" to "Same as phone"), themeChoice, Modifier.padding(top = 10.dp)) { themeChoice = it; Api.theme = it }
            Spacer(Modifier.height(8.dp)); Toggle("Notifications on this phone", "Checks for new ones about every 15 minutes, also when the app is closed.", Alerts.on) { Alerts.turn(ctx, it) } } }
        one { Panel(pad = 8.dp) { Item(Icons.Outlined.Devices, "Where you're signed in") { o("signins", "Where you're signed in") }; Item(Icons.Outlined.PrivacyTip, "My data", web = true) { ctx.web("/#/mydata") }; Item(Icons.AutoMirrored.Outlined.Logout, "Sign out") { ask = true } } }
        one { Small("Steam Value Checker ${BuildConfig.VERSION_NAME}, by Jacob Lucado. Not made by or connected to Valve.") }
    }
    if (ask) AlertDialog({ ask = false }, { TextButton({ ask = false; Alerts.stop(ctx); Nav.reset(); go.act { Api.signOut(); WishWidget.refresh(ctx) } }) { Text("Sign out") } }, dismissButton = { TextButton({ ask = false }) { Text("Stay") } }, title = { Text("Sign out of the app?") }, text = { Text("Your account and alerts stay as they are.") })
}

@Composable fun SimpleScreen(id: String) = when (id) { "notifications" -> Notifications(); "alerts" -> AlertSettings(); "reminders" -> Reminders(); "history" -> AlertHistory(); "links" -> Links(); "chat" -> LiveChat(); "faq" -> Faq(); "tickets" -> Tickets(); "news" -> News(); "status" -> Status(); "signins" -> SignIns(); "radio" -> RadioScreen(); else -> Empty("Nothing here", "Go back and try again.") }

@Composable private fun Notifications() { val l = rememberLoad("/api/notifications"); val ctx = LocalContext.current
    LaunchedEffect(l.data) { val top = l.data?.list("items")?.maxOfOrNull { it.l("id") ?: 0 }; if (top != null) Api.seen = maxOf(Api.seen, top); if ((l.data?.i("unread") ?: 0) > 0) try { Api.post("/api/notifications/read"); Api.get("/api/me") } catch (_: ApiError) { } }
    Feed(l) { d -> val list = d.list("items"); if (list.isEmpty()) one { Empty("Nothing yet", "Sale alerts, free games and replies all land here, even when a Discord message doesn't get through.") }
        many(list, { it.i("id") }) { n -> Panel(onClick = n.s("url")?.let { u -> { openLink(ctx, u) } }) { Row { Column(Modifier.weight(1f)) { T(n.s("title") ?: "", bold = !n.b("read"), size = 15.5.sp); n.s("body")?.let { Small(plain(it), Modifier.padding(top = 3.dp), lines = 5) } }; Small(ago(n.l("at")), Modifier.padding(start = 12.dp)) } } } } }

/** Discord's own marks (**bold**, links) mean nothing here. */
fun plain(s: String) = s.replace(Regex("\\[([^\\]]+)]\\([^)]+\\)"), "$1").replace(Regex("\\*\\*|__|`|~~"), "").replace(Regex("<t:(\\d+)(:\\w)?>")) { day(it.groupValues[1].toLong() * 1000) }.replace(Regex("<[@#&!:][^>]*>"), "").trim()

/** Links inside the site open the matching screen when the app has one. */
fun openLink(ctx: android.content.Context, url: String) {
    val p = url.removePrefix(Api.base).removePrefix("/#").removePrefix("#")
    when { p.startsWith("/wishlist") -> Nav.go(Tab.Deals, "wishlist"); p.startsWith("/keyshop") -> Nav.go(Tab.Deals, "keyshop"); p.startsWith("/free") -> Nav.go(Tab.Deals, "free"); p.startsWith("/g/") -> Nav.open(Page.Game(p.removePrefix("/g/").substringBefore('?'), "Game")); p.startsWith("/feed") -> Nav.go(Tab.Social, "feed"); p.startsWith("/codes") -> Nav.go(Tab.Deals, "codes"); p.startsWith("/bundles") -> Nav.go(Tab.Deals, "bundles"); p.startsWith("/library") -> Nav.go(Tab.Library, "games")
        p.matches(Regex("/support/\\d+")) -> Nav.open(Page.Ticket(p.removePrefix("/support/").toLong())); p.startsWith("/support") -> Nav.simple("tickets", "Support tickets"); p.startsWith("/reminders") -> Nav.simple("reminders", "Reminders"); else -> ctx.web(url) } }

@Composable private fun AlertSettings() { val l = rememberLoad("/api/me"); val cfg = rememberLoad("/api/config", fresh = false); val go = rememberCoroutineScope(); val ctx = LocalContext.current
    Feed(l) { d -> val s = d.o("settings") ?: return@Feed
        fun set(k: String, v: Any?) { go.act { Api.post("/api/settings", obj(k to v)); l.reload() } }
        @Composable fun Sw(k: String, title: String, text: String? = null) { var on by remember(s) { mutableStateOf(s.b(k)) }; Toggle(title, text, on) { on = it; set(k, it) } }
        one { Panel { Sw("paused", "Pause all alerts", "Nothing is lost. You just won't be messaged."); T("Send them by", Modifier.padding(top = 10.dp, bottom = 8.dp), bold = true); Choices(listOf("dm" to "Discord message", "channel" to "Server channel"), s.s("delivery") ?: "dm") { set("delivery", it) } } }
        one { Panel { T("Hear about", bold = true, size = 17.sp); Sw("free", "Free games"); Sw("free_dlc", "Free add-ons too"); Sw("bundles", "Bundles with wishlist games"); Sw("dlc", "New add-ons for games you own"); Sw("achv", "Achievements you're close to"); Sw("nudge", "Reminders to play your backlog"); Sw("milestones", "Playtime milestones"); Sw("refund", "Refund reminders", "Before Steam's two-hour or two-week limit runs out."); Sw("digest", "A weekly summary"); Sw("yearly", "Your year in games") } }
        one { Panel { T("Only bother me when", bold = true, size = 17.sp); T("It's at least this much off", Modifier.padding(top = 10.dp, bottom = 8.dp)); Choices(listOf(0, 25, 50, 75).map { it to if (it == 0) "Any" else "$it%" }, s.i("min_discount")) { set("min_discount", it) }; Sw("lows_only", "It's near its lowest price ever"); Sw("smart", "Smart timing", "Holds back an alert when a better sale is likely soon.") } }
        one { var a by remember(s) { mutableStateOf(s.s("quiet_start") ?: "") }; var b by remember(s) { mutableStateOf(s.s("quiet_end") ?: "") }; Panel { T("Quiet hours", bold = true, size = 17.sp); Small("Alerts wait until these are over. Times are for ${s.s("tz") ?: "your time zone"}."); Choices(listOf("" to "Off", "22:00-08:00" to "10 PM to 8 AM", "23:00-09:00" to "11 PM to 9 AM", "00:00-10:00" to "Midnight to 10 AM"), if (a.isEmpty()) "" else "$a-$b", Modifier.padding(top = 10.dp)) { v -> a = v.substringBefore('-', ""); b = v.substringAfter('-', ""); go.act("Saved.") { Api.post("/api/settings", obj("quiet_start" to a.ifEmpty { null }, "quiet_end" to b.ifEmpty { null }, "tz" to TimeZone.getDefault().id)); l.reload() } }; if (a.isNotEmpty() && "$a-$b" !in listOf("22:00-08:00", "23:00-09:00", "00:00-10:00")) Small("Now $a to $b.", Modifier.padding(top = 8.dp)) } }
        val regions = cfg.data?.list("regions").orEmpty(); if (regions.isNotEmpty()) one { Panel { T("Prices for", bold = true, size = 17.sp); Choices(regions.map { (it.s("value") ?: "") to (it.s("name") ?: "") }, s.s("region") ?: "US", Modifier.padding(top = 10.dp)) { set("region", it) }; T("Stores", Modifier.padding(top = 14.dp, bottom = 8.dp), bold = true); Choices(listOf("major" to "The big ones", "all" to "All official stores"), s.s("stores") ?: "major") { set("stores", it) } } }
        one { Second("More settings on the site", Modifier.fillMaxWidth()) { ctx.web("/#/alerts") } }
    } }

@Composable private fun Reminders() { val l = rememberLoad("/api/reminders"); val go = rememberCoroutineScope(); var text by rememberSaveable { mutableStateOf("") }; var time by rememberSaveable { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }
    Feed(l, top = { Panel { Field(text, { text = it.take(300) }, "Remind me to"); Spacer(Modifier.height(10.dp)); Field(time, { time = it.take(60) }, "When? Like: in 2h, tomorrow 6pm"); Choices(listOf("in 1h", "in 3h", "tomorrow 9am", "in 7d").map { it to it }, time, Modifier.padding(top = 10.dp)) { time = it }; Primary("Set reminder", Modifier.padding(top = 12.dp), busy, text.isNotBlank() && time.isNotBlank()) { go.act("Reminder set.", { busy = it }) { Api.post("/api/reminders/add", obj("text" to text, "when" to time)); text = ""; time = ""; l.reload() } } } }) { d ->
        val list = d.list("reminders"); if (list.isEmpty()) one { Empty("No reminders", "They arrive as a Discord message from the bot.") }
        many(list, { it.i("id") }) { r -> Panel { Row(verticalAlignment = Alignment.CenterVertically) { Column(Modifier.weight(1f)) { T(r.s("text") ?: "", bold = true); Small(dayTime(r.l("dueAt")) + (r.s("repeat")?.let { ", repeats $it" } ?: "")) }; TextButton({ go.act("Cancelled.") { Api.post("/api/reminders/cancel", obj("id" to r.i("id"))); l.reload() } }) { Text("Cancel", color = P.bad) } } } }
    } }

@Composable private fun AlertHistory() { val l = rememberLoad("/api/alerts/history"); Feed(l) { d -> val list = d.list("alerts"); val cur = d.s("currency"); if (list.isEmpty()) one { Empty("No alerts yet", "Every alert you get is kept here.") }; many(list) { a -> Panel(pad = 13.dp) { Row(verticalAlignment = Alignment.CenterVertically) { Column(Modifier.weight(1f)) { T(a.s("title") ?: "", bold = true, lines = 2); Small(listOfNotNull(a.d("price")?.let { money(it, cur) }, a.s("shop")).joinToString(" at ")) }; Small(ago(a.l("at"))) } } } } }

@Composable private fun Links() { val l = rememberLoad("/api/shortlinks"); val go = rememberCoroutineScope(); val ctx = LocalContext.current; var url by rememberSaveable { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }
    Feed(l, top = { Panel { Field(url, { url = it.trim().take(2000) }, "Paste a long link"); Primary("Shorten it", Modifier.padding(top = 12.dp), busy, url.length > 6) { go.act(null, { busy = it }) { val r = Api.post("/api/shortlinks", obj("url" to url)).o("link"); url = ""; (r?.s("short") ?: r?.s("url"))?.let { ctx.copy(it, "Copied: $it") }; l.reload() } }; l.data?.o("quota")?.let { q -> Small(if (l.data!!.b("premium")) "Your supporter pass covers this." else "${q.i("left")} of ${q.i("limit")} free links left today.", Modifier.padding(top = 10.dp)) } } }) { d ->
        many(d.list("links")) { x -> val s = x.s("short") ?: ((d.s("base") ?: "").trimEnd('/') + "/" + (x.s("code") ?: "")); Panel(onClick = { ctx.copy(s, "Copied: $s") }) { T(s.removePrefix("https://"), bold = true, color = P.accent, lines = 1); Small(x.s("target") ?: x.s("url") ?: "", lines = 2); Row(verticalAlignment = Alignment.CenterVertically) { Small(plural(x.i("clicks"), "click"), Modifier.weight(1f)); TextButton({ go.act("Deleted.") { Api.post("/api/shortlinks/delete", obj("code" to x.s("code"))); l.reload() } }) { Text("Delete", color = P.bad) } } } } } }

@Composable private fun Faq() { val l = rememberLoad("/api/public/faq"); var q by rememberSaveable { mutableStateOf("") }; var open by rememberSaveable { mutableStateOf("") }; val ctx = LocalContext.current; val go = rememberCoroutineScope()
    Feed(l, top = { Find(q, { q = it }, "Search the answers") }) { d -> val all = d.list("items"); val hit = all.filter { q.isBlank() || q.trim().split(" ").all { w -> (it.s("q") + " " + it.s("a")).contains(w, true) } }; val groups = d.optJSONArray("groups")
        val named = if (groups == null) emptyList() else (0 until groups.length()).mapNotNull { groups.optJSONArray(it) }.map { it.optString(0) to it.optString(1) }
        if (hit.isEmpty()) one { Empty("No answer for that yet", "Ask in live chat and someone will help.", "Open live chat") { Nav.simple("chat", "Live chat") } }
        for ((id, name) in named) { val g = hit.filter { it.s("group") == id }; if (g.isEmpty()) continue; one { Head(name) }; many(g) { f -> val on = open == f.s("id"); Panel(onClick = { open = if (on) "" else f.s("id") ?: "" }) { T(f.s("q") ?: "", bold = true); if (on) { T(f.s("a") ?: "", Modifier.padding(top = 8.dp)); f.optJSONArray("link")?.let { k -> TextButton({ openLink(ctx, k.optString(1)) }) { Text(k.optString(0)) } }; Row(verticalAlignment = Alignment.CenterVertically) { Small("Did that help?"); for ((t, yes) in listOf("Yes" to true, "No" to false)) TextButton({ open = ""; go.act("Thanks.") { Api.post("/api/public/faq/vote", obj("id" to f.s("id"), "yes" to yes)) } }) { Text(t) } } } } } }
    } }

@Composable private fun Bubble(mine: Boolean, who: String?, text: String, at: Long?) = Row(Modifier.fillMaxWidth(), if (mine) Arrangement.End else Arrangement.Start) { Column(Modifier.widthIn(max = 320.dp).clip(RoundedCornerShape(18.dp)).background(if (mine) P.accent.copy(alpha = .22f) else P.panel).padding(horizontal = 14.dp, vertical = 10.dp)) { if (!mine && who != null) T(who, size = 12.5.sp, bold = true, color = P.accent); androidx.compose.foundation.text.selection.SelectionContainer { T(text, size = 15.sp) }; if (at != null) Small(ago(at)) } }

@Composable private fun LiveChat() { val go = rememberCoroutineScope(); val msgs = remember { mutableStateListOf<JSONObject>() }; var st by remember { mutableStateOf<JSONObject?>(null) }; var text by rememberSaveable { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }; var tick by remember { mutableIntStateOf(0) }; var err by remember { mutableStateOf<String?>(null) }; var rated by remember { mutableIntStateOf(0) }; val list = rememberLazyListState(); val owner = LocalLifecycleOwner.current
    LaunchedEffect(tick) { owner.repeatOnLifecycle(Lifecycle.State.STARTED) { while (true) { try { val r = Api.get("/api/public/live?page=app&after=" + (msgs.lastOrNull()?.i("id") ?: 0), false); st = r; err = null; val have = msgs.map { it.i("id") }.toSet(); msgs.addAll(r.list("messages").filter { it.i("id") !in have }) } catch (e: ApiError) { err = e.message }; delay(if (msgs.isEmpty()) 8000 else 3000) } } }
    LaunchedEffect(msgs.size) { if (msgs.isNotEmpty()) list.animateScrollToItem(msgs.size) }
    val on = st?.b("on") != false
    Column(Modifier.fillMaxSize()) {
        Box(Modifier.weight(1f)) { Feed(null, list) { one("hi") { Panel { T("Hi! What can we help with?", bold = true, size = 17.sp); Small(if (!on) "Live chat is off right now. Open a ticket and we'll get back to you." else if (st?.b("online") == true) "Someone from the team is online." else "A helper answers right away, and a person joins when it's needed.") }; if (err != null) Small(err!!, color = P.warn) }
            many(msgs, { it.i("id") }) { m -> val role = m.s("role"); if (role == "system") Small(m.s("body") ?: "") else { Bubble(role == "user", m.s("name") ?: "Support", (m.s("body") ?: "") + if (m.s("pic") != null) (if (m.s("body") != null) "\n" else "") + "Sent a picture. Open the chat on the site to see it." else "", m.l("at")); if (role == "bot" && m == msgs.lastOrNull() && rated != m.i("id")) Row(verticalAlignment = Alignment.CenterVertically) { Small("Did that help?"); TextButton({ rated = m.i("id"); go.act("Good to hear.") { Api.post("/api/public/live/rate", obj("id" to m.i("id"), "yes" to true)) } }) { Text("Yes") }; TextButton({ rated = m.i("id"); go.act("Got it, someone will join.") { Api.post("/api/public/live/rate", obj("id" to m.i("id"), "yes" to false)); tick++ } }) { Text("No") } } } }
            if (st?.b("typing") == true) one("typing") { Small("Typing…") }
            if (msgs.isNotEmpty() && st?.o("chat")?.s("status") == "open") one("person") { Second("Talk to a person") { go.act("A person was asked to join.") { Api.post("/api/public/live/person"); tick++ } } } } }
        if (on) Composer(text, { text = it.take(1000) }, "Write a message", busy) { go.act(null, { busy = it }) { Api.post("/api/public/live/send", obj("body" to text, "page" to "app")); text = ""; tick++ } } else Primary("Open a ticket", Modifier.fillMaxWidth().padding(16.dp)) { Nav.simple("tickets", "Support tickets") }
    } }

@Composable private fun Tickets() { val l = rememberLoad("/api/tickets"); val go = rememberCoroutineScope(); var add by rememberSaveable { mutableStateOf(false) }; var subj by rememberSaveable { mutableStateOf("") }; var body by rememberSaveable { mutableStateOf("") }; var bug by rememberSaveable { mutableStateOf(false) }; var busy by remember { mutableStateOf(false) }
    Feed(l) { d -> val mine = d.list("mine"); val inbox = d.list("inbox")
        one { if (add) Panel { Choices(listOf(false to "I need help", true to "Something's broken"), bug) { bug = it }; Spacer(Modifier.height(10.dp)); Field(subj, { subj = it.take(100) }, "What's it about?"); Spacer(Modifier.height(10.dp)); Field(body, { body = it.take(1500) }, "Tell us more", lines = 4); Primary("Send", Modifier.padding(top = 12.dp), busy, subj.isNotBlank() && body.isNotBlank()) { go.act("Sent. You'll hear back here and on Discord.", { busy = it }) { Api.post("/api/tickets", obj("subject" to subj, "body" to body, "kind" to if (bug) "bug" else "help")); subj = ""; body = ""; add = false; l.reload() } } } else Primary("New ticket", Modifier.fillMaxWidth()) { add = true } }
        if (mine.isEmpty() && inbox.isEmpty()) one { Empty("No tickets", "Open one when something needs more than a quick chat.") }
        for ((name, list) in listOf("Yours" to mine, "Waiting for staff" to inbox)) if (list.isNotEmpty()) { one { Head(name) }; many(list) { t -> Panel(onClick = { Nav.open(Page.Ticket(t.i("id").toLong())) }) { Row(verticalAlignment = Alignment.CenterVertically) { Column(Modifier.weight(1f)) { T(t.s("subject") ?: "", bold = true, lines = 2); Small("#${t.i("id")}" + (if (name != "Yours") ", ${t.s("user_name")}" else "") + ", ${ago(t.l("updated_at"))}") }; Pill((t.s("status") ?: "").replaceFirstChar { it.uppercase() }, if (t.s("status") == "closed") P.muted else P.good) } } } }
    } }

@Composable fun TicketScreen(id: Long) { val l = rememberLoad("/api/tickets/one?id=$id"); val go = rememberCoroutineScope(); var text by rememberSaveable { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }; val me = rememberLoad("/api/me", fresh = false).data?.o("user")?.s("id"); val owner = LocalLifecycleOwner.current
    LaunchedEffect(id) { owner.repeatOnLifecycle(Lifecycle.State.STARTED) { while (true) { delay(12_000); l.reload() } } }
    Column(Modifier.fillMaxSize()) { val t = l.data?.o("ticket")
        Box(Modifier.weight(1f)) { Feed(l) { d -> one { T(t?.s("subject") ?: "", size = 18.sp, bold = true) }; many(d.list("messages")) { m -> Bubble(if (t?.s("user_id") == me) m.s("role") == "user" else m.s("role") == "staff", m.s("author_name") ?: if (m.s("role") == "staff") "Support" else t?.s("user_name"), plain(m.s("body") ?: ""), m.l("created_at") ?: m.l("at")) } } }
        if (t != null && t.s("status") != "closed") Composer(text, { text = it.take(1500) }, "Write a reply", busy) { go.act(null, { busy = it }) { Api.post("/api/tickets/reply", obj("id" to id, "body" to text)); text = ""; l.reload() } } else if (t != null) Small("This ticket is closed.", Modifier.padding(16.dp))
    } }

@Composable private fun News() { val l = rememberLoad("/api/changelog"); Feed(l) { d -> many(d.list("entries").take(40)) { e -> Panel { T(e.s("title") ?: "", bold = true, size = 16.sp); Small("${e.s("version")}, ${e.s("date")}"); e.words("items").forEach { T("•  " + plain(it), Modifier.padding(top = 7.dp)) } } } } }

@Composable private fun Status() { val l = rememberLoad("/api/status"); Feed(l) { d -> val ok = d.s("overall") == "ok" || d.s("overall") == "operational"; one { Panel { T(if (ok) "Everything is working" else "Something isn't right", size = 20.sp, bold = true, color = if (ok) P.good else P.warn); d.o("uptime")?.d("pct30")?.let { Small("Up $it% of the last 30 days.") } } }; one { Panel { d.list("components").forEach { c -> val good = c.s("state") in listOf("ok", "operational", "up"); Row(Modifier.padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) { Column(Modifier.weight(1f).padding(end = 12.dp)) { T(c.s("name") ?: "", bold = true); Small(c.s("detail") ?: c.s("desc") ?: "") }; Pill(if (good) "Working" else "Trouble", if (good) P.good else P.warn) } } } } } }

@Composable private fun SignIns() { val l = rememberLoad("/api/mydata"); val go = rememberCoroutineScope(); Feed(l) { d -> many(d.list("signins")) { s -> Panel { Row(verticalAlignment = Alignment.CenterVertically) { Icon(if (s.s("kind") == "phone") Icons.Outlined.PhoneAndroid else Icons.Outlined.Computer, null, tint = P.accent); Column(Modifier.weight(1f).padding(start = 14.dp)) { T(s.s("device") ?: "", bold = true); Small(if (s.b("current")) "This one" else "Since ${day(s.l("since"))}") }; if (!s.b("current")) TextButton({ go.act("Signed out there.") { Api.post("/api/mydata/signout", obj("id" to s.s("id"))); l.reload() } }) { Text("Sign out") } } } } } }
