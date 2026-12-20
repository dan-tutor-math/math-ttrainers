#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export MATHH_AGENT_ROOT="$PWD"
side="${MATHH_SIDE_DIR:-$PWD/mathh-side}"
if [[ ! -f "$side/src-tauri/src/agents.rs" ]]; then
    echo "Укажите MATHH_SIDE_DIR с исходниками панели Mathh Side." >&2
    exit 1
fi
export PATH="$HOME/.cargo/bin:$PATH"
(cd "$side" && npm run tauri -- build --bundles app --no-sign)
app="$side/src-tauri/target/release/bundle/macos/Mathh Side.app"
test -f "$app/Contents/Resources/agents/mathh-bridge/server.mjs"
test -f "$app/Contents/Resources/chrome/manifest.json"
/usr/bin/plutil -extract CFBundleURLTypes xml1 -o - "$app/Contents/Info.plist" | grep -q '<string>mathh-side</string>'
/usr/bin/codesign --force --sign "${MATHH_SIGN_ID:--}" --options runtime "$app"
/usr/bin/codesign --verify --strict "$app"
mkdir -p downloads
/usr/bin/ditto -c -k --keepParent --norsrc "$app" downloads/Mathh-Side-mac.zip
echo "$app"
