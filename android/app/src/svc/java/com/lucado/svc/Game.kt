package com.lucado.svc

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.NotificationsPaused
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.ShoppingCart
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.StarBorder
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONObject

/** Everything about one game: the price now and before, whether to wait, where to buy it, and the alert on it. */
@Composable fun GameScreen(p: Page.Game) {
    val l = rememberLoad("/api/game?id=" + android.net.Uri.encode(p.id)); val wish = rememberLoad("/api/wishlist", fresh = false); val lib = rememberLoad("/api/library", fresh = false)
    val ctx = LocalContext.current; val go = rememberCoroutineScope(); var busy by remember { mutableStateOf(false) }; var pc by rememberSaveable { mutableStateOf(false) }
    val row = wish.data?.list("rows")?.firstOrNull { it.s("itad_id") == p.id }; val own = lib.data?.list("rows")?.firstOrNull { it.s("itad_id") == p.id }
    suspend fun fresh() { Api.get("/api/wishlist"); wish.reload(); l.reload() }
    Feed(l) { d ->
        val cur = d.s("currency"); val appid = d.i("appid").takeIf { it > 0 } ?: p.appid; val title = d.s("title") ?: p.title
        val price = d.d("price"); val full = d.d("steam") ?: d.d("msrp"); val off = if (price != null && full != null && full > price + .004) Math.round((1 - price / full) * 100).toInt() else 0
        one("head") {
            Art(appid, title, Modifier.fillMaxWidth(), itad = p.id, round = 18.dp, ratio = banner(460f / 215f))
            Text(title, style = MaterialTheme.typography.headlineMedium, color = P.text)
            Price(price, full, cur, off, true)
            if (d.s("shop") != null) Small("Cheapest at ${d.s("shop")}" + (d.d("atl")?.takeIf { price != null && price <= it + .01 }?.let { ". That's its lowest price ever." } ?: "."))
            FlowRow(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                if (d.s("url") != null) Primary("Get it at ${d.s("shop") ?: "the store"}", icon = Icons.Filled.ShoppingCart) { ctx.web(d.s("url")) }
                if (row == null && !d.b("onWishlist") && !d.b("inLibrary")) Second("Add to wishlist", icon = Icons.Filled.Add, enabled = !busy) { go.act("$title is on your wishlist.", { busy = it }) { Api.post("/api/wishlist/add", obj("title" to title)); fresh() } }
                Second("Share", icon = Icons.Filled.Share) { ctx.share("$title: ${money(price, cur)}${d.s("shop")?.let { " at $it" } ?: ""}\n${if (appid > 0) "${Api.base}/game/$appid" else d.s("url") ?: Api.base}") }
            }
        }
        val a = d.o("advice")
        if (a != null) one("advice") { Panel { val c = when (a.s("verdict")) { "buy" -> P.good; "lean_buy" -> P.accent; else -> P.warn }; T(a.s("label") ?: "", size = 20.sp, bold = true, color = c); a.words("reasons").forEach { T(it, Modifier.padding(top = 6.dp)) } } }
        val pts = d.list("points").mapNotNull { x -> val t = x.l("t"); val v = x.d("price"); if (t != null && v != null) t to v else null }
        if (pts.size > 1) one("chart") { Panel { Text("Price history", Modifier.padding(bottom = 6.dp), style = MaterialTheme.typography.titleMedium, color = P.text); PriceLine(pts, cur) } }
        one("lows") { Tiles(listOf({ m -> Tile(money(d.d("atl"), cur), "Lowest ever", m) }, { m -> Tile(money(d.d("low1y"), cur), "Lowest in a year", m) }, { m -> Tile(money(d.d("low3m"), cur), "Lowest in 3 months", m) }, { m -> Tile(money(d.d("steam"), cur), "On Steam now", m) })) }
        if (row != null) one("alert") { WishBox(row, title, cur) { fresh() } }
        if (own != null) one("own") { Panel {
            Text("In your library", style = MaterialTheme.typography.titleMedium, color = P.text); Small(hours(own.i("minutes")) + " played" + (if (own.i("ach_total") > 0) ", ${own.i("ach_done")} of ${own.i("ach_total")} achievements" else "") + (own.d("paid")?.let { ", paid ${money(it, cur)}" } ?: "") + ".")
            StatusPick(own.s("status"), Modifier.padding(top = 10.dp)) { s -> go.act("Marked as ${statusName(s).lowercase()}.") { Api.post("/api/library/status", obj("itad_id" to p.id, "status" to s)); Api.get("/api/library"); lib.reload() } }
        } }
        val stores = d.list("stores")
        if (stores.isNotEmpty()) { one("sh") { Head("Every store") }; one("stores") { Panel(pad = 6.dp) { stores.forEach { s -> Line(s.s("shop") ?: "", s.d("price"), s.d("regular"), cur) { ctx.web(s.s("url")) } } } } }
        val keys = d.list("keys")
        if (keys.isNotEmpty()) one("keys") { Head("From key shops"); Panel(pad = 6.dp) { keys.forEach { k -> Line((k.s("store") ?: "") + if (k.b("official")) "" else " (not an official store)", k.d("price"), null, cur) { ctx.web(k.s("url")) } }; Small("Partner links. A purchase may earn this project a small commission, at no extra cost to you.", Modifier.padding(10.dp)) } }
        val more = d.list("free").map { "Free at ${it.s("shop")}" to it.s("url") } + d.list("bundles").map { "${it.s("title")}, ${money(it.d("price"), it.s("currency") ?: cur)} at ${it.s("shop")}" to it.s("url") }
        if (more.isNotEmpty()) one("bundles") { Head("Bundles and giveaways"); more.forEach { (t, u) -> Panel(onClick = { ctx.web(u) }) { T(t) } } }
        if (appid > 0) one("pc") { if (pc) CanIRun(appid) else Second("Can my PC run it?", Modifier.fillMaxWidth()) { pc = true } }
    }
}

