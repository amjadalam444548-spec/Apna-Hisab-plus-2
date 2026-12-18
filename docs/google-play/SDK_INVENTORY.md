# Complete SDK & Dependency Inventory — Apna Hisab Plus

Audit of actual dependencies present in `package.json`, `android/app/build.gradle.kts`, `android/build.gradle.kts`, and `android/app/src/main/java/com/apnahisabplus/app/`.

---

## 1. Web / Capacitor NPM Dependencies (`package.json`)

| Package | Version | Runtime Shipped Inside Android APK/AAB? | Purpose |
|---|---|---|---|
| `react`, `react-dom` | `^19.0.1` | Yes (bundled by Vite) | UI rendering |
| `lucide-react` | `^0.546.0` | Yes (bundled icons) | Vector UI icons |
| `motion` | `^12.23.24` | Yes | UI animations |
| `@capacitor/core`, `@capacitor/android` | `^8.6.3` | Yes | Native Android WebView bridge |
| `@google/genai` | `^2.4.0` | Server/dev dependency only (not imported in client `src/`) | Server capability dependency |
| `express`, `dotenv` | `^4.21.2`, `^17.2.3` | Backend `server.ts` only | Express API & static server |
| `vite`, `vite-plugin-pwa`, `typescript`, `@tailwindcss/vite`, `@capacitor/cli` | Dev/Build only | No | Web bundler & PWA service worker |

---

## 2. Android Gradle Dependencies (`android/app/build.gradle.kts`)

| Dependency | Scope | Purpose |
|---|---|---|
| `androidx.core:core-ktx` (`1.17.0`) | Shipped in APK/AAB | AndroidX Core Kotlin helpers, `NotificationCompat` |
| `androidx.appcompat:appcompat` (`1.7.1`) | Shipped in APK/AAB | AppCompat UI compatibility |
| `androidx.coordinatorlayout:coordinatorlayout` (`1.3.0`) | Shipped in APK/AAB | Capacitor BridgeActivity layout support |
| `androidx.core:core-splashscreen` (`1.2.0`) | Shipped in APK/AAB | Android 12+ SplashScreen API |
| `androidx.biometric:biometric` (`1.1.0`) | Shipped in APK/AAB | Hardware `BiometricPrompt` authentication |
| `:capacitor-android`, `:capacitor-cordova-android-plugins` | Shipped in APK/AAB | Capacitor runtime & plugin registry |
| `com.google.gms:google-services` (`4.4.4`) | Buildscript only (**Not applied**; `google-services.json` absent) | Conditional Gradle support only if Firebase is added later |
| **Google Mobile Ads (`play-services-ads`)** | **NOT PRESENT** | — |
| **Google UMP (`user-messaging-platform`)** | **NOT PRESENT** | — |
| **Firebase SDKs (Auth, Firestore, Analytics, Crashlytics)** | **NOT PRESENT** | — |
| **Android Credential Manager (`androidx.credentials`)** | **NOT PRESENT** | — |

---

## 3. Custom Native Kotlin Plugins (`MainActivity.kt`)

| Class | Capacitor Plugin Name | Registered Count | Flavor Behavior |
|---|---|---|---|
| `BiometricAuthPlugin.kt` | `ApnaBiometric` | Once (`MainActivity.kt:10`) | On-device `BiometricPrompt` + `AndroidKeyStore` |
| `VaultKeyPlugin.kt` | `ApnaVaultKey` | Once (`MainActivity.kt:11`) | Hardware-backed AES-256-GCM native sealing/unsealing |
| `AppUpdatePlugin.kt` | `ApnaAppUpdate` | Once (`MainActivity.kt:12`) | Delegates to `play/ApkUpdateDelegate.kt` (no downloader) or `direct/ApkUpdateDelegate.kt` (signed APK updater) |
| `NotificationPermissionPlugin.kt` | `ApnaNotifications` | Once (`MainActivity.kt:13`) | Android 13+ `POST_NOTIFICATIONS` permission & local reminder notification display |

---

## 4. External Web Script Loaded Conditionally at Runtime

- `https://accounts.google.com/gsi/client` (`src/utils/googleAuth.ts:55`): Loaded dynamically **only** if `VITE_GOOGLE_CLIENT_ID` is configured at build time and the user taps *Continue with Google*.
