package com.lucado.svc

import android.content.Context
import android.os.Build
import android.util.Base64
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

class ApiError(val status: Int, message: String) : IOException(message)

/** Talks to the website. Everything the app shows comes from the same place the site gets it, so the two always agree. */
object Api {
    var base = "https://steamvaluechecker.com"
    private lateinit var app: Context
    private val prefs by lazy { app.getSharedPreferences("svc", Context.MODE_PRIVATE) }
    private val json = "application/json; charset=utf-8".toMediaType()
    private val memory = ConcurrentHashMap<String, JSONObject>()
    private val store by lazy { File(app.filesDir, "pages").apply { mkdirs() } }

    /** Whether someone is signed in. The screens follow this. */
    var signedIn by mutableStateOf(false); private set

    /** Only the sign-in cookie is kept, and only this app can read it. */
    private val jar = object : CookieJar {
        override fun loadForRequest(url: HttpUrl): List<Cookie> = prefs.getString("cookie", null)?.let { Cookie.parse(url, it) }?.takeIf { it.expiresAt > System.currentTimeMillis() && it.matches(url) }?.let { listOf(it) } ?: emptyList()
        override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
            val c = cookies.firstOrNull { it.name == "svc_session" } ?: return
            if (c.expiresAt < System.currentTimeMillis() || c.value.isEmpty()) prefs.edit().remove("cookie").apply() else prefs.edit().putString("cookie", c.toString()).apply()
        }
    }

    val http: OkHttpClient by lazy {
        OkHttpClient.Builder().cookieJar(jar).connectTimeout(15, TimeUnit.SECONDS).readTimeout(45, TimeUnit.SECONDS).addInterceptor { c ->
            c.proceed(c.request().newBuilder().header("User-Agent", "${Flavor.agent}/${BuildConfig.VERSION_NAME} (${Build.MODEL.filter { it.code in 32..126 && it !in "();" }}; Android ${Build.VERSION.RELEASE})").build())
        }.build()
    }

    fun start(context: Context) { app = context.applicationContext; signedIn = prefs.contains("cookie") }

    private fun call(req: Request, client: OkHttpClient = http): String {
        val res = try { client.newCall(req).execute() } catch (e: IOException) { throw ApiError(0, "Can't reach the site. Check your connection.") }
        res.use {
            // the connection can also go halfway through an answer
            val text = try { it.body.string() } catch (_: IOException) { throw ApiError(0, "The connection dropped. Try again.") }
            if (it.isSuccessful) return text
            val said = try { JSONObject(text).s("error") } catch (_: Exception) { null }
            if (it.code == 401 && req.url.encodedPath != "/auth/app/token") signedOut()
            throw ApiError(it.code, said ?: if (it.code >= 500) "The site is having trouble. Try again in a minute." else "That didn't work (${it.code}).")
        }
    }

    private fun name(path: String) = MessageDigest.getInstance("SHA-256").digest(path.toByteArray()).joinToString("") { "%02x".format(it) }.take(32)

    /** The last answer for a page, from memory or from the phone, so pages open at once and still work without a connection. */
    suspend fun kept(path: String): JSONObject? = memory[path] ?: withContext(Dispatchers.IO) { try { File(store, name(path)).takeIf { it.exists() }?.let { JSONObject(it.readText()) }?.also { memory[path] = it } } catch (_: Exception) { null } }
    fun now(path: String): JSONObject? = memory[path]

    suspend fun get(path: String, keep: Boolean = true): JSONObject = withContext(Dispatchers.IO) {
        val text = call(Request.Builder().url(base + path).build())
        val o = JSONObject(text)
        if (keep) { memory[path] = o; try { File(store, name(path)).writeText(text) } catch (_: Exception) { } }
        o
    }

    suspend fun post(path: String, body: JSONObject = JSONObject()): JSONObject = withContext(Dispatchers.IO) {
        JSONObject(call(Request.Builder().url(base + path).header("X-Requested-With", "dashboard").post(body.toString().toRequestBody(json)).build()))
    }

    private val patient by lazy { http.newBuilder().readTimeout(75, TimeUnit.SECONDS).build() }
    /** A question the site may hold on to until there's something to say. */
    suspend fun hold(path: String): JSONObject = withContext(Dispatchers.IO) { JSONObject(call(Request.Builder().url(base + path).build(), patient)) }
    /** Sends a picture as it is. */
    suspend fun upload(path: String, data: ByteArray): JSONObject = withContext(Dispatchers.IO) { JSONObject(call(Request.Builder().url(base + path).header("X-Requested-With", "dashboard").post(data.toRequestBody("application/octet-stream".toMediaType())).build())) }

    suspend fun bytes(path: String): ByteArray = withContext(Dispatchers.IO) {
        val res = try { http.newCall(Request.Builder().url(base + path).build()).execute() } catch (e: IOException) { throw ApiError(0, "Can't reach the site. Check your connection.") }
        res.use { if (!it.isSuccessful) throw ApiError(it.code, "That picture didn't load."); try { it.body.bytes() } catch (_: IOException) { throw ApiError(0, "The connection dropped. Try again.") } }
    }

    // ---- signing in: the browser does it, the app only gets a code that's useless to anyone else ----
    private fun b64(b: ByteArray) = Base64.encodeToString(b, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
    fun signInUrl(discord: Boolean): String {
        val verifier = b64(ByteArray(48).also { SecureRandom().nextBytes(it) })
        prefs.edit().putString("verifier", verifier).apply()
        return "$base/auth/app?c=" + b64(MessageDigest.getInstance("SHA-256").digest(verifier.toByteArray())) + Flavor.app + if (discord) "&m=discord" else ""
    }

    suspend fun finishSignIn(code: String) {
        val v = prefs.getString("verifier", null) ?: throw ApiError(400, "That sign-in ran out. Press sign in again.")
        prefs.edit().remove("verifier").apply()
        post("/auth/app/token", obj("code" to code, "verifier" to v))
        if (!prefs.contains("cookie")) throw ApiError(500, "The site didn't finish the sign-in. Try again.")
        signedIn = true
    }

    private fun signedOut() { prefs.edit().remove("cookie").remove("seen").apply(); memory.clear(); store.listFiles()?.forEach { it.delete() }; signedIn = false }
    suspend fun signOut() { try { post("/auth/logout") } catch (_: Exception) { }; withContext(Dispatchers.IO) { signedOut() } }

    var seen: Long get() = prefs.getLong("seen", -1); set(v) = prefs.edit().putLong("seen", v).apply()
    var pushOn: Boolean get() = prefs.getBoolean("push", true); set(v) = prefs.edit().putBoolean("push", v).apply()
    /** Stations with a star, by address. */
    var radioKept: Set<String> get() = prefs.getStringSet("stations", emptySet())!!.toSet(); set(v) { prefs.edit().putStringSet("stations", v).apply() }
    var radioShown: Boolean get() = prefs.getBoolean("hear", false); set(v) { prefs.edit().putBoolean("hear", v).apply() }
    /** A supporter pass, as of the last time it was checked. */
    var pass: Boolean get() = prefs.getBoolean("pass", false); set(v) = prefs.edit().putBoolean("pass", v).apply()
    var theme: String get() = prefs.getString("theme", "dark")!!; set(v) = prefs.edit().putString("theme", v).apply()
    /** Only for the test build: a sign-in made by the test itself. */
    fun testCookie(c: String) { if (BuildConfig.DEBUG) { prefs.edit().putString("cookie", c).apply(); signedIn = true } }
}

