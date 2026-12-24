package com.lucado.svc

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.app.NotificationCompat
import androidx.core.app.RemoteInput
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import org.json.JSONObject

/** Everything that waits for the owner, and the notifications about it. */
object Desk {
    private const val LIVE = "live"; private const val OTHER = "alerts"; const val DUTY = "duty"
    private lateinit var app: Context
    private val prefs by lazy { app.getSharedPreferences("desk", Context.MODE_PRIVATE) }
    private val turn = Mutex()

    var items by mutableStateOf<List<JSONObject>>(emptyList()); private set
    var live by mutableStateOf<JSONObject?>(null)
    var error by mutableStateOf<String?>(null)
    var loaded by mutableStateOf(false); private set
    /** The thing on the screen right now, like "live:12". It doesn't ring. */
    @Volatile var showing: String? = null
    private var v = ""

    private var dutyNow by mutableStateOf(false)
    val duty get() = dutyNow
    var lock: Boolean get() = prefs.getBoolean("lock", false); set(x) = prefs.edit().putBoolean("lock", x).apply()
    /** Kinds that stay quiet. They're still in the list. */
    var quiet: Set<String> get() = prefs.getStringSet("quiet", emptySet())!!.toSet(); set(x) = prefs.edit().putStringSet("quiet", x).apply()

    fun start(c: Context) {
        if (::app.isInitialized) return
        app = c.applicationContext; dutyNow = prefs.getBoolean("duty", false)
        c.getSystemService(NotificationManager::class.java).createNotificationChannels(listOf(
            NotificationChannel(LIVE, "Live chat", NotificationManager.IMPORTANCE_HIGH).apply { description = "Someone on the site is waiting for you"; enableVibration(true); vibrationPattern = longArrayOf(0, 250, 120, 250) },
            NotificationChannel(DUTY, "On duty", NotificationManager.IMPORTANCE_LOW).apply { description = "Shows that the app is listening"; setShowBadge(false) }))
    }

    fun setDuty(c: Context, on: Boolean) { start(c); dutyNow = on; prefs.edit().putBoolean("duty", on).apply(); if (on) Duty.go(c) else c.stopService(Intent(c, Duty::class.java)) }
    fun forget() { v = ""; items = emptyList(); live = null; loaded = false; error = null; prefs.edit().remove("told").apply(); app.getSystemService(NotificationManager::class.java).cancelAll() }

    /** Asks the site what's waiting. With `hold` the answer comes the moment something changes. */
    suspend fun look(c: Context, hold: Boolean) {
        start(c)
        val r = Api.hold("/api/admin/phone/wait?v=${if (hold) v else ""}&duty=${if (duty) 1 else 0}")
        turn.withLock { take(c, r) }
    }

    private fun take(c: Context, r: JSONObject) {
        v = r.s("v") ?: ""; val now = r.list("items"); items = now; live = r.o("live"); error = null; loaded = true
        val told = prefs.getStringSet("told", null)?.toSet(); val keys = now.mapNotNull { it.s("key") }.toSet()
        prefs.edit().putStringSet("told", keys).putStringSet("shown", now.map { tag(it) }.toSet()).apply()
        val nm = c.getSystemService(NotificationManager::class.java)
        // answered somewhere else, so its notification goes too
        val here = now.map { tag(it) }.toSet(); for (n in nm.activeNotifications) if (n.tag != null && n.tag !in here) nm.cancel(n.tag, n.id)
        // the first look only learns what's there, apart from someone who's waiting right now
        val fresh = now.filter { it.s("key") !in (told ?: emptySet()) && (told != null || it.s("kind") == "live") && it.s("kind") !in quiet && tag(it) != showing }
        if (Alerts.on) fresh.take(8).forEach { ring(c, it) }
    }
    fun tag(x: JSONObject) = "${x.s("kind")}:${x.s("id")}"

