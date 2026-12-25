package com.lucado.svc

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.browser.customtabs.CustomTabColorSchemeParams
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.text.DateFormat
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Currency
import java.util.Date
import java.util.Locale

// ---------- loading a page ----------
/** What a screen knows about its data: the last copy right away, then the fresh one. */
class Loader(val path: String?) {
    var data by mutableStateOf(path?.let { Api.now(it) }); internal set
    var error by mutableStateOf<String?>(null); internal set
    var busy by mutableStateOf(false); internal set
    internal var tick by mutableIntStateOf(0)
    fun reload() { tick++ }
}

@Composable fun rememberLoad(path: String?, fresh: Boolean = true): Loader {
    val l = remember(path) { Loader(path) }
    LaunchedEffect(l, l.tick) {
        if (path == null) return@LaunchedEffect
        if (l.data == null) l.data = Api.kept(path)
        if (!fresh && l.data != null && l.tick == 0) return@LaunchedEffect
        l.busy = true
        try { l.data = Api.get(path); l.error = null } catch (e: ApiError) { l.error = e.message } catch (e: org.json.JSONException) { l.error = "The site sent something the app didn't understand. An update may be needed." }
        l.busy = false
    }
    return l
}

// ---------- short messages at the bottom ----------
object Say { val flow = MutableSharedFlow<String>(extraBufferCapacity = 4); operator fun invoke(t: String?) { if (!t.isNullOrBlank()) flow.tryEmit(t) } }

/** Runs something that talks to the site and says what went wrong if it does. */
fun CoroutineScope.act(done: String? = null, busy: ((Boolean) -> Unit)? = null, block: suspend () -> Unit) = launch { busy?.invoke(true); try { block(); Say(done) } catch (e: ApiError) { Say(e.message) } catch (e: Exception) { if (e is kotlinx.coroutines.CancellationException) throw e; Say("That didn't work. Try again.") } finally { busy?.invoke(false) } }

// ---------- words and numbers ----------
fun money(v: Double?, cur: String? = "USD"): String {
    if (v == null) return "–"
    if (v == 0.0) return "Free"
    return try { NumberFormat.getCurrencyInstance(Locale.getDefault()).apply { currency = Currency.getInstance(cur ?: "USD") }.format(v) } catch (_: Exception) { "%.2f %s".format(v, cur ?: "") }
}
fun amount(v: Double?, cur: String?): String = if (v == 0.0) money(0.000001, cur) else money(v, cur)
fun count(n: Int): String = NumberFormat.getIntegerInstance().format(n)
fun hours(min: Int) = if (min < 60) "$min min" else "${count(min / 60)} h"
fun day(at: Long?): String = at?.let { DateFormat.getDateInstance(DateFormat.MEDIUM).format(Date(it)) } ?: ""
fun dayTime(at: Long?): String = at?.let { SimpleDateFormat("EEE, MMM d, h:mm a", Locale.getDefault()).format(Date(it)) } ?: ""
fun ago(at: Long?): String {
    if (at == null) return ""
    val m = (System.currentTimeMillis() - at) / 60000
    return when { m < 1 -> "now"; m < 60 -> "$m min"; m < 1440 -> "${m / 60} h"; m < 10080 -> "${m / 1440} d"; else -> SimpleDateFormat("MMM d", Locale.getDefault()).format(Date(at)) }
}
fun left(at: Long?): String {
    if (at == null) return ""
    val m = (at - System.currentTimeMillis()) / 60000
    return when { m <= 0 -> "ended"; m < 60 -> "$m min left"; m < 2880 -> "${m / 60} h left"; else -> "${m / 1440} days left" }
}
fun plural(n: Int, one: String, many: String = one + "s") = "${count(n)} ${if (n == 1) one else many}"

