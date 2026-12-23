package com.lucado.svc

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.view.View
import android.widget.RemoteViews
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.app.NotificationCompat
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.util.concurrent.TimeUnit

/** Notifications on the phone. The app looks for new ones every 15 minutes, the shortest Android allows, so no outside push service is involved. */
object Alerts {
    private const val CHANNEL = "alerts"
    var on by mutableStateOf(true); private set

    fun channel(c: Context) { on = Api.pushOn; c.getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel(CHANNEL, "Deals and replies", NotificationManager.IMPORTANCE_DEFAULT).apply { description = "Sale alerts, free games, giveaways and answers from support" }) }
    fun schedule(c: Context) { if (Api.pushOn) WorkManager.getInstance(c).enqueueUniquePeriodicWork("alerts", ExistingPeriodicWorkPolicy.KEEP, PeriodicWorkRequestBuilder<Check>(15, TimeUnit.MINUTES).setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build()) }
    fun stop(c: Context) { WorkManager.getInstance(c).cancelUniqueWork("alerts"); c.getSystemService(NotificationManager::class.java).cancelAll() }
    fun turn(c: Context, yes: Boolean) { on = yes; Api.pushOn = yes; if (yes) schedule(c) else stop(c) }

    fun show(c: Context, id: Int, title: String, text: String?) {
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        val open = PendingIntent.getActivity(c, 1, Intent(c, MainActivity::class.java).setAction("open").putExtra("go", "notifications"), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        c.getSystemService(NotificationManager::class.java).notify(id, NotificationCompat.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_note).setColor(0xFF4DA3FF.toInt()).setContentTitle(title).setContentText(text).setStyle(NotificationCompat.BigTextStyle().bigText(text)).setContentIntent(open).setAutoCancel(true).build())
    }

    class Check(c: Context, p: WorkerParameters) : CoroutineWorker(c, p) {
        override suspend fun doWork(): Result {
            if (!Api.signedIn) return Result.success()
            return try {
                val list = Api.get("/api/notifications").list("items"); val top = list.maxOfOrNull { it.l("id") ?: 0 } ?: 0; val seen = Api.seen
                Api.seen = maxOf(top, seen)
                // the first look only learns where the list ends, so signing in doesn't set off a pile of old ones
                val fresh = if (seen < 0) emptyList() else list.filter { (it.l("id") ?: 0) > seen && !it.b("read") }
                if (fresh.size > 4) show(applicationContext, 1, "${fresh.size} new notifications", fresh.take(5).joinToString("\n") { it.s("title") ?: "" })
                else fresh.forEach { show(applicationContext, it.i("id"), it.s("title") ?: "Steam Value Checker", it.s("body")?.let(::plain)) }
                Api.get("/api/home"); WishWidget.refresh(applicationContext)
                Result.success()
            } catch (e: ApiError) { if (e.status == 401) Result.success() else Result.retry() } catch (_: Exception) { Result.success() }
        }
    }
}

/** The home screen widget: wishlist games that are at the price you asked for. */
class WishWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) {
        val done = goAsync()
        CoroutineScope(Dispatchers.IO).launch { try { if (Api.signedIn) try { Api.get("/api/home") } catch (_: ApiError) { }; draw(c) } finally { done.finish() } }
    }
    companion object {
        private val rows = listOf(R.id.r1, R.id.r2, R.id.r3, R.id.r4, R.id.r5); private val titles = listOf(R.id.t1, R.id.t2, R.id.t3, R.id.t4, R.id.t5); private val prices = listOf(R.id.p1, R.id.p2, R.id.p3, R.id.p4, R.id.p5)
        fun refresh(c: Context) { CoroutineScope(Dispatchers.IO).launch { draw(c) } }
        private suspend fun draw(c: Context) {
            val m = AppWidgetManager.getInstance(c); val ids = m.getAppWidgetIds(ComponentName(c, WishWidget::class.java)); if (ids.isEmpty()) return
            val w = if (Api.signedIn) Api.kept("/api/home")?.o("wishlist") else null; val hits = w?.list("hits").orEmpty().take(5)
            val v = RemoteViews(c.packageName, R.layout.widget)
            rows.forEachIndexed { i, r -> val g = hits.getOrNull(i); v.setViewVisibility(r, if (g == null) View.GONE else View.VISIBLE); if (g != null) { v.setTextViewText(titles[i], g.s("title")); v.setTextViewText(prices[i], money(g.d("price"), w?.s("currency"))) } }
            v.setViewVisibility(R.id.empty, if (hits.isEmpty()) View.VISIBLE else View.GONE); v.setTextViewText(R.id.empty, if (!Api.signedIn) "Sign in to see your wishlist here." else "Nothing is at your price right now.")
            v.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(c, 2, Intent(c, MainActivity::class.java).setAction("open").putExtra("go", "wishlist"), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            m.updateAppWidget(ids, v)
        }
    }
}
