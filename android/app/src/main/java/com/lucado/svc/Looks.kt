package com.lucado.svc

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** A theme with its own colors, and for some a place behind the top of every screen. The website has the same ones. */
data class Look(val id: String, val name: String, val pass: Boolean, val place: Int, val paint: Paint)

val Looks = listOf(
    // looks:start
    Look("pit", "Pit garage", false, 0, Paint(true, Color(0xFF17131A), Color(0xFF3C2120), Color(0xFF221C26), Color(0xFF302A33), Color(0x29F0E6E4), Color(0xFFF0E6E4), Color(0xFFB9AAB6), Color(0xFFFFB02E), Color(0xFFFF6A3D), Color(0xFF3DDC97), Color(0xFFF2B84B), Color(0xFFFF6B6B), Color(0xFF1F1506))),
    Look("holo", "Holo card", true, 0, Paint(true, Color(0xFF131320), Color(0xFF362B40), Color(0xFF1D1D30), Color(0xFF2B2B3E), Color(0x29ECEAF8), Color(0xFFECEAF8), Color(0xFFAEABC9), Color(0xFFA8F0E0), Color(0xFFF0A8E8), Color(0xFF3DDC97), Color(0xFFF2B84B), Color(0xFFFF6B6B), Color(0xFF141D1B))),
    Look("woods", "Mushroom woods", false, R.drawable.look_woods, Paint(true, Color(0xFF1F150E), Color(0xFF43241C), Color(0xFF302118), Color(0xFF3E2F24), Color(0x29F3E2C9), Color(0xFFF3E2C9), Color(0xFFC9AD8C), Color(0xFFFFB454), Color(0xFFFF7466), Color(0xFF3DDC97), Color(0xFFF2B84B), Color(0xFFFF6B6B), Color(0xFF1F160A))),
    Look("crt", "Night terminal", true, 0, Paint(true, Color(0xFF050B08), Color(0xFF213216), Color(0xFF0A1711), Color(0xFF15271E), Color(0x29A9F5C4), Color(0xFFA9F5C4), Color(0xFF6BB98B), Color(0xFF5DFF9B), Color(0xFFB7FF5D), Color(0xFF3DDC97), Color(0xFFF2B84B), Color(0xFFFF6B6B), Color(0xFF0B1F13))),
    Look("snow", "Snow day", false, R.drawable.look_snow, Paint(false, Color(0xFFD5E6F2), Color(0xFFB8D3E4), Color(0xFFF7FBFE), Color(0xFFE7EDF2), Color(0x2917354E), Color(0xFF17354E), Color(0xFF456176), Color(0xFFC2253A), Color(0xFF1D6F9C), Color(0xFF237E56), Color(0xFF8A692B), Color(0xFFBB4F4F), Color(0xFFFFFFFF))),
    Look("road", "Rainbow road", true, R.drawable.look_road, Paint(true, Color(0xFF100B26), Color(0xFF211A49), Color(0xFF1B1540), Color(0xFF29234D), Color(0x29E4DEFA), Color(0xFFE4DEFA), Color(0xFFA79FD0), Color(0xFFFF6BCB), Color(0xFF7B6BFF), Color(0xFF3DDC97), Color(0xFFF2B84B), Color(0xFFFF6B6B), Color(0xFF1F0D18))),
    Look("setlist", "Set list", false, 0, Paint(false, Color(0xFFC9CED3), Color(0xFFABB0B5), Color(0xFFFBFCFC), Color(0xFFEBEDED), Color(0x291B2126), Color(0xFF1B2126), Color(0xFF55606A), Color(0xFF1F4FD8), Color(0xFF101418), Color(0xFF237E56), Color(0xFF8A692B), Color(0xFFBB4F4F), Color(0xFFFFFFFF))),
    Look("neon", "Neon club", false, R.drawable.look_neon, Paint(true, Color(0xFF120A2A), Color(0xFF381541), Color(0xFF201246), Color(0xFF2E2153), Color(0x29ECE2FF), Color(0xFFECE2FF), Color(0xFFB3A0E6), Color(0xFF35E2EA), Color(0xFFFF4FB8), Color(0xFF3DDC97), Color(0xFFF2B84B), Color(0xFFFF6B6B), Color(0xFF061B1C))),
    Look("vinyl", "Record shop", true, 0, Paint(true, Color(0xFF2B0D13), Color(0xFF491A1C), Color(0xFF40161E), Color(0xFF4D242B), Color(0x29FBE3D6), Color(0xFFFBE3D6), Color(0xFFD9A99B), Color(0xFFF4B740), Color(0xFFE8604C), Color(0xFF3DDC97), Color(0xFFF2B84B), Color(0xFFFF6B6B), Color(0xFF1D1608))),
    Look("blueprint", "Blueprint", false, 0, Paint(true, Color(0xFF123A78), Color(0xFF385A8E), Color(0xFF174689), Color(0xFF255291), Color(0x29E3EEFF), Color(0xFFE3EEFF), Color(0xFFB4CDF3), Color(0xFFFFD84D), Color(0xFFFFFFFF), Color(0xFF3DDC97), Color(0xFFF2B84B), Color(0xFFFF9999), Color(0xFF1F1A09))),
    Look("bubble", "Bubblegum", false, 0, Paint(false, Color(0xFFFFD0E4), Color(0xFFEABAE0), Color(0xFFFFF4F9), Color(0xFFF3E4EB), Color(0x294E1638), Color(0xFF4E1638), Color(0xFF874064), Color(0xFFB4176F), Color(0xFF7A46C9), Color(0xFF237E56), Color(0xFF8A692B), Color(0xFFBB4F4F), Color(0xFFFFFFFF))),
    Look("lava", "Cinder pit", true, R.drawable.look_lava, Paint(true, Color(0xFF1C0C09), Color(0xFF401414), Color(0xFF2F1612), Color(0xFF3D2420), Color(0x29FBDFD3), Color(0xFFFBDFD3), Color(0xFFD5A493), Color(0xFFFF7A3C), Color(0xFFFF3F4F), Color(0xFF3DDC97), Color(0xFFF2B84B), Color(0xFFFF6B6B), Color(0xFF1F0F07))),
    Look("crystal", "Crystal cave", false, R.drawable.look_crystal, Paint(true, Color(0xFF0A1A34), Color(0xFF1A2C54), Color(0xFF122B50), Color(0xFF20395C), Color(0x29DCEFFF), Color(0xFFDCEFFF), Color(0xFF97BBDA), Color(0xFF5FE0E4), Color(0xFF6F8DFF), Color(0xFF3DDC97), Color(0xFFF2B84B), Color(0xFFFF6B6B), Color(0xFF0B1B1B))),
    Look("desk", "Mixing desk", false, 0, Paint(false, Color(0xFFB7C1BC), Color(0xFF9EA8A3), Color(0xFFDFE5E2), Color(0xFFD1D7D4), Color(0x291C2321), Color(0xFF1C2321), Color(0xFF414D49), Color(0xFFB0360D), Color(0xFF1C2321), Color(0xFF1F6F4C), Color(0xFF7A5D26), Color(0xFFA54646), Color(0xFFFFFFFF))),
    Look("beige", "Beige box", false, 0, Paint(false, Color(0xFFC8C3B4), Color(0xFFAAB5A6), Color(0xFFE2DECF), Color(0xFFD5D1C2), Color(0x2923221C), Color(0xFF23221C), Color(0xFF54513F), Color(0xFF0B3F8F), Color(0xFF0B6B5E), Color(0xFF1F6F4C), Color(0xFF7A5D26), Color(0xFF9B4242), Color(0xFFFFFFFF))),
    Look("midnight", "Midnight", false, 0, Paint(true, Color(0xFF000000), Color(0xFF1F1629), Color(0xFF0D0E12), Color(0xFF1B1C21), Color(0x29D9DBE3), Color(0xFFD9DBE3), Color(0xFF9B9FAE), Color(0xFF8EA2FF), Color(0xFFC08BFF), Color(0xFF3DDC97), Color(0xFFF2B84B), Color(0xFFFF6B6B), Color(0xFF11131F))),
    // looks:end
)