// ---------- leaving the app ----------
fun Context.web(url: String?) {
    if (url == null) return
    val full = if (url.startsWith("/")) Api.base + url else url
    if (!full.startsWith("https://") && !full.startsWith("http://localhost") && !full.startsWith("http://10.0.2.2")) return
    val c = CustomTabColorSchemeParams.Builder().setToolbarColor(Night.bg.toArgb()).build()
    try { CustomTabsIntent.Builder().setDefaultColorSchemeParams(c).setShowTitle(true).build().launchUrl(this, Uri.parse(full)) } catch (_: Exception) { try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(full)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: Exception) { Say("There's no browser to open that with.") } }
}
fun Context.share(text: String) = startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
fun Context.copy(text: String, label: String = "Copied.") { getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText(Flavor.name, text)); Say(label) }

// ---------- pieces ----------
@Composable fun T(text: String, modifier: Modifier = Modifier, size: TextUnit = 14.5.sp, color: Color = P.text, bold: Boolean = false, lines: Int = Int.MAX_VALUE, align: TextAlign? = null, strike: Boolean = false) =
    Text(text, modifier, color = color, fontSize = size, lineHeight = size * 1.4f, fontWeight = if (bold) FontWeight.SemiBold else FontWeight.Normal, maxLines = lines, overflow = TextOverflow.Ellipsis, textAlign = align, textDecoration = if (strike) TextDecoration.LineThrough else null)
@Composable fun Small(text: String, modifier: Modifier = Modifier, color: Color = P.muted, lines: Int = Int.MAX_VALUE) = T(text, modifier, 13.sp, color, lines = lines)
@Composable fun Head(text: String, modifier: Modifier = Modifier, more: (() -> Unit)? = null) = Row(modifier.fillMaxWidth().padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
    Text(text, Modifier.weight(1f), style = MaterialTheme.typography.titleLarge, color = P.text)
    if (more != null) TextButton(more) { Text("See all") }
}

@Composable fun Panel(modifier: Modifier = Modifier, onClick: (() -> Unit)? = null, pad: Dp = 16.dp, content: @Composable ColumnScope.() -> Unit) =
    Column(modifier.fillMaxWidth().clip(RoundedCornerShape(Flavor.corner)).background(P.panel).border(1.dp, P.line, RoundedCornerShape(Flavor.corner)).let { if (onClick != null) it.clickable(onClick = onClick) else it }.padding(pad), content = content)

@Composable fun Primary(text: String, modifier: Modifier = Modifier, busy: Boolean = false, enabled: Boolean = true, icon: ImageVector? = null, onClick: () -> Unit) {
    val on = enabled && !busy
    Row(modifier.heightIn(min = 48.dp).clip(RoundedCornerShape(14.dp)).background(if (on) P.brand else Brush.linearGradient(listOf(P.panel2, P.panel2))).clickable(on, onClick = onClick).padding(horizontal = 20.dp, vertical = 12.dp), Arrangement.Center, Alignment.CenterVertically) {
        val c = if (on) (if (P == Night) Color(0xFF07101C) else P.onAccent) else P.muted
        if (busy) CircularProgressIndicator(Modifier.size(18.dp), P.accent, 2.dp) else if (icon != null) Icon(icon, null, Modifier.size(19.dp), c)
        if (busy || icon != null) Spacer(Modifier.width(9.dp))
        Text(text, color = c, fontWeight = FontWeight.Bold, fontSize = 15.sp, textAlign = TextAlign.Center)
    }
}
@Composable fun Second(text: String, modifier: Modifier = Modifier, enabled: Boolean = true, icon: ImageVector? = null, color: Color = P.text, onClick: () -> Unit) =
    Row(modifier.heightIn(min = 44.dp).clip(RoundedCornerShape(14.dp)).background(P.panel2).border(1.dp, P.line, RoundedCornerShape(14.dp)).clickable(enabled, onClick = onClick).padding(horizontal = 16.dp, vertical = 10.dp), Arrangement.Center, Alignment.CenterVertically) {
        val c = if (enabled) color else P.muted
        if (icon != null) { Icon(icon, null, Modifier.size(18.dp), c); Spacer(Modifier.width(8.dp)) }
        Text(text, color = c, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, textAlign = TextAlign.Center)
    }

@Composable fun Pill(text: String, color: Color = P.accent, modifier: Modifier = Modifier) = Text(text, modifier.clip(RoundedCornerShape(8.dp)).background(color.copy(alpha = .15f)).padding(horizontal = 8.dp, vertical = 3.dp), color = color, fontSize = 12.sp, lineHeight = 16.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)

