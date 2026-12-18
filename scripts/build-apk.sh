#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

MODE="${1:-debug}"
FLAVOR="${2:-direct}"

if [ "$MODE" != "debug" ] && [ "$MODE" != "release" ]; then
  echo "ERROR: Invalid mode '$MODE'. Use 'debug' or 'release'." >&2
  exit 1
fi

if [ "$FLAVOR" != "direct" ] && [ "$FLAVOR" != "play" ]; then
  echo "ERROR: Invalid flavor '$FLAVOR'. Use 'direct' or 'play'." >&2
  exit 1
fi

FLAVOR_CAP="$(tr '[:lower:]' '[:upper:]' <<< "${FLAVOR:0:1}")${FLAVOR:1}"
MODE_CAP="$(tr '[:lower:]' '[:upper:]' <<< "${MODE:0:1}")${MODE:1}"

echo "=== Building Apna Hisab Plus Android APK (${FLAVOR}/${MODE}) ==="
npm ci
npm run lint
npm run build
npx cap sync android

cd android
chmod +x ./gradlew

if [ "$MODE" = "release" ]; then
  if [ -z "${ANDROID_KEYSTORE_PATH:-}" ] || [ -z "${ANDROID_KEYSTORE_PASSWORD:-}" ] || [ -z "${ANDROID_KEY_ALIAS:-}" ] || [ -z "${ANDROID_KEY_PASSWORD:-}" ]; then
    echo "ERROR: Release signing environment variables are required (ANDROID_KEYSTORE_PATH, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD)." >&2
    exit 1
  fi
fi

./gradlew "assemble${FLAVOR_CAP}${MODE_CAP}" --no-daemon --stacktrace
echo "APK Output: android/app/build/outputs/apk/${FLAVOR}/${MODE}/app-${FLAVOR}-${MODE}.apk"