@Composable private fun Line(shop: String, price: Double?, was: Double?, cur: String?, open: () -> Unit) = TextButton(open, Modifier.fillMaxWidth()) { T(shop, Modifier.weight(1f), lines = 2); Spacer(Modifier.width(10.dp)); Price(price, was, cur) }

/** The alert on a wishlist game. */
@Composable private fun WishBox(r: JSONObject, title: String, cur: String?, fresh: suspend () -> Unit) {
    val id = r.s("itad_id") ?: return; val go = rememberCoroutineScope()
    var type by remember(r) { mutableStateOf(r.s("trigger_type") ?: "any") }; var value by remember(r) { mutableStateOf(r.d("trigger_value")?.let { if (it % 1 == 0.0) "${it.toInt()}" else "$it" } ?: "") }
    var ask by remember { mutableStateOf(false) }; val quiet = (r.l("snoozed_until") ?: 0) > System.currentTimeMillis(); val star = r.b("priority")
    Panel {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) { Text("Your alert", style = MaterialTheme.typography.titleMedium, color = P.text); Small(if (quiet) "Quiet until ${day(r.l("snoozed_until"))}." else r.s("alert") ?: "") }
            IconButton({ go.act { Api.post("/api/wishlist/priority", obj("itad_id" to id, "starred" to !star)); fresh() } }) { Icon(if (star) Icons.Filled.Star else Icons.Outlined.StarBorder, if (star) "Remove the star" else "Star this game", tint = if (star) P.warn else P.muted) }
        }
        Choices(listOf("any" to "Any sale", "percent" to "% off or more", "price" to "A price or lower", "atl" to "All-time low"), type, Modifier.padding(top = 10.dp)) { type = it }
        if (type == "percent" || type == "price") Field(value, { value = it.filter { c -> c.isDigit() || c == '.' || c == ',' }.take(7) }, if (type == "percent") "Percent off" else "Your price in ${cur ?: "USD"}", Modifier.padding(top = 10.dp), number = true)
        FlowRow(Modifier.padding(top = 12.dp), Arrangement.spacedBy(10.dp), Arrangement.spacedBy(10.dp)) {
            Primary("Save alert", icon = Icons.Filled.NotificationsActive) { go.act("Alert saved.") { Api.post("/api/wishlist/alert", obj("itad_id" to id, "type" to type, "value" to value.replace(',', '.').toDoubleOrNull())); fresh() } }
            Second(if (quiet) "Turn alerts back on" else "Quiet for a week", icon = if (quiet) Icons.Filled.NotificationsActive else Icons.Filled.NotificationsPaused) { go.act(if (quiet) "Alerts are back on." else "No alerts for this one for a week.") { Api.post("/api/wishlist/snooze", obj("itad_id" to id, "days" to if (quiet) 0 else 7)); fresh() } }
            Second("Remove", icon = Icons.Outlined.Delete, color = P.bad) { ask = true }
        }
    }
    if (ask) AlertDialog({ ask = false }, { TextButton({ ask = false; go.act("$title is off your wishlist.") { Api.post("/api/wishlist/remove", obj("itad_id" to id)); fresh() } }) { Text("Remove", color = P.bad) } }, dismissButton = { TextButton({ ask = false }) { Text("Keep it") } }, title = { Text("Remove $title?") }, text = { Text("You won't get alerts for it any more. This doesn't change your Steam wishlist.") })
}

