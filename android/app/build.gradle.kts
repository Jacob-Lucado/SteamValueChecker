import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
}

// The signing key lives outside the repo. Without it the release build is signed with the debug key.
val signing = Properties().apply { val f = file(System.getenv("SVC_SIGNING") ?: "/home/claude/svc-signing/signing.properties"); if (f.exists()) f.inputStream().use { load(it) } }

android {
    namespace = "com.lucado.svc"
    compileSdk { version = release(37) { minorApiLevel = 2 } }
    defaultConfig {
        applicationId = "com.lucado.svc"
        minSdk = 26
        targetSdk = 36
    }
    // two apps from one project: what they share is in src/main, their own screens are in src/svc and src/junkies
    flavorDimensions += "app"
    productFlavors {
        create("svc") { versionCode = 8; versionName = "1.3.1"; manifestPlaceholders["scheme"] = "svcapp" }
        create("junkies") { applicationId = "com.lucado.gamejunkies"; versionCode = 5; versionName = "1.3.1"; manifestPlaceholders["scheme"] = "gjapp" }
        // the owner's own app: it isn't offered anywhere
        create("admin") { applicationId = "com.lucado.admin"; versionCode = 2; versionName = "1.0.1"; manifestPlaceholders["scheme"] = "svcadmin" }
    }
    signingConfigs {
        if (signing.isNotEmpty()) create("release") {
            storeFile = file(signing.getProperty("file")); storePassword = signing.getProperty("password"); keyAlias = signing.getProperty("alias"); keyPassword = signing.getProperty("password")
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = true; isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard.pro")
            signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
        }
    }
    buildFeatures { compose = true; buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    testOptions { unitTests.isIncludeAndroidResources = true }
    packaging { resources.excludes += "/META-INF/{AL2.0,LGPL2.1}" }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2026.12.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended:1.7.8")
    implementation("androidx.activity:activity-compose:1.13.1")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.11.1")
    implementation("androidx.work:work-runtime-ktx:2.12.0")
    implementation("androidx.browser:browser:1.10.0")
    implementation("com.squareup.okhttp3:okhttp:5.5.1")
    implementation("androidx.media3:media3-exoplayer:1.8.0")
    implementation("androidx.media3:media3-session:1.8.0")
    implementation("io.coil-kt.coil3:coil-compose:3.7.0")
    implementation("io.coil-kt.coil3:coil-network-okhttp:3.7.0")
}
