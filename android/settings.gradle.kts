pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

rootProject.name = "Apna Hisab"

include(":app")

include(":capacitor-android")
val bundledCapacitorDir = file("./capacitor-android")
val workspaceCapacitorDir = file("../node_modules/@capacitor/android/capacitor")
project(":capacitor-android").projectDir =
    if (bundledCapacitorDir.exists()) bundledCapacitorDir else workspaceCapacitorDir

include(":capacitor-cordova-android-plugins")
project(":capacitor-cordova-android-plugins").projectDir = file("./capacitor-cordova-android-plugins")
