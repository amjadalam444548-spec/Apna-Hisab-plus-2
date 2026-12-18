# Version & Compliance History — Apna Hisab Plus

- **Current Codebase Version**: `versionName "1.2.0"` · `versionCode = 3`
- **Current Application ID**: `com.apnahisabplus.app`
- **Min / Compile / Target SDK**: `minSdk 24` · `compileSdk 36` · `targetSdk 36`

---

## Recorded Milestones

| Version | Key Technical & Compliance State |
|---|---|
| **v1.2.0 (`versionCode 3`)** | • Preserved all financial calculation logic, `apna_v2_*` encrypted storage keys, 10 languages, Savings Maps, Business Khata, Home Hisab, and JSON/AES-256-GCM backup/restore.<br>• Separated `play` and `direct` product flavors (`ApkUpdateDelegate.kt`), excluding external APK installation and `REQUEST_INSTALL_PACKAGES` from Google Play builds.<br>• Added `NotificationPermissionPlugin.kt` (`ApnaNotifications`) for Android 13+ `POST_NOTIFICATIONS` permission.<br>• Removed sample AdMob test `APPLICATION_ID` meta-data from `AndroidManifest.xml` while `ADS_ENABLED = false` and `AD_ID` is suppressed (`tools:node="remove"`).<br>• Fixed `handleDeleteAccount` in `src/App.tsx` to revoke active backend owner JWT sessions cleanly.<br>• Synchronized Privacy Policy copy across `public/privacy-policy.html`, `server.ts`, and `PrivacyPolicyScreen`, and organized complete audit documentation under `docs/google-play/`. |

*(Note: If `versionCode 3` was previously uploaded to any Google Play Console track, bump `versionCode` to `4` in `android/app/build.gradle.kts` and `CURRENT_WEB_VERSION_CODE` in `src/utils/updateVerifier.ts` before uploading the next `.aab`.)*
