package com.lucado.svc

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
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
import java.util.concurrent.TimeUnit

/** Notifications on the phone. The app looks for new ones every 15 minutes, the shortest Android allows, so no outside push service is involved. */
object Alerts {
    private const val CHANNEL = "alerts"
    var on by mutableStateOf(true); private set

    fun channel(c: Context) { on = Api.pushOn; c.getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel(CHANNEL, Flavor.channel, NotificationManager.IMPORTANCE_DEFAULT).apply { description = Flavor.channelAbout }) }
    fun schedule(c: Context) { if (Api.pushOn) WorkManager.getInstance(c).enqueueUniquePeriodicWork("alerts", ExistingPeriodicWorkPolicy.KEEP, PeriodicWorkRequestBuilder<Check>(15, TimeUnit.MINUTES).setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build()) }
    fun stop(c: Context) { WorkManager.getInstance(c).cancelUniqueWork("alerts"); c.getSystemService(NotificationManager::class.java).cancelAll() }
    fun turn(c: Context, yes: Boolean) { on = yes; Api.pushOn = yes; if (yes) schedule(c) else stop(c) }

    fun show(c: Context, id: Int, title: String, text: String?, type: String? = null, url: String? = null) {
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        val open = PendingIntent.getActivity(c, id, Intent(c, MainActivity::class.java).setAction("open").putExtra("go", "notifications").putExtra("type", type).putExtra("url", url), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        c.getSystemService(NotificationManager::class.java).notify(id, NotificationCompat.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_note).setColor(0xFF4DA3FF.toInt()).setContentTitle(title).setContentText(text).setStyle(NotificationCompat.BigTextStyle().bigText(text)).setContentIntent(open).setAutoCancel(true).build())
    }

    class Check(c: Context, p: WorkerParameters) : CoroutineWorker(c, p) {
        override suspend fun doWork(): Result {
            if (!Api.signedIn) return Result.success()
            return try {
                val list = Api.get("/api/notifications").list("items"); val top = list.maxOfOrNull { it.l("id") ?: 0 } ?: 0; val seen = Api.seen
                Api.seen = maxOf(top, seen)
                // the first look only learns where the list ends, so signing in doesn't set off a pile of old ones
                val fresh = if (seen < 0) emptyList() else list.filter { (it.l("id") ?: 0) > seen && !it.b("read") && Flavor.mine(applicationContext, it) }
                if (fresh.size > 4) show(applicationContext, 1, "${fresh.size} new notifications", fresh.take(5).joinToString("\n") { it.s("title") ?: "" })
                else fresh.forEach { show(applicationContext, it.i("id"), it.s("title") ?: Flavor.name, it.s("body")?.let(::plain), it.s("type"), it.s("url")) }
                Flavor.checked(applicationContext)
                Result.success()
            } catch (e: ApiError) { if (e.status == 401) Result.success() else Result.retry() } catch (_: Exception) { Result.success() }
        }
    }
}

