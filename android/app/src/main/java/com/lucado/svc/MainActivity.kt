package com.lucado.svc

import android.Manifest
import android.app.Application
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
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.shape.RoundedCornerShape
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
import coil3.ImageLoader
import coil3.PlatformContext
import coil3.SingletonImageLoader
import coil3.network.okhttp.OkHttpNetworkFetcherFactory
import coil3.request.crossfade
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch

class SvcApp : Application(), SingletonImageLoader.Factory {
    override fun onCreate() { super.onCreate(); Api.start(this); themeChoice = Api.theme; Alerts.channel(this); if (Api.signedIn) Alerts.schedule(this) }
    override fun newImageLoader(context: PlatformContext) = ImageLoader.Builder(context).components { add(OkHttpNetworkFetcherFactory(callFactory = { Api.http })) }.crossfade(true).build()
}

class MainActivity : ComponentActivity() {
    private val inbox = MutableStateFlow<Intent?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (BuildConfig.DEBUG) { intent.getStringExtra("base")?.let { Api.base = it }; intent.getStringExtra("cookie")?.let { Api.testCookie(it) } }
        if (savedInstanceState == null) inbox.value = intent
        setContent {
            SvcTheme {
                val p = P
                LaunchedEffect(p.dark) { val s = if (p.dark) SystemBarStyle.dark(Color.Transparent.toArgb()) else SystemBarStyle.light(Color.Transparent.toArgb(), Color.Transparent.toArgb()); enableEdgeToEdge(s, s) }
                val i by inbox.collectAsState()
                LaunchedEffect(i) { i?.let { handle(it) }; inbox.value = null }
                Surface(Modifier.fillMaxSize(), color = p.bg) { Box(Modifier.fillMaxSize().background(Brush.radialGradient(listOf(p.glow, Color.Transparent), androidx.compose.ui.geometry.Offset(200f, -100f), 1500f))) { if (Api.signedIn) Shell() else Welcome() } }
            }
        }
    }

    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); setIntent(intent); inbox.value = intent }

    /** Links into the app: the end of a sign-in, a shortcut, a notification, or a game shared from the Steam app. */
    private suspend fun handle(i: Intent) {
        val u = i.data
        if (u?.scheme == "svcapp") {
            val code = u.getQueryParameter("code")?.takeIf { it.length in 10..100 } ?: return
            try { Api.finishSignIn(code); Nav.reset(); Alerts.schedule(this); Say("You're signed in.") } catch (e: ApiError) { Say(e.message) }
            return
        }
        if (BuildConfig.DEBUG) i.getStringExtra("show")?.let { w -> // the screenshot check walks through every screen this way
            val (t, x) = w.split("/", limit = 2).let { it[0] to it.getOrNull(1) }
            if (t == "game") { Nav.go(Tab.Home); Nav.trail.clear(); Nav.open(Page.Game(x!!, "Hades", 1145360)) } else if (t == "page") { Nav.go(Tab.You); Nav.trail.clear(); Nav.simple(x!!, x.replaceFirstChar { it.uppercase() }) } else if (t == "find") { Nav.go(Tab.Home); Nav.trail.clear(); Nav.open(Page.Search(x!!)) } else { val tab = Tab.valueOf(t); Nav.go(tab, x); Nav.trail.clear() }
            return
        }
        when (i.getStringExtra("go") ?: u?.takeIf { it.scheme == "svc" }?.schemeSpecificPart) {
            "wishlist" -> Nav.go(Tab.Deals, "wishlist"); "free" -> Nav.go(Tab.Deals, "free"); "keyshop" -> Nav.go(Tab.Deals, "keyshop"); "search" -> { Nav.go(Tab.Home); Nav.open(Page.Search()) }
            "notifications" -> { Nav.go(Tab.You); Nav.simple("notifications", "Notifications") }; "radio" -> Nav.simple("radio", "Radio")
        }
        if (i.action == Intent.ACTION_SEND) i.getStringExtra(Intent.EXTRA_TEXT)?.let { t ->
            // the Steam app shares "Check out Hades on Steam! https://store.steampowered.com/app/1145360/Hades"
            val name = Regex("/app/\\d+/([^/?\\s]+)").find(t)?.groupValues?.get(1)?.replace('_', ' ')?.trim() ?: t.take(80)
            Nav.go(Tab.Home); Nav.open(Page.Search(name))
        }
    }
}

