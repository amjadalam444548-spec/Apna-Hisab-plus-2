import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.apnahisabplus.app"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.apnahisabplus.app"
        minSdk = 24
        targetSdk = 36
        versionCode = 3
        versionName = "1.2.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        buildConfigField("boolean", "ADS_ENABLED", "false")
        buildConfigField("String", "ADS_TYPE", "\"INTERSTITIAL\"")
        buildConfigField("int", "ADS_DURATION_TARGET_SECONDS", "5")
        buildConfigField("String", "ADS_APP_ID", "\"ca-app-pub-3940256099942544~3347511713\"")
        ndk {
            abiFilters += listOf("armeabi-v7a", "arm64-v8a")
        }
    }

    androidResources {
        ignoreAssetsPattern = "!.svn:!.git:!.ds_store:!*.scc:.*:!CVS:!thumbs.db:!picasa.ini:!*~"
    }

    buildFeatures {
        buildConfig = true
    }

    flavorDimensions += "distribution"
    productFlavors {
        create("play") {
            dimension = "distribution"
            buildConfigField("boolean", "ALLOW_DIRECT_APK_UPDATES", "false")
        }
        create("direct") {
            dimension = "distribution"
            buildConfigField("boolean", "ALLOW_DIRECT_APK_UPDATES", "true")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_21
        targetCompatibility = JavaVersion.VERSION_21
    }

    val releaseKeystorePath = System.getenv("ANDROID_KEYSTORE_PATH")
        ?: System.getenv("SIGNING_KEYSTORE_PATH")
        ?: project.findProperty("ANDROID_KEYSTORE_PATH")?.toString()
        ?: project.findProperty("SIGNING_KEYSTORE_PATH")?.toString()
    val releaseStorePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
        ?: System.getenv("SIGNING_STORE_PASSWORD")
        ?: project.findProperty("ANDROID_KEYSTORE_PASSWORD")?.toString()
        ?: project.findProperty("SIGNING_STORE_PASSWORD")?.toString()
    val releaseKeyAlias = System.getenv("ANDROID_KEY_ALIAS")
        ?: System.getenv("SIGNING_KEY_ALIAS")
        ?: project.findProperty("ANDROID_KEY_ALIAS")?.toString()
        ?: project.findProperty("SIGNING_KEY_ALIAS")?.toString()
    val releaseKeyPassword = System.getenv("ANDROID_KEY_PASSWORD")
        ?: System.getenv("SIGNING_KEY_PASSWORD")
        ?: project.findProperty("ANDROID_KEY_PASSWORD")?.toString()
        ?: project.findProperty("SIGNING_KEY_PASSWORD")?.toString()

    val hasReleaseSigning = !releaseKeystorePath.isNullOrBlank() &&
        file(releaseKeystorePath).exists() &&
        !releaseStorePassword.isNullOrBlank() &&
        !releaseKeyAlias.isNullOrBlank() &&
        !releaseKeyPassword.isNullOrBlank()

    signingConfigs {
        create("release") {
            if (hasReleaseSigning) {
                storeFile = file(releaseKeystorePath!!)
                storePassword = releaseStorePassword
                keyAlias = releaseKeyAlias
                keyPassword = releaseKeyPassword
            }
        }
    }

    buildTypes {
        getByName("release") {
            if (hasReleaseSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
            isDebuggable = false
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_21)
    }
}

repositories {
    flatDir {
        dirs("../capacitor-cordova-android-plugins/src/main/libs", "libs")
    }
}

dependencies {
    implementation(fileTree(mapOf("include" to listOf("*.jar"), "dir" to "libs")))
    implementation("androidx.core:core-ktx:${rootProject.extra["androidxCoreVersion"]}")
    implementation("androidx.appcompat:appcompat:${rootProject.extra["androidxAppCompatVersion"]}")
    implementation("androidx.coordinatorlayout:coordinatorlayout:${rootProject.extra["androidxCoordinatorLayoutVersion"]}")
    implementation("androidx.core:core-splashscreen:${rootProject.extra["coreSplashScreenVersion"]}")
    implementation("androidx.biometric:biometric:1.1.0")
    implementation(project(":capacitor-android"))
    implementation(project(":capacitor-cordova-android-plugins"))
    testImplementation("junit:junit:${rootProject.extra["junitVersion"]}")
    androidTestImplementation("androidx.test.ext:junit:${rootProject.extra["androidxJunitVersion"]}")
    androidTestImplementation("androidx.test.espresso:espresso-core:${rootProject.extra["androidxEspressoCoreVersion"]}")
}

apply(from = "capacitor.build.gradle")

val servicesJson = file("google-services.json")
if (servicesJson.exists() && servicesJson.readText().isNotBlank()) {
    apply(plugin = "com.google.gms.google-services")
}
