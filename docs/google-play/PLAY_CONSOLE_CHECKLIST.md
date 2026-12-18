# Google Play Console Readiness Checklist — Apna Hisab Plus

Every item below uses strict evidence-based classifications:
- **Verified**: Confirmed directly in code/configuration or executed command output.
- **Needs Information**: Requires owner input, credentials, URLs, or confirmation.
- **Needs Owner Action**: Requires action inside Google Play Console, GitHub Settings, or hosting.
- **Not Applicable**: Excluded from the `play` build or disabled in current configuration.

*(Note: Android Gradle compilation and device runtime tests could not run inside this container because JDK 21 and Android SDK 36 are absent here; those items are explicitly flagged under `Needs Owner Action` / CI verification.)*

---

## 1. Verified (Code, Config & Web Build Evidence)

| Area | Evidence / File Location |
|---|---|
| App Name consistency (`Apna Hisab Plus`) | `android/app/src/main/res/values/strings.xml`, `capacitor.config.ts`, `src/components/ApnaLogo.tsx`, `src/components/OnboardingFlow.tsx` |
| SDK configuration (`compileSdk = 36`, `targetSdk = 36`, `minSdk = 24`) | `android/app/build.gradle.kts`, `android/build.gradle.kts` |
| Distribution flavor isolation (`play` vs `direct`) | `android/app/build.gradle.kts` (`flavorDimensions += "distribution"`), `src/play/ApkUpdateDelegate.kt` (no APK downloader/installer), `src/direct/ApkUpdateDelegate.kt` |
| Single `AppUpdatePlugin` registration | Registered once in `MainActivity.kt` (`@CapacitorPlugin(name = "ApnaAppUpdate")`) |
| `AD_ID` permission explicitly removed | `<uses-permission android:name="com.google.android.gms.permission.AD_ID" tools:node="remove" />` in `android/app/src/main/AndroidManifest.xml` |
| Test AdMob `APPLICATION_ID` meta-data removed | Removed from `android/app/src/main/AndroidManifest.xml` while `ADS_ENABLED = false` and zero Ads SDKs are bundled |
| Zero Ads SDKs & zero active Ads | `ADS_ENABLED = false` in `android/app/build.gradle.kts`, `AdsConfig.kt`, `src/utils/adsConfig.ts`; no `play-services-ads` dependency |
| `allowBackup="false"` & backup exclusion XML | `android/app/src/main/AndroidManifest.xml`, `res/xml/data_extraction_rules.xml`, `res/xml/backup_rules.xml` |
| Cleartext HTTP blocked (`usesCleartextTraffic="false"`) | `android/app/src/main/AndroidManifest.xml`, `res/xml/network_security_config.xml` |
| `FileProvider` strictly scoped | `main/res/xml/file_paths.xml` (`exports/` only); `direct/res/xml/file_paths.xml` (`apna_updates/` + `exports/`) |
| At-rest AES-256-GCM encryption & PBKDF2-SHA256 | `src/utils/storageCrypto.ts`, `VaultKeyPlugin.kt`, `src/utils/crypto.ts`, `BiometricAuthPlugin.kt` |
| Android 13+ notification runtime permission bridge | `NotificationPermissionPlugin.kt` (`@CapacitorPlugin(name = "ApnaNotifications")`), `MainActivity.kt`, `src/utils/reminderScheduler.ts` |
| In-app & web Account Deletion + JWT revocation | `ProfileAndRemindersScreens.tsx`, `SimpleSettingsAndInfoScreens.tsx`, `src/store/storage.ts:1636-1684`, `src/App.tsx:515-525`, `public/account-deletion.html`, `server.ts:1017-1057` |
| Preserved financial calculations & storage keys | `src/utils/calculations.ts`, `businessCalculations.ts`, `homeHisabCalculations.ts`, `src/store/storage.ts` untouched |
| Release signing & CI secret hygiene | `.github/workflows/android.yml`, `.github/workflows/security-audit.yml`, `.gitignore` |

