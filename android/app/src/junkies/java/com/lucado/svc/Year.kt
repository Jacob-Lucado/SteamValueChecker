package com.lucado.svc

import android.content.Context
import android.content.Intent
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.util.Calendar

private val gold = Color(0xFFFFD166)
private val tones = mapOf("blue" to listOf(0xFF0F57C9, 0xFF0B2A6D, 0xFF08163B), "gold" to listOf(0xFFF2A51F, 0xFFC4461C, 0xFF571A35), "night" to listOf(0xFF26355F, 0xFF101A33, 0xFF0B1220), "teal" to listOf(0xFF0AA79A, 0xFF0B5B75, 0xFF0A2747), "rose" to listOf(0xFFE2437C, 0xFF7A1F73, 0xFF2A1147), "violet" to listOf(0xFF7F4DF0, 0xFF4220A5, 0xFF170C47), "green" to listOf(0xFF23B26B, 0xFF0C6B56, 0xFF0A2F3B))

/** The year to look back on right now, or 0 outside December and January. */
fun yearNow(): Int { val c = Calendar.getInstance(); val y = c.get(Calendar.YEAR); val d = c.get(Calendar.DAY_OF_MONTH); return when (c.get(Calendar.MONTH)) { Calendar.DECEMBER -> if (d >= 10) y else 0; Calendar.JANUARY -> if (d < 26) y - 1 else 0; else -> 0 } }

@Composable fun YearBanner() { val y = yearNow(); if (y > 0) Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Brush.horizontalGradient(listOf(Color(0xFF7A2CC4), Color(0xFFC4327F), Color(0xFFEE7D32)))).clickable { Nav.simple("year", "Your year") }.padding(16.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
    Text("$y", color = Color.White, fontFamily = Flavor.display, fontSize = 32.sp); Column { T("Your year in games is ready", size = 15.5.sp, color = Color.White, bold = true); T("Your hours, your number one and more", size = 13.sp, color = Color(0xE6FFFFFF)) } } }

@Composable private fun Say1(t: String) = Text(t, color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.SemiBold)
@Composable private fun Note(t: String) = Text(t, color = Color(0xE6FFFFFF), fontSize = 17.sp, lineHeight = 25.sp)
@Composable private fun Title(t: String, size: Int = 38) = Text(t, color = Color.White, fontFamily = Flavor.display, fontSize = size.sp, lineHeight = (size * 1.05).sp)
@Composable private fun Big(n: Int, unit: String, here: Boolean) { val k = remember { Animatable(0f) }; LaunchedEffect(here) { if (here) { k.snapTo(0f); k.animateTo(1f, tween(1100, easing = CubicBezierEasing(.1f, .8f, .2f, 1f))) } }
    Column { Text(count((n * k.value).toInt()), color = Color.White, fontFamily = Flavor.display, fontSize = 104.sp, lineHeight = 100.sp, maxLines = 1); Text(unit, color = Color.White, fontFamily = Flavor.display, fontSize = 32.sp) } }
@Composable private fun Pic(kind: String, appid: Int, m: Modifier) = coil3.compose.AsyncImage("${Api.base}/art/$kind/$appid.jpg", null, m.background(Color(0x22FFFFFF)), contentScale = ContentScale.Crop)
private fun pct(v: Double) = if (v < 1) "%.1f".format(v) else "${Math.round(v)}"
private fun some(n: Int, w: String) = "${count(n)} $w${if (n == 1) "" else "s"}"

