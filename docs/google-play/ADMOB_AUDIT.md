# AdMob & Advertising Audit — Apna Hisab Plus

- **Current Status**: **Advertising Disabled (`ADS_ENABLED = false`) · Zero Ad SDKs Bundled**
- **Recommended Play Console Declaration**: **No, my app does not contain ads**

---

## 1. Audited Advertising Configuration

| File | Current Value / Behavior | Audit Finding |
|---|---|---|
| `android/app/build.gradle.kts:19-22` | `ADS_ENABLED = false`, `ADS_TYPE = "INTERSTITIAL"`, `ADS_DURATION_TARGET_SECONDS = 5`, `ADS_APP_ID = "ca-app-pub-3940256099942544~3347511713"` | Pure `BuildConfig` inert constants; **no** `com.google.android.gms:play-services-ads` or UMP dependency in `dependencies {}`. |
| `android/app/src/main/AndroidManifest.xml` | Sample test `com.google.android.gms.ads.APPLICATION_ID` **removed**; `com.google.android.gms.permission.AD_ID` **removed** (`tools:node="remove"`) | Removed the unused Google sample test App ID (`ca-app-pub-3940256099942544~3347511713`) so the release manifest does not declare AdMob metadata while Ads are disabled. |
| `android/app/src/main/java/com/apnahisabplus/app/AdsConfig.kt` | Guarded helper (`initializeIfEnabled`, `canShowInterstitial`, `showInterstitialAtTransitionIfEligible`) | Returns immediately (`false`/no-op) when `ADS_ENABLED == false`; zero AdMob SDK imports or network calls. |
| `src/utils/adsConfig.ts` | `ADS_ENABLED = false`; `requestInterstitialAdAtTransition` returns `{ shown: false, reason: 'ads_disabled' }` | Completely inert on JS/Web/Capacitor runtime. |
| `src/components/AdBannerPlaceholder.tsx` | Returns `null` when `!ADS_ENABLED` | Unused stub (0 imports across `src/`); preserved untouched. |
| `src/components/ApnaBottomBrandingFooter.tsx` | Renders `"Apna Hisab Plus"` footer branding box | Displays non-clickable brand text only (zero ads). |

---

## 2. Requirements Before Ever Enabling Ads in a Future Version

Do **not** enable `ADS_ENABLED = true` until all of the following are explicitly implemented, configured with real production credentials, and verified:
1. Obtain a real production **AdMob App ID** and **Ad Unit IDs** (Banner / Interstitial) from Google AdMob (never ship test IDs `ca-app-pub-3940256099942544~...` in production).
2. Add official Gradle dependencies: `com.google.android.gms:play-services-ads` and Google User Messaging Platform (`com.google.android.ump:user-messaging-platform`), plus restore production `com.google.android.gms.ads.APPLICATION_ID` in `AndroidManifest.xml` and remove `AD_ID` suppression if Advertising ID is used.
3. Implement UMP consent flow + Privacy Options entry point before requesting ads in EEA/UK/applicable regions.
4. For any "500 verified users" threshold rule: deploy an authentic external backend database with device/account attestation (current `server.ts` has zero user database and cannot verify 500 users).
5. Update Google Play Console **App content → Ads** to **Yes** and update **Data Safety** (`Device or other IDs / Advertising ID` + SDK disclosures) and Privacy Policy before publishing.
6. Respect AdMob's native close controls (never force-dismiss or fake 5-second timers on AdMob creatives).
