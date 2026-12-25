package com.lucado.svc

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.SportsEsports
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.delay
import org.json.JSONObject

@Composable fun ChatsScreen() { val l = rememberLoad("/api/junkies/dms"); val people = rememberLoad("/api/social/people"); val owner = LocalLifecycleOwner.current
    LaunchedEffect(Unit) { owner.repeatOnLifecycle(Lifecycle.State.STARTED) { while (true) { delay(20_000); l.reload() } } }
    Feed(l) { d -> val chats = d.list("chats")
        many(chats, { it.o("with")?.s("slug") ?: it.hashCode() }) { c -> val w = c.o("with"); val n = c.i("unread"); Panel(onClick = { Nav.open(Page.Chat(w?.s("slug") ?: "", w?.s("name") ?: "")) }, pad = 12.dp) { Row(verticalAlignment = Alignment.CenterVertically) { Face(w?.s("avatar"), w?.s("name") ?: "?", 46.dp); Column(Modifier.weight(1f).padding(horizontal = 12.dp)) { T(w?.s("name") ?: "", bold = true, lines = 1); T((if (c.b("mine")) "You: " else "") + (c.s("body") ?: ""), size = 13.5.sp, color = if (n > 0) P.text else P.muted, bold = n > 0, lines = 1) }; Column(horizontalAlignment = Alignment.End) { Small(ago(c.l("at"))); if (n > 0) Badge { Text("$n") } } } } }
        val have = chats.mapNotNull { it.o("with")?.s("slug") }.toSet(); val back = people.data?.list("followers").orEmpty().mapNotNull { it.s("slug") }.toSet(); val both = people.data?.list("following").orEmpty().filter { it.s("slug") in back && it.s("slug") !in have }
        if (both.isNotEmpty()) one("new") { Mod("Start a conversation") { both.take(20).forEach { p -> Who(p) { Second("Message") { Nav.open(Page.Chat(p.s("slug") ?: "", p.s("name") ?: "")) } } } } } else if (chats.isEmpty()) one("none") { Empty("No messages yet", "You can message someone once you both follow each other.", "Find people") { Nav.go(Tab.Discover) } }
    } }

@OptIn(ExperimentalFoundationApi::class)
@Composable fun ChatScreen(slug: String) { val go = rememberCoroutineScope(); val msgs = remember(slug) { mutableStateListOf<JSONObject>() }; var info by remember(slug) { mutableStateOf<JSONObject?>(null) }; var err by remember { mutableStateOf<String?>(null) }; var text by rememberSaveable { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }; var game by remember { mutableStateOf<Pair<Int, String>?>(null) }; var find by remember { mutableStateOf(false) }; var tick by remember { mutableIntStateOf(0) }; val list = rememberLazyListState(); val owner = LocalLifecycleOwner.current; val ctx = LocalContext.current; val e = android.net.Uri.encode(slug)
    LaunchedEffect(slug, tick) { owner.repeatOnLifecycle(Lifecycle.State.STARTED) { while (true) { try { val r = Api.get("/api/junkies/dm?slug=$e&after=" + (msgs.lastOrNull()?.i("id") ?: 0), false); if (info == null) Me.refresh(); info = r; err = null; val have = msgs.map { it.i("id") }.toSet(); msgs.addAll(r.list("messages").filter { it.i("id") !in have }) } catch (x: ApiError) { err = x.message }; delay(4000) } } }
    LaunchedEffect(msgs.size) { if (msgs.isNotEmpty()) list.animateScrollToItem(msgs.size + 2) }
    Column(Modifier.fillMaxSize()) {
        Box(Modifier.weight(1f)) { Feed(null, list) { one("who") { info?.o("with")?.let { w -> Panel(pad = 10.dp) { Who(w) } }; if (err != null) { if (msgs.isEmpty()) Empty("That didn't load", err!!, "Try again") { err = null; tick++ } else Small(err!!, color = P.warn) } else if (info == null) Waiting(); if (info != null && msgs.isEmpty()) Small("Say hi.") }
            many(msgs, { it.i("id") }) { m -> val mine = m.b("mine"); var menu by remember { mutableStateOf(false) }
                Row(Modifier.fillMaxWidth(), if (mine) Arrangement.End else Arrangement.Start) { Column(Modifier.widthIn(max = 320.dp).clip(RoundedCornerShape(16.dp)).background(if (mine) P.accent.copy(alpha = .24f) else P.panel).combinedClickable(onClick = { }, onLongClick = { menu = true }).padding(horizontal = 13.dp, vertical = 9.dp), Arrangement.spacedBy(5.dp)) { if (m.i("appid") > 0) GameChip(m.i("appid"), m.s("game") ?: ""); m.s("body")?.let { Rich(it) }; Small(ago(m.l("at")))
                    DropdownMenu(menu, { menu = false }) { m.s("body")?.let { b -> DropdownMenuItem({ Text("Copy") }, { menu = false; ctx.copy(b) }) }; if (mine) DropdownMenuItem({ Text("Delete for both of you", color = P.bad) }, { menu = false; go.act { Api.post("/api/junkies/dm/delete", obj("id" to m.i("id"))); msgs.remove(m) } }) else DropdownMenuItem({ Text("Report", color = P.bad) }, { menu = false; go.act("Thanks. We'll look at it.") { Api.post("/api/junkies/dm/report", obj("id" to m.i("id"))) } }) } } } }
            val lastMine = msgs.lastOrNull { it.b("mine") }?.i("id") ?: 0; if (lastMine > 0 && (info?.i("seen") ?: 0) >= lastMine) one("seen") { Row(Modifier.fillMaxWidth(), Arrangement.End) { Small("Seen") } } } }
        if (info?.b("may") == true) { game?.let { (id, t) -> Box(Modifier.padding(horizontal = 14.dp)) { GameChip(id, t, null) { TextButton({ game = null }) { Text("Remove") } } } }
            Row(verticalAlignment = Alignment.CenterVertically) { IconButton({ find = true }, Modifier.padding(start = 6.dp)) { Icon(Icons.Outlined.SportsEsports, "Send a game", tint = P.accent) }; Box(Modifier.weight(1f)) { Composer(text, { text = it.take(1000) }, "Write a message", busy) { go.act(null, { busy = it }) { Api.post("/api/junkies/dm", obj("slug" to slug, "body" to text, "appid" to game?.first)); text = ""; game = null; tick++ } } } }
            if (game != null && text.isBlank()) Primary("Send the game", Modifier.fillMaxWidth().padding(horizontal = 14.dp).padding(bottom = 10.dp), busy) { go.act(null, { busy = it }) { Api.post("/api/junkies/dm", obj("slug" to slug, "body" to "", "appid" to game?.first)); game = null; tick++ } } }
        else if (info != null) Small("You can message each other once you both follow each other.", Modifier.padding(16.dp))
    }
    if (find) GamePick({ find = false }) { id, t -> game = id to t } }

