package com.lucado.svc

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.view.View
import android.widget.RemoteViews
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject

@Composable private fun Tall(appid: Int, title: String, modifier: Modifier) = coil3.compose.AsyncImage("${Api.base}/art/portrait/$appid.jpg", title, modifier.clip(RoundedCornerShape(9.dp)).background(P.panel2), contentScale = ContentScale.Crop)

// ---------- tonight ----------
@Composable fun TonightScreen() {
    val first = rememberLoad("/api/junkies/tonight?with=&time=any&mood=any"); val go = rememberCoroutineScope(); val ctx = LocalContext.current; val with = remember { mutableStateListOf<String>() }; var time by rememberSaveable { mutableStateOf("any") }; var mood by rememberSaveable { mutableStateOf("any") }
    var r by remember { mutableStateOf<JSONObject?>(null) }; var at by remember { mutableIntStateOf(-1) }; var land by remember { mutableStateOf<JSONObject?>(null) }; var reel by remember { mutableStateOf<List<JSONObject>>(emptyList()) }; var busy by remember { mutableStateOf(false) }; var settled by remember { mutableStateOf(false) }; val x = remember { Animatable(0f) }; val dens = LocalDensity.current
    val changed = { r = null; at = -1 }
    fun spin() { if (busy) return; busy = true; go.launch { try { var d = r; if (d == null || at >= d.list("picks").size - 1) { d = Api.get("/api/junkies/tonight?with=${with.joinToString(",")}&time=$time&mood=$mood", false); r = d; at = -1 }; val picks = d.list("picks")
        if (picks.isEmpty()) { land = null; reel = emptyList(); Say(if (with.isEmpty()) "Nothing fits. Try another mood." else "You don't share a game that fits yet."); return@launch }
        at++; settled = false; val w = picks[at]; land = w; val rest = picks.filter { it !== w }.ifEmpty { listOf(w) }; reel = List(24) { if (it == 21) w else rest[(it * 7 + at) % rest.size] }; x.snapTo(0f); x.animateTo(1f, tween(2500, easing = CubicBezierEasing(.12f, .72f, .16f, 1f))); settled = true } catch (e: ApiError) { Say(e.message) } finally { busy = false } } }
    Feed(first) { d -> val friends = d.list("friends")
        one("who") { Mod("Who's playing?") { if (friends.isEmpty()) Small("Follow people who show their games and they turn up here. For now it's just you.") else @OptIn(ExperimentalLayoutApi::class) FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) { friends.forEach { f -> val s = f.s("slug") ?: ""; val on = s in with
                Row(Modifier.clip(RoundedCornerShape(24.dp)).background(P.panel2).border(2.dp, if (on) P.good else Color.Transparent, RoundedCornerShape(24.dp)).clickable { if (on) with.remove(s) else if (with.size >= 7) Say("Eight of you is plenty.") else with.add(s); if (with.isNotEmpty() && mood in listOf("unfinished", "close")) mood = "any"; changed() }.heightIn(min = 44.dp).padding(start = 6.dp, end = 14.dp), verticalAlignment = Alignment.CenterVertically) { Face(f.s("avatar"), f.s("name") ?: "?", 32.dp); T(f.s("name") ?: "", Modifier.padding(start = 8.dp), bold = on, lines = 1) } } }
            Small("How long have you got?"); Choices(listOf("any" to "Whatever", "short" to "An hour", "long" to "All night"), time) { time = it; changed() }
            Small("What are you after?"); Choices(if (with.isEmpty()) listOf("any" to "Anything", "new" to "Something new", "unfinished" to "Finish something", "comfort" to "A comfort game", "close" to "Nearly 100%") else listOf("any" to "Anything", "new" to "New to all of us", "comfort" to "One we know"), mood) { mood = it; changed() }
            Primary(if (land == null) "Pick for us" else "Spin again", Modifier.fillMaxWidth(), busy = busy) { spin() } } }
        if (reel.isNotEmpty()) one("reel") { BoxWithConstraints(Modifier.fillMaxWidth().height(214.dp).clipToBounds(), Alignment.CenterStart) { val card = 130.dp; val gap = 10.dp; val end = with(dens) { ((card + gap) * 21 + card / 2 - maxWidth / 2).toPx() }
            Row(Modifier.wrapContentWidth(Alignment.Start, true).graphicsLayer { translationX = -end * x.value }, Arrangement.spacedBy(gap)) { reel.forEachIndexed { i, g -> val won = i == 21 && settled; Tall(g.i("appid"), g.s("title") ?: "", Modifier.requiredWidth(card).height(195.dp).border(if (won) 3.dp else 0.dp, if (won) P.good else Color.Transparent, RoundedCornerShape(9.dp))) } } } }
        val w = land; if (w != null && settled) one("won") { Panel { Text(w.s("title") ?: "", color = P.text, fontFamily = Flavor.display, fontSize = 26.sp, lineHeight = 30.sp); T((w.s("why") ?: "") + ".", Modifier.padding(vertical = 6.dp)); Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
            if (with.isNotEmpty()) Primary("Ask everyone") { go.act("Asked. It's a squad now.") { Api.post("/api/junkies/tonight", obj("appid" to w.i("appid"), "with" to with.toList())); Nav.go(Tab.Squads) } } else Primary("Find a squad") { Nav.open(Page.Squad(w.i("appid"), w.s("title") ?: "")) }; Second("See the game") { Nav.open(Page.Game(w.i("appid"), w.s("title") ?: "Game")) } } } }
        val near = r?.list("near").orEmpty(); if (near.isNotEmpty()) one("near") { Mod("One person short") { near.forEach { g -> GameChip(g.i("appid"), g.s("title") ?: ""); Small("${g.o("missing")?.s("name")} doesn't have it") } } }
    }
}

