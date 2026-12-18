// Top-level build file where configuration options common to all sub-projects/modules are defined.

buildscript {
    repositories {
        google()
        mavenCentral()
    }
    dependencies {
        classpath("com.android.tools.build:gradle:8.13.0")
        classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:2.0.21")
        classpath("com.google.gms:google-services:4.4.4")
    }
}

extra.apply {
    set("minSdkVersion", 24)
    set("compileSdkVersion", 36)
    set("targetSdkVersion", 36)
    set("androidxActivityVersion", "1.11.0")
    set("androidxAppCompatVersion", "1.7.1")
    set("androidxCoordinatorLayoutVersion", "1.3.0")
    set("androidxCoreVersion", "1.17.0")
    set("androidxFragmentVersion", "1.8.9")
    set("coreSplashScreenVersion", "1.2.0")
    set("androidxWebkitVersion", "1.14.0")
    set("junitVersion", "4.13.2")
    set("androidxJunitVersion", "1.3.0")
    set("androidxEspressoCoreVersion", "3.7.0")
    set("cordovaAndroidVersion", "14.0.1")
}

allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

tasks.register<Delete>("clean") {
    delete(rootProject.layout.buildDirectory)
}