/** A row of choices that scrolls sideways when it doesn't fit. */
@Composable fun <K> Choices(options: List<Pair<K, String>>, picked: K, modifier: Modifier = Modifier, side: Dp = 0.dp, pick: (K) -> Unit) = Row(modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = side), Arrangement.spacedBy(8.dp)) {
    for ((k, label) in options) {
        val on = k == picked; val seen = remember { BringIntoViewRequester() }
        // the picked one is never left off the edge
        if (on) LaunchedEffect(picked) { seen.bringIntoView() }
        Text(label, Modifier.bringIntoViewRequester(seen).heightIn(min = 38.dp).clip(RoundedCornerShape(12.dp)).background(if (on) P.accent.copy(alpha = .2f) else P.panel).border(1.dp, if (on) P.accent.copy(alpha = .7f) else P.line, RoundedCornerShape(12.dp)).clickable { pick(k) }.padding(horizontal = 14.dp, vertical = 9.dp), color = if (on) P.accent else P.text, fontSize = 14.sp, fontWeight = if (on) FontWeight.SemiBold else FontWeight.Normal, maxLines = 1)
    }
}

@Composable fun Field(value: String, set: (String) -> Unit, label: String, modifier: Modifier = Modifier, lines: Int = 1, number: Boolean = false, onDone: (() -> Unit)? = null) = OutlinedTextField(value, set, modifier.fillMaxWidth(), label = { Text(label) }, singleLine = lines == 1, minLines = lines, shape = RoundedCornerShape(14.dp),
    keyboardOptions = KeyboardOptions(keyboardType = if (number) KeyboardType.Decimal else KeyboardType.Text, imeAction = if (onDone != null) ImeAction.Done else ImeAction.Default), keyboardActions = KeyboardActions(onDone = { onDone?.invoke() }),
    colors = OutlinedTextFieldDefaults.colors(unfocusedBorderColor = P.line, focusedBorderColor = P.accent, unfocusedContainerColor = P.panel, focusedContainerColor = P.panel, unfocusedLabelColor = P.muted))

@Composable fun Find(value: String, set: (String) -> Unit, hint: String, modifier: Modifier = Modifier, onSearch: (() -> Unit)? = null) = TextField(value, set, modifier.fillMaxWidth().semantics { contentDescription = hint }, placeholder = { Text(hint, color = P.muted, maxLines = 1, overflow = TextOverflow.Ellipsis) }, singleLine = true, shape = RoundedCornerShape(14.dp),
    leadingIcon = { Icon(Icons.Filled.Search, null, tint = P.muted) }, trailingIcon = { if (value.isNotEmpty()) IconButton({ set("") }) { Icon(Icons.Filled.Close, "Clear", tint = P.muted) } },
    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search), keyboardActions = KeyboardActions(onSearch = { onSearch?.invoke() }),
    colors = TextFieldDefaults.colors(unfocusedContainerColor = P.panel, focusedContainerColor = P.panel2, unfocusedIndicatorColor = Color.Transparent, focusedIndicatorColor = Color.Transparent))

@Composable fun Toggle(title: String, text: String? = null, on: Boolean, set: (Boolean) -> Unit) = Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable { set(!on) }.padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
    Column(Modifier.weight(1f).padding(end = 14.dp)) { T(title, bold = true); if (text != null) Small(text) }
    Switch(on, set)
}

@Composable fun Tile(value: String, label: String, modifier: Modifier = Modifier, color: Color = P.text, onClick: (() -> Unit)? = null) = Panel(modifier, onClick, 14.dp) { Text(value, color = color, fontSize = 21.sp, lineHeight = 26.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis); Small(label, lines = 2) }

