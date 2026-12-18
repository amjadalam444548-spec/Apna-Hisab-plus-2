# Required Owner Actions & Missing Information — Apna Hisab Plus

No private credentials, URLs, legal names, or Google Play account claims were invented during this audit. Complete the items below before submitting to Google Play Console.

---

## 1. Information Needed From the App Owner

1. **Package ID Confirmation (`com.apnahisabplus.app` vs `com.apnahisab.app`):**
   - The existing codebase, Capacitor config, Kotlin packages, and keystore workflows use **`com.apnahisabplus.app`**.
   - Prompt headers mentioned `com.apnahisab.app`. Confirm which exact `applicationId` matches your existing Google Play Console app and keystore (`com.apnahisabplus.app` was preserved untouched).
2. **Developer Legal / Publisher Name:**
   - Needed alongside `amjidattari565@gmail.com` in your hosted Privacy Policy and Play Console Store Contact.
3. **Permanent Public HTTPS Hosting URLs:**
   - Deploy `public/privacy-policy.html` and `public/account-deletion.html` (or production Express `/privacy-policy` and `/account-deletion`) to your permanent public HTTPS domain. Do **not** submit temporary preview URLs.
4. **`versionCode` Check:**
   - Currently `versionCode = 3` (`1.2.0`). If build `3` was already uploaded to any Google Play Console track, bump `versionCode` to `4` in `android/app/build.gradle.kts` before building the next AAB.
5. **Production `VITE_*` Secrets Status:**
   - Confirm whether `VITE_GOOGLE_CLIENT_ID` (Google OAuth Web Client ID) and `VITE_API_BASE_URL` (for `/api/auth/verify-google` and `/api/app-updates/latest`) are intentionally configured or omitted in GitHub Secrets.
6. **Same-Device Multi-Account Decision:**
   - Global `apna_v2_*` storage keys are shared across logins on a single device. Decide if you want an explicit confirmation prompt added in a future update when a different email signs in on the same phone.
7. **Future AdMob Activation (Optional):**
   - Currently `ADS_ENABLED = false` (`No ads`). Only supply real AdMob App/Unit IDs, enable UMP SDK, and deploy a verified backend user database if you later choose to activate ads in a future version.

---

## 2. Manual Owner Actions Required (Outside This Workspace)

1. **Verify GitHub Repository Secrets (`amjadalam444548-spec/Apna-Hisab-android-one` → `main`):**
   - Ensure `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`apnahisab`), and `ANDROID_KEY_PASSWORD` are configured in **Settings → Secrets and variables → Actions**.
2. **Run GitHub Actions Build & Download Artifacts:**
   - Trigger **Actions → Android APK & AAB Build**.
   - Verify green checks on unit tests, Play merged manifest verification (`AD_ID` and `REQUEST_INSTALL_PACKAGES` absent), `jarsigner` (Play AAB), and `apksigner` (Direct APK).
3. **Test on a Real Android 13+ Device:**
   - Install `app-play-release.aab` via Google Play **Internal Testing** (or test bundletool APK signed with your release key) and manually verify:
     - Android 13+ `POST_NOTIFICATIONS` permission prompt (`ApnaNotifications`)
     - Google Sign-In WebView behavior (if `VITE_GOOGLE_CLIENT_ID` is enabled)
     - 4-digit PIN & Biometric unlock
     - Savings/Business/Home Hisab entries & JSON backup/restore
4. **Prepare Store Listing Graphics:**
   - Icon: `512 × 512 px` (`public/pwa-512x512.png` available — visually verify before upload)
   - Feature Graphic: **`1024 × 500 px`** (not in repo — create and upload)
   - Phone Screenshots: **2–8 screenshots** captured from the real running app
5. **Complete Google Play Console Forms:**
   - **Privacy Policy URL** (permanent HTTPS)
   - **Ads**: `No, my app does not contain ads`
   - **Data Safety** + **Delete Account URL** (use `DATA_SAFETY_AUDIT.md`)
   - **Content Rating** (IARC utility/finance — expect 3+ / Everyone)
   - **Target Audience**: `18 and over` (or `13+`, never under 13)
   - **Financial Features**: Bookkeeping utility only (does not provide banking/loans/payments)
   - **App Access**: Document `Continue Offline` onboarding path (no login required)
   - **Closed Testing** (if personal Play Developer account created after Nov 13, 2023): 12 opted-in testers × 14 consecutive days before Production access.