// ---------- cups ----------
private fun seat(e: JSONObject?) = e?.s("team") ?: e?.o("by")?.s("name") ?: ""
private fun roundName(i: Int, n: Int) = when (n - i) { 1 -> "Final"; 2 -> "Semifinals"; 3 -> "Quarterfinals"; else -> "Round ${i + 1}" }
@Composable fun CupCard(c: JSONObject) { val champ = c.o("champion"); val line = when (c.s("state")) { "done" -> (champ?.let { it.s("team") ?: it.o("by")?.s("name") } ?: "Someone") + " won"; "live" -> "Being played now"; else -> "${dayTime(c.l("starts"))}. ${c.i("n")} of ${c.i("size")} in" }
    Box(Modifier.fillMaxWidth().height(150.dp).clip(RoundedCornerShape(10.dp)).clickable { Nav.open(Page.Cup(c.i("id"))) }) { coil3.compose.AsyncImage("${Api.base}/art/hero/${c.i("appid")}.jpg", null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop); Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0x33060A12), Color(0xF2060A12)))))
        Column(Modifier.align(Alignment.BottomStart).padding(14.dp)) { T(c.s("name") ?: "", size = 18.sp, color = Color.White, bold = true, lines = 2); Small(c.s("title") ?: "", color = Color(0xFFD5DEEA), lines = 1); Small(line, color = Color(0xFFB8C4D4)) }; if (c.s("state") == "live") Text("Live", Modifier.align(Alignment.TopEnd).padding(10.dp).clip(RoundedCornerShape(12.dp)).background(Color(0xFFC92038)).padding(horizontal = 10.dp, vertical = 3.dp), color = Color.White, fontSize = 12.sp) } }

@Composable fun CupsScreen() { val l = rememberLoad("/api/junkies/cups"); val ctx = LocalContext.current
    Feed(l, top = { Second("Start a cup on the site") { ctx.web("/junkies/cups") } }) { d -> val all = d.list("cups"); val (mine, rest) = all.partition { it.b("inIt") || it.b("mine") }; val done = d.list("done")
        for ((t, x) in listOf("Yours" to mine, "Open to join" to rest.filter { it.s("state") == "open" }, "Being played now" to rest.filter { it.s("state") == "live" }, "Finished" to done)) if (x.isNotEmpty()) { one("h$t") { T(t, size = 18.sp, bold = true) }; many(x, { t + it.i("id") }) { CupCard(it) } }
        if (all.isEmpty() && done.isEmpty()) one("e") { Empty("No cups yet", "Start the first one. Four people is enough.") } } }