val statuses = listOf("backlog" to "Backlog", "playing" to "Playing", "played" to "Played", "finished" to "Finished", "dropped" to "Dropped")
fun statusName(s: String?) = statuses.firstOrNull { it.first == s }?.second ?: "Backlog"
@Composable fun StatusPick(now: String?, modifier: Modifier = Modifier, pick: (String) -> Unit) = Choices(statuses, now ?: "backlog", modifier) { pick(it) }

/** Compares a game's requirements with the PC saved on the account. */
@Composable fun CanIRun(appid: Int?, game: String? = null) {
    val path = if (appid != null) "/api/canirun?appid=$appid" else "/api/canirun?game=" + android.net.Uri.encode(game ?: ""); val l = rememberLoad(path); val go = rememberCoroutineScope()
    val d = l.data
    if (d == null) { if (l.error != null) Empty("No luck", l.error!!) else Small("Checking…"); return }
    val s = d.o("specs"); var edit by remember(d) { mutableStateOf(s == null) }; val r = d.o("result"); val label = r?.words("label").orEmpty()
    Panel {
        T(d.o("game")?.s("name") ?: "", bold = true, size = 17.sp)
        if (label.size >= 3) { T(label[1], Modifier.padding(top = 6.dp), 20.sp, when (r?.s("verdict")) { "great", "ok" -> P.good; "no" -> P.bad; else -> P.warn }, true); T(label[2]) }
        if (d.b("noReqs")) Small("Steam doesn't list requirements for this one.")
        val parts = r?.o("parts")
        for ((k, name) in listOf("cpu" to "Processor", "gpu" to "Graphics", "memory" to "Memory")) { val min = d.o("min")?.s(k); val rec = d.o("rec")?.s(k); if (min == null && rec == null) continue
            val st = parts?.o(if (k == "memory") "ram" else k)
            Column(Modifier.padding(top = 10.dp)) { Row(verticalAlignment = Alignment.CenterVertically) { T(name, Modifier.weight(1f), bold = true); when (st?.s("status")) { "rec" -> Pill("Great", P.good); "min" -> Pill("Enough", P.accent); "below" -> Pill("Too weak", P.bad) } }; if (st?.s("yours") != null) Small("Yours: ${st.s("yours")}", color = P.text); if (min != null) Small("Needs $min"); if (rec != null) Small("Better with $rec") }
        }
        if (edit) {
            var cpu by remember(d) { mutableStateOf(s?.s("cpu") ?: "") }; var gpu by remember(d) { mutableStateOf(s?.s("gpu") ?: "") }; var ram by remember(d) { mutableStateOf(s?.i("ramGB")?.takeIf { it > 0 }?.toString() ?: "") }
            Column(Modifier.padding(top = 14.dp), Arrangement.spacedBy(10.dp)) { T("Your PC", bold = true); Field(cpu, { cpu = it.take(80) }, "Processor, like Ryzen 5 5600"); Field(gpu, { gpu = it.take(80) }, "Graphics card, like RTX 3060"); Field(ram, { ram = it.filter(Char::isDigit).take(3) }, "Memory in GB", number = true); Primary("Save and check") { go.act("Saved. It's used for every game from now on.") { Api.post("/api/pcspecs", obj("cpu" to cpu, "gpu" to gpu, "ramGB" to ram.toIntOrNull())); l.reload() } } }
        } else Second("Change my PC", Modifier.padding(top = 14.dp)) { edit = true }
    }
}
