package com.lucado.svc

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Reply
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withLink
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.ByteArrayOutputStream

// ---------- words ----------
private val marks = Regex("(https://[^\\s<>\"]+)|(?<![\\w@&])([@#])([\\p{L}\\p{N}_-]{2,30})")
/** Post text with @people, #tags and links you can press. */
@Composable fun Rich(text: String, modifier: Modifier = Modifier, size: TextUnit = 15.sp) {
    val ctx = LocalContext.current; val c = P.accent
    val s = remember(text, c) { buildAnnotatedString { var at = 0; val look = TextLinkStyles(SpanStyle(color = c, fontWeight = FontWeight.Medium))
        for (m in marks.findAll(text)) { append(text.substring(at, m.range.first)); val name = m.groupValues[3]
            withLink(LinkAnnotation.Clickable("l", look) { if (m.groupValues[1].isNotEmpty()) openLink(ctx, m.groupValues[1]) else if (m.groupValues[2] == "@") Nav.open(Page.Person(name.lowercase())) else Nav.open(Page.Tag(name.lowercase())) }) { append(m.value) }; at = m.range.last + 1 }
        append(text.substring(at)) } }
    Text(s, modifier, color = P.text, fontSize = size, lineHeight = size * 1.45f)
}
val scoreNames = mapOf(5 to "Hooked", 4 to "One more round", 3 to "Solid", 2 to "Meh", 1 to "Refund")
@Composable fun scoreColor(n: Int) = when (n) { 5 -> P.good; 4 -> P.accent; 3 -> P.accent2; 2 -> P.warn; else -> P.bad }

/** A person's face, name and level on one line. */
@Composable fun Who(by: JSONObject?, modifier: Modifier = Modifier, size: Int = 40, under: String? = null, end: (@Composable () -> Unit)? = null) { val ctx = LocalContext.current
    Row(modifier.fillMaxWidth().clip(RoundedCornerShape(8.dp)).clickable(by?.s("slug") != null) { Flavor.person(ctx, by?.s("slug") ?: "") }, verticalAlignment = Alignment.CenterVertically) { Face(by?.s("avatar"), by?.s("name") ?: "?", size.dp)
        Column(Modifier.weight(1f).padding(start = 10.dp)) { Row(verticalAlignment = Alignment.CenterVertically) { T(by?.s("name") ?: "", Modifier.weight(1f, false), bold = true, lines = 1); if (by?.b("supporter") == true) T("♥", Modifier.padding(start = 5.dp).semantics { contentDescription = "Supporter" }, 13.sp, Color(0xFFFF6FA3)); val lv = by?.i("level") ?: 0; if (lv > 0) Pill("$lv", P.accent2, Modifier.padding(start = 6.dp)); by?.s("badge")?.let { Pill(it, P.good, Modifier.padding(start = 6.dp)) } }; Small(under ?: ("@" + (by?.s("slug") ?: "")), lines = 1) }
        end?.invoke() } }

/** A box with a colored header, the way the site groups things. */
@Composable fun Mod(title: String, modifier: Modifier = Modifier, more: Pair<String, () -> Unit>? = null, pad: Int = 14, content: @Composable ColumnScope.() -> Unit) = Column(modifier.fillMaxWidth().clip(RoundedCornerShape(Flavor.corner)).background(P.panel).border(1.dp, P.line, RoundedCornerShape(Flavor.corner))) {
    Row(Modifier.fillMaxWidth().background(androidx.compose.ui.graphics.Brush.horizontalGradient(listOf(P.accent.copy(alpha = .38f), P.accent2.copy(alpha = .34f)))).padding(horizontal = 14.dp).heightIn(min = 42.dp), verticalAlignment = Alignment.CenterVertically) { Text(title, Modifier.weight(1f).padding(vertical = 8.dp), color = P.text, fontFamily = Flavor.display, fontSize = 16.sp); if (more != null) TextButton(more.second) { Text(more.first) } }
    Column(Modifier.padding(pad.dp), Arrangement.spacedBy(10.dp), content = content)
}