// ---- small helpers, so a missing or null field is just null ----
fun obj(vararg p: Pair<String, Any?>) = JSONObject().apply { for ((k, v) in p) put(k, when (v) { null -> JSONObject.NULL; is List<*> -> JSONArray(v); else -> v }) }
fun JSONObject.s(k: String): String? = if (isNull(k)) null else optString(k).ifEmpty { null }
fun JSONObject.d(k: String): Double? = if (isNull(k)) null else optDouble(k).takeIf { !it.isNaN() }
fun JSONObject.i(k: String): Int = if (isNull(k)) 0 else optInt(k)
fun JSONObject.l(k: String): Long? = if (isNull(k)) null else optLong(k)
fun JSONObject.b(k: String): Boolean = !isNull(k) && (optBoolean(k) || optInt(k) == 1)
fun JSONObject.o(k: String): JSONObject? = optJSONObject(k)
fun JSONArray?.objects(): List<JSONObject> = if (this == null) emptyList() else (0 until length()).mapNotNull { optJSONObject(it) }
fun JSONArray?.strings(): List<String> = if (this == null) emptyList() else (0 until length()).filter { !isNull(it) }.map { optString(it) }
fun JSONObject.list(k: String): List<JSONObject> = optJSONArray(k).objects()
fun JSONObject.words(k: String): List<String> = optJSONArray(k).strings()
