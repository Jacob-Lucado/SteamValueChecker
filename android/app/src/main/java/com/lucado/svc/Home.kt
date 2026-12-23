package com.lucado.svc

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import org.json.JSONObject

@Composable fun HomeScreen(me: Loader) {
    val l = rememberLoad("/api/home"); val free = rememberLoad("/api/free"); val gw = rememberLoad("/api/public/giveaways"); val cfg = rememberLoad("/api/config"); val newest = rememberLoad("/android/latest"); val shop = rememberLoad(if (cfg.data?.b("keyShop") == true) "/api/public/keyshop/deals?platform=steam" else null)
    val ctx = LocalContext.current
    Feed(l, top = {
        val name = me.data?.o("user")?.s("username"); val n = cfg.data?.o("notice")
        Text(if (name != null) "Hi, $name" else "Welcome", style = MaterialTheme.typography.headlineMedium, color = P.text)
        // the app comes from the site and not a store, so it says so itself when there's a new one
        newest.data?.takeIf { it.i("code") > BuildConfig.VERSION_CODE }?.let { v -> Panel { T("Version ${v.s("version")} is out", bold = true, size = 17.sp); v.words("notes").take(3).forEach { Small("•  $it") }; Primary("Get the update", Modifier.padding(top = 10.dp)) { ctx.web("/android/download") }; Small("It installs over this one. You stay signed in.", Modifier.padding(top = 8.dp)) } }
        if (n?.s("text") != null) Panel { T(n.s("text")!!, color = if (n.s("level") == "warn") P.warn else P.text) }
    }) { d ->
        val lib = d.o("library"); val w = d.o("wishlist"); val hits = w?.list("hits").orEmpty()
        if (lib != null && lib.i("games") > 0) one("worth") {
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(P.brand).clickable { Nav.go(Tab.Library) }.padding(20.dp)) {
                val c = androidx.compose.ui.graphics.Color.White
                T("Your library is worth", color = c.copy(alpha = .9f)); T(money(lib.d("worth"), lib.s("currency")), size = 36.sp, color = c, bold = true, lines = 1)
                T("${plural(lib.i("games"), "game")}, ${count(lib.i("unplayed"))} not played yet" + (lib.d("saved")?.takeIf { it > 0 }?.let { ". You saved ${money(it, lib.s("currency"))}" } ?: "") + ".", color = c.copy(alpha = .9f))
            }
        }
        if (w != null) one("counts") { Tiles(listOf({ m -> Tile(count(w.i("count")), "On your wishlist", m) { Nav.go(Tab.Deals, "wishlist") } }, { m -> Tile(count(w.i("atPrice")), "At your price", m, if (w.i("atPrice") > 0) P.good else P.text) { Nav.go(Tab.Deals, "wishlist") } })) }
        if (hits.isNotEmpty()) { one("h1") { Head("At your price now") { Nav.go(Tab.Deals, "wishlist") } }; one("hits") { Strip(hits) { g -> Cover(g.s("title") ?: "", g.i("appid"), g.s("itad_id"), { Nav.open(Page.Game(g.s("itad_id") ?: "", g.s("title") ?: "", g.i("appid"))) }) { Price(g.d("price"), g.d("regular"), w?.s("currency"), g.i("discount")); Small(if (g.b("low")) "All-time low at ${g.s("shop")}" else g.s("shop") ?: "", lines = 1) } } } }
        val games = free.data?.list("platforms").orEmpty().flatMap { p -> p.list("games").filter { !it.b("dlc") }.map { p.s("shop") to it } }.take(12)
        if (games.isNotEmpty()) { one("h2") { Head("Free right now") { Nav.go(Tab.Deals, "free") } }; one("free") { Strip(games) { (shop, g) -> Cover(g.s("title") ?: "", 0, null, { ctx.web(g.s("url")) }, g.s("art")) { Small("$shop" + (g.l("expiry")?.let { ", ${left(it)}" } ?: ""), lines = 1) } } } }
        val keys = shop.data?.list("items").orEmpty().filter { it.d("was") != null }.take(12)
        if (keys.isNotEmpty()) { one("hk") { Head("In the key shop") { Nav.go(Tab.Deals, "keyshop") }; Small("Cheaper than every official store today, from partner stores. Affiliate links.") }; one("keys") { Strip(keys) { k -> Cover(k.s("title") ?: "", 0, null, { ctx.web(k.s("url")) }, k.s("image")) { Price(k.d("price"), k.d("was"), k.s("currency"), k.i("off")); Small("${k.s("platform")}, at ${k.s("store")}", lines = 1) } } } }
        val live = gw.data?.list("giveaways").orEmpty()
        if (live.isNotEmpty()) one("gw") { Panel(onClick = { Nav.go(Tab.Deals, "giveaways") }) { T(plural(live.size, "giveaway") + " running", bold = true, size = 17.sp); Small(live.take(3).joinToString(", ") { it.s("title") ?: "" }, lines = 2) } }
        val soon = d.list("soon")
        if (soon.isNotEmpty()) { one("h3") { Head("Coming up") { Nav.go(Tab.Social, "calendar") } }; one("soon") { Panel { soon.forEachIndexed { i, e -> if (i > 0) HorizontalDivider(Modifier.padding(vertical = 10.dp), color = P.line); Row(verticalAlignment = Alignment.CenterVertically) { T(e.s("title") ?: "", Modifier.weight(1f), lines = 2); Spacer(Modifier.width(12.dp)); Small(if (e.b("allDay")) day(e.l("start")) else dayTime(e.l("start"))) } } } } }
        val todo = me.data?.list("setup").orEmpty().filter { !it.b("done") }
        if (todo.isNotEmpty()) { one("h4") { Head("Finish setting up") }; one("todo") { Panel { todo.forEach { s -> T("•  " + (s.s("text") ?: ""), Modifier.padding(vertical = 4.dp)) }; Second("Open setup on the site", Modifier.padding(top = 10.dp)) { ctx.web("/#/mypage") } } } }
    }
}

