# Google Play Store Listing, Testing & Termux Sync Guide — Apna Hisab Plus

---

## 1. Play Store Listing Assets & Metadata

Prepare these store assets before submitting your release on **Google Play Console**:

- **App Name**: `Apna Hisab Plus`
- **Short Description** (max 80 chars): Offline personal savings, Savings Map, Home Hisab & Business Khata ledger.
- **Full Description**: Highlight separate Savings vs Expense tracking, 6+2 Business & Home tools, Savings Map, 10 languages, hardware/WebCrypto local encryption, JSON encrypted backup/restore, and zero ads.
- **App Icon**: `512 × 512 px` PNG (32-bit, no transparency mismatch; crisp green-and-white shield emblem matching the app logo).
- **Feature Graphic**: `1024 × 500 px` PNG/JPEG banner.
- **Phone Screenshots**: Minimum 2 (recommended 4–8) high-resolution PNG/JPEG screenshots (`1080 × 1920` or `9:16` / `16:9` within Play Console bounds) showing Home Dashboard, Savings Map, Business Khata, Home Hisab, and Profile Files.
- **Public HTTPS Links**: Host `public/privacy-policy.html` (`/privacy-policy`) and `public/account-deletion.html` (`/account-deletion`) on your permanent HTTPS domain.

---

## 2. Closed Testing Requirements (Personal Google Play Developer Accounts)

For new apps published under a **personal** Play Console developer account, Google requires **Closed Testing** before production access is unlocked:

1. Build and verify a **signed Play Release AAB** (`app-play-release.aab`, `versionCode >= 3`, `targetSdk 36`, signed with `apnahisab` release key).
2. Upload `app-play-release.aab` to the **Closed Testing** track in Play Console.
3. Invite **at least 12 opted-in testers** who actively test the app continuously for **14 consecutive days**.
4. Address crash/ANR or reviewer feedback, increment `versionCode` for any rebuilds, then apply for **Production** access.

---

## 3. Syncing `ApnaHisaabPlus.zip` to Your Existing GitHub Repo (`amjadalam444548-spec/Apna-Hisab-android-one`)

```bash
# 1. Install tools if not installed
pkg update && pkg install -y git unzip

# 2. Clone existing repository and extract ZIP into its root
git clone https://github.com/amjadalam444548-spec/Apna-Hisab-android-one.git ~/Apna-Hisab-android-one
cd ~/Apna-Hisab-android-one
git checkout main
unzip -o ~/storage/downloads/ApnaHisaabPlus.zip -d .

# 3. Verify root files and hidden folders (.github, .gitignore, .env.example)
ls -la
ls -la .github/workflows android/app/src/main/java/com/apnahisabplus/app docs scripts src public

# 4. Inspect diff and push to existing main branch without creating a new repo
git status
git add -A

# Confirm ZERO .jks, .keystore, .env, .apk, .aab, or .zip files are staged!
git commit -m "Organize Apna Hisab Plus Android & GitHub Actions project structure"
git push origin main
```

> Preserve existing commit history on `main` and never commit release keystores or passwords.