@Composable fun AlertsScreen() { val l = rememberLoad("/api/notifications"); val ctx = LocalContext.current
    LaunchedEffect(l.data) { val top = l.data?.list("items")?.maxOfOrNull { it.l("id") ?: 0 }; if (top != null) Api.seen = maxOf(Api.seen, top); if ((l.data?.i("unread") ?: 0) > 0) try { Api.post("/api/notifications/read"); Me.refresh() } catch (_: ApiError) { } }
    Feed(l) { d -> val list = d.list("items").filter { it.s("type") == "social" }; if (list.isEmpty()) one { Empty("All quiet", "Replies, mentions, reposts and new followers show up here.") }
        many(list, { it.i("id") }) { n -> Panel(onClick = n.s("url")?.let { u -> { openLink(ctx, u) } }, pad = 13.dp) { Row { Column(Modifier.weight(1f)) { T(n.s("title") ?: "", bold = !n.b("read"), size = 15.sp); n.s("body")?.let { Small(plain(it), Modifier.padding(top = 3.dp), lines = 4) } }; Small(ago(n.l("at")), Modifier.padding(start = 12.dp)) } } } } }

@Composable fun SquadsScreen() { val l = rememberLoad("/api/junkies/squads"); Feed(l, top = { Row(Modifier.horizontalScroll(rememberScrollState()), Arrangement.spacedBy(9.dp)) { Primary("Start a squad") { Nav.open(Page.Squad(0, "")) }; Second("Tonight") { Nav.simple("tonight", "Tonight") }; Second("Cups") { Nav.simple("cups", "Cups") }; Second("Crews") { Nav.simple("crews", "Crews") } } }) { d -> val all = d.list("squads"); val (mine, rest) = all.partition { it.b("inIt") }
    if (mine.isNotEmpty()) { one("h1") { T("You're in", size = 18.sp, bold = true) }; many(mine, { "m" + it.i("id") }) { SquadCard(it) { l.reload() } } }
    if (rest.isNotEmpty()) one("h2") { T(if (mine.isEmpty()) "Looking for people" else "Room for one more", size = 18.sp, bold = true) } else if (mine.isEmpty()) one("e") { Empty("Nobody's looking right now", "Start one. Your followers see it on their timeline.") }
    many(rest, { "s" + it.i("id") }) { SquadCard(it) { l.reload() } } } }

@Composable fun CrewLine(c: JSONObject) = Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(8.dp)).clickable { Nav.open(Page.Crew(c.s("slug") ?: "", c.s("name") ?: "Crew")) }.padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) { Text(c.s("icon") ?: "🎮", Modifier.clip(RoundedCornerShape(9.dp)).background(P.panel2).padding(9.dp), fontSize = 21.sp); Column(Modifier.weight(1f).padding(start = 12.dp)) { T(c.s("name") ?: "", bold = true, lines = 1); Small(plural(c.i("members"), "member") + (c.s("game")?.let { ", mostly $it" } ?: "") + if (c.b("closed")) ", ask to join" else "", lines = 1); c.s("about")?.let { Small(it, color = P.text, lines = 2) } } }