@Composable fun <X> Strip(list: List<X>, card: @Composable (X) -> Unit) = LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp)) { items(list) { card(it) } }
@Composable fun Cover(title: String, appid: Int, itad: String?, onClick: () -> Unit, url: String? = null, below: @Composable ColumnScope.() -> Unit) = Column(Modifier.width(210.dp).clip(RoundedCornerShape(16.dp)).background(P.panel).border(1.dp, P.line, RoundedCornerShape(16.dp)).clickable(onClick = onClick)) {
    Art(appid, title, Modifier.fillMaxWidth(), url, itad, 0.dp); Column(Modifier.padding(12.dp), Arrangement.spacedBy(4.dp)) { T(title, bold = true, lines = 1); below() }
}

@Composable fun SearchScreen(start: String) {
    var q by rememberSaveable { mutableStateOf(start) }; var asked by rememberSaveable { mutableStateOf(start) }
    LaunchedEffect(q) { if (q.trim() != asked) { delay(450); asked = q.trim() } }
    val l = rememberLoad(if (asked.length >= 2) "/api/gamefind?q=" + android.net.Uri.encode(asked) else null, fresh = false); val go = rememberCoroutineScope()
    val added = remember { mutableStateMapOf<String, Boolean>() }
    Feed(l.takeIf { it.path != null }, top = { Find(q, { q = it.take(80) }, "Any game, by name") { asked = q.trim() } }) { d ->
        val games = d.list("games")
        if (asked.length < 2) one { Empty("Look up any game", "See today's price in every store, its price history, and whether to buy it or wait. You can also share a game here from the Steam app.") }
        else if (games.isEmpty()) one { Empty("Nothing by that name", "Check the spelling, or try fewer words.") }
        many(games, { it.s("id") ?: it.hashCode() }) { g ->
            val id = g.s("id") ?: ""; val title = g.s("title") ?: ""; val on = added[id] ?: g.b("wishlist")
            GameRow(title, 0, { Nav.open(Page.Game(id, title)) }, itad = id, end = { IconButton({ if (!on) go.act("$title is on your wishlist.") { Api.post("/api/wishlist/add", obj("title" to title)); added[id] = true; Api.get("/api/wishlist") } }) { Icon(if (on) Icons.Filled.Check else Icons.Filled.Add, if (on) "On your wishlist" else "Add $title to your wishlist", tint = if (on) P.good else P.accent) } }) {
                if (g.b("owned")) Pill("You own it", P.good) else if (on) Small("On your wishlist")
            }
        }
    }
}
