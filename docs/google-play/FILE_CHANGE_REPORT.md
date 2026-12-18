# File Change Report — Google Play Readiness Audit & Completion

Every modification below was performed strictly for Google Play Console compliance, security hygiene, policy consistency, and project documentation—with **zero** changes to financial calculations, storage keys, UI layout, user data, signing configuration, or app features.

---

## 1. Pre-Modification Backup Created
- Location outside source tree: `/.aistudio/artifacts/brain/b925d83c-0209-4af7-aff4-18e4071b0f6e/backups/pre_play_readiness/`
- Prior baseline archive SHA-256 recorded before changes: `0d09c4b16b9ca3e7abd2013bb7c21a306ca22c41f559fba8d433082680f2971d`

---

## 2. Modified Files

| File | Exact Change | Why Needed |
|---|---|---|
| `android/app/src/main/AndroidManifest.xml` | Removed `<meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="ca-app-pub-3940256099942544~3347511713" />` | Eliminates Google sample AdMob test App ID from manifest while `ADS_ENABLED = false`, zero Ad SDKs are bundled, and `AD_ID` is removed (`tools:node="remove"`). |
| `src/App.tsx` | In `handleDeleteAccount`, added `if (ownerSession?.ownerToken) { void revokeOwnerSessionWithBackend(ownerSession.ownerToken); }` | Ensures server-side owner JWT `jti` revocation occurs on account deletion just as on `handleSignOut`. |
| `public/privacy-policy.html` | Updated Sections 2–5 & footer | Synchronizes AES-256-GCM storage, optional Google OAuth + `/api/auth/verify-google`, optional custom HTTPS sync, disabled Ads/`AD_ID` removal, and under-13 exclusion. |
| `server.ts` | Updated `/privacy-policy` HTML route (lines 1000–1014) | Keeps Express `/privacy-policy` consistent with `public/privacy-policy.html` and in-app `PrivacyPolicyScreen`. |
| `src/screens/SimpleSettingsAndInfoScreens.tsx` | Updated `PrivacyPolicyScreen` sections 1–6 (lines 1458–1515) | Matches static & server Privacy Policy text (explicitly reflecting `ADS_ENABLED = false`, no AdMob App ID, `AD_ID` removed, and children's privacy scope). |
| `docs/GOOGLE_PLAY_DATA_SAFETY.md` | Linked to `docs/google-play/` audit suite and noted manifest `APPLICATION_ID` removal | Keeps existing Data Safety reference accurate. |
| `README.md` | Added `docs/google-play/` index links | Directs maintainers to the new Play Console documentation folder. |
| `PROJECT_STRUCTURE.md` | Added `docs/google-play/` entries | Keeps folder tree documentation accurate. |

---

## 3. Newly Created Files (`docs/google-play/`)

- `docs/google-play/README.md`
- `docs/google-play/PLAY_CONSOLE_CHECKLIST.md`
- `docs/google-play/PRIVACY_POLICY.md`
- `docs/google-play/DATA_SAFETY_AUDIT.md`
- `docs/google-play/PERMISSIONS_AUDIT.md`
- `docs/google-play/ADMOB_AUDIT.md`
- `docs/google-play/SDK_INVENTORY.md`
- `docs/google-play/RELEASE_GUIDE.md`
- `docs/google-play/VERSION_HISTORY.md`
- `docs/google-play/FILE_CHANGE_REPORT.md`
- `docs/google-play/REQUIRED_OWNER_ACTIONS.md`

---

## 4. Files Deliberately Left Unchanged

- **Financial Engines & Storage**: `src/store/storage.ts`, `src/utils/calculations.ts`, `src/utils/businessCalculations.ts`, `src/utils/homeHisabCalculations.ts`, `src/utils/currency.ts`, `src/utils/numberAndDate.ts`, `src/utils/savingsMapGenerator.ts` (all calculation rules, `apna_v2_*` storage keys, and user records untouched).
- **UI Screens & Components**: `src/screens/HomeScreen.tsx`, `HomeHisabScreen.tsx`, `BusinessScreen.tsx`, `SavingsMapScreen.tsx`, `GoalDetailAndCreateScreens.tsx`, `WalletAddInsightsScreens.tsx`, `ProfileAndRemindersScreens.tsx`, `ProfileFilesScreen.tsx`, `src/components/ApnaLogo.tsx`, `OnboardingFlow.tsx`, `AdBannerPlaceholder.tsx`, `src/utils/androidProjectZip.ts`, and `src/i18n/*`.
- **Android Build, Signing, Flavors & Native Plugins**: `android/app/build.gradle.kts`, `android/build.gradle.kts`, `android/settings.gradle.kts`, `capacitor.config.ts`, `MainActivity.kt`, `AppUpdatePlugin.kt`, `src/play/ApkUpdateDelegate.kt`, `src/direct/ApkUpdateDelegate.kt`, `VaultKeyPlugin.kt`, `BiometricAuthPlugin.kt`, `NotificationPermissionPlugin.kt`, `AdsConfig.kt`, `.github/workflows/*`, `scripts/*`.
