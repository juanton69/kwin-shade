#!/usr/bin/env bash
set -euo pipefail

PLUGIN_ID="kwinshade"
DATA_HOME="${XDG_DATA_HOME:-${HOME}/.local/share}"
DEST="${DATA_HOME}/kwin/scripts/${PLUGIN_ID}"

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

qdbus_kwin org.kde.KWin /Scripting org.kde.kwin.Scripting.unloadScript "${PLUGIN_ID}" >/dev/null 2>&1 || true

rm -rf "${DEST}"

if command -v kwriteconfig6 >/dev/null; then
  kwriteconfig6 --file kwinrc --group Plugins --key "${PLUGIN_ID}Enabled" --delete
  if command -v kreadconfig6 >/dev/null; then
    current="$(kreadconfig6 --file kwinrc --group MouseBindings --key CommandTitlebarWheel || true)"
    if [[ "${current}" == "Change opacity" ]]; then
      kwriteconfig6 --file kwinrc --group MouseBindings --key CommandTitlebarWheel "Nothing"
    fi
  fi
fi

qdbus_kwin org.kde.KWin /KWin reconfigure >/dev/null 2>&1 || true

echo "Removed ${DEST}"