/** Tiles side by side, two or more to a row depending on the screen. */
@Composable fun Tiles(items: List<@Composable (Modifier) -> Unit>) = BoxWithConstraints { val n = (maxWidth / 165.dp).toInt().coerceIn(2, 4).coerceAtMost(items.size.coerceAtLeast(1)); Column(verticalArrangement = Arrangement.spacedBy(10.dp)) { for (row in items.chunked(n)) Row(Modifier.height(IntrinsicSize.Max), Arrangement.spacedBy(10.dp)) { row.forEach { it(Modifier.weight(1f).fillMaxHeight()) }; repeat(n - row.size) { Spacer(Modifier.weight(1f)) } } } }

@Composable fun Empty(title: String, text: String, action: String? = null, onClick: () -> Unit = {}) = Panel { Column(Modifier.fillMaxWidth().padding(vertical = 14.dp), Arrangement.spacedBy(6.dp), Alignment.CenterHorizontally) { Text(title, style = MaterialTheme.typography.titleMedium, color = P.text, textAlign = TextAlign.Center); T(text, Modifier.widthIn(max = 420.dp), 13.5.sp, P.muted, align = TextAlign.Center); if (action != null) { Spacer(Modifier.height(6.dp)); Primary(action, onClick = onClick) } } }

/** A price the way the site shows it: now, before, and how much is off. */
@Composable fun Price(now: Double?, was: Double?, cur: String?, cut: Int = 0, big: Boolean = false, modifier: Modifier = Modifier) = FlowRow(modifier, Arrangement.spacedBy(7.dp), itemVerticalAlignment = Alignment.CenterVertically) {
    // worked out from the two prices when both are known, so the badge always matches what's next to it
    val off = if (was != null && now != null && was > now + .004) Math.round((1 - now / was) * 100).toInt() else cut
    T(if (now == null) "No price" else money(now, cur), size = if (big) 26.sp else 15.5.sp, bold = true, color = if (off > 0) P.good else P.text, lines = 1)
    if (was != null && now != null && was > now + .004) T(money(was, cur), size = if (big) 16.sp else 13.sp, color = P.muted, strike = true, lines = 1)
    if (off > 0) Pill("-$off%", P.good)
}

// ---------- pictures ----------
fun steamArt(appid: Int) = listOf("https://cdn.akamai.steamstatic.com/steam/apps/$appid/header.jpg", "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/$appid/header.jpg", "https://cdn.akamai.steamstatic.com/steam/apps/$appid/capsule_616x353.jpg")

/** The shape of a big picture at the top of a page: flatter on a phone held sideways, so the page itself still shows. */
@Composable fun banner(usual: Float) = if (LocalConfiguration.current.screenHeightDp < 480) usual.coerceAtLeast(4.2f) else usual

/** Where things will be, while they're on their way. */
@Composable fun Waiting(rows: Int = 3) { repeat(rows) { Box(Modifier.fillMaxWidth().height(64.dp).clip(RoundedCornerShape(16.dp)).background(P.panel)) } }

/** A game's picture. It tries the next place when one doesn't have it, and ends with the name on a gradient. */
@Composable fun Art(appid: Int, title: String, modifier: Modifier = Modifier, url: String? = null, itad: String? = null, round: Dp = 12.dp, ratio: Float? = 460f / 215f) {
    val list = remember(appid, url, itad) { listOfNotNull(url?.let { if (it.startsWith("/")) Api.base + it else it }) + (if (appid > 0) steamArt(appid) else emptyList()) + listOfNotNull(itad?.let { "https://assets.isthereanydeal.com/$it/banner400.jpg" }) }
    var at by remember(list) { mutableIntStateOf(0) }
    Box((if (ratio != null) modifier.aspectRatio(ratio) else modifier).clip(RoundedCornerShape(round)).background(Brush.linearGradient(listOf(P.panel2, P.glow))), Alignment.Center) {
        if (at < list.size) AsyncImage(list[at], null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop, onError = { at++ })
        else T(title, Modifier.padding(8.dp), 12.sp, P.muted, true, 2, TextAlign.Center)
    }
}
@Composable fun Face(url: String?, name: String, size: Dp = 40.dp) = Box(Modifier.size(size).clip(CircleShape).background(P.brand), Alignment.Center) { Text(name.take(1).uppercase(), color = Color.White, fontWeight = FontWeight.Bold); if (url != null) AsyncImage(url, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop) }

