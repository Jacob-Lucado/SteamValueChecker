package com.lucado.svc

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONObject

/** A tab with sections along the top, like the site's. */
@Composable fun Hub(tab: Tab, sections: List<Pair<String, String>>, show: @Composable (String) -> Unit) = Column(Modifier.fillMaxSize()) {
    val now = Nav.section[tab] ?: sections.first().first
    Choices(sections, now, Modifier.padding(top = 2.dp, bottom = 6.dp), 16.dp) { Nav.section[tab] = it }
    Box(Modifier.weight(1f)) { key(now) { show(now) } }
}

@Composable fun DealsScreen() {
    val cfg = rememberLoad("/api/config", fresh = false)
    Hub(Tab.Deals, listOfNotNull("wishlist" to "Wishlist", "foryou" to "For you", "free" to "Free games", "giveaways" to "Giveaways", if (cfg.data?.b("keyShop") == true) "keyshop" to "Key shop" else null, "codes" to "Codes", "bundles" to "Bundles", "plan" to "Sale planner", "regions" to "Price by region", "playtests" to "Playtests", "fortnite" to "Fortnite shop")) {
        when (it) { "foryou" -> ForYou(); "free" -> Free(); "giveaways" -> Giveaways(); "keyshop" -> KeyShop(); "codes" -> Codes(); "bundles" -> Bundles(); "plan" -> Planner(); "regions" -> Regions(); "playtests" -> Playtests(); "fortnite" -> Fortnite(); else -> Wishlist() }
    }
}

@Composable private fun Wishlist() {
    val l = rememberLoad("/api/wishlist"); var q by rememberSaveable { mutableStateOf("") }; var sort by rememberSaveable { mutableStateOf("deal") }; var only by rememberSaveable { mutableStateOf("all") }; val go = rememberCoroutineScope()
    Feed(l, top = { Find(q, { q = it }, "Search your wishlist") }) { d ->
        val cur = d.s("currency"); val all = d.list("rows")
        if (all.isEmpty()) { one { Empty("Your wishlist is empty", "Add games here, or turn on Steam sync on the site and it fills itself.", "Find a game") { Nav.open(Page.Search()) } }; return@Feed }
        one("filters") {
            Choices(listOf("all" to "All ${all.size}", "sale" to "On sale ${all.count { (it.d("discount") ?: .0) > 0 }}", "low" to "All-time low", "star" to "Starred"), only) { only = it }
            Choices(listOf("deal" to "Best deals", "off" to "Most off", "price" to "Cheapest", "name" to "A to Z"), sort) { sort = it }
        }
        fun price(r: JSONObject) = r.o("best")?.d("price")
        val rank = mapOf("great" to 0, "good" to 1, "wait" to 2)
        val rows = all.filter { r -> (q.isBlank() || r.s("title")?.contains(q.trim(), true) == true) && when (only) { "sale" -> (r.d("discount") ?: .0) > 0; "low" -> r.o("verdict")?.s("level") == "great"; "star" -> r.b("priority"); else -> true } }
            .sortedWith(when (sort) { "off" -> compareByDescending { it.d("discount") ?: .0 }; "price" -> compareBy { price(it) ?: 1e9 }; "name" -> compareBy(String.CASE_INSENSITIVE_ORDER) { it.s("title") ?: "" }; else -> compareBy<JSONObject> { if ((it.d("discount") ?: .0) > 0) rank[it.o("verdict")?.s("level")] ?: 3 else 4 }.thenByDescending { it.d("discount") ?: .0 } })
        if (rows.isEmpty()) one { Empty("Nothing matches", "Try another filter.") }
        many(rows, { it.s("itad_id") ?: it.hashCode() }) { r -> val v = r.o("verdict")
            GameRow(r.s("title") ?: "", r.i("appid"), { Nav.open(Page.Game(r.s("itad_id") ?: "", r.s("title") ?: "", r.i("appid"))) }, itad = r.s("itad_id"), end = if (r.b("priority")) ({ Icon(Icons.Filled.Star, "Starred", Modifier.size(18.dp), P.warn) }) else null) {
                Price(price(r), r.d("regular"), cur, Math.round(r.d("discount") ?: .0).toInt())
                if (r.b("owned")) Small("You own this", color = P.good) else if (v?.s("text") != null && v.s("level") != "info") Small(v.s("text")!!, color = when (v.s("level")) { "great", "good" -> P.good; else -> P.muted }, lines = 1) else if (r.l("release_at") != null) Small("Out ${day(r.l("release_at"))}")
            }
        }
        one("sync") { val s = d.o("sync"); if (s?.b("available") == true) Panel { Toggle("Keep in step with Steam", if (s.l("at") != null) "Last checked ${ago(s.l("at"))} ago." else "New games on your Steam wishlist show up here.", s.b("on")) { on -> go.act { Api.post("/api/wishlist/sync", obj("on" to on)); l.reload() } } } }
    }
}

