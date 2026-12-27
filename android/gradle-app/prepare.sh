#!/usr/bin/env bash
# Collects the pages the app carries, the same way as android/build.sh.
set -euo pipefail
cd "$(dirname "$0")/../.."
A=android/gradle-app/work/assets; rm -rf android/gradle-app/work; mkdir -p $A/{www,sdk,app}
cp -r ./*.html bible-library.js firebase-config.js manifest.webmanifest assets music-director $A/www/
rm -f "$A/www/music-director/JWT-Song-Library-Backup-Layout-Fix.html" $A/www/JWT_Key_Detector.html
python3 scripts/make-update-list.py $A/www $A/app/packed.txt
cp android/web/jwt-lock.html $A/app/; cp android/sdk/*.js $A/sdk/
sed -e 's/ package="org.tagjrc.jwtworship" android:versionCode="[0-9]*" android:versionName="[0-9.]*"//' -e '/<uses-sdk/d' android/AndroidManifest.xml > android/gradle-app/work/AndroidManifest.xml