@Composable fun CupScreen(id: Int) { val l = rememberLoad("/api/junkies/cup?id=$id"); val go = rememberCoroutineScope(); val ctx = LocalContext.current; var ask by remember { mutableStateOf<Pair<Int, JSONObject>?>(null) }; var team by remember { mutableStateOf<String?>(null) }; var leave by remember { mutableStateOf(false) }
    LaunchedEffect(id) { while (true) { delay(10_000); if (ask == null && l.data?.o("cup")?.s("state") != "done") l.reload() } }
    Feed(l) { d -> val c = d.o("cup") ?: return@Feed; val people = c.list("entries"); val state = c.s("state"); val rounds = c.optJSONArray("rounds"); val best = c.i("bestOf"); val size = c.i("team"); fun who(m: JSONObject, k: String) = if (m.isNull(k)) null else people.getOrNull(m.i(k))
        one("top") { CupCard(c); T("${if (size > 1) "$size on $size" else "One on one"}, best of $best. Run by ${c.o("host")?.s("name")}."); c.s("note")?.let { Panel { T(it) } }
            Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) { if (state == "open") { if (c.b("inIt")) Second("Leave") { go.act("You're out.") { Api.post("/api/junkies/cup/join", obj("id" to id, "on" to false)); l.reload() } } else if (c.i("n") < c.i("size")) Primary(if (size > 1) "Enter your team" else "I'm in") { if (size > 1) team = "" else go.act("You're in.") { Api.post("/api/junkies/cup/join", obj("id" to id)); l.reload() } }; if (c.b("mine") && c.i("n") > 1) Second("Draw it now") { go.act { Api.post("/api/junkies/cup/run", obj("id" to id, "action" to "draw")); l.reload() } } } else if (state == "live" && c.b("inIt") && !c.b("out")) Second("Drop out") { leave = true }; Second("Share") { ctx.share("${Api.base}/junkies/cups/$id") } } }
        c.o("champion")?.let { w -> one("champ") { Panel { Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) { Text("🏆", fontSize = 40.sp); Text(w.s("team") ?: w.o("by")?.s("name") ?: "", color = P.text, fontFamily = Flavor.display, fontSize = 28.sp); Small("Champion", color = P.warn) } } } }
        val n = rounds?.length() ?: 0; if (n > 0) one("bracket") { Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).height(IntrinsicSize.Max), Arrangement.spacedBy(16.dp)) { for (i in 0 until n) Column(Modifier.width(218.dp).fillMaxHeight()) { Small(roundName(i, n), Modifier.padding(bottom = 8.dp)); Column(Modifier.weight(1f), Arrangement.SpaceAround) { rounds!!.optJSONArray(i).objects().forEach { m ->
            Column(Modifier.fillMaxWidth().padding(vertical = 5.dp).clip(RoundedCornerShape(9.dp)).background(P.panel2).border(1.dp, if (m.b("say") && !m.b("done")) P.accent else P.line, RoundedCornerShape(9.dp))) {
                for ((k, s) in listOf("a" to "sa", "b" to "sb")) { val e = who(m, k); val won = m.b("done") && e != null && m.i("win") == m.i(k) && !m.isNull("win"); Row(Modifier.fillMaxWidth().background(if (won) P.good.copy(alpha = .14f) else Color.Transparent).heightIn(min = 38.dp).padding(horizontal = 10.dp).alpha(if (m.b("done") && !won) .55f else 1f), verticalAlignment = Alignment.CenterVertically) { if (e != null) Face(e.o("by")?.s("avatar"), seat(e), 24.dp); T(if (e != null) seat(e) else if (m.b("bye")) "Free pass" else "Waiting", Modifier.weight(1f).padding(start = 8.dp), bold = won, lines = 1); if (!m.isNull(s)) T("${m.i(s)}", bold = true, color = if (won) P.good else P.text) } }
                if (m.b("ok")) Column(Modifier.padding(10.dp), Arrangement.spacedBy(6.dp)) { Small("${seat(who(m, "waiting"))} says ${m.i("sa")} to ${m.i("sb")}"); Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) { TextButton({ go.act { Api.post("/api/junkies/cup/score", obj("id" to id, "round" to i, "slot" to m.i("slot"), "ok" to true)); l.reload() } }) { Text("That's right") }; TextButton({ ask = i to m }) { Text("Fix it") } } } else if (m.b("say") && !m.b("done")) TextButton({ ask = i to m }) { Text(if (m.isNull("waiting")) "Put in the score" else "Change the score") } } } } } } }
        one("in") { Mod(if (state == "open") "Who's in" else "Everyone") { if (people.isEmpty()) Small("Nobody yet. Be the first.") else people.forEach { e -> Who(e.o("by"), under = e.s("team")?.let { "Captain of $it" } ?: if (e.b("gone")) "Dropped out" else null) } } }
        ask?.let { (i, m) -> one("ask") { var a by remember(m) { mutableStateOf("") }; var b by remember(m) { mutableStateOf("") }; AlertDialog({ ask = null }, { TextButton({ val x = a.toIntOrNull(); val y = b.toIntOrNull(); if (x == null || y == null) Say("Fill in both scores.") else go.act("Saved.") { Api.post("/api/junkies/cup/score", obj("id" to id, "round" to i, "slot" to m.i("slot"), "a" to x, "b" to y)); ask = null; l.reload() } }) { Text("Save the score") } }, dismissButton = { TextButton({ ask = null }) { Text("Cancel") } }, title = { Text("What was the score?") }, text = { Column(verticalArrangement = Arrangement.spacedBy(8.dp)) { if (best > 1) Small("Best of $best, so first to ${best / 2 + 1}."); Field(a, { a = it.filter(Char::isDigit).take(3) }, seat(who(m, "a")), number = true); Field(b, { b = it.filter(Char::isDigit).take(3) }, seat(who(m, "b")), number = true) } }) } }
        team?.let { t -> one("team") { AlertDialog({ team = null }, { TextButton({ go.act("Your team's in.") { Api.post("/api/junkies/cup/join", obj("id" to id, "team" to t)); team = null; l.reload() } }) { Text("Enter") } }, title = { Text("Enter your team") }, text = { Field(t, { team = it.take(24) }, "Team name") }) } }
        if (leave) one("leave") { AlertDialog({ leave = false }, { TextButton({ leave = false; go.act { Api.post("/api/junkies/cup/join", obj("id" to id, "on" to false)); l.reload() } }) { Text("Drop out") } }, dismissButton = { TextButton({ leave = false }) { Text("Stay in") } }, title = { Text("Drop out?") }, text = { Text("The other side gets the win.") }) }
    }
}

