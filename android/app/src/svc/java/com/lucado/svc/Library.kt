package com.lucado.svc

import android.content.Intent
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File

@Composable fun LibraryScreen() = Hub(Tab.Library, listOf("games" to "My games", "next" to "Play next", "stats" to "Stats", "steam" to "Steam", "inventory" to "Inventory", "canirun" to "Can I run it?")) {
    when (it) { "next" -> Next(); "stats" -> Stats(); "steam" -> Steam(); "inventory" -> Inventory(); "canirun" -> CanIRunPage(); else -> Games() }
}

private fun page(g: JSONObject) = Page.Game(g.s("itad_id") ?: "", g.s("title") ?: "", g.i("appid"))

@Composable private fun Games() {
    val l = rememberLoad("/api/library"); var q by rememberSaveable { mutableStateOf("") }; var st by rememberSaveable { mutableStateOf("all") }; var sort by rememberSaveable { mutableStateOf("time") }
    Feed(l, top = { Find(q, { q = it }, "Search your games") }) { d ->
        val cur = d.s("currency"); val all = d.list("rows"); val t = d.o("totals")
        if (all.isEmpty()) { one { Empty("No games yet", "Link your Steam account on the site and your library shows up here, priced.") }; return@Feed }
        if (t != null && q.isEmpty()) one("totals") { Tiles(listOf({ m -> Tile(money(t.d("msrp"), cur), "Worth at full price", m) }, { m -> Tile(money(t.d("cheapest"), cur), "To buy it all today", m) }, { m -> Tile(money(t.d("saved"), cur), "You saved", m, P.good) }, { m -> Tile(count(t.i("backlogGames")), "In your backlog", m) })) }
        one("filters") { Choices(listOf("all" to "All ${all.size}") + statuses.map { (k, n) -> k to "$n ${all.count { it.s("status") == k }}" }, st) { st = it }; Choices(listOf("time" to "Most played", "value" to "Most valuable", "name" to "A to Z", "ach" to "Nearly 100%"), sort) { sort = it } }
        fun done(g: JSONObject) = if (g.i("ach_total") > 0) g.i("ach_done").toDouble() / g.i("ach_total") else -1.0
        val rows = all.filter { (q.isBlank() || it.s("title")?.contains(q.trim(), true) == true) && (st == "all" || it.s("status") == st) }.sortedWith(when (sort) { "value" -> compareByDescending { it.d("msrp") ?: .0 }; "name" -> compareBy(String.CASE_INSENSITIVE_ORDER) { it.s("title") ?: "" }; "ach" -> compareByDescending { done(it).let { x -> if (x >= 1) -1.0 else x } }; else -> compareByDescending { it.i("minutes") } })
        if (rows.isEmpty()) one { Empty("Nothing matches", "Try another filter.") }
        many(rows, { it.s("itad_id") ?: it.hashCode() }) { g -> GameRow(g.s("title") ?: "", g.i("appid"), { Nav.open(page(g)) }, itad = g.s("itad_id")) { Small((if (g.i("minutes") > 0) hours(g.i("minutes")) else "Not played") + (g.d("msrp")?.let { ", ${money(it, cur)}" } ?: "")); if (g.i("ach_total") > 0) Small("${g.i("ach_done")} of ${g.i("ach_total")} achievements"); if (g.s("status") != "backlog") Pill(statusName(g.s("status")), if (g.s("status") == "finished") P.good else P.accent) } }
    }
}

@Composable private fun Next() { var skip by rememberSaveable { mutableStateOf("") }; val l = rememberLoad("/api/library/next" + if (skip.isEmpty()) "" else "?skip=" + android.net.Uri.encode(skip)); val go = rememberCoroutineScope(); val ctx = LocalContext.current
    Feed(l) { d -> val n = d.o("next"); val g = n?.o("pick")
        if (g == null) { one { Empty("You've seen them all", "There's nothing left in your backlog to suggest.", if (skip.isEmpty()) null else "Start over") { skip = "" } }; return@Feed }
        one { Art(g.i("appid"), g.s("title") ?: "", Modifier.fillMaxWidth(), itad = g.s("itad_id"), round = 20.dp, ratio = banner(460f / 215f)); Text(g.s("title") ?: "", style = MaterialTheme.typography.headlineMedium, color = P.text); T(n.s("why") ?: "", color = P.muted)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Primary("I'll play this") { go.act("Marked as playing. Have fun!") { Api.post("/api/library/status", obj("itad_id" to g.s("itad_id"), "status" to "playing")); Api.get("/api/library"); l.reload() } }
                Second("Something else") { skip = (skip.split(",").filter { it.isNotEmpty() } + (g.s("itad_id") ?: "")).takeLast(60).joinToString(",") }
                Second("About it") { Nav.open(page(g)) }
            } }
        val o = n.list("others"); if (o.isNotEmpty()) { one { Head("Or maybe") }; many(o) { x -> GameRow(x.s("title") ?: "", x.i("appid"), { Nav.open(page(x)) }, itad = x.s("itad_id")) { Small(if (x.i("minutes") > 0) hours(x.i("minutes")) + " played" else "Not played yet") } } }
        one { Small("${plural(n.i("remaining"), "game")} left in your backlog.") }
    } }

