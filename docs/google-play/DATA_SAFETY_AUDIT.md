# Data Safety Audit — Apna Hisab Plus

Audit based directly on inspected source code (`src/store/storage.ts`, `src/utils/storageCrypto.ts`, `src/utils/offlineSync.ts`, `src/utils/googleAuth.ts`, `src/utils/ownerUpdateApi.ts`, `server.ts`, `android/app/build.gradle.kts`, and `android/app/src/main/AndroidManifest.xml`).

---

## 1. Audited Data Flows by Feature / SDK

| Component / Flow | Transmitted Off-Device? | Exact Behavior Observed in Code |
|---|---|---|
| Financial ledgers (`goals`, `entries`, `savingsMaps`, `businessEntries`, `loanRepayments`, `homeHisabEntries`) | **No** (default build) | Encrypted locally (`AES-256-GCM`) via `storageCrypto.ts` + `VaultKeyPlugin.kt` and mirrored to local IndexedDB `apna_hisab_offline_db`. Leaves device **only** if user manually exports JSON backup OR a custom build sets `VITE_SYNC_ENDPOINT` (`offlineSync.ts:152-164`). |
| Local profile (`name`, `email`, `phone`, `photoDataUrl`) & preferences (`language`, `countryCode`, `currencyCode`, `reminders`) | **No** | Stored locally in encrypted `apna_v2_profile` / `apna_v2_app_settings` / `apna_v2_reminders`. |
| Local PIN / email password / admin passcode | **No** | Salted `PBKDF2-HMAC-SHA256` (120,000 iterations) digests stored locally; excluded from JSON backup exports (`storage.ts:839-868, 1364`). |
| Biometric unlock (`BiometricAuthPlugin.kt`, WebAuthn) | **No** | On-device hardware `BiometricPrompt` / WebAuthn only; no biometric templates are ever read or uploaded. |
| Optional Google Sign-In (`googleAuth.ts`) | **Yes** (when `VITE_GOOGLE_CLIENT_ID` is configured & user taps *Continue with Google*) | Sends OAuth token to `https://www.googleapis.com/oauth2/v3/userinfo` and `https://oauth2.googleapis.com/tokeninfo`; retrieves `sub`, `name`, `email`, `email_verified`, and optional profile picture. If `VITE_API_BASE_URL` is set, also sends token ephemerally to `POST /api/auth/verify-google` to verify owner email (`amjidattari565@gmail.com`). |
| Release metadata check (`ownerUpdateApi.ts`) | **Yes** (only if `VITE_API_BASE_URL` is set) | Read-only HTTPS `GET /api/app-updates/latest`. |
| Google AdMob / UMP / Firebase / Analytics / Crashlytics | **No** (none bundled) | `ADS_ENABLED = false`, `play-services-ads` absent, `google-services.json` absent, `AD_ID` removed from manifest. |

---

## 2. Exact Recommended Play Console Data Safety Form Answers

1. **Does your app collect or share any of the required user data types?**
   - **If `VITE_GOOGLE_CLIENT_ID` is configured in the Play release build:** Select **Yes** *(optional Google Sign-In receives user identity claims from Google / verifies token over HTTPS)*.
   - **If `VITE_GOOGLE_CLIENT_ID` is empty/unconfigured in the Play release build:** Google Sign-In returns `notConfigured` immediately with zero network requests; if `VITE_API_BASE_URL` and `VITE_SYNC_ENDPOINT` are also unset, zero personal data leaves the device. *(Confirm your actual CI Secrets before answering "No".)*
2. **Is all user data collected by your app encrypted in transit?** → **Yes** (`usesCleartextTraffic="false"`, `network_security_config.xml`, strict `https://` enforcement).
3. **Do you provide a way for users to request that their data is deleted?** → **Yes**:
   - In-app: **Profile / Settings → Delete Account & Data** (*Remove Account Sign-In Only* or *Delete Account & Wipe All Device Data*, plus server JWT revocation on `handleDeleteAccount`).
   - Web Deletion URL: `[OWNER TO PROVIDE: https://<your-domain>/account-deletion.html]`.
4. **If answering Yes for Optional Google Sign-In (`VITE_GOOGLE_CLIENT_ID` enabled):**
   - **Personal info → Name**: Collected (Optional), Not shared, Stored locally on device, Purpose: Account management.
   - **Personal info → Email address**: Collected (Optional), Not shared, Ephemeral on `/api/auth/verify-google` + local device storage, Purpose: Account management & security/owner verification.
   - **Personal info → User IDs**: Collected (Optional Google `sub`), Not shared, Stored locally in encrypted `apna_v2_auth_session`, Purpose: Account management.
   - **App activity / Financial info / Photos / Contacts / Location / Device IDs**: Not collected off-device.

---

## 3. Code Caveats Flagged for Owner Review

- **Same-Device Shared Keys (`src/store/storage.ts:69-95`):** `apna_v2_*` keys are stored per-device rather than per-account. Logging in with a second Google/email account on the same device shares the existing device ledger (preserved untouched so existing user records are never broken or migrated without authorization).
- **No Cloud Ledger Database:** Signing in with Google does not synchronize or restore financial records across devices unless a custom backend (`VITE_SYNC_ENDPOINT`) is built and configured.