// ---------- a list of posts that goes on ----------
class Paged(val l: Loader) { val more = mutableStateListOf<JSONObject>(); var next by mutableStateOf<Long?>(null); var end by mutableStateOf(false); val gone = mutableStateListOf<Int>(); var busy by mutableStateOf(false) }
@Composable fun rememberPosts(query: String): Paged {
    val l = rememberLoad("/api/junkies/timeline?$query"); val p = remember(query) { Paged(l) }; val first = rememberSaveable { mutableIntStateOf(Me.posted) }
    LaunchedEffect(l.data) { p.more.clear(); p.next = l.data?.l("next"); p.end = l.data?.b("more") != true }
    LaunchedEffect(Me.posted) { if (Me.posted != first.intValue) { first.intValue = Me.posted; l.reload() } }
    return p
}
fun LazyListScope.posts(p: Paged, query: String, none: Pair<String, String>) {
    val d = p.l.data
    if (d == null) { if (p.l.error != null) one("perr") { Empty("That didn't load", p.l.error!!, "Try again") { p.l.reload() } } else one("pload") { Small("Loading…") }; return }
    val top = listOfNotNull(d.o("pinned")?.let { it to "Pinned" }, d.o("featured")?.let { it to "Featured" }).filter { it.first.i("id") !in p.gone }; val ids = top.map { it.first.i("id") }.toMutableSet()
    val list = (d.list("items") + p.more).filter { it.i("id") !in p.gone && ids.add(it.i("id")) }
    if (list.isEmpty() && top.isEmpty()) one("none") { Empty(none.first, none.second) }
    many(top, { "t" + it.first.i("id") }) { (it, why) -> PostCard(it, why) { p.gone.add(it.i("id")) } }
    many(list, { it.i("id") }) { PostCard(it) { p.gone.add(it.i("id")) } }
    if (!p.end && list.isNotEmpty()) one("next") { LaunchedEffect(p.next) { if (p.busy) return@LaunchedEffect; p.busy = true; try { val r = Api.get("/api/junkies/timeline?$query&before=${p.next}", false); p.more.addAll(r.list("items")); p.next = r.l("next"); p.end = !r.b("more") } catch (_: ApiError) { p.end = true } finally { p.busy = false } }; Box(Modifier.fillMaxWidth().padding(10.dp), Alignment.Center) { CircularProgressIndicator(Modifier.size(24.dp), P.accent, 2.dp) } }
}

// ---------- a post ----------
@OptIn(ExperimentalFoundationApi::class)
@Composable private fun Act(icon: ImageVector, label: String, n: Int, on: Boolean, color: Color, emoji: String? = null, hold: (() -> Unit)? = null, click: () -> Unit) = Row(Modifier.clip(RoundedCornerShape(10.dp)).combinedClickable(onClick = click, onLongClick = hold).heightIn(min = 40.dp).padding(horizontal = 8.dp).semantics { contentDescription = if (n > 0) "$label, $n" else label }, verticalAlignment = Alignment.CenterVertically) {
    if (emoji != null) Text(emoji, fontSize = 16.sp) else Icon(icon, null, Modifier.size(20.dp), if (on) color else P.muted); if (n > 0) Text(if (n > 999) "${n / 1000}K" else "$n", Modifier.padding(start = 5.dp), color = if (on) color else P.muted, fontSize = 13.sp)
}

@Composable fun GameChip(appid: Int, title: String, onClick: (() -> Unit)? = { Nav.open(Page.Game(appid, title)) }, end: (@Composable () -> Unit)? = null) = Row(Modifier.clip(RoundedCornerShape(8.dp)).background(P.panel2).let { if (onClick != null) it.clickable(onClick = onClick) else it }.padding(end = 10.dp), verticalAlignment = Alignment.CenterVertically) { Art(appid, title, Modifier.width(66.dp), round = 0.dp); T(title, Modifier.weight(1f, false).padding(start = 9.dp), 13.5.sp, bold = true, lines = 1); end?.invoke() }