@Composable private fun Stats() { val lib = rememberLoad("/api/library", fresh = false); val f = rememberLoad("/api/library/forecast"); val s = rememberLoad("/api/library/spend"); val b = rememberLoad("/api/library/badges"); val a = rememberLoad("/api/steam/analytics")
    Feed(s) { d -> val cur = d.s("currency")
        f.data?.let { x -> one { Panel { T("Finishing your backlog", bold = true, size = 17.sp); if (x.b("enough") && x.s("label") != null) { T(x.s("label")!!, size = 24.sp, bold = true, color = P.accent); Small("${plural(x.i("games"), "game")}, about ${count(x.i("hoursNeeded"))} hours, at the ${"%.1f".format(x.d("perWeek") ?: .0)} hours a week you play.") } else Small("Play for a couple of weeks and this works out when you'd be done with ${plural(x.i("games"), "game")}.") } } }
        one { Tiles(listOf({ m -> Tile(amount(d.d("total"), cur), "Spent on ${plural(d.i("games"), "game")}", m) }, { m -> Tile(amount(d.o("year")?.d("total"), cur), "Spent this year", m) }, { m -> Tile(amount(d.d("avg"), cur), "A game, on average", m) }, { m -> Tile(amount(d.o("unplayed")?.d("total"), cur), "On games you never played", m) })) }
        val months = d.list("months"); if (months.any { (it.d("total") ?: .0) > 0 }) one { Panel { T("Month by month", bold = true, size = 17.sp); Bars(months.map { Triple(monthName(it.s("month")), it.d("total") ?: .0, amount(it.d("total"), cur)) }) } }
        a.data?.let { x -> val g = x.list("genres"); val top = g.maxOfOrNull { it.i("hours") } ?: 0; if (top > 0) one { Panel { T("What you play", bold = true, size = 17.sp); g.take(8).forEach { Row(Modifier.padding(top = 10.dp, bottom = 4.dp)) { T(it.s("name") ?: "", Modifier.weight(1f)); Small("${count(it.i("hours"))} h") }; Meter(it.i("hours") / top.toFloat()) } } } }
        for ((k, name) in listOf("bestValue" to "Best value for money", "worstValue" to "Not worth it yet")) { val r = d.list(k); if (r.isNotEmpty()) one { Panel { T(name, bold = true, size = 17.sp); r.forEach { Row(Modifier.padding(top = 8.dp)) { T(it.s("title") ?: "", Modifier.weight(1f), lines = 1); Spacer(Modifier.width(10.dp)); Small("${amount(it.d("perHour"), cur)} an hour") } } } } }
        lib.data?.o("buyer")?.let { x -> if (x.s("grade") != null) one { Panel { Small("Your buyer grade"); Row(verticalAlignment = Alignment.CenterVertically) { T(x.s("grade")!!, size = 34.sp, bold = true, color = P.accent); Spacer(Modifier.width(14.dp)); T(x.s("line") ?: "", Modifier.weight(1f)) } } } }
        b.data?.let { x -> one { Head("Badges"); Small("${x.i("earned")} of ${x.i("total")} earned.") }; many(x.list("badges")) { g -> Panel { Row(verticalAlignment = Alignment.CenterVertically) { T(g.s("icon") ?: "", size = 26.sp); Column(Modifier.weight(1f).padding(start = 12.dp)) { T(g.s("name") ?: "", bold = true); Small("${count(g.i("value"))} ${g.s("unit") ?: ""}" + (g.d("next")?.let { ", next at ${count(it.toInt())}" } ?: "")) }; if (g.s("tier") != null) Pill(g.s("tier")!!, P.warn) } } } }
    } }

