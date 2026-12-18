# APK & AAB Build Guide — Apna Hisab Plus

**Application ID**: `com.apnahisabplus.app`  
**App Name**: `Apna Hisab Plus`  
**Current Version**: `1.2.0` (`versionCode 3`)

---

## 1. Automated Build via GitHub Actions (Recommended)

The workflow file `.github/workflows/android.yml` builds both **APK** and **AAB** automatically on pushes to `main` or manual `workflow_dispatch` runs, and uploads downloadable artifacts without auto-publishing GitHub Releases.

### Required GitHub Repository Secrets for Signed Release Builds

Configure all 4 secrets under **GitHub Repository → Settings → Secrets and variables → Actions**:

1. `ANDROID_KEYSTORE_BASE64` — Base64-encoded contents of your release keystore (`apna-hisab-release.jks`)
2. `ANDROID_KEYSTORE_PASSWORD` — Keystore password
3. `ANDROID_KEY_ALIAS` — Existing key alias (`apnahisab`)
4. `ANDROID_KEY_PASSWORD` — Key password

> **Important**: Never replace your existing release keystore if your app is already published or installed with it. Keep your keystore offline and never commit `.jks` or passwords into Git.

### Downloadable GitHub Actions Artifacts

After a workflow run completes under **Actions → Android APK & AAB Build**:
- **`apna-hisab-play-debug-apk`** → `android/app/build/outputs/apk/play/debug/app-play-debug.apk` (always produced)
- **`apna-hisab-direct-debug-apk`** → `android/app/build/outputs/apk/direct/debug/app-direct-debug.apk` (always produced)
- **`apna-hisab-play-release-aab`** → `android/app/build/outputs/bundle/playRelease/app-play-release.aab` (produced and verified with `jarsigner` when all 4 signing secrets are set; ready for Google Play Console)
- **`apna-hisab-direct-release-apk`** → `android/app/build/outputs/apk/direct/release/app-direct-release.apk` (produced and verified with `apksigner` when all 4 signing secrets are set)

---

## 2. Local Release Build Commands (Requires JDK 21 + Android SDK 36)

Export your existing signing environment variables without saving them inside the repository:

```bash
export ANDROID_KEYSTORE_PATH="/absolute/path/to/apna-hisab-release.jks"
export ANDROID_KEYSTORE_PASSWORD="your-keystore-password"
export ANDROID_KEY_ALIAS="apnahisab"
export ANDROID_KEY_PASSWORD="your-key-password"
```

### Build Signed Direct Release APK (`app-direct-release.apk`)

```bash
./scripts/build-apk.sh release direct
```

Output path:
```text
android/app/build/outputs/apk/direct/release/app-direct-release.apk
```

Verify APK signature:
```bash
"${ANDROID_HOME}/build-tools/36.0.0/apksigner" verify --verbose android/app/build/outputs/apk/direct/release/app-direct-release.apk
```

### Build Signed Play Release App Bundle (`app-play-release.aab`)

```bash
./scripts/build-aab.sh play
```

Output path:
```text
android/app/build/outputs/bundle/playRelease/app-play-release.aab
```

Verify AAB signature:
```bash
jarsigner -verify -verbose:summary android/app/build/outputs/bundle/playRelease/app-play-release.aab
```