@Composable private fun Happened(p: JSONObject) { val d = p.o("data"); val g = p.s("game") ?: "a game"; val id = p.i("appid")
    when (p.s("kind")) {
        "gjsquad" -> { p.s("body")?.let { Rich(it) }; val q = p.o("squad"); if (q != null) SquadCard(q) { } else Small("This squad is over.") }
        "gjcup" -> { p.s("body")?.let { Rich(it) }; p.o("cup")?.let { CupCard(it) } ?: Small("This cup is gone.") }
        "gjcupwon" -> { T("🏆  Won ${d?.s("name") ?: "a cup"}", size = 17.sp, bold = true); p.o("cup")?.let { CupCard(it) } }
        "gjsession" -> { p.s("body")?.let { Rich(it) }; SessionCard(p) }
        "gjmusic" -> { p.s("body")?.let { Rich(it) }; MusicCard(p) }
        "gjreview" -> { Row(verticalAlignment = Alignment.CenterVertically) { GameChip(id, g) }; Pill(scoreNames[d?.i("score") ?: 0] ?: "", scoreColor(d?.i("score") ?: 0)); p.s("body")?.let { Rich(it) } }
        else -> { val (line, sub) = when (p.s("kind")) { "finished" -> "Finished $g" to "Straight from their Steam"; "rare" -> "Unlocked ${d?.s("name") ?: "a rare trophy"}" to "$g. Only ${d?.s("pct")}% of players have this"; "trophy" -> "Earned the ${d?.s("name") ?: ""} trophy" to "${d?.s("tier") ?: ""} tier"; "gjrun" -> "Started a run: $g" to (mapOf("beat" to "Beat it", "perfect" to "Every achievement", "ten" to "10 more hours")[d?.s("goal")] ?: "") + " by ${day(d?.l("due"))}"; "gjrunwon" -> "Completed a run: $g" to "${d?.s("hours") ?: "0"} hours, ${d?.i("ach") ?: 0} new achievements"; else -> "Did something" to "" }
            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(P.panel2).clickable(id > 0) { Nav.open(Page.Game(id, g)) }.padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
                val icon = d?.s("icon"); if (p.s("kind") == "rare" && icon != null && icon.startsWith("https://")) coil3.compose.AsyncImage(icon, null, Modifier.size(52.dp).clip(RoundedCornerShape(8.dp))) else if (p.s("kind") == "trophy") Text(icon ?: "🏆", fontSize = 34.sp) else if (id > 0) Art(id, g, Modifier.width(92.dp), round = 8.dp)
                Column(Modifier.weight(1f).padding(start = 12.dp)) { T(line, bold = true); if (sub.isNotBlank()) Small(sub) } } }
    }
}

@Composable private fun Poll(p: JSONObject) { var poll by remember(p) { mutableStateOf(p.o("poll")!!) }; val go = rememberCoroutineScope(); val opts = poll.list("options"); val shown = opts.any { !it.isNull("n") }; val total = poll.i("total"); val mine = poll.l("mine")?.toInt()
    Column(verticalArrangement = Arrangement.spacedBy(7.dp)) { opts.forEachIndexed { i, o -> val part = if (total > 0) o.i("n").toFloat() / total else 0f
        Box(Modifier.fillMaxWidth().height(IntrinsicSize.Min).heightIn(min = 42.dp).clip(RoundedCornerShape(9.dp)).background(P.panel2).border(1.dp, if (mine == i) P.accent else P.line, RoundedCornerShape(9.dp)).let { if (shown) it else it.clickable { go.act { poll = Api.post("/api/junkies/vote", obj("id" to p.i("id"), "pick" to i)).o("poll") ?: poll } } }) {
            if (shown) Box(Modifier.fillMaxWidth(part).fillMaxHeight().background(P.accent.copy(alpha = .28f))); Row(Modifier.fillMaxWidth().align(Alignment.CenterStart).padding(horizontal = 12.dp, vertical = 9.dp)) { T(o.s("text") ?: "", Modifier.weight(1f)); if (shown) T("${Math.round(part * 100)}%", bold = true) } } }
        Small("${plural(total, "vote")}, " + if (poll.b("over")) "final" else "${maxOf(1, ((poll.l("ends") ?: 0) - System.currentTimeMillis()) / 3600_000)} h left") }
}

@Composable private fun Quoted(q: JSONObject) = Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).border(1.dp, P.line, RoundedCornerShape(10.dp)).clickable { Nav.open(Page.Post(q.i("id").toLong())) }.padding(11.dp), Arrangement.spacedBy(6.dp)) { Row(verticalAlignment = Alignment.CenterVertically) { Face(q.o("by")?.s("avatar"), q.o("by")?.s("name") ?: "?", 22.dp); T(q.o("by")?.s("name") ?: "", Modifier.padding(start = 7.dp).weight(1f, false), 13.5.sp, bold = true, lines = 1); Small(ago(q.l("at")), Modifier.padding(start = 7.dp)) }; T(q.s("body") ?: q.s("game") ?: "", lines = 5); if (q.i("image") > 0) Photo("/fimg/${q.i("image")}") }

