#!/bin/bash
# usage: MOBS=a,b NAME=x [SETUP=...] test/v.sh  -> contact sheet path
cd "$(dirname "$0")/.." || exit 1
export SHOTS="${SHOTS:-$(mktemp -d)}"
mkdir -p "$SHOTS" || exit 1
runner=()
if command -v timeout >/dev/null; then runner=(timeout 900); fi
"${runner[@]}" node test/view.js > "$SHOTS/view.log" 2>&1 || { cat "$SHOTS/view.log"; exit 1; }
files=()
while IFS= read -r line; do
  case "$line" in
    *" $SHOTS/"*.png) files+=("$SHOTS/${line#*" $SHOTS/"}") ;;
    *) printf '%s\n' "$line" ;;
  esac
done < "$SHOTS/view.log"
python3 test/sheet.py "$SHOTS/${NAME:-v}_sheet.png" "${files[@]}"
