package com.lucado.svc

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import org.json.JSONObject
import java.util.Calendar

/** Game Junkies in the app: who's around right now, and squads you can join, start and talk in. */
@Composable internal fun Junkies() {
    val l = rememberLoad("/api/junkies/squads"); val now = rememberLoad("/api/junkies/now"); val me = rememberLoad("/api/junkies/me"); var making by rememberSaveable { mutableStateOf(false) }; val ctx = LocalContext.current
    Feed(l, top = {
        if (me.data?.b("joined") == false) Empty("Pick a name first", "Game Junkies is the social side of the site. Make your page there and it fills itself in from Steam.", "Make my page") { ctx.web("/junkies") }
        else if (making) NewSquad({ making = false }) { making = false; l.reload() }
        else Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { Primary("Start a squad") { making = true }; Second("Open Game Junkies") { ctx.web("/junkies") } }
    }) { d ->
        val people = now.data?.list("people").orEmpty(); val all = d.list("squads"); val mine = all.filter { it.b("inIt") }; val rest = all.filter { !it.b("inIt") }
        if (mine.isNotEmpty()) { one("h1") { T("Your squads", size = 18.sp, bold = true) }; many(mine, { "m" + it.i("id") }) { SquadCard(it) { l.reload() } } }
        one("h2") { T(if (mine.isEmpty()) "Looking for people" else "Room for one more", size = 18.sp, bold = true) }
        if (rest.isEmpty()) one("e") { Empty("Nobody's looking right now", "Start one. Your followers see it on their timeline.") } else many(rest, { "s" + it.i("id") }) { SquadCard(it) { l.reload() } }
        if (people.isNotEmpty()) { one("h3") { T("Right now", size = 18.sp, bold = true) }
            many(people, { "p" + (it.o("by")?.s("slug") ?: it.hashCode()) }) { p -> val by = p.o("by"); val g = p.o("game"); val s = p.o("song"); Panel(onClick = { Flavor.person(ctx, by?.s("slug") ?: "") }, pad = 12.dp) { Row(verticalAlignment = Alignment.CenterVertically) { Face(by?.s("avatar"), by?.s("name") ?: "?", 40.dp)
                Column(Modifier.weight(1f).padding(start = 12.dp)) { T(by?.s("name") ?: "", bold = true, lines = 1); g?.s("title")?.let { Small("Playing $it", lines = 2) }; s?.s("title")?.let { Small("Listening to $it" + (s.s("artist")?.takeIf { a -> a.isNotBlank() }?.let { a -> " by $a" } ?: ""), lines = 2) } } } } } }
    }
}