@Composable fun PostCard(p: JSONObject, why: String? = null, big: Boolean = false, gone: () -> Unit) {
    val go = rememberCoroutineScope(); val ctx = LocalContext.current; val id = p.i("id"); val by = p.o("by"); var menu by remember { mutableStateOf(false) }; var pick by remember { mutableStateOf(false) }; var ask by remember { mutableStateOf<String?>(null) }
    var mine by remember(p) { mutableStateOf(p.s("mine")) }; var reacts by remember(p) { mutableStateOf(p.o("reactions")) }; var saved by remember(p) { mutableStateOf(p.b("saved")) }; var rep by remember(p) { mutableStateOf(p.b("reposted")) }; var reps by remember(p) { mutableIntStateOf(p.i("reposts")) }
    val likes = reacts?.keys()?.asSequence()?.sumOf { reacts!!.i(it) } ?: 0
    fun like(e: String?) { pick = false; go.act { val r = Api.post("/api/junkies/like", if (e == null) obj("id" to id) else obj("id" to id, "emoji" to e)); mine = r.s("mine"); reacts = r.o("reactions"); p.put("mine", mine ?: JSONObject.NULL); p.put("reactions", reacts) } }
    Panel(onClick = if (big) null else ({ Nav.open(Page.Post((p.l("parentId") ?: p.l("id"))!!)) }), pad = 14.dp) {
        val via = p.o("via"); val crew = p.o("crew"); val line = why ?: crew?.let { "${it.s("icon")} ${it.s("name")}" } ?: via?.let { if (it.b("me")) "You reposted" else "${it.s("name")} reposted" }
        if (line != null) Small(line, Modifier.padding(bottom = 8.dp).clickable(why == null && crew != null) { Nav.open(Page.Crew(crew!!.s("slug")!!, crew.s("name") ?: "Crew")) }, P.accent)
        Row(verticalAlignment = Alignment.CenterVertically) { Who(by, Modifier.weight(1f), under = "@${by?.s("slug") ?: ""}, ${ago(p.l("at"))}")
            Box { IconButton({ menu = true }) { Icon(Icons.Outlined.MoreHoriz, "More", tint = P.muted) }; DropdownMenu(menu, { menu = false }) { @Composable fun M(t: String, bad: Boolean = false, f: () -> Unit) = DropdownMenuItem({ Text(t, color = if (bad) P.bad else P.text) }, { menu = false; f() })
                M("Share") { ctx.share("${Api.base}/junkies/post/$id") }; M(if (saved) "Remove from saved" else "Save") { go.act(if (saved) "Removed from saved." else "Saved.") { saved = Api.post("/api/junkies/save", obj("id" to id)).b("on") } }
                if (p.b("own")) { M("Pin to your page") { go.act("Pinned to your page.") { Api.post("/api/junkies/pin", obj("id" to id)) } }; M("Delete", true) { ask = "delete" } } else { M("Report") { ask = "report" }; if (by?.s("slug") != null) M("Block @${by.s("slug")}", true) { ask = "block" } } } } }
        Column(Modifier.padding(top = 10.dp), Arrangement.spacedBy(10.dp)) {
            if (p.s("kind") == "post") { if (p.i("appid") > 0) GameChip(p.i("appid"), p.s("game") ?: ""); p.s("body")?.let { Rich(it, size = if (big) 17.sp else 15.sp) } } else Happened(p)
            if (p.o("poll") != null) Poll(p)
            if (p.i("image") > 0) Photo("/fimg/${p.i("image")}", Modifier.clickable { ctx.web("/fimg/${p.i("image")}") })
            p.o("data")?.s("yt")?.let { yt -> Box(Modifier.fillMaxWidth().aspectRatio(16f / 9).clip(RoundedCornerShape(10.dp)).clickable { ctx.web("https://www.youtube.com/watch?v=$yt") }, Alignment.Center) { coil3.compose.AsyncImage("https://i.ytimg.com/vi/$yt/hqdefault.jpg", null, Modifier.fillMaxSize(), contentScale = androidx.compose.ui.layout.ContentScale.Crop); Icon(Icons.Filled.PlayCircle, "Play the clip", Modifier.size(58.dp).background(Color.Black.copy(alpha = .4f), CircleShape), Color.White) } }
            if (p.o("data")?.isNull("quote") == false) p.o("quote")?.let { Quoted(it) } ?: Small("The quoted post is gone.")
            if (p.b("hidden")) Small("Hidden while we look at a report.", color = P.warn)
        }
        if (pick) FlowRow(Modifier.padding(top = 8.dp)) { Me.data?.words("reactions").orEmpty().forEach { e -> Text(e, Modifier.clip(CircleShape).clickable { like(e) }.padding(8.dp), fontSize = 24.sp) } }
        Row(Modifier.fillMaxWidth().padding(top = 4.dp), Arrangement.SpaceBetween) {
            Act(Icons.AutoMirrored.Outlined.Reply, "Reply", p.i("replies"), false, P.accent) { if (big) Nav.open(Page.Write(parent = id.toLong())) else Nav.open(Page.Write(parent = p.l("parentId") ?: id.toLong())) }
            var rm by remember { mutableStateOf(false) }; Box { Act(Icons.Filled.Repeat, "Repost", reps, rep, P.good) { rm = true }; DropdownMenu(rm, { rm = false }) { DropdownMenuItem({ Text(if (rep) "Undo repost" else "Repost") }, { rm = false; go.act { val on = Api.post("/api/junkies/repost", obj("id" to id)).b("on"); reps += if (on) 1 else -1; rep = on } }); DropdownMenuItem({ Text("Quote") }, { rm = false; Nav.open(Page.Write(quote = id.toLong(), said = "")) }) } }
            Act(if (mine != null) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder, "Like. Hold for more", likes, mine != null, Color(0xFFFF6FA3), mine?.takeIf { it != "❤️" }, { pick = !pick }) { like(null) }
            Act(if (saved) Icons.Filled.Bookmark else Icons.Outlined.BookmarkBorder, "Save", 0, saved, P.warn) { go.act { saved = Api.post("/api/junkies/save", obj("id" to id)).b("on"); Say(if (saved) "Saved." else "Removed from saved.") } }
        }
    }
    ask?.let { a -> val slug = by?.s("slug"); AlertDialog({ ask = null }, { TextButton({ ask = null; when (a) { "delete" -> go.act("Deleted.") { if (p.s("kind") == "gjreview") Api.post("/api/junkies/rate", obj("appid" to p.i("appid"), "score" to null)) else Api.post("/api/social/delete", obj("id" to id)); gone() }; "report" -> go.act("Thanks. We'll look at it.") { Api.post("/api/social/report", obj("id" to id, "reason" to "")) }; else -> go.act("Blocked.") { Api.post("/api/social/block", obj("slug" to slug)); gone() } } }) { Text(when (a) { "delete" -> "Delete"; "report" -> "Report"; else -> "Block" }, color = P.bad) } }, dismissButton = { TextButton({ ask = null }) { Text("Cancel") } }, title = { Text(when (a) { "delete" -> "Delete this for good?"; "report" -> "Report this post?"; else -> "Block @$slug?" }) }, text = { Text(when (a) { "delete" -> "It's gone for everyone, with its replies."; "report" -> "It goes to the admins to look at."; else -> "You won't see each other's posts." }) }) }
}

