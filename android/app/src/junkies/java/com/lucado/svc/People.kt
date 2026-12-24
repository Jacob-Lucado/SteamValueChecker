package com.lucado.svc

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import org.json.JSONObject

@Composable fun FollowButton(slug: String, start: Boolean, back: Boolean = false) { var on by remember(slug, start) { mutableStateOf(start) }; val go = rememberCoroutineScope(); if (slug == Me.slug) return
    fun flip() = go.act { on = Api.post("/api/social/follow", obj("slug" to slug, "on" to !on)).b("following") }
    if (on) Second("Following") { flip() } else Primary(if (back) "Follow back" else "Follow") { flip() } }
@Composable fun PersonRow(p: JSONObject) = Panel(pad = 10.dp) { Who(p, under = p.s("why") ?: "@${p.s("slug") ?: ""}") { p.s("slug")?.let { FollowButton(it, p.b("following")) } } }
/** A game's tall cover with its name under it. */
@Composable fun Tall(appid: Int, title: String, sub: String? = null, modifier: Modifier = Modifier.width(118.dp)) = Column(modifier.clip(RoundedCornerShape(10.dp)).clickable { Nav.open(Page.Game(appid, title)) }) { Art(appid, title, Modifier.fillMaxWidth(), "/art/portrait/$appid.jpg", ratio = 2f / 3); T(title, Modifier.padding(top = 6.dp), 13.sp, bold = true, lines = 1); if (sub != null) Small(sub, lines = 1) }
@Composable private fun Trophy(t: JSONObject) = Column(Modifier.width(104.dp).clip(RoundedCornerShape(9.dp)).background(if ((t.d("pct") ?: 100.0) < 2) P.warn.copy(alpha = .14f) else P.panel2).clickable(t.i("appid") > 0) { Nav.open(Page.Game(t.i("appid"), t.s("game") ?: "Game")) }.padding(9.dp), horizontalAlignment = Alignment.CenterHorizontally) { AsyncImage(t.s("icon"), null, Modifier.size(52.dp).clip(RoundedCornerShape(8.dp)).background(P.panel)); T(t.s("name") ?: "", Modifier.padding(top = 6.dp), 12.5.sp, bold = true, lines = 2, align = TextAlign.Center); Small(t.d("pct")?.let { "${t.s("pct")}%" } ?: ago(t.l("at")), lines = 1) }
@Composable private fun Fact(k: String, v: String?) { if (!v.isNullOrBlank()) Row { Small(k, Modifier.width(112.dp)); T(v, Modifier.weight(1f)) } }

