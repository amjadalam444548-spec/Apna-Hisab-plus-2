# Apna Hisab Plus (`com.apnahisabplus.app`) — GitHub-Ready Android & Capacitor Project

Complete **Apna Hisab Plus** React + TypeScript + Vite + Capacitor Android project preserving the green-and-orange UI, original green-and-white shield logo, 10 languages (Urdu, English, Arabic, Hindi, Bengali, Turkish, Indonesian, Malay, French, Spanish), separate Savings vs Expense accounting, 6+2 accounting tools, Savings Map, JSON backup/restore, owner-only update management, Kotlin DSL Android Gradle build system, helper build scripts, organized `docs/`, and GitHub Actions workflows.

## Verified Stack & Build Versions

- **Application ID / Package**: `com.apnahisabplus.app`
- **Android Version**: `versionName "1.2.0"` · `versionCode 3`
- **Node.js**: `22.x`
- **React / Vite / TypeScript**: React `19.0.1` · Vite `8.x` · TypeScript `7.x`
- **Capacitor Android**: `@capacitor/core` / `@capacitor/android` / `@capacitor/cli` `^8.6.3`
- **JDK**: `21` (Temurin)
- **Gradle Wrapper**: `8.14.3` (`android/gradle/wrapper/gradle-wrapper.jar`)
- **Android Gradle Plugin (AGP)**: `8.13.0`
- **Kotlin Gradle Plugin**: `2.0.21`
- **Android SDK**: `compileSdk 36` · `targetSdk 36` · `minSdk 24`
- **Main Activity**: `android/app/src/main/java/com/apnahisabplus/app/MainActivity.kt`

---

## Documentation (`docs/` & Root)

- [`PROJECT_STRUCTURE.md`](./PROJECT_STRUCTURE.md) — Clean repository layout map
- [`docs/BUILD_INSTRUCTIONS.md`](./docs/BUILD_INSTRUCTIONS.md) — Toolchain prerequisites, web checks, and local Android build setup
- [`docs/APK_AAB_BUILD_GUIDE.md`](./docs/APK_AAB_BUILD_GUIDE.md) — Debug/Release APK & signed AAB build steps
- [`docs/GITHUB_SECRETS_SETUP.md`](./docs/GITHUB_SECRETS_SETUP.md) — Exact GitHub Secret names, Termux Base64 keystore encoding, and safe verification
- [`docs/GOOGLE_PLAY_DATA_SAFETY.md`](./docs/GOOGLE_PLAY_DATA_SAFETY.md) — Privacy Policy, Account Deletion, Data Safety, and Play permission checklist
- [`docs/google-play/README.md`](./docs/google-play/README.md) — Full Google Play Console production-readiness audit suite (`PLAY_CONSOLE_CHECKLIST.md`, `DATA_SAFETY_AUDIT.md`, `PERMISSIONS_AUDIT.md`, `ADMOB_AUDIT.md`, `SDK_INVENTORY.md`, `RELEASE_GUIDE.md`, `REQUIRED_OWNER_ACTIONS.md`)
- [`docs/PLAY_STORE_LISTING_AND_TESTING.md`](./docs/PLAY_STORE_LISTING_AND_TESTING.md) — Store listing graphics, 12-tester closed testing rules, and Termux sync guide
- [`docs/SECURITY_AUDIT_LOG.md`](./docs/SECURITY_AUDIT_LOG.md) — Security hardening summary and PoC verification log

---

## Helper Scripts (`scripts/`)

```bash
chmod +x scripts/*.sh android/gradlew
./scripts/verify-project.sh        # Verify required files, TypeScript, Vite build, and Capacitor sync
./scripts/build-apk.sh debug direct # Build Debug APK (or `./scripts/build-apk.sh release direct` with signing env vars)
./scripts/build-aab.sh play        # Build Signed Play Release AAB (requires keystore env vars)
```

---

## Step 1: Extract & Sync with Existing GitHub Repository (`amjadalam444548-spec/Apna-Hisab-android-one`)

The downloadable archive **`ApnaHisaabPlus.zip`** contains the complete repository root (`src/`, `public/`, `android/`, `docs/`, `scripts/`, `.github/`, `.gitignore`, and `.env.example`):

```bash
pkg update && pkg install -y git unzip
git clone https://github.com/amjadalam444548-spec/Apna-Hisab-android-one.git ~/Apna-Hisab-android-one
cd ~/Apna-Hisab-android-one
git checkout main
unzip -o ~/storage/downloads/ApnaHisaabPlus.zip -d .

# Confirm root and nested directories are preserved
ls -la
ls -la android/app/src/{main,play,direct} .github/workflows docs scripts src public

# Stage, verify zero secrets/.jks/.apk/.aab/.zip files, and push when ready
git status
git add -A
git commit -m "Organize Apna Hisab Plus Play/Direct Android & GitHub Actions project"
git push origin main
```

---

## Step 2: Configure Release Keystore Secrets — Required for Signed Release AAB & APK

**Never commit `.jks` keystores or passwords inside the repository or ZIP.** Keep your existing `apna-hisab-release.jks` (alias `apnahisab`), encode it as single-line Base64 (`base64 -w 0 apna-hisab-release.jks`), and verify these 4 secrets in **GitHub → Settings → Secrets and variables → Actions**:

- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS` (`apnahisab`)
- `ANDROID_KEY_PASSWORD`

See [`docs/GITHUB_SECRETS_SETUP.md`](./docs/GITHUB_SECRETS_SETUP.md) for full details and safe Termux instructions.

---

## Step 3: Download APK & AAB from GitHub Actions Artifacts

1. Open your GitHub repository → **Actions → Android APK & AAB Build**.
2. Trigger on `main` push or click **Run workflow**.
3. Download generated files from the workflow run **Artifacts** section:
   - `apna-hisab-play-debug-apk` → `app-play-debug.apk` (always built)
   - `apna-hisab-direct-debug-apk` → `app-direct-debug.apk` (always built)
   - `apna-hisab-play-release-aab` → signed `app-play-release.aab` (built when all 4 signing secrets exist; ready for Google Play Console)
   - `apna-hisab-direct-release-apk` → signed `app-direct-release.apk` (built when all 4 signing secrets exist)
