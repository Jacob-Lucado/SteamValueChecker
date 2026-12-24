package com.lucado.svc

import android.content.Context
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import org.json.JSONObject

/** What makes this app the owner's desk. */
object Flavor {
    const val name = "Lucado Desk"; const val agent = "LucadoDesk-Android"; const val app = "&app=ad"
    const val channel = "Tickets, ideas and reports"; const val channelAbout = "Everything that waits for an answer, except live chat"
    val corner = 14.dp
    val display: FontFamily = FontFamily.SansSerif
    /** The site's own notifications belong to the other apps. This one asks the desk instead. */
    fun mine(c: Context, n: JSONObject) = false
    suspend fun checked(c: Context) { if (!Desk.duty) Desk.look(c, false) }
    fun radio() {}
    fun person(c: Context, slug: String) { if (slug.isNotEmpty()) c.web("/u/$slug") }
}