@Composable private fun ForYou() { val l = rememberLoad("/api/foryou")
    Feed(l) { d -> val list = d.list("deals")
        if (d.words("genres").isNotEmpty()) one { Small("Picked from what you play: ${d.words("genres").joinToString(", ")}.") }
        if (list.isEmpty()) one { Empty("Nothing yet", "Link your Steam account on the site, and this fills with sales on games like the ones you play.") }
        many(list, { it.s("id") ?: it.hashCode() }) { g -> GameRow(g.s("title") ?: "", g.i("appid"), { Nav.open(Page.Game(g.s("id") ?: "", g.s("title") ?: "", g.i("appid"))) }, itad = g.s("id")) { Price(g.d("price"), g.d("regular"), g.s("currency"), g.i("cut")); Small("${g.i("match")}% match" + (if (g.b("atl")) ", all-time low" else "") + (g.s("shop")?.let { ", $it" } ?: ""), lines = 1, color = if (g.b("atl")) P.good else P.muted) } }
    } }

@Composable private fun Free() { val l = rememberLoad("/api/free"); val ctx = LocalContext.current
    Feed(l) { d -> val ps = d.list("platforms")
        if (ps.isEmpty()) one { Empty("Nothing is free right now", "Epic changes its free games every Thursday. You'll get an alert.") }
        for (p in ps) { one { Head(p.s("shop") ?: "") }; many(p.list("games")) { g -> GameRow(g.s("title") ?: "", 0, { ctx.web(g.s("url")) }, g.s("art")) { Small(if (g.b("dlc")) "Add-on" + (g.s("base")?.let { " for $it" } ?: "") else "Free to keep", color = P.good); if (g.l("expiry") != null) Small(left(g.l("expiry"))) } } }
        one { Small("Tapping a game opens its store page, where you claim it with your own account.") }
    } }

