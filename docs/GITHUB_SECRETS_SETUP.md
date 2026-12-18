# GitHub Secrets & Release Keystore Setup — Apna Hisab Plus (`com.apnahisabplus.app`)

Use this guide when syncing **Apna Hisab Plus** (`com.apnahisabplus.app`, `versionName "1.2.0"`, `versionCode 3`) to your existing GitHub repository and configuring **GitHub Actions** signing without exposing keystores, passwords, or private keys.

---

## 1. Secret Names Referenced by Existing Workflows

> **Important Verification Note**: This workspace does **not** have direct access to your GitHub account or repository secrets. Check **GitHub Repository → Settings → Secrets and variables → Actions** to confirm which secret names already exist in your repository.

### A. Required for Signed Release APK & AAB (`.github/workflows/android.yml`)

| Secret Name | Purpose | Expected Value Format |
|---|---|---|
| `ANDROID_KEYSTORE_BASE64` | Decoded at CI runtime into a temporary `.jks` file and shredded after signing | Single-line Base64 string of your existing `apna-hisab-release.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | Unlocks your release JKS keystore | Your existing keystore password (do not share or commit) |
| `ANDROID_KEY_ALIAS` | Key alias inside the JKS keystore | `apnahisab` |
| `ANDROID_KEY_PASSWORD` | Unlocks the private key inside the alias | Your existing key password (do not share or commit) |

When all 4 secrets are absent, `.github/workflows/android.yml` builds only `apna-hisab-play-debug-apk` and `apna-hisab-direct-debug-apk`. If only some of the 4 secrets are set, the workflow fails intentionally so incomplete signing configs cannot silently produce unsigned release artifacts. When all 4 secrets exist, it builds and verifies:
- `apna-hisab-play-release-aab` (`android/app/build/outputs/bundle/playRelease/app-play-release.aab`, verified via `jarsigner`)
- `apna-hisab-direct-release-apk` (`android/app/build/outputs/apk/direct/release/app-direct-release.apk`, verified via `apksigner`)

### B. Optional Temporary Secrets (`.github/workflows/generate-keystore.yml`)

Use **only** if you do not yet possess a release keystore (**do NOT run this when migrating an existing signing key from your old repository** — always reuse your original `apna-hisab-release.jks`).

- `KEYSTORE_PASSWORD` (min 6 characters; recommended 16+)
- `KEY_PASSWORD` (min 6 characters; recommended 16+)

### C. Optional Build-Time / Server Secrets

- `VITE_GOOGLE_CLIENT_ID`: Passed into `npm run build` in `.github/workflows/android.yml` if configured for live Google OAuth 2.0 Web Client ID.
- `VITE_UPDATE_MANIFEST_PUBLIC_KEY`: Passed into `npm run build` in `.github/workflows/android.yml` if configured for verifying signed Direct APK update manifests.
- `GOOGLE_CLIENT_ID`: Server-side token audience verification (when deploying `server.ts`).
- `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`: Required **only** if you later add an automated Google Play Developer API upload step (currently `.github/workflows/android.yml` outputs `app-play-release.aab` as a downloadable artifact for manual upload to Google Play Console).

---

## 2. How to Encode Your Existing `.jks` Keystore in Termux (Safely Offline)

Run this in **Termux** on your device where `apna-hisab-release.jks` is stored privately:

```bash
# Confirm your keystore file exists locally (never copy into the git repo folder!)
ls -l ~/apna-hisab-release.jks

# Generate a single-line Base64 string without line wrapping
base64 -w 0 ~/apna-hisab-release.jks > ~/keystore.b64.txt

# Verify alias without displaying passwords (prompts interactively)
keytool -list -keystore ~/apna-hisab-release.jks -alias apnahisab
```

Then copy the contents of `~/keystore.b64.txt` into GitHub Secret **`ANDROID_KEYSTORE_BASE64`**, delete `~/keystore.b64.txt` immediately after saving the secret:

```bash
rm -f ~/keystore.b64.txt
```

---

## 3. Verifying Secret Presence Safely Without Exposing Values

### Option 1: GitHub Web UI
Open your repository → **Settings → Secrets and variables → Actions → Repository secrets**. Confirm all 4 names appear (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`). GitHub never displays stored values, only names and update timestamps.

### Option 2: GitHub CLI (if authenticated locally)
```bash
gh secret list
```
Look for all 4 `ANDROID_KEYSTORE_*` names in the output (no values are shown).

---

## 4. Security Hygiene Checklist

- Confirm `.gitignore` ignores `.env*` (except `.env.example`), `*.jks`, `*.keystore`, `keystore.properties`, `android/local.properties`, `*.apk`, `*.aab`, and `*.zip`.
- Run `.github/workflows/security-audit.yml` (also runs automatically on pushes/PRs to `main`) to ensure no keystores or `.env` secrets are ever committed to Git.
