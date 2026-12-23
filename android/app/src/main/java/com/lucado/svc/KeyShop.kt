package com.lucado.svc

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import org.json.JSONObject

private val platforms = listOf("" to "Every platform", "steam" to "Steam", "gog" to "GOG", "epic" to "Epic Games", "ea-app" to "EA app", "ubisoft-connect" to "Ubisoft", "battle-net" to "Battle.net", "rockstar" to "Rockstar", "xbox" to "Xbox", "playstation" to "PlayStation", "nintendo" to "Nintendo")

/** The best official price for a key: the game it is, what it costs there, and where. */
private data class Official(val id: String?, val price: Double, val shop: String, val currency: String?)
private fun asGame(k: JSONObject) = k.d("was")?.let { Official(k.s("game"), it, k.s("shop") ?: "", k.s("currency")) }

/** Keys from the partner stores: today's deals, a search, and the ones for your wishlist, next to the best official price. The same page as on the site. */
@Composable fun KeyShopScreen() {
    val cfg = rememberLoad("/api/config", fresh = false); val me = rememberLoad("/api/me", fresh = false); val go = rememberCoroutineScope()
    val home = me.data?.o("settings")?.s("region") ?: "US"; val regions = cfg.data?.list("regions").orEmpty().map { (it.s("value") ?: "") to (it.s("name") ?: "") }
    var q by rememberSaveable { mutableStateOf("") }; var asked by rememberSaveable { mutableStateOf("") }; var mine by rememberSaveable { mutableStateOf(false) }; var open by rememberSaveable { mutableStateOf(false) }
    var platform by rememberSaveable { mutableStateOf("steam") }; var picked by rememberSaveable { mutableStateOf("") }; var everywhere by rememberSaveable { mutableStateOf(false) }; var store by rememberSaveable { mutableStateOf("") }; var sort by rememberSaveable { mutableStateOf("best") }
    val region = picked.ifEmpty { home }; val searching = asked.length >= 2; val place = regions.firstOrNull { it.first == region }?.second?.replace(Regex(" \\([A-Z]{3}\\)$"), "")?.removePrefix("Europe - ")?.replace(Regex("^(?=United)"), "the ") ?: region
    LaunchedEffect(q) { delay(450); asked = q.trim() }
    val filters = "region=$region&platform=$platform&everywhere=${if (everywhere) "1" else ""}&store=$store"
    val path = when { searching -> "/api/public/keyshop?q=${android.net.Uri.encode(asked)}&page=0&$filters"; mine -> "/api/keyshop/mine?$filters"; else -> "/api/public/keyshop/deals?$filters" }
    val l = rememberLoad(path)
    // the deals for a region nobody asked about yet take a moment to put together, so it asks again
    LaunchedEffect(l.data) { if (l.data?.b("preparing") == true) { delay(9_000); l.reload() } }
    val extra = remember(path) { mutableStateListOf<JSONObject>() }; var page by remember(path) { mutableIntStateOf(0) }; var more by remember(path) { mutableStateOf<Boolean?>(null) }; var busy by remember { mutableStateOf(false) }
    val official = remember(path) { mutableStateMapOf<String, Official>() }
    suspend fun compare(list: List<JSONObject>) {
        val ids = list.filter { it.s("platform") == "Steam" }.mapNotNull { it.s("id") }.filter { it !in official }.take(24); if (ids.isEmpty()) return
        try { val r = Api.get("/api/public/keyshop/official?region=$region&ids=" + ids.joinToString(","), false).o("official") ?: return; r.keys().forEach { k -> r.o(k)?.let { x -> official[k] = Official(x.s("id"), x.d("price") ?: return@let, x.s("shop") ?: "", x.s("currency")) } } } catch (_: ApiError) { /* the results are fine without it */ }
    }
    LaunchedEffect(l.data, searching) { if (searching) l.data?.let { compare(it.list("items")) } }
    val stores = l.data?.list("stores").orEmpty()
    Feed(l, top = {
        Find(q, { q = it.take(80) }, "Search for a game, like Hades II") { asked = q.trim() }
        Choices(listOf("deals" to "Today's deals", "mine" to "My wishlist"), if (searching) "" else if (mine) "mine" else "deals") { mine = it == "mine"; q = ""; asked = "" }
        Second(if (open) "Hide filters" else "Filters", Modifier.fillMaxWidth(), icon = Icons.Filled.Tune) { open = !open }
        if (open) Panel {
            T("Platform", bold = true); Choices(platforms, platform, Modifier.padding(top = 8.dp, bottom = 14.dp)) { platform = it }
            if (regions.isNotEmpty()) { T("Region", bold = true); Choices(regions.sortedBy { it.first != home }, region, Modifier.padding(top = 8.dp, bottom = 10.dp)) { picked = it } }
            Toggle("Only keys that work everywhere", "Leaves out keys locked to a region.", everywhere) { everywhere = it }
            if (!searching) { T("Sort by", Modifier.padding(top = 8.dp), bold = true); Choices(listOf("best" to "Best deals", "off" to "Biggest discount", "price" to "Lowest price", "name" to "A to Z"), sort, Modifier.padding(top = 8.dp)) { sort = it } }
            if (stores.size > 1 || store.isNotEmpty()) { T("Store", Modifier.padding(top = 14.dp), bold = true); Choices(listOf("" to "Every store") + stores.map { (it.s("id") ?: "") to (it.s("name") ?: "") }, store, Modifier.padding(top = 8.dp)) { store = it } }
        } else Small(platforms.first { it.first == platform }.second + (if (platform.isEmpty()) ", " else " keys, ") + if (everywhere) "working everywhere" else "for $place")
    }) { d ->
        val cur = d.s("currency"); val list = d.list("items") + extra; val other = stores.filter { !it.b("official") }.mapNotNull { it.s("name") }
        one("note") { Panel(pad = 13.dp) { Small((if (other.isNotEmpty()) "${other.joinToString(" and ")} ${if (other.size == 1) "isn't an official store" else "aren't official stores"}. A key may stop working, and help comes from the store, not the game's publisher. " else "Partner stores aren't official stores. ") + "These are affiliate links: I may earn a commission if you buy. Prices are before checkout fees.") }; d.o("coin")?.let { c -> if (!c.b("own") && c.s("from") != null) Small("The store has no price list for $place, so prices are converted from ${c.s("from")} and can be a little off.") } }
        if (d.b("preparing")) { one("wait") { Empty("Getting today's deals ready", "They'll show up here by themselves. You can search in the meantime.") }; return@Feed }
        if (list.isEmpty()) { one("none") { if (searching) Empty("No keys for “$asked”", "Try fewer words, another platform or another region.") else if (mine) Empty("Nothing cheaper here", if (d.i("games") == 0) "Your wishlist is empty. Add some games first." else "Official stores already have the best price for everything on your wishlist.") else Empty("No deals right now", "Nothing beats the official stores with these filters. Try another platform or region.") }; return@Feed }
        val deals = !searching && !mine; val beats = list[0].d("was") != null
        if (mine && !searching) one("count") { Small("${list.size} of your ${d.i("games")} wishlist games have a cheaper key here.") } else if (deals) one("count") { Head(if (beats) "Today's deals" else "Popular games"); Small(if (beats) "Each one costs less than at every official PC store right now." else "There are no official console prices to compare with, so these are the cheapest keys for games people want most.") }
        val shown = if (!deals) list else when (sort) { "off" -> list.sortedByDescending { it.i("off") }; "price" -> list.sortedBy { it.d("price") ?: 1e9 }; "name" -> list.sortedBy { it.s("title")?.lowercase() }; else -> list }
        many(shown, { it.s("id") ?: it.hashCode() }) { k -> KeyCard(k, k.s("currency") ?: cur, if (searching) official[k.s("id")] else asGame(k)) }
        if (searching && (more ?: d.b("more"))) one("more") { Second(if (busy) "Loading…" else "Show more", Modifier.fillMaxWidth(), !busy) { go.act(null, { busy = it }) { val r = Api.get("/api/public/keyshop?q=${android.net.Uri.encode(asked)}&page=${page + 1}&$filters", false); page++; val have = list.map { it.s("id") }.toSet(); val new = r.list("items").filter { it.s("id") !in have }; extra.addAll(new); more = r.b("more"); compare(new) } } }
    }
}