/** One game in a list. */
@Composable fun GameRow(title: String, appid: Int, onClick: () -> Unit, url: String? = null, itad: String? = null, end: (@Composable () -> Unit)? = null, below: @Composable ColumnScope.() -> Unit) = Panel(onClick = onClick, pad = 10.dp) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Art(appid, title, Modifier.width(116.dp), url, itad, 10.dp)
        Column(Modifier.weight(1f).padding(horizontal = 12.dp), Arrangement.spacedBy(3.dp)) { T(title, bold = true, lines = 2); below() }
        end?.invoke()
    }
}

/** A posted picture, whole and at its own shape. */
@Composable fun Photo(path: String, modifier: Modifier = Modifier) { var bad by remember(path) { mutableStateOf(false) }; if (!bad) AsyncImage(if (path.startsWith("/")) Api.base + path else path, "Picture", modifier.fillMaxWidth().heightIn(min = 80.dp, max = 460.dp).clip(RoundedCornerShape(12.dp)).background(P.panel2), contentScale = ContentScale.Fit, onError = { bad = true }) }

// ---------- the frame every screen sits in ----------
val gap = Arrangement.spacedBy(12.dp)

/** A scrolling page with pull to refresh, the loading and error states, and lines no wider than is comfortable to read. */
@Composable fun Feed(l: Loader?, state: LazyListState = rememberLazyListState(), top: (@Composable () -> Unit)? = null, body: LazyListScope.(JSONObject) -> Unit) {
    val pulled = l?.busy == true && l.data != null
    PullToRefreshBox(pulled, { l?.reload() }, Modifier.fillMaxSize()) {
        LazyColumn(Modifier.fillMaxSize(), state, PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 28.dp), verticalArrangement = gap, horizontalAlignment = Alignment.CenterHorizontally) {
            if (top != null) item(key = "top") { Wide { top() } }
            val d = l?.data
            if (l != null && l.error != null) item(key = "error") { Wide { if (d == null) Empty("That didn't load", l.error!!, "Try again") { l.reload() } else Small("Showing what was saved last. ${l.error}", color = P.warn) } }
            if (l != null && d == null && l.error == null) items(5) { Wide { Box(Modifier.fillMaxWidth().height(84.dp).clip(RoundedCornerShape(18.dp)).background(P.panel)) } }
            if (l != null && d == null && l.error == null) item(key = "slow") { Wide { var slow by remember { mutableStateOf(false) }; LaunchedEffect(l) { kotlinx.coroutines.delay(6000); slow = true }; if (slow) Small("Taking longer than usual. Still working on it.") } }
            if (d != null) body(d) else if (l == null) body(JSONObject())
        }
    }
}
@Composable fun Wide(content: @Composable ColumnScope.() -> Unit) = Column(Modifier.widthIn(max = 720.dp).fillMaxWidth(), gap, content = content)
fun LazyListScope.one(key: Any? = null, content: @Composable ColumnScope.() -> Unit) = item(key) { Wide(content) }
fun <X> LazyListScope.many(list: List<X>, key: ((X) -> Any)? = null, content: @Composable ColumnScope.(X) -> Unit) {
    // two rows with the same key would close the app, so a repeat gets its own
    val keys = key?.let { k -> val seen = HashMap<Any, Int>(); list.map { x -> val id = k(x); val n = seen.merge(id, 1, Int::plus)!!; if (n == 1) id else "$id again $n" } }
    items(list.size, keys?.let { { i: Int -> it[i] } }) { i -> Wide { content(list[i]) } }
}

