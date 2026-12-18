# Apna Hisab Plus ProGuard / R8 Rules
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# Preserve Capacitor Bridge & Native Plugins annotated with @CapacitorPlugin
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod public <methods>;
    @android.webkit.JavascriptInterface <methods>;
}

# Preserve app-specific security, ads placeholder & update plugins
-keep class com.apnahisabplus.app.MainActivity { *; }
-keep class com.apnahisabplus.app.BiometricAuthPlugin { *; }
-keep class com.apnahisabplus.app.VaultKeyPlugin { *; }
-keep class com.apnahisabplus.app.AppUpdatePlugin { *; }
-keep class com.apnahisabplus.app.ApkUpdateDelegate { *; }
-keep class com.apnahisabplus.app.NotificationPermissionPlugin { *; }
-keep class com.apnahisabplus.app.AdsConfig { *; }
-keep class com.apnahisabplus.app.BuildConfig { *; }

# Preserve AndroidX BiometricPrompt, JSONObject, and WebView helpers under R8 minification
-keep class androidx.biometric.** { *; }
-keep class org.json.** { *; }
-keepclassmembers class android.webkit.WebSettings { *; }
