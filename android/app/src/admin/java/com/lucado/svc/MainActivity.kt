package com.lucado.svc

import android.Manifest
import android.app.Activity
import android.app.KeyguardManager
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.*
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private val inbox = MutableStateFlow<Intent?>(null)
    private var open by mutableStateOf(false); private var left = 0L

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState); Desk.start(this); hasPass = true
        if (BuildConfig.DEBUG) { intent.getStringExtra("base")?.let { Api.base = it }; intent.getStringExtra("cookie")?.let { Api.testCookie(it) } }
        if (savedInstanceState == null) inbox.value = intent
        // customers' messages stay out of the recent apps picture while the lock is on
        if (Desk.lock) window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        if (Desk.duty && Api.signedIn) try { Duty.go(this) } catch (_: Exception) { }
        setContent {
            SvcTheme {
                val p = P
                LaunchedEffect(p.dark) { val s = if (p.dark) SystemBarStyle.dark(Color.Transparent.toArgb()) else SystemBarStyle.light(Color.Transparent.toArgb(), Color.Transparent.toArgb()); enableEdgeToEdge(s, s) }
                val i by inbox.collectAsState()
                LaunchedEffect(i) { i?.let { handle(it) }; inbox.value = null }
                Surface(Modifier.fillMaxSize(), color = p.bg) { Backdrop { if (!Api.signedIn) Welcome() else if (Desk.lock && !open) Locked { open = true } else Shell() } }
            }
        }
    }
    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); setIntent(intent); inbox.value = intent }
    override fun onStop() { super.onStop(); left = SystemClock.elapsedRealtime() }
    override fun onStart() { super.onStart(); if (left > 0 && SystemClock.elapsedRealtime() - left > 60_000) open = false }

    private suspend fun handle(i: Intent) {
        val u = i.data
        if (u?.scheme == "svcadmin") {
            val code = u.getQueryParameter("code")?.takeIf { it.length in 10..100 } ?: return
            try { Api.finishSignIn(code); Nav.reset(); Alerts.schedule(this); Say("You're signed in.") } catch (e: ApiError) { Say(e.message) }
            return
        }
        if (BuildConfig.DEBUG) i.getStringExtra("show")?.let { w -> val (t, x) = w.split("/", limit = 2).let { it[0] to (it.getOrNull(1) ?: "") }; val tab = Tab.entries.firstOrNull { it.name == t }; if (tab != null) { Nav.go(tab); Nav.trail.clear() } else { Nav.trail.clear(); if (t == "page") Nav.open(Page.Simple(x, x.replaceFirstChar { it.uppercase() })) else if (t == "giveaway") Nav.open(Page.Giveaway(x.toLong())) else Nav.to(t, x) }; return }
        i.getStringExtra("kind")?.let { Nav.go(Tab.Inbox); Nav.trail.clear(); Nav.to(it, i.getStringExtra("id") ?: "", i.getStringExtra("title") ?: "") }
    }
}

@Composable private fun Locked(done: () -> Unit) {
    val ctx = LocalContext.current; val km = remember { ctx.getSystemService(KeyguardManager::class.java) }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { if (it.resultCode == Activity.RESULT_OK) done() }
    @Suppress("DEPRECATION") fun go() { val i = km.createConfirmDeviceCredentialIntent(Flavor.name, "Unlock your desk"); if (i == null) done() else ask.launch(i) }
    LaunchedEffect(Unit) { go() }
    Box(Modifier.fillMaxSize(), Alignment.Center) { Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)) { Image(painterResource(R.drawable.mark), null, Modifier.size(72.dp)); T("Your desk is locked", size = 19.sp, bold = true); Primary("Unlock") { go() } } }
}

