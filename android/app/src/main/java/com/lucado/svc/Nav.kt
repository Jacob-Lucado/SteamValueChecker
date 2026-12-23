package com.lucado.svc

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.Forum
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.LocalOffer
import androidx.compose.material.icons.filled.SportsEsports
import androidx.compose.ui.graphics.vector.ImageVector

enum class Tab(val label: String, val icon: ImageVector) { Home("Home", Icons.Filled.Home), Deals("Deals", Icons.Filled.LocalOffer), Library("Library", Icons.Filled.SportsEsports), Social("Social", Icons.Filled.Forum), You("You", Icons.Filled.AccountCircle) }

/** A page opened on top of a tab. */
sealed interface Page {
    data class Game(val id: String, val title: String, val appid: Int = 0) : Page
    data class Search(val query: String = "") : Page
    data class Post(val id: Long) : Page
    data class Ticket(val id: Long) : Page
    data class Simple(val id: String, val title: String) : Page
}

/** Where the person is. Each tab keeps its own trail, so switching tabs never loses your place. */
object Nav {
    var tab by mutableStateOf(Tab.Home)
    private val trails = Tab.entries.associateWith { mutableStateListOf<Page>() }
    /** The section open inside a tab, like Wishlist under Deals. */
    val section = mutableStateMapOf(Tab.Deals to "wishlist", Tab.Library to "games", Tab.Social to "feed")
    val trail get() = trails.getValue(tab)
    fun open(p: Page) { if (trail.lastOrNull() != p) trail.add(p) }
    fun simple(id: String, title: String) = open(Page.Simple(id, title))
    fun back(): Boolean = trail.isNotEmpty().also { if (it) trail.removeAt(trail.lastIndex) }
    fun go(t: Tab, sec: String? = null) { if (sec != null) { section[t] = sec; trails.getValue(t).clear() } else if (tab == t) trail.clear(); tab = t }
    fun reset() { trails.values.forEach { it.clear() }; tab = Tab.Home }
}