@Composable fun PersonScreen(slug: String, tab: Boolean) {
    val l = rememberLoad("/api/junkies/person?slug=" + android.net.Uri.encode(slug)); var view by rememberSaveable { mutableStateOf("user") }; val q = "author=${android.net.Uri.encode(slug)}&scope=$view"; val posts = rememberPosts(q); val ctx = LocalContext.current; val go = rememberCoroutineScope(); val wall = rememberLoad("/api/public/guestbook?slug=" + android.net.Uri.encode(slug)); var note by rememberSaveable { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }
    Feed(l) { r -> val by = r.o("by"); val pg = r.o("page"); val c = r.o("counts"); val lv = r.o("level"); val mine = r.b("mine"); val name = by?.s("name") ?: slug; val cols = pg?.words("colors").orEmpty().mapNotNull { try { Color(android.graphics.Color.parseColor(it)) } catch (_: IllegalArgumentException) { null } }
        one("head") { Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(P.panel)) {
            Box(Modifier.fillMaxWidth().height(116.dp).background(Brush.linearGradient(if (cols.size == 2) cols else listOf(P.accent, P.accent2)))) { val g = pg?.i("game") ?: 0; if (g > 0) AsyncImage(Api.base + "/art/hero/$g.jpg", null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop) }
            Column(Modifier.padding(horizontal = 16.dp).padding(bottom = 16.dp)) {
                Row(Modifier.offset(y = (-34).dp).fillMaxWidth(), verticalAlignment = Alignment.Bottom) { Box(Modifier.clip(CircleShape).background(P.panel).padding(4.dp)) { Face(by?.s("avatar"), name, 82.dp) }; Spacer(Modifier.weight(1f)); if (mine) Second("Edit") { Nav.simple("name", "Name and privacy") } else FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) { if (r.b("mayDm")) Second("Message") { Nav.open(Page.Chat(slug, name)) }; FollowButton(slug, r.b("following"), r.b("followsYou")) } }
                Column(Modifier.offset(y = (-22).dp), Arrangement.spacedBy(6.dp)) {
                    FlowRow(itemVerticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) { Text(name, color = P.text, fontFamily = Flavor.display, fontSize = 25.sp); lv?.let { Pill("Level ${it.i("level")}", P.accent2) }; by?.s("badge")?.let { Pill(it, P.good) }; if (pg?.b("online") == true) Pill("Online", P.good) }
                    Small("@$slug" + if (r.b("followsYou")) ", follows you" else ""); r.s("bio")?.let { T(it, size = 15.5.sp) }; pg?.o("mood")?.let { Small("Mood: ${it.s("text")} ${it.s("emoji")}") }
                    val f = r.o("followCount"); Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) { T("${count(f?.i("followers") ?: 0)} ${if (f?.i("followers") == 1) "follower" else "followers"}", Modifier.clickable { Nav.open(Page.Follows(slug, "followers")) }, bold = true); T("${count(f?.i("following") ?: 0)} following", Modifier.clickable { Nav.open(Page.Follows(slug, "following")) }, bold = true) }
                    if (lv != null) Meter((lv.i("xp") - lv.i("from")).toFloat() / maxOf(1, lv.i("next") - lv.i("from")), P.accent2)
                    if (!mine && r.i("shared") > 0) Small("You both own ${count(r.i("shared"))} of the same games", color = P.accent)
                } } } }
        r.o("now")?.let { n -> one("now") { Mod("Right now") { n.o("game")?.let { g -> val m = ((System.currentTimeMillis() - (g.l("since") ?: System.currentTimeMillis())) / 60000).toInt(); Row(Modifier.fillMaxWidth().clickable(g.i("appid") > 0) { Nav.open(Page.Game(g.i("appid"), g.s("title") ?: "")) }, verticalAlignment = Alignment.CenterVertically) { if (g.i("appid") > 0) Art(g.i("appid"), g.s("title") ?: "", Modifier.width(104.dp)) else Icon(Icons.Filled.SportsEsports, null, tint = P.accent); Column(Modifier.padding(start = 12.dp)) { T(g.s("title") ?: "", bold = true, lines = 2); Small(listOfNotNull(if (m > 4) "for ${hours(m)}" else null, g.i("fps").takeIf { it > 0 }?.let { "$it FPS" }).joinToString(", ").ifEmpty { "Playing" }) } } }
            n.o("song")?.let { s -> Row(verticalAlignment = Alignment.CenterVertically) { AsyncImage(s.s("cover"), null, Modifier.size(48.dp).clip(RoundedCornerShape(8.dp)).background(P.panel2), contentScale = ContentScale.Crop); Column(Modifier.padding(start = 12.dp)) { T(s.s("title") ?: "", bold = true, lines = 1); Small(listOfNotNull(s.s("artist"), s.s("from")).joinToString(", "), lines = 1) } } } } } }
        if (mine && tab) one("mine") { Panel(pad = 8.dp) { Item(Icons.Outlined.CollectionsBookmark, "Shelves", "Sorted from your Steam") { Nav.open(Page.Shelf(null)) }; Item(Icons.Outlined.EmojiEvents, "Trophies") { Nav.open(Page.Trophies(null)) }; Item(Icons.Outlined.StarHalf, "Rate your games") { Nav.simple("rate", "Rate your games") }; Item(Icons.Outlined.Flag, "Runs", "Pick a game and a date, Steam keeps score") { Nav.simple("runs", "Runs") }; Item(Icons.Outlined.Groups, "Crews") { Nav.simple("crews", "Crews") }; Item(Icons.Outlined.BarChart, "Your week") { Nav.simple("week", "Your week") }; Item(Icons.Outlined.StarOutline, "Your year") { Nav.simple("year", "Your year") }; Item(Icons.Outlined.BookmarkBorder, "Saved posts") { Nav.simple("saved", "Saved") }; Item(Icons.Outlined.Radio, "Radio", "Also with your screen off") { Nav.simple("radio", "Radio") }; Item(Icons.Outlined.Settings, "Settings") { Nav.simple("settings", "Settings") } } }
        else if (r.b("open")) one("go") { FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) { Second("Shelves") { Nav.open(Page.Shelf(slug)) }; Second("Trophies") { Nav.open(Page.Trophies(slug)) }; if (!mine) Second("Taste match") { ctx.web("/junkies/arcade/match/$slug") }; Second("Share") { ctx.share("${Api.base}/junkies/u/$slug") } } }
        val play = r.list("playing"); if (play.isNotEmpty()) one("play") { Mod("$name is playing") { Strip(play) { g -> Column(Modifier.width(178.dp).clickable { Nav.open(Page.Game(g.i("appid"), g.s("title") ?: "")) }, Arrangement.spacedBy(5.dp)) { Art(g.i("appid"), g.s("title") ?: "", Modifier.fillMaxWidth(), round = 8.dp); T(g.s("title") ?: "", bold = true, lines = 1); Small(g.s("why") ?: "", lines = 1); if (g.i("total") > 0) Meter(g.i("done").toFloat() / g.i("total")) } } } }
        if (pg?.s("about") != null || pg?.s("meet") != null) one("about") { Mod("$name's blurbs") { pg.s("about")?.let { T("About me", bold = true); Rich(it) }; pg.s("meet")?.let { T("Who I'd like to play with", bold = true); Rich(it) } } }
        if (c != null) one("facts") { Mod("$name's details") { Fact("Into", pg?.words("into").orEmpty().joinToString(", ")); Fact("Hours", count(c.i("hours"))); Fact("Games", count(c.i("games"))); Fact("Trophies", "${count(c.i("ach"))}, ${count(c.i("rare"))} rare"); Fact("At 100%", count(c.i("perfect"))); Fact("Beaten", count(c.i("beaten"))); Fact("Never opened", count(c.i("untouched"))); Fact("Here since", r.l("since")?.let { day(it) }); val rig = r.o("rig"); if (rig != null) { HorizontalDivider(color = P.line); Fact("Graphics", rig.s("gpu")); Fact("Processor", rig.s("cpu")); Fact("Memory", rig.i("ramGB").takeIf { it > 0 }?.let { "$it GB" }); Fact("Screen", rig.s("screen")) }; r.o("session")?.let { s -> Fact("Last session", "${s.s("title")}, ${hours(s.i("minutes"))}" + (s.i("fps").takeIf { it > 0 }?.let { " at $it FPS" } ?: "")) } } }
        else if (!r.b("open")) one("shut") { Small("They keep their games to themselves.") }
        val rare = r.list("rare"); if (rare.isNotEmpty()) one("rare") { Mod("Trophy case", more = "See all" to { Nav.open(Page.Trophies(if (mine) null else slug)) }) { Strip(rare) { Trophy(it) } } }
        val top = pg?.list("top").orEmpty(); if (top.isNotEmpty()) one("top8") { Mod("$name's Top 8") { for (row in top.chunked(4)) Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp)) { row.forEach { t -> Column(Modifier.weight(1f).clip(RoundedCornerShape(8.dp)).clickable { Flavor.person(ctx, t.s("slug") ?: "") }, horizontalAlignment = Alignment.CenterHorizontally) { Face(t.s("avatar"), t.s("name") ?: "?", 58.dp); T(t.s("name") ?: "", Modifier.padding(top = 5.dp), 12.5.sp, lines = 1, align = TextAlign.Center) } }; repeat(4 - row.size) { Spacer(Modifier.weight(1f)) } } } }
        val crews = r.list("crews"); if (crews.isNotEmpty()) one("crews") { Mod(if (crews.size == 1) "Crew" else "Crews") { crews.forEach { CrewLine(it) } } }
        wall.data?.let { w -> val notes = w.list("items"); if (w.b("open") || notes.isNotEmpty()) one("wall") { Mod("$name's wall") {
            if (w.b("open") && !mine) { Field(note, { note = it.take(280) }, "Leave $name a comment", lines = 2); if (note.isNotBlank()) Primary("Leave a comment", busy = busy) { go.act("Posted on their wall.", { busy = it }) { Api.post("/api/junkies/wall", obj("slug" to slug, "body" to note)); note = ""; wall.reload() } } }
            if (notes.isEmpty()) Small("No comments yet."); notes.take(8).forEach { n -> Who(n.o("by"), size = 32, under = ago(n.l("at"))); Rich(n.s("body") ?: ""); if (n.b("canDelete")) TextButton({ go.act("Deleted.") { Api.post("/api/guestbook/delete", obj("id" to n.i("id"))); wall.reload() } }) { Text("Delete", color = P.bad) } } } } }
        one("ptabs") { Choices(listOf("user" to "Posts", "replies" to "Replies", "media" to "Media"), view) { view = it } }
        posts(posts, q, (if (mine) "You haven't posted yet" else "Nothing here yet") to if (mine) "Press the pencil and say something." else "Their posts show up here.")
    }
}

