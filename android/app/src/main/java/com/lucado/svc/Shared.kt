package com.lucado.svc

import android.app.Application
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.automirrored.outlined.OpenInNew
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.ImageLoader
import coil3.PlatformContext
import coil3.SingletonImageLoader
import coil3.network.okhttp.OkHttpNetworkFetcherFactory
import coil3.request.crossfade

// What both apps use: Steam Value Checker and Game Junkies are built from this folder, each with its own screens on top.

class SvcApp : Application(), SingletonImageLoader.Factory {
    override fun onCreate() { super.onCreate(); Api.start(this); themeChoice = Api.theme; hasPass = Api.pass; Alerts.channel(this); if (Api.signedIn) Alerts.schedule(this) }
    override fun newImageLoader(context: PlatformContext) = ImageLoader.Builder(context).components { add(OkHttpNetworkFetcherFactory(callFactory = { Api.http })) }.crossfade(true).build()
}

@Composable fun <X> Strip(list: List<X>, card: @Composable (X) -> Unit) = LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp)) { items(list) { card(it) } }
@Composable fun Cover(title: String, appid: Int, itad: String?, onClick: () -> Unit, url: String? = null, below: @Composable ColumnScope.() -> Unit) = Column(Modifier.width(210.dp).clip(RoundedCornerShape(16.dp)).background(P.panel).border(1.dp, P.line, RoundedCornerShape(16.dp)).clickable(onClick = onClick)) {
    Art(appid, title, Modifier.fillMaxWidth(), url, itad, 0.dp); Column(Modifier.padding(12.dp), Arrangement.spacedBy(4.dp)) { T(title, bold = true, lines = 1); below() }
}

/** The box at the bottom of a conversation. */
@Composable fun Composer(text: String, set: (String) -> Unit, hint: String, busy: Boolean, send: () -> Unit) = Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.Bottom) {
    OutlinedTextField(text, set, Modifier.weight(1f), placeholder = { Text(hint, color = P.muted) }, maxLines = 5, shape = RoundedCornerShape(16.dp), colors = OutlinedTextFieldDefaults.colors(unfocusedBorderColor = P.line, focusedBorderColor = P.accent, unfocusedContainerColor = P.panel, focusedContainerColor = P.panel))
    Spacer(Modifier.width(8.dp)); Primary("Send", busy = busy, enabled = text.isNotBlank(), onClick = send)
}

@Composable fun Item(icon: ImageVector, title: String, sub: String? = null, badge: Int = 0, web: Boolean = false, onClick: () -> Unit) = Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable(onClick = onClick).padding(horizontal = 6.dp, vertical = 13.dp), verticalAlignment = Alignment.CenterVertically) {
    Icon(icon, null, tint = P.accent); Column(Modifier.weight(1f).padding(horizontal = 14.dp)) { T(title, size = 15.5.sp); if (sub != null) Small(sub, lines = 2) }
    if (badge > 0) Badge(Modifier.padding(end = 8.dp)) { Text("$badge") }; Icon(if (web) Icons.AutoMirrored.Outlined.OpenInNew else Icons.AutoMirrored.Filled.KeyboardArrowRight, if (web) "Opens the site" else null, Modifier.size(if (web) 17.dp else 24.dp), P.muted)
}

/** Discord's own marks (**bold**, links) mean nothing here. */
fun plain(s: String) = s.replace(Regex("\\[([^\\]]+)]\\([^)]+\\)"), "$1").replace(Regex("\\*\\*|__|`|~~"), "").replace(Regex("<t:(\\d+)(:\\w)?>")) { day(it.groupValues[1].toLong() * 1000) }.replace(Regex("<[@#&!:][^>]*>"), "").trim()

@Composable fun Bubble(mine: Boolean, who: String?, text: String, at: Long?) = Row(Modifier.fillMaxWidth(), if (mine) Arrangement.End else Arrangement.Start) { Column(Modifier.widthIn(max = 320.dp).clip(RoundedCornerShape(18.dp)).background(if (mine) P.accent.copy(alpha = .22f) else P.panel).padding(horizontal = 14.dp, vertical = 10.dp)) { if (!mine && who != null) T(who, size = 12.5.sp, bold = true, color = P.accent); androidx.compose.foundation.text.selection.SelectionContainer { T(text, size = 15.sp) }; if (at != null) Small(ago(at)) } }
