package com.lucado.svc

import android.Manifest
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.*
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private val inbox = MutableStateFlow<Intent?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (BuildConfig.DEBUG) { intent.getStringExtra("base")?.let { Api.base = it }; intent.getStringExtra("cookie")?.let { Api.testCookie(it) }; intent.getStringExtra("look")?.let { themeChoice = it; hasPass = true } }
        if (savedInstanceState == null) inbox.value = intent
        setContent {
            SvcTheme {
                val p = P
                LaunchedEffect(p.dark) { val s = if (p.dark) SystemBarStyle.dark(Color.Transparent.toArgb()) else SystemBarStyle.light(Color.Transparent.toArgb(), Color.Transparent.toArgb()); enableEdgeToEdge(s, s) }
                val i by inbox.collectAsState()
                LaunchedEffect(i) { i?.let { handle(it) }; inbox.value = null }
                Surface(Modifier.fillMaxSize(), color = p.bg) { Backdrop { if (Api.signedIn) Shell() else Welcome() } }
            }
        }
    }
    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); setIntent(intent); inbox.value = intent }

    private suspend fun handle(i: Intent) {
        val u = i.data
        if (u?.scheme == "gjapp") {
            val code = u.getQueryParameter("code")?.takeIf { it.length in 10..100 } ?: return
            try { Api.finishSignIn(code); Me.data = null; Me.refresh(); Nav.reset(); Alerts.schedule(this); Say("You're signed in.") } catch (e: ApiError) { Say(e.message) }
            return
        }
        if (BuildConfig.DEBUG) i.getStringExtra("show")?.let { w -> // the screenshot check walks through every screen this way
            val (t, x) = w.split("/", limit = 2).let { it[0] to (it.getOrNull(1) ?: "") }; val tab = Tab.entries.firstOrNull { it.name == t }
            if (tab != null) { Nav.go(tab); Nav.trail.clear() } else { Nav.go(Tab.Home); Nav.trail.clear(); Nav.open(when (t) { "game" -> Page.Game(x.toInt()); "write" -> Page.Write(); "page" -> Page.Simple(x, x.replaceFirstChar { it.uppercase() }); "find" -> Page.Search(x); "shelf" -> Page.Shelf(x.ifEmpty { null }); "trophies" -> Page.Trophies(x.ifEmpty { null }); else -> pageFor("/junkies/$w") ?: Page.Simple("alerts", "Alerts") }) }
            return
        }
        if (i.getStringExtra("go") == "notifications") { val at = i.getStringExtra("url")?.let(::pageFor); if (at != null) Nav.open(at) else Nav.simple("alerts", "Alerts") }
    }
}

/** The screen for an address on the site, or null when the app has none. */
fun pageFor(url: String): Page? {
    val p = url.removePrefix(Api.base).substringBefore('?').substringBefore('#').trim('/').split('/'); if (p.firstOrNull() == "u" && p.size > 1) return Page.Person(p[1]); if (p.firstOrNull() != "junkies") return null
    val x = p.getOrNull(2) ?: ""
    return when (p.getOrNull(1)) { "post" -> x.toLongOrNull()?.let { Page.Post(it) }; "u" -> when (p.getOrNull(3)) { "shelf" -> Page.Shelf(x); "trophies" -> Page.Trophies(x); "followers", "following" -> Page.Follows(x, p[3]); else -> x.takeIf { it.isNotEmpty() }?.let { Page.Person(it) } }; "game" -> x.toIntOrNull()?.let { Page.Game(it) }; "messages" -> x.takeIf { it.isNotEmpty() }?.let { Page.Chat(it) }; "crews" -> if (x.isEmpty()) Page.Simple("crews", "Crews") else Page.Crew(x); "tag" -> Page.Tag(android.net.Uri.decode(x)); "shelf" -> Page.Shelf(null); "trophies" -> Page.Trophies(null); "alerts" -> Page.Simple("alerts", "Alerts"); "saved" -> Page.Simple("saved", "Saved"); "runs" -> Page.Simple("runs", "Runs"); "tonight" -> Page.Simple("tonight", "Tonight"); "cups" -> x.toIntOrNull()?.let { Page.Cup(it) } ?: Page.Simple("cups", "Cups"); "rate" -> Page.Simple("rate", "Rate your games"); "week" -> Page.Simple("week", "Your week"); "year" -> Page.Simple("year", "Your year"); else -> null }
}
/** Opens an address in the app when there's a screen for it, and in the browser when there isn't. */
fun openLink(ctx: Context, url: String) { if (url.substringBefore('?').trim('/').removePrefix(Api.base) == "junkies/squads") Nav.go(Tab.Squads) else pageFor(url)?.let { Nav.open(it) } ?: ctx.web(url) }