@Composable fun HomeScreen() {
    var tab by rememberSaveable { mutableStateOf("all") }; val q = "scope=$tab"; val p = rememberPosts(q); val side = rememberLoad("/api/junkies/now"); val newest = rememberLoad("/junkies/app/latest"); val ctx = LocalContext.current
    Feed(p.l, top = {
        // the app comes from the site and not a store, so it says so itself when there's a new one
        newest.data?.takeIf { it.i("code") > BuildConfig.VERSION_CODE }?.let { v -> Mod("Version ${v.s("version")} is out") { v.words("notes").take(3).forEach { Small("•  $it") }; Primary("Get the update") { ctx.web("/junkies/app/download") }; Small("It installs over this one. You stay signed in.") } }
        Me.data?.s("notice")?.let { Panel { T(it, color = P.warn) } }
        if (Me.data != null && Me.data?.o("steam") == null) Panel { T("Link Steam and everything here fills itself in: shelves, trophies, what you're playing."); Primary("Link Steam", Modifier.padding(top = 10.dp)) { ctx.web("/auth/steam?next=junkies") } }
        if (tab == "all") YearBanner()
        Choices(listOf("all" to "For you", "following" to "Following", "trophies" to "Trophies", "hot" to "Hot"), tab) { tab = it }
    }) {
        val now = side.data?.list("people").orEmpty(); if (tab == "all" && now.isNotEmpty()) one("now") { Mod("Right now", pad = 10) { Strip(now) { NowCard(it) } } }
        posts(p, q, when (tab) { "following" -> "Follow someone" to "Posts, reposts and trophies from people you follow land here. Discover has people like you."; "trophies" -> "No trophies yet" to "Rare unlocks and finished games show up here on their own."; else -> "Quiet in here" to "Say something and get it going." })
    }
}
@Composable fun NowCard(p: JSONObject) { val ctx = LocalContext.current; val by = p.o("by"); val g = p.o("game"); val s = p.o("song")
    Column(Modifier.width(168.dp).clip(RoundedCornerShape(9.dp)).background(P.panel2).clickable { Flavor.person(ctx, by?.s("slug") ?: "") }) { Box(Modifier.fillMaxWidth().aspectRatio(460f / 215)) { if ((g?.i("appid") ?: 0) > 0) Art(g!!.i("appid"), g.s("title") ?: "", Modifier.fillMaxSize(), round = 0.dp) else Box(Modifier.fillMaxSize().background(P.brand), Alignment.Center) { val c = s?.s("cover"); if (g == null && c != null) coil3.compose.AsyncImage(c, null, Modifier.fillMaxSize(), contentScale = androidx.compose.ui.layout.ContentScale.Crop) else Icon(if (g != null) Icons.Filled.SportsEsports else Icons.Filled.MusicNote, null, tint = Color.White) }; Box(Modifier.align(Alignment.BottomStart).padding(7.dp)) { Face(by?.s("avatar"), by?.s("name") ?: "?", 30.dp) } }
        Column(Modifier.padding(9.dp)) { T(by?.s("name") ?: "", bold = true, lines = 1); Small(g?.s("title") ?: s?.let { "♪ " + (it.s("title") ?: "") } ?: "", lines = 1) } } }