@Composable private fun KeyCard(k: JSONObject, cur: String?, o: Official?) { val ctx = LocalContext.current; val title = k.s("title") ?: ""; val price = k.d("price")
    Panel(onClick = { ctx.web(k.s("url")) }, pad = 12.dp) {
        Row { Art(0, title, Modifier.width(104.dp), k.s("image"), round = 10.dp, ratio = 1.5f)
            Column(Modifier.weight(1f).padding(start = 12.dp), Arrangement.spacedBy(6.dp)) { T(title, bold = true, lines = 3)
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) { T((if (k.b("about")) "~" else "") + money(price, cur), size = 18.sp, bold = true, color = P.good); if (k.i("off") > 0) Pill("${k.i("off")}% less", P.good) } } }
        FlowRow(Modifier.padding(top = 10.dp), Arrangement.spacedBy(6.dp), Arrangement.spacedBy(6.dp)) { k.s("store")?.let { Pill(it) }; k.s("platform")?.let { Pill(it, P.muted) }; k.s("region")?.let { Pill(it, if (k.b("everywhere")) P.muted else P.warn) } }
        if (o != null && price != null) { val less = price < o.price; Row(Modifier.padding(top = 6.dp), verticalAlignment = Alignment.CenterVertically) { Small(if (less) "Best official price: ${money(o.price, o.currency ?: cur)} at ${o.shop}" else "Cheaper at ${o.shop}, an official store: ${money(o.price, o.currency ?: cur)}", Modifier.weight(1f), if (less) P.muted else P.accent); if (o.id != null) TextButton({ Nav.open(Page.Game(o.id, title)) }) { Text("Compare") } } }
    }
}
