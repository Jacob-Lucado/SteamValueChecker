pluginManagement { repositories { google(); mavenCentral(); maven("https://repo1.maven.org/maven2"); gradlePluginPortal() } }
dependencyResolutionManagement { repositories { google(); mavenCentral(); maven("https://repo1.maven.org/maven2") } }
rootProject.name = "SteamValueChecker"
include(":app")
