# Google Play Console Readiness Documentation — Apna Hisab Plus

- **Application Name**: `Apna Hisab Plus`
- **Verified Codebase Package ID (`applicationId`)**: `com.apnahisabplus.app` *(Note: see `REQUIRED_OWNER_ACTIONS.md` regarding the prompt mention of `com.apnahisab.app`)*
- **Current Version**: `1.2.0` (`versionCode = 3`)
- **Target / Compile SDK**: `36` (`minSdk = 24`)
- **Support Contact**: `amjidattari565@gmail.com`

---

## Documentation Index (`docs/google-play/`)

| File | Purpose |
|---|---|
| [`PLAY_CONSOLE_CHECKLIST.md`](./PLAY_CONSOLE_CHECKLIST.md) | Master Google Play readiness checklist categorized strictly into `Verified`, `Needs Information`, `Needs Owner Action`, and `Not Applicable` |
| [`PRIVACY_POLICY.md`](./PRIVACY_POLICY.md) | Policy audit, disclosure comparison across all 3 app surfaces, and Play-ready draft with explicit owner placeholders |
| [`DATA_SAFETY_AUDIT.md`](./DATA_SAFETY_AUDIT.md) | Complete code-level data flow audit and exact Play Console Data Safety questionnaire mapping |
| [`PERMISSIONS_AUDIT.md`](./PERMISSIONS_AUDIT.md) | Full audit of manifest permissions, flavor separation (`play` vs `direct`), `FileProvider` paths, and `AD_ID` removal |
| [`ADMOB_AUDIT.md`](./ADMOB_AUDIT.md) | Audit of `ADS_ENABLED = false`, removal of test `APPLICATION_ID` meta-data, and prerequisites before enabling Ads |
| [`SDK_INVENTORY.md`](./SDK_INVENTORY.md) | Complete inventory of JS/NPM, AndroidX/Gradle, and custom Capacitor plugins actually bundled in the app |
| [`RELEASE_GUIDE.md`](./RELEASE_GUIDE.md) | Signed `playRelease` AAB (`bundlePlayRelease`) and `directRelease` APK (`assembleDirectRelease`) CI & local build instructions |
| [`VERSION_HISTORY.md`](./VERSION_HISTORY.md) | Version & artifact summary preserved without changing existing financial data or keys |
| [`FILE_CHANGE_REPORT.md`](./FILE_CHANGE_REPORT.md) | Exact log of all files modified, added, and intentionally preserved |
| [`REQUIRED_OWNER_ACTIONS.md`](./REQUIRED_OWNER_ACTIONS.md) | Missing owner information, graphics, URLs, secrets, and Play Console steps |
