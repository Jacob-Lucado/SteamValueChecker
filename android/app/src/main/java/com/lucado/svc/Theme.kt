package com.lucado.svc

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

/** The website's own colors, dark and light. */
data class Paint(val dark: Boolean, val bg: Color, val glow: Color, val panel: Color, val panel2: Color, val line: Color, val text: Color, val muted: Color, val accent: Color, val accent2: Color, val good: Color, val warn: Color, val bad: Color, val onAccent: Color) {
    val brand get() = Brush.linearGradient(listOf(accent, accent2))
}
val Night = Paint(true, Color(0xFF0F1724), Color(0xFF17304D), Color(0xFF162134), Color(0xFF1B2A40), Color(0x2494B0D6), Color(0xFFCDD9E8), Color(0xFF8FA2BA), Color(0xFF4DA3FF), Color(0xFF7C6CFF), Color(0xFF3DDC97), Color(0xFFF2B84B), Color(0xFFFF6B6B), Color(0xFF06121F))
val Day = Paint(false, Color(0xFFE4EAF3), Color(0xFFCBD9EC), Color(0xFFF4F7FB), Color(0xFFE6EDF6), Color(0x33142850), Color(0xFF1F2D44), Color(0xFF4A5C75), Color(0xFF165FC0), Color(0xFF6A55EC), Color(0xFF0B6B49), Color(0xFF8A5608), Color(0xFFB42B2B), Color.White)

val LocalPaint = staticCompositionLocalOf { Night }
val P: Paint @Composable get() = LocalPaint.current
var themeChoice by mutableStateOf("dark")

@Composable fun SvcTheme(content: @Composable () -> Unit) {
    val look = lookNow(); val dark = look?.paint?.dark ?: when (themeChoice) { "light" -> false; "system" -> isSystemInDarkTheme(); else -> true }
    val p = look?.paint ?: if (dark) Night else Day
    val c = (if (dark) darkColorScheme() else lightColorScheme()).copy(primary = p.accent, onPrimary = p.onAccent, secondary = p.accent2, background = p.bg, onBackground = p.text, surface = p.bg, onSurface = p.text, surfaceVariant = p.panel2, onSurfaceVariant = p.muted, outline = p.line, outlineVariant = p.line, error = p.bad,
        surfaceContainer = p.panel, surfaceContainerHigh = p.panel, surfaceContainerHighest = p.panel2, surfaceContainerLow = p.panel, secondaryContainer = p.accent.copy(alpha = .18f), onSecondaryContainer = p.accent, primaryContainer = p.panel2, onPrimaryContainer = p.text)
    val t = Typography()
    CompositionLocalProvider(LocalPaint provides p) {
        MaterialTheme(colorScheme = c, typography = t.copy(
            headlineMedium = TextStyle(fontFamily = Flavor.display, fontSize = 26.sp, lineHeight = 32.sp, fontWeight = FontWeight.Bold), titleLarge = TextStyle(fontFamily = Flavor.display, fontSize = 20.sp, lineHeight = 26.sp, fontWeight = FontWeight.Bold), titleMedium = TextStyle(fontSize = 16.sp, lineHeight = 22.sp, fontWeight = FontWeight.SemiBold),
            bodyMedium = TextStyle(fontSize = 14.5.sp, lineHeight = 21.sp), bodySmall = TextStyle(fontSize = 13.sp, lineHeight = 18.sp), labelLarge = TextStyle(fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold)), content = content)
    }
}