@Composable private fun Welcome() {
    val ctx = LocalContext.current; val bar = remember { SnackbarHostState() }
    LaunchedEffect(Unit) { Say.flow.collect { bar.showSnackbar(it) } }
    Scaffold(containerColor = Color.Transparent, snackbarHost = { SnackbarHost(bar) }) { pad ->
        Box(Modifier.padding(pad).fillMaxSize(), Alignment.Center) {
            Column(Modifier.widthIn(max = 440.dp).verticalScroll(rememberScrollState()).padding(28.dp), Arrangement.spacedBy(14.dp)) {
                Image(painterResource(R.drawable.mark), null, Modifier.size(64.dp))
                Text("Your desk, in your pocket", Modifier.padding(top = 10.dp), color = P.text, style = MaterialTheme.typography.headlineMedium, fontSize = 32.sp, lineHeight = 38.sp)
                T("Live chats, tickets, bug reports, staff applications, ideas, reports and your staff chat. Answer them from here.", size = 16.sp, color = P.muted)
                Spacer(Modifier.height(6.dp))
                Primary("Sign in with Discord", Modifier.fillMaxWidth()) { ctx.web(Api.signInUrl(true)) }
                Small("Only the owner's Discord account gets in. The sign-in opens in your browser, so the app never sees your password.")
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable private fun Shell() {
    val ctx = LocalContext.current; val bar = remember { SnackbarHostState() }; val owner = LocalLifecycleOwner.current; val keys = LocalSoftwareKeyboardController.current
    LaunchedEffect(Unit) { Say.flow.collect { bar.currentSnackbarData?.dismiss(); launch { bar.showSnackbar(it, duration = SnackbarDuration.Short) } } }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { }
    LaunchedEffect(Unit) { if (Build.VERSION.SDK_INT >= 33 && ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) ask.launch(Manifest.permission.POST_NOTIFICATIONS) }
    // off duty, the list still follows along while the app is open. On duty the service does it.
    LaunchedEffect(Unit) { owner.repeatOnLifecycle(Lifecycle.State.STARTED) { while (true) { if (Desk.duty) { delay(1500); continue }; try { Desk.look(ctx, true) } catch (e: CancellationException) { throw e } catch (e: Exception) { Desk.error = e.message; delay(5000) } } } }
    val wide = LocalConfiguration.current.screenWidthDp >= 720; val top = Nav.trail.lastOrNull()
    BackHandler(Nav.trail.isNotEmpty() || Nav.tab != Tab.Inbox) { if (!Nav.back()) Nav.tab = Tab.Inbox }
    LaunchedEffect(top, Nav.tab) { keys?.hide() }
    // what's on the screen doesn't ring
    val on = when (top) { is Page.Live -> listOf("live:${top.id}"); is Page.Room -> listOf("team:${top.id}"); is Page.Ticket -> listOf("ticket:${top.id}"); else -> emptyList() }.firstOrNull()
    LaunchedEffect(on) { owner.repeatOnLifecycle(Lifecycle.State.STARTED) { try { Desk.showing = on; kotlinx.coroutines.awaitCancellation() } finally { Desk.showing = null } } }
    Row(Modifier.fillMaxSize()) {
        if (wide) NavigationRail(containerColor = P.panel, modifier = Modifier.fillMaxHeight()) { Spacer(Modifier.height(12.dp)); for (t in Tab.entries) NavigationRailItem(Nav.tab == t, { Nav.go(t) }, { TabIcon(t) }, label = { Text(t.label) }, colors = NavigationRailItemDefaults.colors(selectedTextColor = P.accent, selectedIconColor = P.accent)) }
        Scaffold(Modifier.weight(1f), containerColor = Color.Transparent, snackbarHost = { SnackbarHost(bar) },
            topBar = {
                TopAppBar(title = { Text(titleOf(top), maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.titleLarge) },
                    navigationIcon = { if (top != null) IconButton({ Nav.back() }) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back") } },
                    actions = { if (top == null) IconButton({ Nav.open(Page.Simple("settings", "Settings")) }) { Icon(Icons.Outlined.Settings, "Settings") } },
                    colors = TopAppBarDefaults.topAppBarColors(containerColor = Color.Transparent, titleContentColor = P.text, actionIconContentColor = P.text, navigationIconContentColor = P.text))
            },
            bottomBar = { if (!wide && top == null) NavigationBar(containerColor = P.panel, tonalElevation = 0.dp) { for (t in Tab.entries) NavigationBarItem(Nav.tab == t, { Nav.go(t) }, { TabIcon(t) }, label = { Text(t.label, maxLines = 1, fontSize = 12.sp, overflow = TextOverflow.Ellipsis) }, colors = NavigationBarItemDefaults.colors(selectedTextColor = P.accent, selectedIconColor = P.accent)) } }
        ) { pad ->
            Box(Modifier.padding(pad).consumeWindowInsets(pad).imePadding().fillMaxSize()) {
                val hold = rememberSaveableStateHolder(); val depth = Nav.trail.size
                AnimatedContent(Triple(Nav.tab, depth, top), Modifier.fillMaxSize(), transitionSpec = {
                    if (initialState.first != targetState.first) fadeIn() togetherWith fadeOut()
                    else { val d = if (targetState.second >= initialState.second) 1 else -1; (slideInHorizontally { d * it / 5 } + fadeIn()) togetherWith (slideOutHorizontally { -d * it / 5 } + fadeOut()) }
                }, label = "page") { (tab, n, page) -> hold.SaveableStateProvider("$tab/$n/$page") { if (page != null) Opened(page) else when (tab) { Tab.Inbox -> InboxScreen(); Tab.All -> AllScreen(); Tab.Team -> TeamScreen(); Tab.Status -> StatusScreen() } } }
            }
        }
    }
}
@Composable private fun TabIcon(t: Tab) { val n = when (t) { Tab.Inbox -> Desk.items.count { it.s("kind") != "team" }; Tab.Team -> Desk.items.filter { it.s("kind") == "team" }.sumOf { it.i("n") }; else -> 0 }; BadgedBox({ if (n > 0) Badge { Text(if (n > 99) "99+" else "$n") } }) { Icon(t.icon, null) } }
private fun titleOf(p: Page?) = when (p) { null -> Nav.tab.label; is Page.Live -> "Live chat"; is Page.Ticket -> "Ticket #${p.id}"; is Page.Idea -> "Feature request"; is Page.Room -> p.name; is Page.Giveaway -> "Giveaway #${p.id}"; is Page.Simple -> p.title }
@Composable private fun Opened(p: Page) = when (p) {
    is Page.Live -> LiveScreen(p.id); is Page.Ticket -> TicketScreen(p.id); is Page.Idea -> IdeaScreen(p.id); is Page.Room -> RoomScreen(p.id); is Page.Giveaway -> GiveawayScreen(p.id)
    is Page.Simple -> when (p.id) { "reports" -> ReportsScreen(); "appeals" -> AppealsScreen(); "giveaways" -> GiveawaysScreen(); "errors" -> ErrorsScreen(); "settings" -> SettingsScreen(); else -> Empty("Nothing here", "Go back and try again.") }
}