@Composable fun FollowsScreen(slug: String, way: String) { val l = rememberLoad("/api/junkies/follows?slug=${android.net.Uri.encode(slug)}&way=$way"); Feed(l) { d -> val p = d.list("people"); if (p.isEmpty()) one { Empty("Nobody yet", if (way == "following") "They don't follow anyone yet." else "Nobody follows them yet.") }; many(p) { PersonRow(it) } } }

@Composable fun TrophyScreen(slug: String?) { val l = rememberLoad("/api/junkies/trophies" + (slug?.let { "?slug=$it" } ?: "")); Feed(l) { d -> val c = d.o("counts")
    one { Tiles(listOf<@Composable (Modifier) -> Unit>({ m -> Tile(count(c?.i("ach") ?: 0), "unlocked", m) }, { m -> Tile(count(c?.i("rare") ?: 0), "rare", m, P.warn) }, { m -> Tile(count(c?.i("perfect") ?: 0), "games at 100%", m, P.good) }, { m -> Tile(count(c?.i("beaten") ?: 0), "beaten", m) })) }
    if ((c?.i("ach") ?: 0) == 0) one { Empty("No trophies yet", "Link Steam and they appear here. Achievements need your game details set to public on Steam.") }
    val close = d.list("close"); if (close.isNotEmpty()) one { Mod("Almost there") { close.forEach { g -> Row(Modifier.clickable { Nav.open(Page.Game(g.i("appid"), g.s("title") ?: "")) }, verticalAlignment = Alignment.CenterVertically) { Art(g.i("appid"), g.s("title") ?: "", Modifier.width(92.dp)); Column(Modifier.weight(1f).padding(start = 12.dp), Arrangement.spacedBy(4.dp)) { T(g.s("title") ?: "", bold = true, lines = 1); Meter(g.i("ach_done").toFloat() / maxOf(1, g.i("ach_total"))); Small("${g.i("ach_total") - g.i("ach_done")} to go") } } } } }
    for ((t, k) in listOf("Just unlocked" to "recent", "The rare ones" to "rare")) { val x = d.list(k); if (x.isNotEmpty()) one { Mod(t) { FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) { x.take(30).forEach { Trophy(it) } } } } }
    val done = d.list("perfect"); if (done.isNotEmpty()) one { Mod("100% club") { FlowRow(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) { done.take(40).forEach { Tall(it.i("appid"), it.s("title") ?: "", "${it.i("ach_total")} of ${it.i("ach_total")}", Modifier.width(98.dp)) } } } } } }

