# Project Structure — Apna Hisab Plus (`com.apnahisabplus.app`)

This repository is a Capacitor + React + TypeScript + Vite Android application with an Express server, native Android Kotlin security plugins, organized documentation under `docs/`, and GitHub Actions CI workflows.

```text
.
├── .github/
│   └── workflows/
│       ├── android.yml                     # CI workflow: Node 22, JDK 21, SDK 36, Gradle APK & AAB artifacts
│       ├── generate-keystore.yml           # Manual workflow to generate apna-hisab-release.jks if missing
│       └── security-audit.yml              # Web TypeScript check, Vite build, secret hygiene & npm audit CI
├── android/
│   ├── app/
│   │   ├── src/
│   │   │   ├── main/
│   │   │   │   ├── AndroidManifest.xml     # App manifest (allowBackup=false, usesCleartextTraffic=false, AD_ID removed)
│   │   │   │   ├── assets/                 # Capacitor synced web bundle (dist -> assets/public)
│   │   │   │   ├── java/com/apnahisabplus/app/
│   │   │   │   │   ├── AdsConfig.kt        # Disabled Full-Screen Interstitial Ads config (ADS_ENABLED = false)
│   │   │   │   │   ├── MainActivity.kt     # Hardened WebView bridge & plugin registration
│   │   │   │   │   ├── VaultKeyPlugin.kt   # Hardware-backed AES-256-GCM native vault plugin
│   │   │   │   │   ├── BiometricAuthPlugin.kt
│   │   │   │   │   ├── NotificationPermissionPlugin.kt # Android 13+ POST_NOTIFICATIONS bridge
│   │   │   │   │   └── AppUpdatePlugin.kt  # Single @CapacitorPlugin facade delegating to flavor ApkUpdateDelegate
│   │   │   │   └── res/                    # App icons, splash screens, network/backup XML, play file_paths.xml
│   │   │   ├── play/
│   │   │   │   └── java/com/apnahisabplus/app/
│   │   │   │       └── ApkUpdateDelegate.kt # Google Play fail-closed stub (no downloader/installer)
│   │   │   ├── direct/
│   │   │   │   ├── java/com/apnahisabplus/app/
│   │   │   │   │   └── ApkUpdateDelegate.kt # Direct signed APK verifier & FileProvider installer
│   │   │   │   └── res/xml/file_paths.xml  # Adds verified_updates cache path for direct flavor
│   │   │   ├── test/                       # Android JVM unit tests
│   │   │   └── androidTest/                # Android instrumentation tests
│   │   ├── build.gradle.kts                # App config: applicationId com.apnahisabplus.app, play/direct flavors, SDK 36
│   │   ├── capacitor.build.gradle
│   │   └── proguard-rules.pro              # R8 keep rules for Capacitor & native plugins
│   ├── gradle/
│   │   └── wrapper/
│   │       ├── gradle-wrapper.jar
│   │       └── gradle-wrapper.properties   # Gradle 8.14.3
│   ├── build.gradle.kts                    # AGP 8.13.0, Kotlin 2.0.21, SDK versions
│   ├── capacitor.settings.gradle
│   ├── gradle.properties
│   ├── gradlew
│   ├── gradlew.bat
│   └── settings.gradle.kts
├── docs/
│   ├── google-play/                        # Complete Google Play Console production readiness pack (11 docs)
│   │   ├── README.md
│   │   ├── PLAY_CONSOLE_CHECKLIST.md
│   │   ├── PRIVACY_POLICY.md
│   │   ├── DATA_SAFETY_AUDIT.md
│   │   ├── PERMISSIONS_AUDIT.md
│   │   ├── ADMOB_AUDIT.md
│   │   ├── SDK_INVENTORY.md
│   │   ├── RELEASE_GUIDE.md
│   │   ├── VERSION_HISTORY.md
│   │   ├── FILE_CHANGE_REPORT.md
│   │   └── REQUIRED_OWNER_ACTIONS.md
│   ├── APK_AAB_BUILD_GUIDE.md              # Debug/Release APK & AAB build and signature verification guide
│   ├── BUILD_INSTRUCTIONS.md               # Toolchain versions and local setup steps
│   ├── GITHUB_SECRETS_SETUP.md             # Signing secrets, Termux Base64 steps & safety checks
│   ├── GOOGLE_PLAY_DATA_SAFETY.md          # Data Safety, Privacy Policy, Account Deletion & Play checks
│   ├── PLAY_STORE_LISTING_AND_TESTING.md   # Listing graphics, closed testing rules & Termux GitHub sync
│   └── SECURITY_AUDIT_LOG.md               # Security hardening summary & PoC verification log
├── public/                                 # Static PWA assets, service worker, policy HTML pages
├── scripts/
│   ├── verify-project.sh                   # Project structure, tsc, build, and cap sync verifier
│   ├── build-apk.sh                        # Debug or signed release APK build script
│   └── build-aab.sh                        # Signed release AAB build script
├── src/
│   ├── components/                         # UI modals, onboarding, pickers, logo, charts
│   ├── i18n/                               # 10-language localization dictionaries
│   ├── screens/                            # Home, Savings Map, Business, Home Hisab, Profile Files, Settings
│   ├── store/                              # Encrypted storage & backup/restore state layer
│   ├── types/                              # Domain TypeScript definitions
│   ├── utils/                              # Financial engines, crypto, Google Auth, CSV/statement helpers
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── .env.example                            # Non-secret environment variable template
├── .gitignore
├── .npmrc
├── bun.lock
├── capacitor.config.ts                     # appId com.apnahisabplus.app, appName Apna Hisab Plus
├── index.html
├── metadata.json
├── package.json
├── package-lock.json
├── PROJECT_STRUCTURE.md
├── README.md
├── server.ts                               # Express backend & static/compliance route server
├── tsconfig.json
└── vite.config.ts
```