/** What people see before they sign in. */
@Composable fun Welcome() {
    val ctx = LocalContext.current; val bar = remember { SnackbarHostState() }
    LaunchedEffect(Unit) { Say.flow.collect { bar.showSnackbar(it) } }
    Scaffold(containerColor = Color.Transparent, snackbarHost = { SnackbarHost(bar) }) { pad ->
        Box(Modifier.padding(pad).fillMaxSize(), Alignment.Center) {
            Column(Modifier.widthIn(max = 440.dp).verticalScroll(rememberScrollState()).padding(28.dp), Arrangement.spacedBy(14.dp), Alignment.CenterHorizontally) {
                Image(painterResource(R.drawable.ic_fg), null, Modifier.size(132.dp).clip(RoundedCornerShape(32.dp)))
                Text("Steam Value Checker", style = MaterialTheme.typography.headlineMedium, color = P.text, textAlign = TextAlign.Center)
                T("Know what your library is worth, and hear about it the moment a game you want is cheap or free.", color = P.muted, align = TextAlign.Center)
                Spacer(Modifier.height(10.dp))
                Primary("Sign in through Steam", Modifier.fillMaxWidth()) { ctx.web(Api.signInUrl(false)) }
                Second("Sign in with Discord", Modifier.fillMaxWidth()) { ctx.web(Api.signInUrl(true)) }
                T("The sign-in opens in your browser. The app never sees your password.", Modifier.padding(top = 4.dp), 13.sp, P.muted, align = TextAlign.Center)
            }
        }
    }
}
@OptIn(ExperimentalMaterial3Api::class)
@Composable fun Shell() {
    val ctx = LocalContext.current; val bar = remember { SnackbarHostState() }
    LaunchedEffect(Unit) { Say.flow.collect { bar.currentSnackbarData?.dismiss(); launch { bar.showSnackbar(it, duration = SnackbarDuration.Short) } } }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { }
    LaunchedEffect(Unit) { if (Build.VERSION.SDK_INT >= 33 && Api.pushOn && ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) ask.launch(Manifest.permission.POST_NOTIFICATIONS) }
    val me = rememberLoad("/api/me"); val unread = me.data?.i("unread") ?: 0
    val wide = LocalConfiguration.current.screenWidthDp >= 720
    val keys = LocalSoftwareKeyboardController.current
    BackHandler(Nav.trail.isNotEmpty() || Nav.tab != Tab.Home) { if (!Nav.back()) Nav.tab = Tab.Home }
    val top = Nav.trail.lastOrNull()
    LaunchedEffect(top, Nav.tab) { keys?.hide() }
    Row(Modifier.fillMaxSize()) {
        if (wide) NavigationRail(containerColor = P.panel, modifier = Modifier.fillMaxHeight()) { Spacer(Modifier.height(12.dp)); for (t in Tab.entries) NavigationRailItem(Nav.tab == t, { Nav.go(t) }, { TabIcon(t, unread) }, label = { Text(t.label) }, colors = NavigationRailItemDefaults.colors(selectedTextColor = P.accent, selectedIconColor = P.accent)) }
        Scaffold(Modifier.weight(1f), containerColor = Color.Transparent, snackbarHost = { SnackbarHost(bar) },
            topBar = {
                TopAppBar(title = { Text(title(top), maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.titleLarge) },
                    navigationIcon = { if (top != null) IconButton({ Nav.back() }) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back") } },
                    actions = { if (top !is Page.Search) IconButton({ Nav.open(Page.Search()) }) { Icon(Icons.Filled.Search, "Find a game") }; if (top == null) IconButton({ Nav.simple("notifications", "Notifications") }) { BadgedBox({ if (unread > 0) Badge { Text(if (unread > 99) "99+" else "$unread") } }) { Icon(Icons.Outlined.Notifications, if (unread > 0) "Notifications, $unread new" else "Notifications") } } },
                    colors = TopAppBarDefaults.topAppBarColors(containerColor = Color.Transparent, titleContentColor = P.text, actionIconContentColor = P.text, navigationIconContentColor = P.text))
            },
            bottomBar = { Column { RadioBar(); if (!wide) NavigationBar(containerColor = P.panel, tonalElevation = 0.dp) { for (t in Tab.entries) NavigationBarItem(Nav.tab == t, { Nav.go(t) }, { TabIcon(t, unread) }, label = { Text(t.label, maxLines = 1, fontSize = 12.sp) }, colors = NavigationBarItemDefaults.colors(selectedTextColor = P.accent, selectedIconColor = P.accent)) } } }
        ) { pad ->
            Box(Modifier.padding(pad).consumeWindowInsets(pad).imePadding().fillMaxSize()) {
                Image(painterResource(R.drawable.logo), null, Modifier.align(Alignment.Center).size(320.dp).alpha(if (P.dark) .045f else .07f))
                val hold = rememberSaveableStateHolder(); val depth = Nav.trail.size
                AnimatedContent(Triple(Nav.tab, depth, top), Modifier.fillMaxSize(), transitionSpec = {
                    if (initialState.first != targetState.first) fadeIn() togetherWith fadeOut()
                    else { val d = if (targetState.second >= initialState.second) 1 else -1; (slideInHorizontally { d * it / 5 } + fadeIn()) togetherWith (slideOutHorizontally { -d * it / 5 } + fadeOut()) }
                }, label = "page") { (tab, n, page) -> hold.SaveableStateProvider("$tab/$n/$page") { if (page != null) Opened(page) else when (tab) { Tab.Home -> HomeScreen(me); Tab.Deals -> DealsScreen(); Tab.Library -> LibraryScreen(); Tab.Social -> SocialScreen(); Tab.You -> YouScreen(me) } } }
            }
        }
    }
}
@Composable private fun TabIcon(t: Tab, unread: Int) = BadgedBox({ if (t == Tab.You && unread > 0) Badge() }) { Icon(t.icon, null) }
private fun title(p: Page?) = when (p) { null -> if (Nav.tab == Tab.Home) "Steam Value Checker" else Nav.tab.label; is Page.Game -> p.title; is Page.Search -> "Find a game"; is Page.Post -> "Post"; is Page.Ticket -> "Ticket #${p.id}"; is Page.Simple -> p.title }

@Composable private fun Opened(p: Page) = when (p) {
    is Page.Game -> GameScreen(p); is Page.Search -> SearchScreen(p.query); is Page.Post -> PostScreen(p.id); is Page.Ticket -> TicketScreen(p.id); is Page.Simple -> SimpleScreen(p.id)
}
