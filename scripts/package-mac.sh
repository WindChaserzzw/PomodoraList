#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "This script only packages macOS builds." >&2
  exit 1
fi

ARCH="$(uname -m)"
case "$ARCH" in
  arm64) EB_ARCH=arm64 ;;
  x86_64) EB_ARCH=x64 ;;
  *)
    echo "Unsupported macOS architecture: $ARCH" >&2
    exit 1
    ;;
esac

if [[ ! -d node_modules/electron/dist/Electron.app ]]; then
  echo "Electron is not installed. Run: pnpm install" >&2
  exit 1
fi

if ! command -v hdiutil >/dev/null 2>&1; then
  echo "hdiutil is unavailable. Install macOS command line tools with: xcode-select --install" >&2
  exit 1
fi

VERSION="$(node -p "require('./package.json').version")"
APP_BUNDLE="release/mac-${EB_ARCH}/番茄清单.app"
DMG="release/PomodoroList-${VERSION}-${EB_ARCH}.dmg"

echo "Building renderer/main/preload…"
pnpm build

echo "Packaging .app (using local Electron distribution; no DMG target)…"
export CSC_IDENTITY_AUTO_DISCOVERY=false
export ELECTRON_BUILDER_CACHE="${ELECTRON_BUILDER_CACHE:-$PWD/.cache/electron-builder}"

# electron-builder's DMG target may download dmgbuild; build the .app first
# with --dir, then create the DMG with the system hdiutil tool.
pnpm exec electron-builder \
  --mac dir \
  --"${EB_ARCH}" \
  --publish never \
  -c.electronDist=node_modules/electron/dist \
  -c.npmRebuild=false

if [[ ! -d "$APP_BUNDLE" ]]; then
  echo "Expected app bundle not found: $APP_BUNDLE" >&2
  exit 1
fi

echo "Ad-hoc signing the app bundle (local build only)…"
codesign --force --deep --sign - --timestamp=none "$APP_BUNDLE"
codesign --verify --deep --strict --verbose=2 "$APP_BUNDLE"

echo "Creating DMG with hdiutil…"
STAGE="$(mktemp -d "${TMPDIR:-/tmp}/pomodoro-dmg.XXXXXX")"
cleanup() {
  rm -rf "$STAGE"
}
trap cleanup EXIT

ditto "$APP_BUNDLE" "$STAGE/番茄清单.app"
ln -s /Applications "$STAGE/Applications"
cp resources/icon.icns "$STAGE/.VolumeIcon.icns" 2>/dev/null || true
if command -v SetFile >/dev/null 2>&1; then
  SetFile -a C "$STAGE" 2>/dev/null || true
fi

rm -f "$DMG"
hdiutil create \
  -volname "番茄清单" \
  -srcfolder "$STAGE" \
  -ov \
  -format UDZO \
  "$DMG"

echo
echo "Done:"
ls -lh "$DMG"
shasum -a 256 "$DMG"
