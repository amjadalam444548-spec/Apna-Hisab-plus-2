# Google Play & Direct Release Guide — Apna Hisab Plus

- **Repository**: `amjadalam444548-spec/Apna-Hisab-android-one` (`main` branch)
- **Codebase `applicationId`**: `com.apnahisabplus.app`
- **Version**: `1.2.0` (`versionCode = 3`)

---

## 1. Automated GitHub Actions Release Build (`.github/workflows/android.yml`)

Ensure these 4 secrets exist under **Repository → Settings → Secrets and variables → Actions** using your **existing** release keystore (`apna-hisab-release.jks`, alias `apnahisab`):
1. `ANDROID_KEYSTORE_BASE64`
2. `ANDROID_KEYSTORE_PASSWORD`
3. `ANDROID_KEY_ALIAS` (`apnahisab`)
4. `ANDROID_KEY_PASSWORD`

Optional build-time client secrets passed by `android.yml`:
- `VITE_GOOGLE_CLIENT_ID`
- `VITE_UPDATE_MANIFEST_PUBLIC_KEY`

When triggered on push to `main` or `workflow_dispatch`, CI executes:
1. `npm run lint` (`tsc --noEmit`), `npm run build` (`vite build`), `npx cap sync android`
2. `./gradlew testPlayDebugUnitTest testDirectDebugUnitTest`
3. `./gradlew assemblePlayDebug assembleDirectDebug`
4. `./gradlew bundlePlayRelease assembleDirectRelease`
5. Play merged manifest check verifying **zero** `AD_ID` and **zero** `REQUEST_INSTALL_PACKAGES`
6. Signature verification via `apksigner verify --verbose` (Direct APK) and `jarsigner -verify -verbose:summary` (Play AAB)

Artifacts uploaded for manual Play Console upload:
- `apna-hisab-play-release-aab` (`android/app/build/outputs/bundle/playRelease/app-play-release.aab`)
- `apna-hisab-direct-release-apk` (`android/app/build/outputs/apk/direct/release/app-direct-release.apk`)
- Debug APKs: `apna-hisab-play-debug-apk`, `apna-hisab-direct-debug-apk`

---

## 2. Local Release Build Verification Commands (JDK 21 + Android SDK 36 Required)

```bash
export ANDROID_KEYSTORE_PATH="/absolute/path/to/apna-hisab-release.jks"
export ANDROID_KEYSTORE_PASSWORD="your-keystore-password"
export ANDROID_KEY_ALIAS="apnahisab"
export ANDROID_KEY_PASSWORD="your-key-password"

./scripts/verify-project.sh
./scripts/build-aab.sh play
./scripts/build-apk.sh release direct

jarsigner -verify -verbose:summary android/app/build/outputs/bundle/playRelease/app-play-release.aab
"${ANDROID_HOME}/build-tools/36.0.0/apksigner" verify --verbose android/app/build/outputs/apk/direct/release/app-direct-release.apk
```