@Composable private fun Giveaways() { val l = rememberLoad("/api/public/giveaways"); val go = rememberCoroutineScope(); val ctx = LocalContext.current; var open by rememberSaveable { mutableStateOf<Int?>(null) }
    Feed(l) { d -> val live = d.list("giveaways"); val soon = d.list("upcoming")
        if (live.isEmpty() && soon.isEmpty()) one { Empty("No giveaways right now", "They're run by servers that use the bot. ${count(d.i("redeemedTotal"))} prizes were given away so far.") }
        many<JSONObject>(live + soon, { it.i("id") }) { g -> val on = g.s("status") == "active"; val mine = g.o("mine") != null; var busy by remember { mutableStateOf(false) }
            Panel(onClick = { open = if (open == g.i("id")) null else g.i("id") }, pad = 0.dp) {
                if (g.s("image") != null) Art(0, g.s("title") ?: "", Modifier.fillMaxWidth(), g.s("image"), round = 0.dp, ratio = 16f / 8f)
                Column(Modifier.padding(16.dp), Arrangement.spacedBy(6.dp)) {
                    T(g.s("title") ?: "", bold = true, size = 17.sp); Small("From ${g.s("host") ?: g.o("server")?.s("name") ?: "Steam Value Checker"}. ${plural(g.i("prize_count"), "prize")}, ${plural(g.i("entries"), "entry", "entries")}. " + if (on) left(g.l("ends_at")) + "." else "Starts ${dayTime(g.l("starts_at"))}.")
                    if (open == g.i("id")) { g.s("description")?.let { T(it) }; g.list("prizes").forEach { Small("${it.s("icon") ?: "•"} ${it.s("label")}", color = P.text) }; g.list("rules").forEach { Small("${it.s("icon") ?: "•"} ${it.s("text")}") }; g.list("steps").forEach { s -> TextButton({ ctx.web(s.s("url")) }) { Text(s.s("label") ?: "Open") } }; g.o("server")?.s("invite")?.let { Second("Join the server") { ctx.web(it) } } }
                    if (on && d.b("canEnter")) { if (mine) Second("You're in. Leave?", Modifier.fillMaxWidth(), !busy) { go.act("You left the giveaway.", { busy = it }) { Api.post("/api/public/giveaways/enter", obj("id" to g.i("id"))); l.reload() } } else Primary(g.s("button") ?: "Enter", Modifier.fillMaxWidth(), busy) { go.act(null, { busy = it }) { val r = Api.post("/api/public/giveaways/enter", obj("id" to g.i("id"))); Say(if (r.list("steps").isNotEmpty()) "One more step: ${r.list("steps").first().s("label")}" else "You're in. Good luck!"); l.reload() } } }
                }
            }
        }
    } }

@Composable private fun KeyShop() { var q by rememberSaveable { mutableStateOf("") }; var asked by rememberSaveable { mutableStateOf("") }; var mine by rememberSaveable { mutableStateOf(false) }; val ctx = LocalContext.current
    val l = rememberLoad(if (asked.length >= 2) "/api/public/keyshop?q=" + android.net.Uri.encode(asked) else if (mine) "/api/keyshop/mine" else "/api/public/keyshop/deals")
    Feed(l, top = { Find(q, { q = it; if (it.isEmpty()) asked = "" }, "Search the key shop") { asked = q.trim() }; Choices(listOf(false to "Best deals", true to "My wishlist"), mine && asked.isEmpty()) { mine = it; q = ""; asked = "" } }) { d -> val list = d.list("items"); val cur = d.s("currency")
        if (list.isEmpty()) one { Empty("No keys found", if (mine && asked.isEmpty()) "None of your wishlist games are cheaper here than at an official store right now." else "Nothing here beats the official stores for that.") }
        many(list.take(120)) { k -> GameRow(k.s("title") ?: "", 0, { ctx.web(k.s("url")) }, k.s("image")) { Price(k.d("price"), k.d("was"), k.s("currency") ?: cur, k.i("off").takeIf { it > 0 } ?: k.d("was")?.let { w -> k.d("price")?.let { Math.round((1 - it / w) * 100).toInt() } } ?: 0); Small(listOfNotNull(k.s("platform")?.replaceFirstChar { it.uppercase() }, if (k.b("everywhere")) "works everywhere" else k.s("region"), k.s("shop")?.let { "best official price was at $it" }).joinToString(", "), lines = 2) } }
        one { Small("Keys come from partner shops, which aren't official stores. A purchase may earn this project a small commission, at no extra cost to you.") }
    } }