// ---------- recaps from Lucado Booster and Streamify ----------
@Composable private fun Numbers(l: List<Pair<String, String>>, c: Color) = @OptIn(ExperimentalLayoutApi::class) FlowRow(horizontalArrangement = Arrangement.spacedBy(20.dp)) { l.forEach { (v, k) -> Column { Text(v, color = c, fontSize = 23.sp, fontWeight = androidx.compose.ui.text.font.FontWeight.Bold); Text(k, color = Color(0xFFD5DEEA), fontSize = 12.5.sp) } } }
@Composable fun SessionCard(p: JSONObject) { val d = p.o("data") ?: return; val m = d.i("minutes"); val line = d.optJSONArray("line")?.let { a -> List(a.length()) { a.optDouble(it).toFloat() } }.orEmpty()
    Box(Modifier.fillMaxWidth().height(IntrinsicSize.Min).clip(RoundedCornerShape(10.dp)).background(Color(0xFF0C121C)).clickable(p.i("appid") > 0) { Nav.open(Page.Game(p.i("appid"), p.s("game") ?: "Game")) }) { if (p.i("appid") > 0) coil3.compose.AsyncImage("${Api.base}/art/hero/${p.i("appid")}.jpg", null, Modifier.fillMaxSize().alpha(.35f), contentScale = ContentScale.Crop)
        Column(Modifier.fillMaxWidth().padding(16.dp), Arrangement.spacedBy(8.dp)) { T(p.s("game") ?: "", size = 19.sp, color = Color.White, bold = true); Numbers(listOfNotNull((if (m >= 60) "${m / 60}h ${m % 60}m" else "${m}m") to "played", d.i("fps").takeIf { it > 0 }?.let { "$it" to "FPS average" }, d.i("low").takeIf { it > 0 }?.let { "$it" to "1% low" }, if (d.isNull("stutters")) null else "${d.i("stutters")}" to "stutters"), Color.White)
            if (line.size > 3) Canvas(Modifier.fillMaxWidth().height(54.dp)) { val top = line.max() * 1.08f; val path = Path(); line.forEachIndexed { i, v -> val x = size.width * i / (line.size - 1); val y = size.height * (1 - v / top); if (i == 0) path.moveTo(x, y) else path.lineTo(x, y) }; drawPath(path, Color(0xFF5FE39A), style = Stroke(2.dp.toPx())) }
            Text(listOfNotNull(d.s("gpu"), d.s("cpu")).joinToString(", ").ifEmpty { "Measured by Lucado Booster" }, color = Color(0xFFB8C4D4), fontSize = 12.5.sp) } } }