@Composable fun PostScreen(id: Long) { val l = rememberLoad("/api/junkies/post?id=$id"); val go = rememberCoroutineScope(); var text by rememberSaveable { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }; val gone = remember { mutableStateListOf<Int>() }
    LaunchedEffect(Me.posted) { if (Me.posted > 0) l.reload() }
    Column(Modifier.fillMaxSize()) {
        Box(Modifier.weight(1f)) { Feed(l) { d -> val it = d.o("item") ?: return@Feed; one { PostCard(it, big = true) { Nav.back() } }; val r = d.list("replies").filter { it.i("id") !in gone }; if (r.isNotEmpty()) one { Small(plural(r.size, "reply", "replies")) }; many(r, { it.i("id") }) { x -> PostCard(x) { gone.add(x.i("id")) } } } }
        l.data?.o("item")?.let { top -> Composer(text, { text = it.take(280) }, "Post your reply", busy) { go.act("Reply sent.", { busy = it }) { Api.post("/api/junkies/post", obj("body" to text, "parent" to top.i("id"))); text = ""; l.reload() } } }
    } }
@Composable fun TagScreen(tag: String) { val q = "tag=" + Uri.encode(tag); val p = rememberPosts(q); Feed(p.l) { posts(p, q, "Nobody's used this tag yet" to "Be the first.") } }
@Composable fun SavedScreen() { val p = rememberPosts("scope=saved"); Feed(p.l) { posts(p, "scope=saved", "Nothing saved" to "Press the bookmark on a post to keep it here. Only you see these.") } }