@Composable private fun Codes() { val l = rememberLoad("/api/codes"); val ctx = LocalContext.current; var game by rememberSaveable { mutableStateOf("") }; val go = rememberCoroutineScope()
    Feed(l) { d -> val used = d.optJSONArray("used").let { a -> if (a == null) emptySet() else (0 until a.length()).map { a.optInt(it) }.toSet() }; val all = d.list("codes").filter { it.s("status") == "active" }; val names = all.groupBy { it.s("game") ?: "" }.map { (k, v) -> k to (v[0].s("gameTitle") ?: k) }.sortedBy { it.second }
        one("pick") { Choices(listOf("" to "All ${all.size}") + names, game) { game = it } }
        many(all.filter { game.isEmpty() || it.s("game") == game }.sortedBy { it.i("id") in used }, { it.i("id") }) { c -> val done = c.i("id") in used
            Panel { Row(verticalAlignment = Alignment.CenterVertically) { Column(Modifier.weight(1f)) { Small(c.s("gameTitle") ?: ""); T(c.s("code") ?: "", size = 18.sp, bold = true, color = if (done) P.muted else P.accent); if (c.s("reward") != null) Small(c.s("reward")!!, color = P.text); if (c.l("expiresAt") != null) Small(left(c.l("expiresAt"))) }; IconButton({ ctx.copy(c.s("code") ?: "", "Code copied.") }) { Icon(Icons.Filled.ContentCopy, "Copy the code", tint = P.text) } }
                FlowRow(Modifier.padding(top = 8.dp), Arrangement.spacedBy(10.dp), Arrangement.spacedBy(8.dp)) { if (c.s("redeemUrl") != null) Second(c.s("redeemLabel") ?: "Copy and redeem") { ctx.copy(c.s("code") ?: "", "Code copied. Paste it on the page."); ctx.web(c.s("redeemUrl")) }; Second(if (done) "Not used yet" else "I used it") { go.act { Api.post("/api/codes/used", obj("id" to c.i("id"), "used" to !done)); l.reload() } } } }
        }
    } }

@Composable private fun Bundles() { val l = rememberLoad("/api/bundlefeed"); val ctx = LocalContext.current; var store by rememberSaveable { mutableStateOf("") }
    Feed(l) { d -> one { Choices(listOf("" to "All stores") + d.list("stores").map { (it.s("key") ?: "") to (it.s("name") ?: "") }, store) { store = it } }
        many(d.list("bundles").filter { store.isEmpty() || it.s("store") == store }, { it.i("id") }) { b -> Panel(onClick = { ctx.web(b.s("url")) }, pad = 0.dp) { if (b.s("image") != null) Art(0, b.s("title") ?: "", Modifier.fillMaxWidth(), b.s("image"), round = 0.dp, ratio = 2.4f); Column(Modifier.padding(16.dp), Arrangement.spacedBy(5.dp)) { T(b.s("title") ?: "", bold = true, size = 16.sp); Small(listOfNotNull(b.s("storeName"), b.s("price"), b.i("gameCount").takeIf { it > 0 }?.let { plural(it, "game") }, b.l("expiresAt")?.let { left(it) }).joinToString(", ")); if (b.optJSONArray("wishlist")?.length() ?: 0 > 0) Pill("${b.optJSONArray("wishlist")!!.length()} from your wishlist", P.good); if (b.words("games").isNotEmpty()) Small(b.words("games").joinToString(", "), lines = 3) } } }
    } }

@Composable private fun Planner() { val l = rememberLoad("/api/saleprep"); val sales = rememberLoad("/api/sales")
    Feed(l) { d -> val cur = d.s("currency"); val s = d.o("sale")
        if (s != null) one { Panel { Small(if (s.b("live")) "On now" else "Next big sale"); T(s.s("name") ?: "", size = 20.sp, bold = true); T(if (s.b("live")) "Ends ${day(s.l("end"))}" else "Starts ${day(s.l("start"))}, " + (((s.l("start") ?: 0) - System.currentTimeMillis() + 86399_999L) / 86400_000L).toInt().let { n -> if (n <= 1) "in less than a day" else "in $n days" }, color = P.accent) } }
        val buy = d.list("buyNow"); val wait = d.list("wait")
        if (buy.isNotEmpty()) { one { Head("Good to buy now") ; Small("${plural(buy.size, "wishlist game")} at or near the lowest price ever.") }; many(buy.take(40)) { PlanRow(it, cur) } }
        if (wait.isNotEmpty()) { one { Head("Worth waiting for"); Small("These have been cheaper before.") }; many(wait.take(40)) { PlanRow(it, cur) } }
        val next = sales.data?.list("sales").orEmpty(); if (next.isNotEmpty()) one { Head("Sale calendar"); Panel { next.forEach { x -> Row(Modifier.padding(vertical = 6.dp)) { T(x.s("name") ?: "", Modifier.weight(1f)); Small("${day(x.l("start"))}") } } } }
    } }