@Composable fun MusicCard(p: JSONObject) { val d = p.o("data") ?: return; val nums = d.optJSONArray("nums")
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(Brush.linearGradient(listOf(Color(0xFF0E3B4F), Color(0xFF5A1846)))).padding(16.dp), Arrangement.spacedBy(9.dp)) { T(d.s("title") ?: "", size = 19.sp, color = Color.White, bold = true); d.s("when")?.let { Text(it, color = Color(0xFFD6D2E2), fontSize = 13.sp) }
        if (nums != null) Numbers(List(nums.length()) { nums.optJSONArray(it).let { q -> q.optString(0) to q.optString(1) } }, Color(0xFFFFD36B))
        d.list("top").forEach { s -> Row(verticalAlignment = Alignment.CenterVertically) { coil3.compose.AsyncImage(s.s("c"), null, Modifier.size(42.dp).clip(RoundedCornerShape(7.dp)).background(Color(0x22FFFFFF)), contentScale = ContentScale.Crop); Column(Modifier.weight(1f).padding(horizontal = 10.dp)) { T(s.s("t") ?: "", color = Color.White, bold = true, lines = 1); T(s.s("a") ?: "", size = 12.5.sp, color = Color(0xFFD6D2E2), lines = 1) }; if (s.i("n") > 0) T("${s.i("n")}×", color = Color(0xFFFFD36B), bold = true) } } } }

// ---------- the home screen widget ----------
/** Who's playing right now, and your next squad. */
class NowWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) { val done = goAsync(); CoroutineScope(Dispatchers.IO).launch { try { draw(c, true) } finally { done.finish() } } }
    companion object {
        private val rows = listOf(R.id.r1, R.id.r2, R.id.r3, R.id.r4, R.id.r5); private val left = listOf(R.id.t1, R.id.t2, R.id.t3, R.id.t4, R.id.t5); private val right = listOf(R.id.p1, R.id.p2, R.id.p3, R.id.p4, R.id.p5)
        suspend fun draw(c: Context, fresh: Boolean) {
            val m = AppWidgetManager.getInstance(c); val ids = m.getAppWidgetIds(ComponentName(c, NowWidget::class.java)); if (ids.isEmpty()) return
            val d = if (!Api.signedIn) null else try { if (fresh) Api.get("/api/junkies/side") else Api.kept("/api/junkies/side") } catch (_: ApiError) { Api.kept("/api/junkies/side") }
            val squads = d?.list("squads").orEmpty().filter { it.b("inIt") }.map { "Your ${it.s("title")} squad" to if ((it.l("starts") ?: 0) <= System.currentTimeMillis()) "on now" else java.text.SimpleDateFormat("EEE h:mm a", java.util.Locale.getDefault()).format(java.util.Date(it.l("starts")!!)) }
            val now = d?.list("now").orEmpty().mapNotNull { p -> val n = p.o("by")?.s("name") ?: return@mapNotNull null; (p.o("game")?.s("title") ?: p.o("song")?.s("title")?.let { "♪ $it" })?.let { it to n } }
            val l = (squads + now).take(5); val v = RemoteViews(c.packageName, R.layout.widget)
            rows.forEachIndexed { i, r -> val x = l.getOrNull(i); v.setViewVisibility(r, if (x == null) View.GONE else View.VISIBLE); if (x != null) { v.setTextViewText(left[i], x.first); v.setTextViewText(right[i], x.second) } }
            v.setViewVisibility(R.id.empty, if (l.isEmpty()) View.VISIBLE else View.GONE); v.setTextViewText(R.id.empty, if (!Api.signedIn) "Sign in to see who's playing." else "Nobody's in a game right now.")
            v.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(c, 3, Intent(c, MainActivity::class.java).setAction("open"), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)); m.updateAppWidget(ids, v)
        }
    }
}