    fun ring(c: Context, x: JSONObject) {
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        val kind = x.s("kind") ?: ""; val id = x.s("id") ?: ""; val tag = tag(x); val live = kind == "live"
        val open = PendingIntent.getActivity(c, tag.hashCode(), Intent(c, MainActivity::class.java).setAction("open:$tag").putExtra("kind", kind).putExtra("id", id).putExtra("title", x.s("title")), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val b = NotificationCompat.Builder(c, if (live) LIVE else OTHER).setSmallIcon(R.drawable.ic_note).setColor(0xFFF2B84B.toInt()).setSubText(kindName(kind)).setContentTitle(x.s("title")).setContentText(x.s("body"))
            .setStyle(NotificationCompat.BigTextStyle().bigText(x.s("body"))).setContentIntent(open).setAutoCancel(true).setWhen(x.l("at") ?: System.currentTimeMillis()).setShowWhen(true)
            .setCategory(if (live) NotificationCompat.CATEGORY_MESSAGE else NotificationCompat.CATEGORY_STATUS).setPriority(if (live) NotificationCompat.PRIORITY_HIGH else NotificationCompat.PRIORITY_DEFAULT)
            // a locked phone says what it is, not what was written
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setPublicVersion(NotificationCompat.Builder(c, if (live) LIVE else OTHER).setSmallIcon(R.drawable.ic_note).setContentTitle(if (live) "Someone is waiting in live chat" else "${kindName(kind)}: something new").build())
        if (kind in ANSWERABLE) {
            val back = Intent(c, Answer::class.java).setAction("answer:$tag").putExtra("kind", kind).putExtra("id", id).putExtra("title", x.s("title"))
            val pi = PendingIntent.getBroadcast(c, tag.hashCode(), back, PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
            val say = RemoteInput.Builder("text").setLabel("Your answer").apply { if (live) setChoices(arrayOf("Hi, I'm here! Give me a second to look.", "Can you send a picture of that?", "That should be fixed. Reload and try again.")) }.build()
            b.addAction(NotificationCompat.Action.Builder(R.drawable.ic_note, "Answer", pi).addRemoteInput(say).setAllowGeneratedReplies(false).setAuthenticationRequired(true).build())
        }
        c.getSystemService(NotificationManager::class.java).notify(tag, 7, b.build())
    }

    /** Sends an answer to whatever kind of thing it is. */
    suspend fun answer(kind: String, id: String, text: String) { when (kind) {
        "live" -> Api.post("/api/admin/chat/live/send", obj("id" to id.toLong(), "body" to text))
        "team" -> Api.post("/api/admin/chat/send", obj("channel" to id, "body" to text))
        else -> Api.post("/api/admin/tickets/reply", obj("id" to id.toLong(), "body" to text))
    } }
    private val ANSWERABLE = setOf("live", "ticket", "bug", "apply", "team")
}

fun kindName(k: String?) = when (k) { "live" -> "Live chat"; "ticket" -> "Ticket"; "bug" -> "Bug report"; "apply" -> "Staff application"; "idea" -> "Feature request"; "report" -> "Report"; "appeal" -> "Appeal"; "team" -> "Staff chat"; "down" -> "Something's wrong"; else -> "Desk" }

/** An answer typed right in the notification. */
class Answer : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val text = RemoteInput.getResultsFromIntent(i)?.getCharSequence("text")?.toString()?.trim().orEmpty(); val kind = i.getStringExtra("kind") ?: return; val id = i.getStringExtra("id") ?: return
        if (text.isEmpty()) return
        val wait = goAsync(); val nm = c.getSystemService(NotificationManager::class.java); val tag = "$kind:$id"; Desk.start(c)
        CoroutineScope(Dispatchers.IO).launch {
            try { Desk.answer(kind, id, text); nm.cancel(tag, 7) }
            catch (e: Exception) { Desk.ring(c, obj("kind" to kind, "id" to id, "title" to "Your answer didn't send", "body" to "${e.message ?: "Try again."}\n\nYou wrote: $text", "at" to System.currentTimeMillis())) }
            finally { wait.finish() }
        }
    }
}

/** Back on duty after the phone restarts or the app is updated. */
class Woke : BroadcastReceiver() { override fun onReceive(c: Context, i: Intent) { Desk.start(c); if (Desk.duty && Api.signedIn) try { Duty.go(c) } catch (_: Exception) { } } }

/** On duty: keeps one line open to the site, so a live chat rings within a couple of seconds, screen on or off. */
class Duty : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main); private var job: Job? = null; private var awake: PowerManager.WakeLock? = null
    override fun onBind(i: Intent?): IBinder? = null

    private fun sign(text: String): Notification = NotificationCompat.Builder(this, Desk.DUTY).setSmallIcon(R.drawable.ic_note).setColor(0xFFF2B84B.toInt()).setContentTitle("You're on duty").setContentText(text).setOngoing(true).setShowWhen(false).setOnlyAlertOnce(true)
        .setContentIntent(PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)).addAction(0, "Go off duty", PendingIntent.getService(this, 1, Intent(this, Duty::class.java).setAction("off"), PendingIntent.FLAG_IMMUTABLE)).build()

    override fun onStartCommand(i: Intent?, flags: Int, startId: Int): Int {
        Desk.start(this)
        ServiceCompat.startForeground(this, 2, sign("Listening for live chats and tickets."), if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE else 0)
        if (i?.action == "off" || !Desk.duty || !Api.signedIn) { if (i?.action == "off") Desk.setDuty(this, false); stopSelf(); return START_NOT_STICKY }
        if (awake == null) awake = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "desk:duty").apply { setReferenceCounted(false); acquire() }
        if (job?.isActive != true) job = scope.launch {
            var bad = 0; var said = ""
            while (Desk.duty) {
                try { Desk.look(this@Duty, true); bad = 0 } catch (e: CancellationException) { throw e } catch (e: Exception) {
                    bad++; Desk.error = e.message
                    if ((e as? ApiError)?.status in listOf(401, 403)) { Desk.setDuty(this@Duty, false); break }
                }
                val n = Desk.items.size; val t = if (bad > 1) "Can't reach the site. Trying again." else if (n == 0) "Nothing is waiting." else "${plural(n, "thing")} waiting."
                if (t != said) { said = t; getSystemService(NotificationManager::class.java).notify(2, sign(t)) }
                if (bad > 0) delay(minOf(30_000L, 1500L * (1 shl minOf(bad, 5))))
            }
        }
        return START_STICKY
    }
    override fun onDestroy() { scope.cancel(); awake?.let { if (it.isHeld) it.release() }; super.onDestroy() }
    companion object { fun go(c: Context) = ContextCompat.startForegroundService(c, Intent(c, Duty::class.java)) }
}