@Composable private fun PlanRow(g: JSONObject, cur: String?) = GameRow(g.s("title") ?: "", 0, { Nav.open(Page.Game(g.s("itad_id") ?: "", g.s("title") ?: "")) }, itad = g.s("itad_id")) { Price(g.d("price"), g.d("regular"), cur, Math.round(g.d("discount") ?: .0).toInt()); Small(if ((g.d("gap") ?: .0) > 0) "Was ${money(g.d("atl"), cur)} at its lowest" else "Lowest ever ${money(g.d("atl"), cur)}", lines = 1) }

@Composable private fun Regions() { var q by rememberSaveable { mutableStateOf("") }; var asked by rememberSaveable { mutableStateOf("") }; val l = rememberLoad(if (asked.isNotEmpty()) "/api/regions?game=" + android.net.Uri.encode(asked) else null, fresh = false)
    Feed(l.takeIf { it.path != null }, top = { Find(q, { q = it }, "A game, like Hades") { asked = q.trim() }; if (asked.isEmpty()) Primary("Compare regions", Modifier.fillMaxWidth(), enabled = q.isNotBlank()) { asked = q.trim() } }) { d -> val rows = d.list("rows")
        if (asked.isEmpty()) one { Empty("Where is it cheapest?", "Type a game to see its best price around the world.") } else { one { Head(d.s("game") ?: asked) }; one { Panel { rows.forEach { r -> Row(Modifier.fillMaxWidth().padding(vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) { Column(Modifier.weight(1f)) { T((r.s("name") ?: "") + if (r.b("home")) " (yours)" else "", bold = r.b("home")); if (r.s("shop") != null) Small(r.s("shop")!!) }; Column(horizontalAlignment = Alignment.End) { T(money(r.d("price"), r.s("currency")), bold = true); if (r.d("usd") != null && r.s("currency") != "USD") Small("about ${money(r.d("usd"), "USD")}") } } } }; Small("Keys and accounts are usually locked to the region they were sold in, so use this for information.") } }
    } }

@Composable private fun Playtests() { val l = rememberLoad("/api/playtests"); val ctx = LocalContext.current; var kind by rememberSaveable { mutableStateOf("") }
    Feed(l) { d -> val all = d.list("items"); one { Choices(listOf("" to "All") + all.groupBy { it.s("kind") ?: "" }.map { (k, v) -> k to "${v[0].s("label") ?: k} ${v.size}" }, kind) { kind = it } }
        many(all.filter { kind.isEmpty() || it.s("kind") == kind }.sortedByDescending { it.b("wishlist") }.take(150), { it.s("id") ?: it.hashCode() }) { x -> GameRow(x.s("game") ?: x.s("title") ?: "", 0, { ctx.web(x.s("url")) }, x.s("image")) { Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) { Pill(x.s("label") ?: "Playtest"); if (x.b("wishlist")) Pill("Wishlist", P.good) }; Small(x.s("title") ?: "", lines = 2); Small(ago(x.l("date"))) } }
    } }

@Composable private fun Fortnite() { val l = rememberLoad("/api/fortnite/shop"); val ctx = LocalContext.current
    Feed(l) { d -> one { Small("${plural(d.i("count"), "item")} today. The shop changes ${left(d.l("refreshAt")).replace(" left", " from now")}.") }
        for (s in d.list("sections")) { one { Head(s.s("name") ?: "") }; one { Strip(s.list("entries")) { e -> Column(Modifier.width(140.dp)) { Art(0, e.s("name") ?: "", Modifier.fillMaxWidth(), e.s("art"), ratio = 1f); T(e.s("name") ?: "", Modifier.padding(top = 6.dp), bold = true, lines = 1); Small("${count(e.i("price"))} V-Bucks" + if (e.i("regular") > e.i("price")) " (was ${count(e.i("regular"))})" else "", lines = 1) } } } }
        one { Second("Open the shop on the site", Modifier.fillMaxWidth()) { ctx.web("/fortnite") } }
    } }
