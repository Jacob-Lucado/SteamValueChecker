package com.lucado.svc

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.MailOutline
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.vector.ImageVector
import org.json.JSONObject

enum class Tab(val label: String, val icon: ImageVector) { Home("Home", Icons.Filled.Home), Discover("Discover", Icons.Filled.Explore), Squads("Squads", Icons.Filled.Groups), Messages("Messages", Icons.Filled.MailOutline), You("You", Icons.Filled.AccountCircle) }

/** A page opened on top of a tab. */
sealed interface Page {
    data class Post(val id: Long) : Page
    data class Person(val slug: String) : Page
    data class Game(val appid: Int, val title: String = "Game") : Page
    data class Chat(val slug: String, val name: String = "") : Page
    data class Search(val query: String = "") : Page
    data class Tag(val tag: String) : Page
    data class Crew(val slug: String, val name: String = "Crew") : Page
    data class Shelf(val slug: String?) : Page
    data class Trophies(val slug: String?) : Page
    data class Follows(val slug: String, val way: String) : Page
    data class Squad(val appid: Int, val title: String, val crew: String? = null) : Page
    /** The box for a new post. Quote, reply, game and crew are all optional. */
    data class Write(val parent: Long = 0, val quote: Long = 0, val said: String = "", val appid: Int = 0, val game: String = "", val crew: String? = null) : Page
    data class Cup(val id: Int) : Page
    data class Simple(val id: String, val title: String) : Page
}

/** Where the person is. Each tab keeps its own trail, so switching tabs never loses your place. */
object Nav {
    var tab by mutableStateOf(Tab.Home)
    private val trails = Tab.entries.associateWith { mutableStateListOf<Page>() }
    val trail get() = trails.getValue(tab)
    fun open(p: Page) { if (trail.lastOrNull() != p) trail.add(p) }
    fun simple(id: String, title: String) = open(Page.Simple(id, title))
    fun back(): Boolean = trail.isNotEmpty().also { if (it) trail.removeAt(trail.lastIndex) }
    fun go(t: Tab) { if (tab == t) trail.clear(); tab = t }
    fun reset() { trails.values.forEach { it.clear() }; tab = Tab.Home }
}

/** The person signed in, as Game Junkies knows them. */
object Me {
    var data by mutableStateOf<JSONObject?>(null)
    /** Goes up after a new post, so lists look again. */
    var posted by mutableIntStateOf(0)
    val slug get() = data?.s("slug"); val joined get() = data?.b("joined") == true
    suspend fun refresh() { try { data = Api.get("/api/junkies/me") } catch (_: ApiError) { if (data == null) data = Api.kept("/api/junkies/me") } }
}