// ---------- writing one ----------
/** Makes a picture small enough to send, the right way up. */
private suspend fun shrink(c: Context, u: Uri): Pair<Bitmap, String> = withContext(Dispatchers.IO) {
    val raw = try { if (Build.VERSION.SDK_INT >= 28) ImageDecoder.decodeBitmap(ImageDecoder.createSource(c.contentResolver, u)) { d, i, _ -> val k = maxOf(i.size.width, i.size.height) / 1600f; if (k > 1) d.setTargetSize((i.size.width / k).toInt(), (i.size.height / k).toInt()); d.allocator = ImageDecoder.ALLOCATOR_SOFTWARE }
        else c.contentResolver.openInputStream(u)!!.use { BitmapFactory.decodeStream(it) }!!.let { b -> val k = maxOf(b.width, b.height) / 1600f; if (k > 1) Bitmap.createScaledBitmap(b, (b.width / k).toInt(), (b.height / k).toInt(), true) else b } } catch (_: Exception) { throw ApiError(0, "That picture didn't open.") }
    val flat = Bitmap.createBitmap(raw.width, raw.height, Bitmap.Config.ARGB_8888); Canvas(flat).apply { drawColor(0xFF0F1724.toInt()); drawBitmap(raw, 0f, 0f, null) }
    var q = 88; var out: ByteArray; do { out = ByteArrayOutputStream().also { flat.compress(Bitmap.CompressFormat.JPEG, q, it) }.toByteArray(); q -= 12 } while (out.size > 800_000 && q > 30)
    flat to "data:image/jpeg;base64," + Base64.encodeToString(out, Base64.NO_WRAP)
}
/** Search for a game and pick it. Shows what they're playing first. */
@Composable fun GamePick(close: () -> Unit, own: Boolean = false, pick: (Int, String) -> Unit) { var q by remember { mutableStateOf("") }; var hits by remember { mutableStateOf<List<JSONObject>>(emptyList()) }; val shelf = rememberLoad("/api/junkies/shelf", fresh = false)
    LaunchedEffect(q) { if (q.trim().length < 2) { hits = emptyList(); return@LaunchedEffect }; delay(300); hits = try { Api.get("/api/junkies/search?games=1&q=" + Uri.encode(q.trim()), false).list("games").filter { !own || it.b("own") } } catch (_: ApiError) { emptyList() } }
    val list = if (q.trim().length >= 2) hits else shelf.data?.o("shelves")?.let { s -> (s.o("playing")?.list("games").orEmpty() + s.o("paused")?.list("games").orEmpty()).take(8) }.orEmpty()
    AlertDialog(close, { TextButton(close) { Text("Close") } }, title = { Text("Pick a game") }, text = { Column(Modifier.heightIn(max = 420.dp).verticalScroll(rememberScrollState()), Arrangement.spacedBy(8.dp)) { Find(q, { q = it.take(60) }, "Search for a game"); list.forEach { g -> Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(8.dp)).clickable { pick(g.i("appid"), g.s("title") ?: ""); close() }.padding(4.dp), verticalAlignment = Alignment.CenterVertically) { Art(g.i("appid"), g.s("title") ?: "", Modifier.width(84.dp), round = 7.dp); T(g.s("title") ?: "", Modifier.padding(start = 11.dp), bold = true, lines = 2) } } } })
}

