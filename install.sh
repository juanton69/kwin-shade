#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_ID="kwinshade"
DATA_HOME="${XDG_DATA_HOME:-${HOME}/.local/share}"
DEST="${DATA_HOME}/kwin/scripts/${PLUGIN_ID}"

if [[ ! -f "${ROOT}/metadata.json" || ! -f "${ROOT}/contents/code/main.js" ]]; then
  echo "Could not find the KWin Shade package in ${ROOT}" >&2
  exit 1
fi

mkdir -p "$(dirname "${DEST}")"
rm -rf "${DEST}"
mkdir -p "${DEST}/contents/code"
cp "${ROOT}/metadata.json" "${DEST}/metadata.json"
cp "${ROOT}/contents/code/main.js" "${DEST}/contents/code/main.js"

if command -v kwriteconfig6 >/dev/null; then
  kwriteconfig6 --file kwinrc --group Plugins --key "${PLUGIN_ID}Enabled" true
  kwriteconfig6 --file kwinrc --group MouseBindings --key CommandTitlebarWheel "Change opacity"
else
  echo "kwriteconfig6 was not found. Enable ${PLUGIN_ID} in ~/.config/kwinrc" >&2
  echo "and set MouseBindings CommandTitlebarWheel to \"Change opacity\"." >&2
fi

qdbus_kwin() {
  if command -v qdbus6 >/dev/null; then
    qdbus6 "$@"
  elif command -v qdbus-qt6 >/dev/null; then
    qdbus-qt6 "$@"
  elif command -v qdbus >/dev/null; then
    qdbus "$@"
  else
    return 1
  fi
}

script_loaded() {
  [[ "$(qdbus_kwin org.kde.KWin /Scripting org.kde.kwin.Scripting.isScriptLoaded "${PLUGIN_ID}" 2>/dev/null || true)" == "true" ]]
}

if ! qdbus_kwin org.kde.KWin /KWin reconfigure >/dev/null 2>&1; then
  echo "KWin was not reconfigured. Log in to Plasma, then run this again,"
  echo "or run: qdbus6 org.kde.KWin /KWin reconfigure"
elif ! script_loaded; then
  # A new package is sometimes picked up on the next script start.
  qdbus_kwin org.kde.KWin /Scripting org.kde.kwin.Scripting.start >/dev/null 2>&1 || true
fi

if ! script_loaded; then
  qdbus_kwin org.kde.KWin /Scripting org.kde.kwin.Scripting.loadScript \
    "${DEST}/contents/code/main.js" "${PLUGIN_ID}" >/dev/null 2>&1 || true
  qdbus_kwin org.kde.KWin /Scripting org.kde.kwin.Scripting.start >/dev/null 2>&1 || true
fi

echo
echo "Installed KWin Shade"
echo "  ${DEST}"
echo
echo "Scroll up on a titlebar to roll the window up. Scroll down to restore it."
echo "The titlebar mouse-wheel action is set to Change opacity. KWin Shade uses"
echo "that as the scroll direction and puts the opacity back."