/** Your name, what your page shows, and joining for the first time. */
@Composable fun NamePage(first: Boolean) { val me = Me.data; val go = rememberCoroutineScope(); val ctx = LocalContext.current; var slug by rememberSaveable { mutableStateOf(me?.s("slug") ?: (me?.o("by")?.s("name") ?: "").lowercase().filter { it in 'a'..'z' || it in '0'..'9' || it in "_-" }.take(24)) }; var bio by rememberSaveable { mutableStateOf(me?.s("bio") ?: "") }; var open by rememberSaveable { mutableStateOf(me?.b("open") != false) }; var auto by rememberSaveable { mutableStateOf(me?.b("auto") != false) }; var busy by remember { mutableStateOf(false) }
    Feed(null) { one { if (first) { Text("One thing left: your name", color = P.text, fontFamily = Flavor.display, fontSize = 30.sp, lineHeight = 36.sp); T("Pick a name and you can post, follow and show off.", color = P.muted) }
        Panel { Field(slug, { slug = it.lowercase().filter { c -> c in 'a'..'z' || c in '0'..'9' || c in "_-" }.take(24) }, "Name"); Small("Your page is /junkies/u/${slug.ifEmpty { "name" }}. It's the same page name you use on Steam Value Checker.", Modifier.padding(top = 6.dp)); Spacer(Modifier.height(12.dp)); Field(bio, { bio = it.take(160) }, "About you"); Spacer(Modifier.height(8.dp))
            Toggle("Show my games, playtime and trophies", "Turn it off and only you see your games.", open) { open = it }; Toggle("Post my rare trophies and finished games", null, auto) { auto = it }
            Primary(if (first) "Join" else "Save", Modifier.fillMaxWidth().padding(top = 10.dp), busy, slug.length >= 3) { go.act(if (first) "You're in." else "Saved.", { busy = it }) { Api.post("/api/junkies/join", obj("slug" to slug, "bio" to bio, "open" to open, "auto" to auto)); Me.refresh(); if (!first) Nav.back() } } }
        if (!first) Second("Decorate your page on the site", Modifier.fillMaxWidth()) { ctx.web("/junkies/edit") } else TextButton({ go.act { Api.signOut(); Me.data = null } }) { Text("Use another account") } } } }

