package com.lucado.svc

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.view.View
import android.widget.RemoteViews
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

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
