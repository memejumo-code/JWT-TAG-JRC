#!/usr/bin/env bash
# Signs an app built by GitHub. Usage: JWT_KEYSTORE=… JWT_KEYSTORE_PASS=… android/sign.sh unsigned.apk out.apk
set -euo pipefail
T="$(mktemp)"; trap 'rm -f "$T"' EXIT
zipalign -f -p 4 "$1" "$T"; export JWT_KEYSTORE_PASS
apksigner sign --ks "$JWT_KEYSTORE" --ks-key-alias jwt --ks-pass env:JWT_KEYSTORE_PASS --key-pass env:JWT_KEYSTORE_PASS --out "$2" "$T"
rm -f "$2.idsig"; apksigner verify --verbose --min-sdk-version 23 "$2" | head -6
