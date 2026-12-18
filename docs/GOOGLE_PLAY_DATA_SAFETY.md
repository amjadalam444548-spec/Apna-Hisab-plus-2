# Google Play Console Privacy & Data Safety Guide — Apna Hisab Plus

**Application Name**: Apna Hisab Plus  
**Package ID**: `com.apnahisabplus.app`  
**Version**: `1.2.0` (`versionCode 3`)  
**Developer Contact**: `amjidattari565@gmail.com`

---

## 1. Privacy Policy & Account Deletion Pages Already Included

Static HTML pages and Express routes already exist in this project:

- Static files:
  - `public/privacy-policy.html`
  - `public/account-deletion.html`
- Server routes (`server.ts`):
  - `GET /privacy-policy`
  - `GET /account-deletion`

### Play Console URL Requirement
Before submitting to Google Play Console, host both pages on a stable public production HTTPS domain (not a temporary preview URL) and paste their live HTTPS URLs into:
- **Play Console → App content → Privacy policy**
- **Play Console → App content → Data safety → Delete account URL**

---

## 2. Google Play Data Safety Declaration Reference

Reflects current code behavior (local-first storage + optional owner Google Sign-In):

1. **Does your app collect or share any of the required user data types?**
   - Review carefully: if optional **Google Sign-In** is enabled in the Play release build, select **Yes** and declare **Personal info → Email address / Name / User IDs** (sent ephemerally for account identification and `/api/auth/verify-google` verification; encrypted in transit over HTTPS; **Not shared with third parties**; **Not used for advertising/marketing**).
   - Local financial records (`savings goals`, `Savings Map`, `Home Hisab`, `Business Khata`) stay encrypted on-device in AES-256-GCM storage and IndexedDB mirrors unless you enable a remote sync server.
2. **Is all user data encrypted in transit?** → **Yes** (HTTPS enforced, `usesCleartextTraffic="false"` in `AndroidManifest.xml`).
3. **Do you provide a way for users to request that their data is deleted?** → **Yes**:
   - In-app self-service via **Profile / Settings → Delete Account & Data** (*Delete Account Only* or *Delete Account & All Local Data*).
   - Public instructions at `/account-deletion`.

---

## 3. Android Permissions & Play vs Direct Flavor Separation

Declared in `android/app/src/main/AndroidManifest.xml`:
- `INTERNET`: Optional Google Sign-In verification and update metadata checks.
- `POST_NOTIFICATIONS`, `VIBRATE`: Local savings reminders triggered inside the app / active browser session (native runtime permission prompt via `ApnaNotifications` on Android 13+; background alarms while force-stopped are not claimed).
- `com.google.android.gms.permission.AD_ID`: Explicitly **removed** from merged manifests via `tools:node="remove"` while `ADS_ENABLED = false` (and no sample/test `com.google.android.gms.ads.APPLICATION_ID` meta-data or Google Mobile Ads SDK is declared in `AndroidManifest.xml`).

Distribution flavor separation (`android/app/build.gradle.kts`):
- **`play` flavor (`bundlePlayRelease` for Google Play Console):** Excludes external APK downloading, `apna_updates/` `FileProvider` paths, `Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES`, `application/vnd.android.package-archive` intents, and `REQUEST_INSTALL_PACKAGES`. `ApnaAppUpdate` fails closed to Google Play updates (`ApkUpdateDelegate.kt` in `src/play`).
- **`direct` flavor (`assembleDirectRelease` for direct APK distribution):** Preserves the fail-closed ECDSA P-256 + SHA-256 + signing-certificate-pinned APK updater (`ApkUpdateDelegate.kt` in `src/direct`).

---

## 4. Other App Content Declarations in Play Console

- **Ads**: **No active ads rendered** (`ADS_ENABLED = false`; `com.google.android.gms.permission.AD_ID` is removed from manifests, no AdMob manifest `APPLICATION_ID` or Mobile Ads SDK is present, and zero ads are loaded or displayed).
- **App Access**: Document how Google Play reviewers can test all features without needing owner-only credentials (local offline account creation works without Google Sign-In; owner admin panel is restricted strictly to verified `amjidattari565@gmail.com`).
- **Financial Features Declaration**: Declare accurately as a personal offline ledger & savings tracker (does **not** provide loans, banking, brokerage, or real-money transactions).
- **Target Audience & Content Rating**: Complete IARC questionnaire accurately (general personal finance utility).

---

## 5. Complete Google Play Compliance Suite (`docs/google-play/`)

See [`docs/google-play/README.md`](./google-play/README.md) for the full compliance documentation set:
- [`docs/google-play/PLAY_CONSOLE_CHECKLIST.md`](./google-play/PLAY_CONSOLE_CHECKLIST.md)
- [`docs/google-play/DATA_SAFETY_AUDIT.md`](./google-play/DATA_SAFETY_AUDIT.md)
- [`docs/google-play/PRIVACY_POLICY.md`](./google-play/PRIVACY_POLICY.md)
- [`docs/google-play/PERMISSIONS_AUDIT.md`](./google-play/PERMISSIONS_AUDIT.md)
- [`docs/google-play/ADMOB_AUDIT.md`](./google-play/ADMOB_AUDIT.md)
- [`docs/google-play/SDK_INVENTORY.md`](./google-play/SDK_INVENTORY.md)
- [`docs/google-play/RELEASE_GUIDE.md`](./google-play/RELEASE_GUIDE.md)
- [`docs/google-play/REQUIRED_OWNER_ACTIONS.md`](./google-play/REQUIRED_OWNER_ACTIONS.md)