@Composable fun SettingsScreen() { val ctx = LocalContext.current; val go = rememberCoroutineScope(); var ask by remember { mutableStateOf(false) }
    Feed(null) {
        one { Panel(pad = 8.dp) { Item(Icons.Outlined.Badge, "Name and privacy") { Nav.simple("name", "Name and privacy") }; Item(Icons.Outlined.Palette, "Decorate your page", "Skins, your song, blurbs and your Top 8", web = true) { ctx.web("/junkies/edit") }; Item(Icons.Outlined.Leaderboard, "Leaderboards", web = true) { ctx.web("/junkies/boards") }; Item(Icons.Outlined.VideogameAsset, "The arcade", "Daily puzzle, rap sheet and your top nine", web = true) { ctx.web("/junkies/arcade") }; if (Me.data?.b("admin") == true) Item(Icons.Outlined.AdminPanelSettings, "Admin", web = true) { ctx.web("/junkies/admin") } } }
        one { Panel { T("Look", bold = true); Choices(listOf("dark" to "Dark", "light" to "Light", "system" to "Same as phone"), themeChoice, Modifier.padding(top = 10.dp)) { themeChoice = it; Api.theme = it }; Spacer(Modifier.height(8.dp)); Toggle("Notifications on this phone", "Replies, messages and squads. It checks about every 15 minutes, also when the app is closed.", Alerts.on) { Alerts.turn(ctx, it) } } }
        one { Panel(pad = 8.dp) { Item(Icons.Outlined.LocalOffer, "The Steam Value Checker app", "Wishlist prices, free games and your library's worth", web = true) { ctx.web("/android") }; Item(Icons.Outlined.PrivacyTip, "My data", web = true) { ctx.web("/#/mydata") }; Item(Icons.AutoMirrored.Outlined.Logout, "Sign out") { ask = true } } }
        one { Small("Game Junkies ${BuildConfig.VERSION_NAME}, by Jacob Lucado. Not made by or connected to Valve.") }
    }
    if (ask) AlertDialog({ ask = false }, { TextButton({ ask = false; Alerts.stop(ctx); Nav.reset(); go.act { Radio.stop(); Api.signOut(); Me.data = null } }) { Text("Sign out") } }, dismissButton = { TextButton({ ask = false }) { Text("Stay") } }, title = { Text("Sign out of the app?") }, text = { Text("Your page and posts stay as they are.") }) }