private class Slide(val tone: String, val back: Int = 0, val body: @Composable ColumnScope.(Boolean) -> Unit)
private fun slides(r: JSONObject): List<Slide> { val d = r.o("play") ?: return emptyList(); val top = d.list("top"); val one = top.firstOrNull() ?: return emptyList(); val total = d.i("totalMinutes").coerceAtLeast(1); val out = mutableListOf<Slide>()
    out += Slide("blue") { here -> Row(Modifier.fillMaxWidth().weight(1f).rotate(-5f), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) { top.filter { it.i("appid") > 0 }.take(3).forEachIndexed { i, g -> Pic("portrait", g.i("appid"), Modifier.weight(1f).offset(y = if (i == 1) (-18).dp else 8.dp).aspectRatio(2f / 3).clip(RoundedCornerShape(12.dp))) } }; Say1(if (d.b("partial")) "So far this year you played for" else "This year you played for"); Big(d.i("hours"), if (d.i("hours") == 1) "hour" else "hours", here); Note("Spread over ${some(d.i("games"), "game")} and ${some(d.i("activeDays"), "day")}.") }
    out += Slide("gold", one.i("appid")) { Spacer(Modifier.weight(1f)); Say1("But one game had you"); if (one.i("appid") > 0) Pic("portrait", one.i("appid"), Modifier.weight(4f, false).heightIn(max = 255.dp).aspectRatio(2f / 3, true).rotate(-3f).clip(RoundedCornerShape(16.dp))); Title(one.s("title") ?: ""); Note("${hours(one.i("minutes"))}, or ${one.i("minutes") * 100 / total}% of everything you played."); Spacer(Modifier.weight(1f)) }
    if (top.size > 1) out += Slide("night") { Spacer(Modifier.weight(1f)); Title("Your top ${listOf("two", "three", "four", "five")[top.size.coerceIn(2, 5) - 2]}"); top.forEachIndexed { i, g -> Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) { Text("${i + 1}", Modifier.width(22.dp), color = gold, fontFamily = Flavor.display, fontSize = 26.sp); Pic("header", g.i("appid"), Modifier.width(98.dp).aspectRatio(460f / 215).clip(RoundedCornerShape(9.dp)))
        Column(Modifier.weight(1f), Arrangement.spacedBy(4.dp)) { Text(g.s("title") ?: "", color = Color.White, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis); Box(Modifier.fillMaxWidth((g.i("minutes").toFloat() / one.i("minutes").coerceAtLeast(1)).coerceIn(.06f, 1f)).height(8.dp).clip(RoundedCornerShape(4.dp)).background(if (i == 0) gold else Color(0xFF4DA3FF))); Text(hours(g.i("minutes")), color = Color(0xC4FFFFFF), fontSize = 13.sp) } } }; Spacer(Modifier.weight(1f)) }
    val mon = d.optJSONArray("months")?.let { a -> List(a.length()) { a.optInt(it) } }.orEmpty(); if (mon.size == 12) out += Slide("teal") { Spacer(Modifier.weight(1f)); Title("${d.s("busiestName")} was the big one"); Note("${hours(d.i("busiestMinutes"))} in one month."); val high = if (LocalConfiguration.current.screenHeightDp >= 720) 186 else 112; Row(Modifier.fillMaxWidth().height((high + 24).dp), Arrangement.spacedBy(6.dp), Alignment.Bottom) { mon.forEachIndexed { i, m -> Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) { Box(Modifier.fillMaxWidth().height((m.toFloat() / mon.max().coerceAtLeast(1) * high).coerceAtLeast(5f).dp).clip(RoundedCornerShape(6.dp)).background(Color(if (i == d.i("busiest")) 0xFFFFD166 else if (m > 0) 0x66FFFFFF else 0x26FFFFFF))); Text("JFMAMJJASOND"[i].toString(), color = Color(0xC4FFFFFF), fontSize = 12.sp) } } }
        Row(Modifier.fillMaxWidth()) { Column(Modifier.weight(1f)) { Title(some(d.i("longestStreak"), "day"), 28); Note("in a row") }; Column(Modifier.weight(1f)) { Title("${Math.round(d.optDouble("weekendShare", 0.0) * 100)}%", 28); Note("on weekends") } }; Spacer(Modifier.weight(1f)) }
    val best = r.o("trophies")?.list("best").orEmpty(); best.firstOrNull()?.let { a -> val rare = if (a.isNull("pct")) null else a.optDouble("pct"); out += Slide("rose", a.i("appid")) { Spacer(Modifier.weight(1f)); Say1(if (rare != null) "Your rarest trophy" else "A trophy to remember"); coil3.compose.AsyncImage(a.s("icon"), null, Modifier.size(112.dp).clip(RoundedCornerShape(20.dp)).background(Color(0x33000000)), contentScale = ContentScale.Crop); Title(a.s("name") ?: ""); Note((a.s("game") ?: "Steam") + (rare?.let { ". Only ${pct(it)}% of players have it." } ?: ""))
        Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) { best.drop(1).forEach { coil3.compose.AsyncImage(it.s("icon"), it.s("name"), Modifier.size(44.dp).clip(RoundedCornerShape(10.dp)), contentScale = ContentScale.Crop) } }; Spacer(Modifier.weight(1f)) } }
    r.o("music")?.let { m -> out += Slide("violet") { here -> Spacer(Modifier.weight(1f)); Say1("Your stream had a soundtrack"); Big(m.i("plays"), "songs", here); Note(listOfNotNull(m.list("top").firstOrNull()?.s("name")?.let { "Mostly $it." }, if (m.i("requests") > 0) "Chat asked for ${count(m.i("requests"))} of them." else null).joinToString(" ")); m.o("song")?.takeIf { it.i("n") > 1 }?.let { Note("On repeat: ${it.s("title")}, ${it.i("n")} times.") } } }
    val so = r.o("social"); val ar = r.o("arcade"); val facts = listOf(Triple(so?.i("squads") ?: 0, "squad", "you joined"), Triple(so?.i("cups") ?: 0, "cup", if ((so?.i("won") ?: 0) > 0) "entered, ${so?.i("won")} won" else "entered"), Triple(ar?.i("games") ?: 0, "Arcade game", ar?.o("top")?.s("name")?.let { "mostly $it" } ?: "in Discord"), Triple(ar?.i("monsters") ?: 0, "monster", "beaten in Stat Stick"), Triple(so?.i("posts") ?: 0, "post", "from you"), Triple(so?.i("followers") ?: 0, "new follower", "who like your taste"), Triple(d.i("added"), "new game", "in your library")).filter { it.first > 0 }.take(6)
    if (facts.size > 1) out += Slide("green") { Spacer(Modifier.weight(1f)); Title("You also kept busy"); facts.chunked(2).forEach { two -> Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(16.dp)) { two.forEach { (n, w, s) -> Column(Modifier.weight(1f)) { Title(count(n), 46); Text("$w${if (n == 1) "" else "s"} $s", color = Color.White, fontWeight = FontWeight.Medium) } }; if (two.size == 1) Spacer(Modifier.weight(1f)) } }; Spacer(Modifier.weight(1f)) }
    val me = d.o("archetype"); out += Slide("gold", one.i("appid")) { Spacer(Modifier.weight(1f)); Text("${r.o("by")?.s("name")}'s ${r.i("year")}", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.SemiBold); Title(me?.s("name") ?: "", 58); Note(me?.s("line") ?: ""); Spacer(Modifier.height(6.dp)); Row(Modifier.fillMaxWidth()) { listOf(d.i("hours") to "hours", d.i("games") to "games", d.i("activeDays") to "days").forEach { (n, w) -> Column(Modifier.weight(1f)) { Title(count(n), 34); Note(w) } } }; Spacer(Modifier.weight(1f)); Text("Game Junkies", color = Color(0xB3FFFFFF), fontSize = 13.sp) }
    return out }

