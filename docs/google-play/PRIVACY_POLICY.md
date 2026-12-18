# Privacy Policy Audit & Requirements — Apna Hisab Plus

- **App Name**: `Apna Hisab Plus`
- **Package ID**: `com.apnahisabplus.app`
- **Support Contact**: `amjidattari565@gmail.com`

---

## 1. Audited Surfaces Synchronized in Codebase

1. **Static Web Page**: `public/privacy-policy.html` (plus `public/account-deletion.html`)
2. **Express Server Routes**: `server.ts` → `GET /privacy-policy` and `GET /account-deletion`
3. **In-App Screen**: `src/screens/SimpleSettingsAndInfoScreens.tsx` → `PrivacyPolicyScreen` (accessible from onboarding login footer, drawer, About modal, and Settings)

All three surfaces now match actual application code behavior:
- Local `AES-256-GCM` encryption (`AndroidKeyStore` on Android / WebCrypto non-extractable keys on Web) + IndexedDB mirror (`apna_hisab_offline_db`) + `PBKDF2-HMAC-SHA256` local credentials.
- Optional Google Sign-In (`openid`, `email`, `profile`) verified directly with Google APIs (`googleapis.com`) and optional backend `/api/auth/verify-google` for authorized owner checks.
- Conditional self-hosted `VITE_SYNC_ENDPOINT` disclosure (disabled/unset in default builds).
- Advertising disabled (`ADS_ENABLED = false`), zero ad SDKs bundled, no AdMob App ID in manifest, and `com.google.android.gms.permission.AD_ID` removed (`tools:node="remove"`).
- Permissions disclosure (`INTERNET`, `POST_NOTIFICATIONS`, `VIBRATE`) and on-device BiometricPrompt / WebAuthn cryptography.
- Self-service account/data deletion (`Delete Account Sign-In Only` or `Delete Account & Wipe All Device Data`) + under-13 children exclusion.

---

## 2. Owner Placeholders Needed Before Publishing Policy URL

Before submitting to Google Play Console, replace or supplement the missing publisher details in your hosted policy page:
- `[OWNER TO PROVIDE: Legal Developer / Company Name]`
- `[OWNER TO PROVIDE: Permanent Public HTTPS URL for Privacy Policy]` (e.g., `https://<your-domain>/privacy-policy.html`)
- `[OWNER TO PROVIDE: Permanent Public HTTPS URL for Account Deletion]` (e.g., `https://<your-domain>/account-deletion.html`)
- `[OWNER TO PROVIDE: Effective Date]` (update to your actual launch date)

*(Do **not** paste temporary `ais-dev-*.run.app` or `ais-pre-*.run.app` URLs into Google Play Console, as temporary preview URLs can become unreachable during Google Play review or post-launch checks.)*
