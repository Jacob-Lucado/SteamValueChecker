package com.lucado.svc

import android.content.Context
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import org.json.JSONObject

/** What makes this app Game Junkies. */
object Flavor {
    const val name = "Game Junkies"; const val agent = "GameJunkies-Android"; const val app = "&app=gj"
    const val channel = "Replies and messages"; const val channelAbout = "Replies, mentions, followers, messages and squads that are about to start"
    val corner = 10.dp
    val display: FontFamily = FontFamily(Font(R.font.bricolage, FontWeight.Bold))
    /** Sale alerts and the rest belong to the Steam Value Checker app. */
    fun mine(c: Context, n: JSONObject) = n.s("type") == "social"
    suspend fun checked(c: Context) { NowWidget.draw(c, true) }
    fun radio() = Nav.open(Page.Simple("radio", "Radio"))
    fun person(c: Context, slug: String) { if (slug.isNotEmpty()) Nav.open(Page.Person(slug)) }
}