// ---------- charts ----------
/** A price line you can drag along to read any day. */
@Composable fun PriceLine(points: List<Pair<Long, Double>>, cur: String?, modifier: Modifier = Modifier) {
    if (points.size < 2) return
    var at by remember(points) { mutableStateOf<Int?>(null) }
    val p = P; val t0 = points.first().first; val t1 = points.last().first.coerceAtLeast(t0 + 1)
    val hi = points.maxOf { it.second } * 1.05; val lo = points.minOf { it.second } * .9
    val pick = points[at ?: points.lastIndex]
    Column(modifier) {
        Row(verticalAlignment = Alignment.CenterVertically) { T(money(pick.second, cur), bold = true, size = 17.sp); Spacer(Modifier.width(8.dp)); Small(if (at == null) "today" else day(pick.first)) }
        fun near(x: Float, w: Float): Int { val t = t0 + ((x / w).coerceIn(0f, 1f) * (t1 - t0)).toLong(); return points.indexOfLast { it.first <= t }.coerceAtLeast(0) }
        Canvas(Modifier.fillMaxWidth().height(150.dp).padding(top = 8.dp).semantics { contentDescription = "Price history. Lowest ${money(points.minOf { it.second }, cur)}, highest ${money(points.maxOf { it.second }, cur)}." }
            .pointerInput(points) { detectTapGestures(onPress = { at = near(it.x, size.width.toFloat()); tryAwaitRelease(); at = null }) }
            .pointerInput(points) { detectHorizontalDragGestures(onDragEnd = { at = null }, onDragCancel = { at = null }) { c, _ -> at = near(c.position.x, size.width.toFloat()) } }) {
            fun x(t: Long) = (t - t0).toFloat() / (t1 - t0) * size.width
            fun y(v: Double) = (size.height - (v - lo) / (hi - lo).coerceAtLeast(.01) * size.height).toFloat()
            for (i in 0..3) drawLine(p.line, Offset(0f, size.height * i / 3), Offset(size.width, size.height * i / 3))
            // prices hold until they change, so the line goes in steps
            val line = Path().apply { moveTo(0f, y(points[0].second)); for (i in 1 until points.size) { lineTo(x(points[i].first), y(points[i - 1].second)); lineTo(x(points[i].first), y(points[i].second)) } }
            val area = Path().apply { addPath(line); lineTo(size.width, size.height); lineTo(0f, size.height); close() }
            drawPath(area, Brush.verticalGradient(listOf(p.accent.copy(alpha = .28f), Color.Transparent)))
            drawPath(line, p.accent, style = Stroke(2.dp.toPx()))
            val c = Offset(x(pick.first), y(pick.second)); if (at != null) drawLine(p.muted, Offset(c.x, 0f), Offset(c.x, size.height)); drawCircle(p.accent, 5.dp.toPx(), c); drawCircle(p.panel, 2.dp.toPx(), c)
        }
        Row(Modifier.fillMaxWidth().padding(top = 4.dp), Arrangement.SpaceBetween) { Small(day(t0)); Small("Drag to look back") }
    }
}

@Composable fun Meter(frac: Float, color: Color = P.accent, modifier: Modifier = Modifier) = Box(modifier.fillMaxWidth().height(7.dp).clip(CircleShape).background(P.panel2)) { Box(Modifier.fillMaxWidth(frac.coerceIn(0.01f, 1f)).fillMaxHeight().clip(CircleShape).background(color)) }

/** Bars with the value on top when tapped. */
@Composable fun Bars(items: List<Triple<String, Double, String>>, modifier: Modifier = Modifier) {
    val top = items.maxOfOrNull { it.second }?.coerceAtLeast(.01) ?: return; var at by remember(items) { mutableStateOf<Int?>(null) }
    Column(modifier) {
        Small(at?.let { "${items[it].first}: ${items[it].third}" } ?: "Tap a bar to see its amount.")
        Row(Modifier.fillMaxWidth().height(120.dp).padding(top = 6.dp), Arrangement.spacedBy(5.dp), Alignment.Bottom) { items.forEachIndexed { i, x -> Box(Modifier.weight(1f).fillMaxHeight().semantics { contentDescription = "${x.first}: ${x.third}" }.clickable { at = if (at == i) null else i }, Alignment.BottomCenter) { Box(Modifier.fillMaxWidth().fillMaxHeight((x.second / top).toFloat().coerceAtLeast(.015f)).clip(RoundedCornerShape(topStart = 5.dp, topEnd = 5.dp)).background(if (at == i) P.accent2 else P.accent)) } } }
        Row(Modifier.fillMaxWidth().padding(top = 4.dp), Arrangement.SpaceBetween) { Small(items.first().first); Small(items.last().first) }
    }
}