@Composable private fun Steam() { val l = rememberLoad("/api/steam"); val ctx = LocalContext.current; val go = rememberCoroutineScope(); var busy by remember { mutableStateOf(false) }; var pic by remember { mutableStateOf(false) }
    Feed(l) { d -> val c = d.o("card"); val s = d.o("stats"); val v = s?.o("value"); val cur = d.s("currency"); val link = d.o("link")
        if (link == null) { one { Empty("No Steam account linked", "Link it once on the site and your games, hours and wishlist come along.", "Link Steam") { ctx.web("/#/steam") } }; return@Feed }
        one { Panel { Row(verticalAlignment = Alignment.CenterVertically) { Face(c?.s("avatar"), c?.s("name") ?: "S", 58.dp); Column(Modifier.weight(1f).padding(start = 14.dp)) { T(c?.s("name") ?: "Steam", size = 18.sp, bold = true, lines = 1); Small(listOfNotNull(c?.s("playing")?.let { "Playing $it" } ?: c?.s("status"), c?.s("memberSince")?.let { "since $it" }).joinToString(", ")) } }
            FlowRow(Modifier.padding(top = 14.dp), Arrangement.spacedBy(10.dp), Arrangement.spacedBy(10.dp)) { Primary("Update from Steam", busy = busy, icon = Icons.Filled.Refresh) { go.act("Up to date.", { busy = it }) { Api.post("/api/steam/sync"); Api.get("/api/library"); l.reload() } }; Second(if (pic) "Making it…" else "Share my card", enabled = !pic, icon = Icons.Filled.Share) { go.act(null, { pic = it }) { ctx.sharePicture("/api/steam/value.png") } } }
            Small("Last updated ${ago(link.l("synced_at"))} ago.", Modifier.padding(top = 10.dp)) } }
        if (s != null) one { Tiles(listOf({ m -> Tile(money(v?.d("msrp"), cur), "Account value", m, P.accent) }, { m -> Tile(count(s.i("totalMinutes") / 60) + " h", "Played in total", m) }, { m -> Tile(count(s.i("games")), "Games", m) }, { m -> Tile(money(s.d("unplayedMsrp"), cur), "${count(s.i("unplayedCount"))} unplayed games", m) })) }
        for ((k, n) in listOf("mostPlayed" to "Most played", "unplayedTop" to "Most valuable, never played")) { val g = s?.list(k).orEmpty(); if (g.isNotEmpty()) { one { Head(n) }; many(g) { x -> GameRow(x.s("title") ?: "", x.i("appid"), { Nav.open(page(x)) }, itad = x.s("itad_id")) { Small(if (x.i("minutes") > 0) hours(x.i("minutes")) else money(x.d("msrp"), cur)) } } } }
        one { Second("Open Wrapped on the site", Modifier.fillMaxWidth()) { ctx.web("/#/wrapped") } }
    } }

private fun monthName(m: String?) = try { java.time.YearMonth.parse(m).format(java.time.format.DateTimeFormatter.ofPattern("MMM yyyy")) } catch (_: Exception) { m ?: "" }

suspend fun android.content.Context.sharePicture(path: String) {
    val b = Api.bytes(path); val f = withContext(Dispatchers.IO) { File(cacheDir, "share").apply { mkdirs() }.let { File(it, "steam-value.png") }.also { it.writeBytes(b) } }
    val u = FileProvider.getUriForFile(this, "com.lucado.svc.files", f)
    startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}

@Composable private fun Inventory() { var game by rememberSaveable { mutableStateOf("cs2") }; val l = rememberLoad("/api/inventory?game=$game"); val go = rememberCoroutineScope()
    Feed(l) { d -> val c = d.o("currency"); val rate = c?.d("rate") ?: 1.0; val cur = c?.s("code"); val v = d.o("inventory"); fun m(cents: Int) = money(cents / 100.0 * rate, cur)
        one { Choices(d.list("games").map { (it.s("key") ?: "") to (it.s("name") ?: "") }, game) { game = it } }
        if (!d.b("linked")) { one { Empty("Link Steam first", "Then your items are priced here at what they sell for on the Steam Market.") }; return@Feed }
        if (v == null) return@Feed
        one { Tiles(listOf({ x -> Tile(m(v.i("cents")), "What it's worth", x, P.accent) }, { x -> Tile(count(v.i("count")), "Items", x) })); if (v.i("waiting") > 0) Small("${plural(v.i("waiting"), "price")} still on the way. Steam only answers a few at a time.") }
        val items = v.list("items"); if (items.isEmpty()) one { Empty("Nothing here", "There are no items for this game, or your inventory is private on Steam.") }
        many(items.take(300)) { i -> Panel(pad = 12.dp) { Row(verticalAlignment = Alignment.CenterVertically) { if (i.s("icon") != null) { Art(0, "", Modifier.size(52.dp), i.s("icon"), ratio = 1f); Spacer(Modifier.width(12.dp)) }; Column(Modifier.weight(1f)) { T(i.s("label") ?: i.s("name") ?: "", lines = 2); if (i.i("count") > 1) Small("${i.i("count")} of them" + if (i.isNull("each")) "" else ", ${m(i.i("each"))} each") }; Spacer(Modifier.width(10.dp)); T(if (i.isNull("worth")) "…" else m(i.i("worth")), bold = true) } } }
    } }

@Composable private fun CanIRunPage() { var q by rememberSaveable { mutableStateOf("") }; var asked by rememberSaveable { mutableStateOf("") }
    Feed(null, top = { Find(q, { q = it }, "A game, like Cyberpunk 2077") { asked = q.trim() }; Primary("Check", Modifier.fillMaxWidth(), enabled = q.isNotBlank()) { asked = q.trim() } }) { one(asked) { if (asked.isEmpty()) Empty("Will it run on your PC?", "Type a game and your processor, graphics card and memory are compared with what it needs.") else CanIRun(null, asked) } } }