/** Whether the account had a supporter pass the last time it was checked. */
var hasPass by mutableStateOf(false)
/** The theme that's on, or null for the plain dark and light. A supporter theme rests while there's no pass. */
fun lookNow(): Look? = Looks.firstOrNull { it.id == themeChoice && (!it.pass || hasPass) }

/** The background of every screen: the theme's place when it has one, and a soft glow. */
@Composable fun Backdrop(content: @Composable BoxScope.() -> Unit) {
    val p = P; val look = lookNow()
    Box(Modifier.fillMaxSize()) {
        if (look != null && look.place != 0) Box(Modifier.fillMaxWidth().height(330.dp)) {
            Image(painterResource(look.place), null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
            Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(p.bg.copy(alpha = .62f), p.bg.copy(alpha = .8f), p.bg))))
        }
        Box(Modifier.fillMaxSize().background(Brush.radialGradient(listOf(p.glow.copy(alpha = if (look?.place ?: 0 != 0) .35f else 1f), Color.Transparent), androidx.compose.ui.geometry.Offset(200f, -100f), 1500f)), content = content)
    }
}

/** Dark, light or a theme, on the settings page. */
@OptIn(ExperimentalLayoutApi::class)
@Composable fun LookPicker() {
    val ctx = LocalContext.current; var say by remember { mutableStateOf("") }
    LaunchedEffect(Unit) { try { val on = Api.get("/api/me?soft=1").b("supporter"); hasPass = on; Api.pass = on } catch (_: Exception) { } }
    fun use(id: String) { themeChoice = id; Api.theme = id; say = "" }
    T("Look", bold = true)
    Choices(listOf("dark" to "Dark", "light" to "Light", "system" to "Same as phone"), if (lookNow() != null) "" else if (themeChoice in setOf("light", "system")) themeChoice else "dark", Modifier.padding(top = 10.dp)) { use(it) }
    BoxWithConstraints(Modifier.fillMaxWidth().padding(top = 14.dp)) {
        val across = maxOf(2, (maxWidth / 128.dp).toInt()); val wide = (maxWidth - 10.dp * (across - 1)) / across
        FlowRow(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(12.dp), maxItemsInEachRow = across) {
            for (l in Looks) {
                val on = lookNow()?.id == l.id; val c = l.paint
                Column(Modifier.width(wide - 0.5.dp).clip(RoundedCornerShape(12.dp)).clickable(role = Role.RadioButton) { if (l.pass && !hasPass) say = l.name else use(l.id) }) {
                    Box(Modifier.fillMaxWidth().height(70.dp).clip(RoundedCornerShape(12.dp)).background(c.bg).border(if (on) 3.dp else 1.dp, if (on) P.accent else P.line, RoundedCornerShape(12.dp))) {
                        if (l.place != 0) Image(painterResource(l.place), null, Modifier.fillMaxWidth().height(40.dp), contentScale = ContentScale.Crop)
                        Row(Modifier.align(Alignment.BottomStart).padding(start = 9.dp, end = 9.dp).fillMaxWidth().height(42.dp).clip(RoundedCornerShape(topStart = 7.dp, topEnd = 7.dp)).background(c.panel).padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f), Arrangement.spacedBy(5.dp)) { Box(Modifier.width(38.dp).height(5.dp).background(c.text, CircleShape)); Box(Modifier.width(54.dp).height(4.dp).background(c.muted, CircleShape)) }
                            Box(Modifier.size(16.dp).background(c.brand, CircleShape))
                        }
                    }
                    T(l.name, Modifier.padding(start = 2.dp, top = 5.dp), 13.sp, bold = true, lines = 1); Small(if (on) "On now" else if (l.pass) "Supporter" else " ", Modifier.padding(start = 2.dp), lines = 1)
                }
            }
        }
    }
    if (say.isNotEmpty()) { Small("$say comes with a supporter pass. One pass opens the extra themes here, on the site and in Streamify and Lucado Booster.", Modifier.padding(top = 10.dp)); Primary("See the pass", Modifier.padding(top = 8.dp)) { ctx.web("/tip") } }
}
