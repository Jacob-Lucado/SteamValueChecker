package com.lucado.svc

import android.content.Context
import androidx.compose.ui.unit.dp
import org.json.JSONObject

/** What makes this app Steam Value Checker. Game Junkies has its own copy of this. */
object Flavor {
    const val name = "Steam Value Checker"; const val agent = "SteamValueChecker-Android"; const val app = ""
    const val channel = "Deals and replies"; const val channelAbout = "Sale alerts, free games, giveaways and answers from support"
    val corner = 18.dp; val display: androidx.compose.ui.text.font.FontFamily? = null
    /** Replies and messages from Game Junkies are left to its own app when that's on the phone too. */
    fun mine(c: Context, n: JSONObject) = !(n.s("url") ?: "").startsWith("/junkies") || try { c.packageManager.getPackageInfo("com.lucado.gamejunkies", 0); false } catch (_: Exception) { true }
    suspend fun checked(c: Context) { Api.get("/api/home"); WishWidget.refresh(c) }
    fun radio() = Nav.simple("radio", "Radio")
    fun person(c: Context, slug: String) = c.web("/junkies/u/$slug")
}