@Composable fun CrewsScreen() { var q by rememberSaveable { mutableStateOf("") }; var asked by rememberSaveable { mutableStateOf("") }; LaunchedEffect(q) { delay(300); asked = q.trim() }; val l = rememberLoad("/api/junkies/crews" + if (asked.isEmpty()) "" else "?q=" + android.net.Uri.encode(asked)); val ctx = LocalContext.current
    Feed(l, top = { Find(q, { q = it.take(40) }, "Find a crew") }) { d -> val mine = d.list("mine"); val ids = mine.mapNotNull { it.s("slug") }.toSet(); if (mine.isNotEmpty() && asked.isEmpty()) one { Mod("Yours") { mine.forEach { CrewLine(it) } } }; val all = d.list("all").filter { asked.isNotEmpty() || it.s("slug") !in ids }; if (all.isNotEmpty()) one { Mod(if (asked.isEmpty()) "All crews" else "Found") { all.forEach { CrewLine(it) } } } else if (mine.isEmpty() || asked.isNotEmpty()) one { Empty(if (asked.isEmpty()) "No crews yet" else "No crew by that name", "Start the first one.") }; one { Second("Start a crew on the site", Modifier.fillMaxWidth()) { ctx.web("/junkies/crews") } } } }

@Composable fun CrewScreen(slug: String) { val l = rememberLoad("/api/junkies/crew?slug=" + android.net.Uri.encode(slug)); var tab by rememberSaveable { mutableStateOf("talk") }; val q = "crew=" + android.net.Uri.encode(slug); val posts = rememberPosts(q); val go = rememberCoroutineScope(); val ctx = LocalContext.current; var ask by remember { mutableStateOf(false) }
    Feed(l) { r -> val c = r.o("crew") ?: return@Feed; val role = r.s("role"); val inIt = role in listOf("owner", "mod", "member"); val name = c.s("name") ?: ""
        one("top") { if (c.i("appid") > 0) Art(c.i("appid"), name, Modifier.fillMaxWidth(), "/art/hero/${c.i("appid")}.jpg", ratio = banner(2.8f)); Row(verticalAlignment = Alignment.CenterVertically) { Text(c.s("icon") ?: "🎮", fontSize = 34.sp); Column(Modifier.weight(1f).padding(start = 12.dp)) { Text(name, color = P.text, fontFamily = Flavor.display, fontSize = 25.sp, lineHeight = 30.sp); Small(plural(c.i("members"), "member") + (c.s("game")?.let { ", mostly $it" } ?: "")) } }; c.s("about")?.let { T(it) }
            FlowRow(horizontalArrangement = Arrangement.spacedBy(9.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) { if (role == null) Primary(if (c.b("closed")) "Ask to join" else "Join") { go.act { val x = Api.post("/api/junkies/crew/join", obj("slug" to slug)); Say(if (x.s("role") == "asked") "They'll let you know." else "Welcome to $name."); l.reload() } } else if (role == "owner") Second("Change it on the site") { ctx.web("/junkies/crews/$slug") } else Second(if (role == "asked") "Asked to join" else "Leave") { ask = true }; if (inIt) Primary("Start a squad") { Nav.open(Page.Squad(c.i("appid"), c.s("game") ?: "", slug)) } } }
        val wants = r.list("asked"); if (wants.isNotEmpty()) one("asked") { Mod("Asking to join") { wants.forEach { p -> Who(p) { for ((t, a) in listOf("Let in" to "let", "No" to "remove")) TextButton({ go.act { Api.post("/api/junkies/crew/member", obj("slug" to slug, "who" to p.s("slug"), "action" to a)); l.reload() } }) { Text(t) } } } } }
        one("tabs") { Choices(listOf("talk" to "Talk", "games" to "Games you share", "people" to "People ${c.i("members")}"), tab) { tab = it } }
        when (tab) { "people" -> { one("p") { Mod("People") { r.list("people").forEach { p -> Who(p, under = mapOf("owner" to "Started it", "mod" to "Mod")[p.s("role")] ?: "Member") } } }; val wk = r.list("week"); if (wk.isNotEmpty()) one("w") { Mod("Most played this week") { wk.forEach { Who(it.o("by"), size = 34, under = "${it.s("n")} h") } } } }
            "games" -> { val g = r.list("games"); if (g.isEmpty()) one("g0") { Empty("Nothing in common yet", "Once a few members link Steam, the games you can play together land here.") } else one("g") { Mod("Multiplayer games at least two of you own") { FlowRow(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) { g.forEach { Tall(it.i("appid"), it.s("title") ?: "", "${it.i("people")} own it" + if (it.i("now") > 0) ", ${it.i("now")} playing" else "", Modifier.width(98.dp)) } } } } }
            else -> { many(r.list("squads"), { "q" + it.i("id") }) { SquadCard(it) { l.reload() } }; posts(posts, q, "Quiet in here" to if (inIt) "Press the pencil and say something." else "Join to get it going.") } }
    }
    if (ask) AlertDialog({ ask = false }, { TextButton({ ask = false; go.act { Api.post("/api/junkies/crew/join", obj("slug" to slug, "on" to false)); l.reload() } }) { Text("Leave") } }, dismissButton = { TextButton({ ask = false }) { Text("Stay") } }, title = { Text("Leave this crew?") }) }