private suspend fun Context.sharePage(g: GraphicsLayer, name: String) { val bmp = g.toImageBitmap().asAndroidBitmap(); val f = withContext(Dispatchers.IO) { File(cacheDir, "share").apply { mkdirs() }.let { File(it, name) }.also { o -> o.outputStream().use { bmp.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, it) } } }
    startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, FileProvider.getUriForFile(this, "$packageName.files", f)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }

@Composable fun YearScreen() { val l = rememberLoad("/api/junkies/year"); val go = rememberCoroutineScope(); val ctx = LocalContext.current; val r = l.data
    val all = remember(r) { r?.let { slides(it) } }
    if (all.isNullOrEmpty()) { Feed(l) { d -> one("none") { if (d.b("steam")) Empty("No hours yet", "Play something and come back. Steam updates us a few times a day.") else Empty("Link Steam first", "Your year fills itself in from there.", "Link Steam") { ctx.web("/auth/steam?next=junkies") } } }; return }
    val at = rememberPagerState { all.size }; val shots = remember(all) { mutableStateMapOf<Int, GraphicsLayer>() }
    val short = LocalConfiguration.current.screenHeightDp < 520 // a phone on its side: the card keeps its height and the page scrolls
    Column((if (short) Modifier.fillMaxSize().verticalScroll(rememberScrollState()) else Modifier.fillMaxSize()).padding(14.dp), Arrangement.spacedBy(12.dp), Alignment.CenterHorizontally) {
        Box((if (short) Modifier.height(540.dp) else Modifier.weight(1f)).widthIn(max = 460.dp).fillMaxWidth().clip(RoundedCornerShape(26.dp))) {
            HorizontalPager(at, Modifier.fillMaxSize()) { i -> val s = all[i]; val g = rememberGraphicsLayer(); DisposableEffect(g) { shots[i] = g; onDispose { shots.remove(i) } }
                Box(Modifier.fillMaxSize().drawWithContent { g.record { this@drawWithContent.drawContent() }; drawLayer(g) }.background(Brush.verticalGradient(tones[s.tone]!!.map { Color(it) }))) { if (s.back > 0) Pic("header", s.back, Modifier.fillMaxSize().alpha(.16f))
                    Column(Modifier.fillMaxSize().padding(start = 26.dp, end = 26.dp, top = 40.dp, bottom = 26.dp), Arrangement.spacedBy(12.dp)) { s.body(this, at.currentPage == i) }
                    Row(Modifier.fillMaxSize()) { Box(Modifier.weight(.36f).fillMaxHeight().clickable(remember { MutableInteractionSource() }, null, onClickLabel = "Back") { go.launch { at.animateScrollToPage((i - 1).coerceAtLeast(0)) } }); Box(Modifier.weight(.64f).fillMaxHeight().clickable(remember { MutableInteractionSource() }, null, onClickLabel = "Next") { go.launch { at.animateScrollToPage((i + 1).coerceAtMost(all.size - 1)) } }) } } }
            Row(Modifier.align(Alignment.TopCenter).fillMaxWidth().padding(horizontal = 18.dp, vertical = 14.dp), Arrangement.spacedBy(5.dp)) { all.indices.forEach { Box(Modifier.weight(1f).height(4.dp).clip(RoundedCornerShape(2.dp)).background(Color(if (it <= at.currentPage) 0xFFFFFFFF else 0x4DFFFFFF))) } } }
        Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) { Primary("Share this one") { go.launch { shots[at.currentPage]?.let { try { ctx.sharePage(it, "my-${r?.i("year")}-in-games.png") } catch (_: Exception) { Say("That picture didn't work. Try again.") } } } }; Second("Post about it") { val d = r?.o("play"); Nav.open(Page.Write(said = "${count(d?.i("hours") ?: 0)} hours in ${r?.i("year")}, mostly ${d?.list("top")?.firstOrNull()?.s("title")}. #my${r?.i("year")} ")) } }
    } }