---

## 2. Needs Information

| Item | Why Needed |
|---|---|
| **Package ID Discrepancy (`com.apnahisabplus.app` vs `com.apnahisab.app`)** | Codebase, Capacitor config, Kotlin packages, and prior ZIPs use **`com.apnahisabplus.app`**, whereas prompt headers mention `com.apnahisab.app`. Confirm which `applicationId` is registered on Play Console. |
| **Developer / Legal Publisher Name** | Needed for Privacy Policy Data Controller section and Play Console store contact accuracy. |
| **Permanent Public HTTPS URLs** | Live hosting URLs for `/privacy-policy` and `/account-deletion` (temporary preview URLs cannot be submitted to Play Console). |
| **Play Release Build Env Vars (`VITE_GOOGLE_CLIENT_ID`, `VITE_API_BASE_URL`)** | Confirm whether Google Sign-In (`VITE_GOOGLE_CLIENT_ID`) and backend verification (`VITE_API_BASE_URL`) are enabled in the Play release CI build. |
| **`versionCode = 3` Upload Status** | Confirm whether `versionCode 3` was already uploaded to Play Console (if yes, `versionCode` must be incremented to `4` for the next upload). |
| **Play Developer Account Age/Type** | Confirm whether your account is a Personal account created after Nov 13, 2023 (triggers 12 testers × 14 days closed testing requirement). |
| **Same-Device Multi-Account Ledger Preference** | Global `apna_v2_*` keys are shared on one device across logins; confirm whether to keep single-owner local storage as-is or add an explicit account-switch prompt in a future UI release. |

---

## 3. Needs Owner Action

| Action | Where |
|---|---|
| Run CI workflow (`Android APK & AAB Build`) with `ANDROID_KEYSTORE_*` secrets | GitHub Actions (`amjadalam444548-spec/Apna-Hisab-android-one` → `main`) |
| Inspect Play merged manifest (`AD_ID` and `REQUEST_INSTALL_PACKAGES` absent) & verify `app-play-release.aab` via `jarsigner` | GitHub Actions artifact + logs (`android.yml` runs this automatically) |
| Test `app-play-release.aab` / internal test build on a real Android 13+ device (notifications, Google Sign-In in WebView if enabled, PIN/biometric, backup/restore) | Physical Android 13+/16 device via Play Internal Testing |
| Host `public/privacy-policy.html` & `public/account-deletion.html` on permanent HTTPS domain | Public web host / production Express deployment |
| Upload Store Listing graphics (verified `512x512` icon + create `1024x500` feature graphic + 2–8 real app screenshots) | Google Play Console → Store presence → Main store listing |
| Complete Play Console App Content forms (Privacy Policy URL, Ads = No, Content Rating IARC, Target Audience 18+/13+, Financial Features = record-keeping only, App Access, Data Safety) | Google Play Console → Policy and programs → App content |

---

## 4. Not Applicable (Current Play Build Configuration)

| Item | Reason |
|---|---|
| `REQUEST_INSTALL_PACKAGES` & Unknown-Source APK Installer | Excluded from `play` flavor (`src/play/ApkUpdateDelegate.kt` has zero download/installer code). |
| AdMob App ID / Ad Unit IDs & `AD_ID` declaration | `ADS_ENABLED = false`; `play-services-ads` SDK is not bundled; `AD_ID` permission removed via `tools:node="remove"`. |
| User Messaging Platform (UMP) Ad Consent | Not applicable while zero ad SDKs are bundled and zero ads are loaded. |
| Firebase SDK / Analytics / Crashlytics | `google-services.json` absent; `firebase` packages absent from `package.json` and Gradle. |
| Families Policy / Designed for Children | Personal/business financial utility intended for general audiences (13+/adults), not children under 13. |
| Banking / Lending / Real-Money Permissions | Bookkeeping ledger only; never handles bank credentials, payments, or real funds. |
