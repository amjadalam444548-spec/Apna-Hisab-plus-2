#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

FLAVOR="${1:-play}"
if [ "$FLAVOR" != "play" ] && [ "$FLAVOR" != "direct" ]; then
  echo "ERROR: Invalid flavor '$FLAVOR'. Use 'play' or 'direct'." >&2
  exit 1
fi

FLAVOR_CAP="$(tr '[:lower:]' '[:upper:]' <<< "${FLAVOR:0:1}")${FLAVOR:1}"

echo "=== Building Signed Apna Hisab Plus Android App Bundle (${FLAVOR}Release AAB) ==="

if [ -z "${ANDROID_KEYSTORE_PATH:-}" ] || [ -z "${ANDROID_KEYSTORE_PASSWORD:-}" ] || [ -z "${ANDROID_KEY_ALIAS:-}" ] || [ -z "${ANDROID_KEY_PASSWORD:-}" ]; then
  echo "ERROR: Release signing environment variables are required for signed AAB builds:" >&2
  echo "  export ANDROID_KEYSTORE_PATH=/path/to/apna-hisab-release.jks" >&2
  echo "  export ANDROID_KEYSTORE_PASSWORD=..." >&2
  echo "  export ANDROID_KEY_ALIAS=apnahisab" >&2
  echo "  export ANDROID_KEY_PASSWORD=..." >&2
  exit 1
fi

npm ci
npm run lint
npm run build
npx cap sync android

cd android
chmod +x ./gradlew
./gradlew "bundle${FLAVOR_CAP}Release" --no-daemon --stacktrace
echo "Signed Release AAB: android/app/build/outputs/bundle/${FLAVOR}Release/app-${FLAVOR}-release.aab"
