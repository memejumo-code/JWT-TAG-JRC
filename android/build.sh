#!/usr/bin/env bash
# From 2.0.0 the app uses Google's account window, so it is built with Gradle:
#   1. .github/workflows/build-android.yml builds it without a signature (branch build/android-unsigned)
#   2. android/sign.sh signs it where the key is. The key is never on GitHub.
echo "Read the first lines of this file."; exit 1