@Composable fun WriteScreen(w: Page.Write) {
    val ctx = LocalContext.current; val go = rememberCoroutineScope(); val can = Me.data?.o("can"); var text by rememberSaveable { mutableStateOf(w.said) }; var appid by rememberSaveable { mutableIntStateOf(w.appid) }; var game by rememberSaveable { mutableStateOf(w.game) }; var pic by remember { mutableStateOf<Pair<Bitmap, String>?>(null) }; var clip by rememberSaveable { mutableStateOf("") }; var clipOn by rememberSaveable { mutableStateOf(false) }; val poll = remember { mutableStateListOf<String>() }; var busy by remember { mutableStateOf(false) }; var find by remember { mutableStateOf(false) }
    val quoted = rememberLoad(if (w.quote > 0) "/api/junkies/post?id=${w.quote}" else null); val shelf = rememberLoad(if (w.parent == 0L) "/api/junkies/shelf" else null, fresh = false); val focus = remember { FocusRequester() }
    val chooser = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { u -> if (u != null) go.act(null, { busy = it }) { pic = shrink(ctx, u) } }
    LaunchedEffect(Unit) { delay(250); try { focus.requestFocus() } catch (_: IllegalStateException) { } }
    val n = text.codePointCount(0, text.length); val ready = n <= 280 && (text.isNotBlank() || pic != null || clip.isNotBlank() || w.quote > 0)
    Column(Modifier.fillMaxSize()) {
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(16.dp).widthIn(max = 720.dp).align(Alignment.CenterHorizontally), Arrangement.spacedBy(12.dp)) {
            Row { Face(Me.data?.o("by")?.s("avatar"), Me.data?.o("by")?.s("name") ?: "?", 42.dp)
                TextField(text, { text = it.take(400) }, Modifier.weight(1f).focusRequester(focus), placeholder = { Text(if (w.parent > 0) "Post your reply" else if (w.quote > 0) "Add your take" else if (w.crew != null) "Talk to your crew" else "What are you playing?", color = P.muted, fontSize = 18.sp) }, textStyle = androidx.compose.ui.text.TextStyle(fontSize = 18.sp, lineHeight = 25.sp), minLines = 3, colors = TextFieldDefaults.colors(unfocusedContainerColor = Color.Transparent, focusedContainerColor = Color.Transparent, unfocusedIndicatorColor = Color.Transparent, focusedIndicatorColor = Color.Transparent)) }
            quoted.data?.o("item")?.let { Quoted(it) }
            if (appid > 0) GameChip(appid, game, null) { IconButton({ appid = 0; game = "" }) { Icon(Icons.Filled.Close, "Remove the game", tint = P.muted) } }
            else if (w.parent == 0L) { val now = shelf.data?.o("shelves")?.o("playing")?.list("games").orEmpty().take(3); if (now.isNotEmpty()) { Small("You're playing"); now.forEach { g -> GameChip(g.i("appid"), g.s("title") ?: "", { appid = g.i("appid"); game = g.s("title") ?: "" }) } } }
            pic?.let { (b, _) -> Box { Image(b.asImageBitmap(), "Your picture", Modifier.fillMaxWidth().heightIn(max = 320.dp).clip(RoundedCornerShape(12.dp)).background(P.panel2)); IconButton({ pic = null }, Modifier.align(Alignment.TopEnd).padding(6.dp).background(Color.Black.copy(alpha = .55f), CircleShape)) { Icon(Icons.Filled.Close, "Remove the picture", tint = Color.White) } } }
            if (clipOn) Field(clip, { clip = it.trim().take(200) }, "YouTube address")
            if (poll.isNotEmpty()) Panel { Row(verticalAlignment = Alignment.CenterVertically) { T("Poll", Modifier.weight(1f), bold = true); TextButton({ poll.clear() }) { Text("Remove") } }; poll.forEachIndexed { i, a -> Field(a, { poll[i] = it.take(30) }, "Answer ${i + 1}", Modifier.padding(top = 8.dp)) }; Row(verticalAlignment = Alignment.CenterVertically) { if (poll.size < 4) TextButton({ poll.add("") }) { Text("Add an answer") }; Small("Open for a day") } }
        }
        Row(Modifier.fillMaxWidth().background(P.panel).padding(horizontal = 8.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            @Composable fun Tool(i: ImageVector, t: String, f: () -> Unit) = IconButton(f) { Icon(i, t, tint = P.accent) }
            Row(Modifier.weight(1f)) { if (w.parent == 0L) { Tool(Icons.Outlined.SportsEsports, "Tag a game") { find = true }; if (can?.b("images") != false) Tool(Icons.Outlined.Image, "Add a picture") { chooser.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }; if (can?.b("polls") != false && w.quote == 0L) Tool(Icons.Outlined.Poll, "Add a poll") { if (poll.isEmpty()) poll.addAll(listOf("", "")) else poll.clear() } }
                if (can?.b("clips") != false) Tool(Icons.Outlined.SmartDisplay, "Add a YouTube clip") { clipOn = !clipOn; if (!clipOn) clip = "" }
                if (w.parent == 0L) Tool(Icons.Outlined.MusicNote, "Add the song you're listening to") { go.act { val s = Api.get("/api/junkies/now", false).o("now")?.o("song"); if (s == null) Say("Nothing's playing in Streamify or the app's radio.") else text = (text.trimEnd() + "\n🎧 ${s.s("title")}" + (s.s("artist")?.let { " by $it" } ?: "")).trim().take(400) } } }
            if (n > 220) T("${280 - n}", Modifier.padding(end = 10.dp), color = if (n > 280) P.bad else P.muted)
            Primary(if (w.parent > 0) "Reply" else "Post", busy = busy, enabled = ready) { go.act(if (w.parent > 0) "Reply sent." else "Posted.", { busy = it }) { Api.post("/api/junkies/post", obj("body" to text, "parent" to w.parent.takeIf { it > 0 }, "quote" to w.quote.takeIf { it > 0 }, "crew" to w.crew, "appid" to appid.takeIf { it > 0 }, "image" to pic?.second, "clip" to clip.ifBlank { null }, "poll" to poll.toList().takeIf { it.isNotEmpty() })); Me.posted++; Nav.back() } }
        }
    }
    if (find) GamePick({ find = false }) { id, t -> appid = id; game = t }
}
