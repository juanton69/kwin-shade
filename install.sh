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

reconfigure() {
  if command -v qdbus6 >/dev/null; then
    qdbus6 org.kde.KWin /KWin reconfigure
  elif command -v qdbus-qt6 >/dev/null; then
    qdbus-qt6 org.kde.KWin /KWin reconfigure
  elif command -v qdbus >/dev/null; then
    qdbus org.kde.KWin /KWin reconfigure
  else
    return 1
  fi
}

if ! reconfigure; then
  echo "KWin was not reconfigured. Log in to Plasma, then run this again,"
  echo "or run: qdbus6 org.kde.KWin /KWin reconfigure"
fi

echo
echo "Installed KWin Shade"
echo "  ${DEST}"
echo
echo "Scroll up on a titlebar to roll the window up. Scroll down to restore it."
echo "The titlebar mouse-wheel action is set to Change opacity. KWin Shade uses"
echo "that as the scroll direction and puts the opacity back."
