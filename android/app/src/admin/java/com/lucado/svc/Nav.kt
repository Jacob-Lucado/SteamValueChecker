package com.lucado.svc

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Forum
import androidx.compose.material.icons.filled.Inbox
import androidx.compose.material.icons.filled.MonitorHeart
import androidx.compose.material.icons.filled.Groups
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.vector.ImageVector
import org.json.JSONObject

enum class Tab(val label: String, val icon: ImageVector) { Inbox("Waiting", Icons.Filled.Inbox), All("Chats", Icons.Filled.Forum), Team("Staff chat", Icons.Filled.Groups), Status("Status", Icons.Filled.MonitorHeart) }

/** A page opened on top of a tab. */
sealed interface Page {
    data class Live(val id: Long) : Page
    data class Ticket(val id: Long) : Page
    data class Idea(val id: Long) : Page
    data class Room(val id: String, val name: String) : Page
    data class Giveaway(val id: Long) : Page
    data class Simple(val id: String, val title: String) : Page
}

object Nav {
    var tab by mutableStateOf(Tab.Inbox)
    private val trails = Tab.entries.associateWith { mutableStateListOf<Page>() }
    val trail get() = trails.getValue(tab)
    fun open(p: Page) { if (trail.lastOrNull() != p) trail.add(p) }
    fun back(): Boolean = trail.isNotEmpty().also { if (it) trail.removeAt(trail.lastIndex) }
    fun go(t: Tab) { if (tab == t) trail.clear(); tab = t }
    fun reset() { trails.values.forEach { it.clear() }; tab = Tab.Inbox }

    /** Opens whatever a waiting thing is about. */
    fun to(kind: String, id: String, title: String = "") { when (kind) {
        "live" -> id.toLongOrNull()?.let { open(Page.Live(it)) }
        "ticket", "bug", "apply" -> id.toLongOrNull()?.let { open(Page.Ticket(it)) }
        "idea" -> id.toLongOrNull()?.let { open(Page.Idea(it)) }
        "report" -> open(Page.Simple("reports", "Reports"))
        "appeal" -> open(Page.Simple("appeals", "Appeals"))
        "team" -> open(Page.Room(id, roomName(id, title)))
        else -> { go(Tab.Status); trail.clear() }
    } }
    fun to(x: JSONObject) = to(x.s("kind") ?: "", x.s("id") ?: "", x.s("title") ?: "")
}
fun roomName(id: String, title: String) = if (id.startsWith("dm:")) title.ifEmpty { "Direct message" } else title.substringAfter(" in ", "").ifEmpty { "#$id" }