@Composable fun Welcome() {
    val ctx = LocalContext.current; val bar = remember { SnackbarHostState() }
    LaunchedEffect(Unit) { Say.flow.collect { bar.showSnackbar(it) } }
    Scaffold(containerColor = Color.Transparent, snackbarHost = { SnackbarHost(bar) }) { pad ->
        Box(Modifier.padding(pad).fillMaxSize(), Alignment.Center) {
            Column(Modifier.widthIn(max = 440.dp).verticalScroll(rememberScrollState()).padding(28.dp), Arrangement.spacedBy(14.dp), Alignment.Start) {
                Row(verticalAlignment = Alignment.CenterVertically) { Image(painterResource(R.drawable.mark), null, Modifier.size(52.dp)); Text("Game Junkies", Modifier.padding(start = 12.dp), color = P.text, fontFamily = Flavor.display, fontSize = 27.sp) }
                Text("Play more. Type less.", Modifier.padding(top = 18.dp), color = P.text, fontFamily = Flavor.display, fontSize = 42.sp, lineHeight = 46.sp)
                T("A social network for people who can't stop playing. Link Steam and your shelves, trophies and playtime fill themselves in.", size = 16.sp, color = P.muted)
                Spacer(Modifier.height(10.dp))
                Primary("Sign in through Steam", Modifier.fillMaxWidth()) { ctx.web(Api.signInUrl(false)) }
                Second("Sign in with Discord", Modifier.fillMaxWidth()) { ctx.web(Api.signInUrl(true)) }
                T("It's the same account as Steam Value Checker. The sign-in opens in your browser, so the app never sees your password.", Modifier.padding(top = 4.dp), 13.sp, P.muted)
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable fun Shell() {
    val ctx = LocalContext.current; val bar = remember { SnackbarHostState() }; val owner = LocalLifecycleOwner.current
    LaunchedEffect(Unit) { Say.flow.collect { bar.currentSnackbarData?.dismiss(); launch { bar.showSnackbar(it, duration = SnackbarDuration.Short) } } }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { }
    LaunchedEffect(Unit) { if (Build.VERSION.SDK_INT >= 33 && Api.pushOn && ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) ask.launch(Manifest.permission.POST_NOTIFICATIONS) }
    // the counts at the top stay right while the app is open
    LaunchedEffect(Unit) { if (Me.data == null) Me.data = Api.kept("/api/junkies/me"); owner.repeatOnLifecycle(Lifecycle.State.STARTED) { while (true) { Me.refresh(); delay(60_000) } } }
    val me = Me.data; val unread = me?.i("unread") ?: 0; val dms = me?.i("dms") ?: 0
    if (me != null && !Me.joined) { Scaffold(containerColor = Color.Transparent, snackbarHost = { SnackbarHost(bar) }) { pad -> Box(Modifier.padding(pad).imePadding().fillMaxSize()) { NamePage(true) } }; return }
    val wide = LocalConfiguration.current.screenWidthDp >= 720; val keys = LocalSoftwareKeyboardController.current; val top = Nav.trail.lastOrNull()
    BackHandler(Nav.trail.isNotEmpty() || Nav.tab != Tab.Home) { if (!Nav.back()) Nav.tab = Tab.Home }
    LaunchedEffect(top, Nav.tab) { if (top !is Page.Write) keys?.hide() }
    Row(Modifier.fillMaxSize()) {
        if (wide) NavigationRail(containerColor = P.panel, modifier = Modifier.fillMaxHeight()) { Spacer(Modifier.height(12.dp)); for (t in Tab.entries) NavigationRailItem(Nav.tab == t, { Nav.go(t) }, { TabIcon(t, dms) }, label = { Text(t.label) }, colors = NavigationRailItemDefaults.colors(selectedTextColor = P.accent, selectedIconColor = P.accent)) }
        Scaffold(Modifier.weight(1f), containerColor = Color.Transparent, snackbarHost = { SnackbarHost(bar) },
            floatingActionButton = { if (top == null && Nav.tab in listOf(Tab.Home, Tab.You) || top is Page.Game || top is Page.Crew || top is Page.Tag) FloatingActionButton({ Nav.open(when (top) { is Page.Game -> Page.Write(appid = top.appid, game = top.title); is Page.Crew -> Page.Write(crew = top.slug); is Page.Tag -> Page.Write(said = "#${top.tag} "); else -> Page.Write() }) }, containerColor = P.accent, contentColor = P.onAccent, shape = RoundedCornerShape(14.dp)) { Icon(Icons.Filled.Edit, "New post") } },
            topBar = {
                TopAppBar(title = { if (top == null && Nav.tab == Tab.Home) Row(verticalAlignment = Alignment.CenterVertically) { Image(painterResource(R.drawable.mark), null, Modifier.size(28.dp)); Text("Game Junkies", Modifier.padding(start = 9.dp), style = MaterialTheme.typography.titleLarge, maxLines = 1, overflow = TextOverflow.Ellipsis) } else Text(titleOf(top), maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.titleLarge) },
                    navigationIcon = { if (top != null) IconButton({ Nav.back() }) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back") } },
                    actions = { if (top !is Page.Search && top !is Page.Write) IconButton({ Nav.open(Page.Search()) }) { Icon(Icons.Filled.Search, "Search") }; if (top == null) IconButton({ Nav.simple("alerts", "Alerts") }) { BadgedBox({ if (unread > 0) Badge { Text(if (unread > 99) "99+" else "$unread") } }) { Icon(Icons.Outlined.Notifications, if (unread > 0) "Alerts, $unread new" else "Alerts") } } },
                    colors = TopAppBarDefaults.topAppBarColors(containerColor = Color.Transparent, titleContentColor = P.text, actionIconContentColor = P.text, navigationIconContentColor = P.text))
            },
            bottomBar = { Column { RadioBar(); if (!wide) NavigationBar(containerColor = P.panel, tonalElevation = 0.dp) { for (t in Tab.entries) NavigationBarItem(Nav.tab == t, { Nav.go(t) }, { TabIcon(t, dms) }, label = { Text(if (t == Tab.Messages) "Inbox" else t.label, maxLines = 1, fontSize = 12.sp, overflow = TextOverflow.Ellipsis) }, colors = NavigationBarItemDefaults.colors(selectedTextColor = P.accent, selectedIconColor = P.accent)) } } }
        ) { pad ->
            Box(Modifier.padding(pad).consumeWindowInsets(pad).imePadding().fillMaxSize()) {
                Image(painterResource(R.drawable.logo), null, Modifier.align(Alignment.Center).size(320.dp).alpha(if (P.dark) .045f else .07f))
                val hold = rememberSaveableStateHolder(); val depth = Nav.trail.size
                AnimatedContent(Triple(Nav.tab, depth, top), Modifier.fillMaxSize(), transitionSpec = {
                    if (initialState.first != targetState.first) fadeIn() togetherWith fadeOut()
                    else { val d = if (targetState.second >= initialState.second) 1 else -1; (slideInHorizontally { d * it / 5 } + fadeIn()) togetherWith (slideOutHorizontally { -d * it / 5 } + fadeOut()) }
                }, label = "page") { (tab, n, page) -> hold.SaveableStateProvider("$tab/$n/$page") { if (page != null) Opened(page) else when (tab) { Tab.Home -> HomeScreen(); Tab.Discover -> DiscoverScreen(); Tab.Squads -> SquadsScreen(); Tab.Messages -> ChatsScreen(); Tab.You -> Me.slug?.let { PersonScreen(it, true) } ?: Empty("Loading your page", "") } } }
            }
        }
    }
}
@Composable private fun TabIcon(t: Tab, dms: Int) = BadgedBox({ if (t == Tab.Messages && dms > 0) Badge { Text("$dms") } }) { Icon(t.icon, null) }
private fun titleOf(p: Page?) = when (p) { null -> Nav.tab.label; is Page.Post -> "Post"; is Page.Person -> "@${p.slug}"; is Page.Cup -> "Cup"; is Page.Game -> p.title; is Page.Chat -> p.name.ifEmpty { "@${p.slug}" }; is Page.Search -> "Search"; is Page.Tag -> "#${p.tag}"; is Page.Crew -> p.name; is Page.Shelf -> if (p.slug == null) "Your shelves" else "Shelves"; is Page.Trophies -> if (p.slug == null) "Your trophies" else "Trophies"; is Page.Follows -> if (p.way == "following") "Following" else "Followers"; is Page.Squad -> "Start a squad"; is Page.Write -> if (p.parent > 0) "Reply" else if (p.quote > 0) "Quote" else "New post"; is Page.Simple -> p.title }

@Composable private fun Opened(p: Page) = when (p) {
    is Page.Post -> PostScreen(p.id); is Page.Person -> PersonScreen(p.slug, false); is Page.Game -> GameScreen(p); is Page.Chat -> ChatScreen(p.slug); is Page.Search -> SearchScreen(p.query); is Page.Tag -> TagScreen(p.tag); is Page.Crew -> CrewScreen(p.slug); is Page.Shelf -> ShelfScreen(p.slug); is Page.Trophies -> TrophyScreen(p.slug); is Page.Follows -> FollowsScreen(p.slug, p.way)
    is Page.Squad -> Feed(null) { one { NewSquad({ Nav.back() }, p.crew, (p.appid to p.title).takeIf { p.appid > 0 }) { Nav.back(); Nav.go(Tab.Squads) } } }; is Page.Write -> WriteScreen(p)
    is Page.Cup -> CupScreen(p.id)
    is Page.Simple -> when (p.id) { "alerts" -> AlertsScreen(); "saved" -> SavedScreen(); "radio" -> RadioScreen(); "settings" -> SettingsScreen(); "name" -> NamePage(false); "crews" -> CrewsScreen(); "runs" -> RunsScreen(); "tonight" -> TonightScreen(); "cups" -> CupsScreen(); "rate" -> RateScreen(); "week" -> WeekScreen(); "year" -> YearScreen(); else -> Empty("Nothing here", "Go back and try again.") }
}
