package com.lucado.svc

import androidx.compose.foundation.layout.*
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
import java.util.Calendar

@Composable internal fun SquadCard(first: JSONObject, changed: () -> Unit) {
    var q by remember(first) { mutableStateOf(first) }; val go = rememberCoroutineScope(); val ctx = LocalContext.current; var busy by remember { mutableStateOf(false) }; var ask by remember { mutableStateOf(false) }
    val people = q.list("people"); val left = q.i("size") - people.size; val v = q.o("voice"); val id = q.i("id"); val starts = q.l("starts") ?: 0L
    Panel {
        Row(verticalAlignment = Alignment.CenterVertically) { Art(q.i("appid"), q.s("title") ?: "", Modifier.width(96.dp)); Column(Modifier.weight(1f).padding(start = 12.dp)) { T(q.s("title") ?: "", bold = true, size = 16.sp, lines = 2); Small((if (starts <= System.currentTimeMillis()) "On now" else dayTime(starts)) + (if (q.b("mic")) ", mic needed" else "")) } }
        q.s("note")?.takeIf { it.isNotBlank() }?.let { T(it, Modifier.padding(top = 10.dp)) }
        FlowRow(Modifier.padding(top = 10.dp), Arrangement.spacedBy(6.dp), Arrangement.spacedBy(6.dp), itemVerticalAlignment = Alignment.CenterVertically) { people.forEach { Face(it.s("avatar"), it.s("name") ?: "?", 32.dp) }; Small(if (left <= 0) "Full" else plural(left, "spot") + " left", Modifier.padding(start = 4.dp)) }
        FlowRow(Modifier.padding(top = 12.dp), Arrangement.spacedBy(10.dp), Arrangement.spacedBy(8.dp), itemVerticalAlignment = Alignment.CenterVertically) {
            if (v != null) { val url = v.s("url"); if (url != null) Primary("Join voice") { ctx.web(url) } else if (v.b("can")) Primary("Open voice", busy = busy) { go.act(null, { busy = it }) { val r = Api.post("/api/junkies/squad/voice", obj("id" to id)); ctx.web(r.s("url")); changed() } } else if (v.b("soon")) Small("Voice opens 30 minutes before") else if (v.s("needs") != null) Small("Sign in with Discord to use voice") }
            fun join(on: Boolean) = go.act(if (on) "You're in. ${q.o("host")?.s("name") ?: "The host"} knows." else null, { busy = it }) { Api.post("/api/junkies/squad/join", obj("id" to id, "on" to on)).o("squad")?.let { q = it }; changed() }
            if (q.b("mine")) Second("Call it off", color = P.bad) { ask = true } else if (q.b("inIt")) Second("Leave") { join(false) } else if (left > 0) Primary("I'm in", busy = busy) { join(true) }
            if (ask) AlertDialog({ ask = false }, { TextButton({ ask = false; join(false) }) { Text("Call it off", color = P.bad) } }, dismissButton = { TextButton({ ask = false }) { Text("Keep it") } }, title = { Text("Call this squad off?") }, text = { Text("Everyone who joined loses their spot.") })
        }
    }
}

/** Times people actually pick, so nobody has to fight a date picker. */
private fun times(): List<Pair<String, String>> { val h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY); return listOfNotNull("now" to "Right now", "1" to "In an hour", "2" to "In 2 hours", if (h < 19) "tonight" to "Tonight at 8" else null, "tomorrow" to "Tomorrow at 8") }
private fun startOf(k: String): Long? = when (k) { "now" -> null; "1", "2" -> System.currentTimeMillis() + k.toLong() * 3600_000; else -> Calendar.getInstance().apply { if (k == "tomorrow") add(Calendar.DATE, 1); set(Calendar.HOUR_OF_DAY, 20); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0) }.timeInMillis }

@Composable internal fun NewSquad(close: () -> Unit, crew: String? = null, startGame: Pair<Int, String>? = null, done: () -> Unit) {
    val go = rememberCoroutineScope(); var find by rememberSaveable { mutableStateOf("") }; var appid by rememberSaveable { mutableIntStateOf(startGame?.first ?: 0) }; var title by rememberSaveable { mutableStateOf(startGame?.second ?: "") }; var size by rememberSaveable { mutableIntStateOf(4) }; var at by rememberSaveable { mutableStateOf("now") }; var note by rememberSaveable { mutableStateOf("") }; var mic by rememberSaveable { mutableStateOf(false) }; var busy by remember { mutableStateOf(false) }
    var hits by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    LaunchedEffect(find) { if (find.trim().length < 2) { hits = emptyList(); return@LaunchedEffect }; delay(300); hits = try { Api.get("/api/junkies/search?games=1&q=" + java.net.URLEncoder.encode(find.trim(), "UTF-8"), false).list("games").take(6) } catch (_: ApiError) { emptyList() } catch (_: java.io.IOException) { emptyList() } }
    Panel {
        T("Start a squad", bold = true, size = 18.sp); Spacer(Modifier.height(12.dp))
        if (appid > 0) Row(verticalAlignment = Alignment.CenterVertically) { Art(appid, title, Modifier.width(96.dp)); T(title, Modifier.weight(1f).padding(horizontal = 12.dp), bold = true, lines = 2); TextButton({ appid = 0; find = "" }) { Text("Change") } }
        else { Field(find, { find = it.take(60) }, "Search for a game"); hits.forEach { g -> TextButton({ appid = g.i("appid"); title = g.s("title") ?: "" }, Modifier.fillMaxWidth()) { Text(g.s("title") ?: "", Modifier.fillMaxWidth()) } } }
        T("$size people, counting you", Modifier.padding(top = 14.dp)); Slider(size.toFloat(), { size = Math.round(it) }, valueRange = 2f..16f, steps = 13)
        Choices(times(), at) { at = it }
        Spacer(Modifier.height(12.dp)); Field(note, { note = it.take(140) }, "Anything they should know?"); Toggle("You need a mic", null, mic) { mic = it }
        Row(Modifier.padding(top = 10.dp), Arrangement.spacedBy(10.dp)) { Primary("Find my squad", busy = busy, enabled = appid > 0) { go.act("Your squad's up.", { busy = it }) { Api.post("/api/junkies/squad", obj("appid" to appid, "size" to size, "starts" to startOf(at), "note" to note, "mic" to mic, "crew" to crew)); done() } }; Second("Not now", onClick = close) }
    }
}
