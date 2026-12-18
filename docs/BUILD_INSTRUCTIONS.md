# Build Instructions — Apna Hisab Plus (`com.apnahisabplus.app`)

## Verified Toolchain Versions

| Component | Configured Version |
|---|---|
| Application ID | `com.apnahisabplus.app` |
| Version Name / Code | `1.2.0` (`versionCode = 3`) |
| Node.js | `22.x` (`npm ci` via `package-lock.json`) |
| TypeScript | `^7.0.2` |
| Vite / React | Vite `^8.3.0` · React `19.0.1` |
| Capacitor Android | `@capacitor/core`, `@capacitor/android`, `@capacitor/cli` `^8.6.3` |
| Java (JDK) | `21` (Temurin) |
| Gradle Wrapper | `8.14.3` |
| Android Gradle Plugin (AGP) | `8.13.0` |
| Kotlin Gradle Plugin | `2.0.21` |
| Android SDK | `minSdk 24` · `compileSdk 36` · `targetSdk 36` |

## Prerequisites (Local Machine)

1. **Node.js 22+** and **npm**
2. **JDK 21** (`JAVA_HOME` configured and `java` / `keytool` on `PATH`)
3. **Android SDK 36** (`ANDROID_HOME` configured with `platforms;android-36` and `build-tools;36.0.0`)

## Web Verification & Capacitor Sync

```bash
npm ci
npm run lint        # Runs tsc --noEmit TypeScript validation
npm run build       # Builds production Vite + PWA bundle into dist/
npx cap sync android
```

Or run the included check script:

```bash
chmod +x scripts/*.sh android/gradlew
./scripts/verify-project.sh
```

## Android Unit Tests & Gradle Builds

```bash
cd android
./gradlew testPlayDebugUnitTest testDirectDebugUnitTest --no-daemon --stacktrace
./gradlew assemblePlayDebug assembleDirectDebug --no-daemon --stacktrace
```

## Optional Google Sign-In Configuration

For live Google Sign-In on Web or Android builds, configure:
- `VITE_GOOGLE_CLIENT_ID` (Web OAuth Client ID for Vite client builds)
- `GOOGLE_CLIENT_ID` (server-side token audience verification)
- `android/app/google-services.json` (Android OAuth / Google Services config with release and debug SHA-1/SHA-256 fingerprints for `com.apnahisabplus.app`)

Never commit `.env`, `.jks`, `keystore.properties`, or `local.properties` files to Git.
