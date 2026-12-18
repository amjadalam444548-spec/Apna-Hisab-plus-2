# Android Permissions, Manifest & Flavor Audit — Apna Hisab Plus

- **Base Manifest**: `android/app/src/main/AndroidManifest.xml`
- **Build Flavors**: `android/app/build.gradle.kts` (`play` vs `direct`)

---

## 1. Declared Permissions (`AndroidManifest.xml:45-48`)

| Permission | Status in `play` | Status in `direct` | Justification Verified in Code |
|---|---|---|---|
| `android.permission.INTERNET` | Kept | Kept | Optional Google Sign-In (`googleAuth.ts`), read-only release metadata check (`ownerUpdateApi.ts`), or optional custom `VITE_SYNC_ENDPOINT` (`offlineSync.ts`). |
| `android.permission.POST_NOTIFICATIONS` | Kept | Kept | Android 13+ runtime prompt via `NotificationPermissionPlugin.kt` (`@CapacitorPlugin(name = "ApnaNotifications")`) for user-enabled savings/Hisab reminders. |
| `android.permission.VIBRATE` | Kept | Kept | Local reminder alerts when reminders trigger inside active session (`reminderScheduler.ts`). |
| `com.google.android.gms.permission.AD_ID` | **Removed** (`tools:node="remove"`) | **Removed** (`tools:node="remove"`) | No advertising SDKs bundled (`ADS_ENABLED = false`). Automatically stripped during manifest merger. |
| `android.permission.REQUEST_INSTALL_PACKAGES` | **Absent** | Handled via OS settings intent only (`canRequestPackageInstalls`) | Excluded from `play` flavor (`src/play/ApkUpdateDelegate.kt` contains zero downloader/installer code). |

---

## 2. Manifest Security & Application Settings

- `android:allowBackup="false"`
- `android:dataExtractionRules="@xml/data_extraction_rules"` (excludes sharedprefs, databases, files, root from cloud backup & device transfer)
- `android:fullBackupContent="@xml/backup_rules"` (excludes all domains for Android < 12)
- `android:usesCleartextTraffic="false"` + `@xml/network_security_config` (`cleartextTrafficPermitted="false"`)
- `FileProvider` authority: `${applicationId}.fileprovider` (`exported="false"`, `grantUriPermissions="true"`):
  - `main/res/xml/file_paths.xml`: exposes `exports/` cache subdir only.
  - `direct/res/xml/file_paths.xml`: exposes `apna_updates/` and `exports/` cache subdirs only.

---

## 3. Verification Note

- Source XML inspection: **Verified**.
- Actual merged `playRelease` manifest inspection (`android/app/build/intermediates/merged_manifest/playRelease/processPlayReleaseManifest/AndroidManifest.xml`): **Not Verified Locally** (no JDK 21 / Android SDK 36 in container; verified automatically by `.github/workflows/android.yml:165-177`).
