#!/usr/bin/env bash
# Builds the whole JWT Hub app into one signed APK. No Gradle needed.
# Ubuntu: apt-get install -y openjdk-17-jdk-headless aapt apksigner zipalign dalvik-exchange libandroid-23-java
# Signing: set JWT_KEYSTORE and JWT_KEYSTORE_PASS (alias "jwt"). Without them a throwaway test key is made.
set -euo pipefail
cd "$(dirname "$0")"; SITE="$(cd .. && pwd)"; OUT="${1:-$PWD/out}"; W="$(mktemp -d)"; trap 'rm -rf "$W"' EXIT
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
mkdir -p "$W"/{gen,classes,stubs,assets/www,assets/sdk,assets/app} "$OUT"
cd "$SITE"
cp -r ./*.html bible-library.js firebase-config.js manifest.webmanifest assets music-director "$W/assets/www/"
rm -f "$W/assets/www/music-director/JWT-Song-Library-Backup-Layout-Fix.html" "$W/assets/www/JWT_Key_Detector.html"
# the app puts jwt-app.js in front of jwt-theme.js when it opens a page, so the packed pages equal the website
python3 scripts/make-update-list.py "$W/assets/www" "$W/assets/app/packed.txt"
cp android/web/jwt-lock.html "$W/assets/app/"
cp android/sdk/*.js "$W/assets/sdk/"
cd android
aapt package -f -m -J "$W/gen" -M AndroidManifest.xml -S res -I "$JAR"
# newer Android classes the old android.jar lacks: compiled against, never packed
javac -nowarn -Xlint:-options -source 8 -target 8 -bootclasspath "$JAR" -d "$W/stubs" $(find stubs -name '*.java')
javac -nowarn -Xlint:-options -source 8 -target 8 -bootclasspath "$JAR" -cp "$W/stubs" -d "$W/classes" $(find src "$W/gen" -name '*.java')
dalvik-exchange --dex --min-sdk-version=23 --output="$W/classes.dex" "$W/classes"
# resources.arsc must stay uncompressed for Android 11 and newer
aapt package -f -0 arsc -M AndroidManifest.xml -S res -A "$W/assets" -I "$JAR" -F "$W/raw.apk"
(cd "$W" && aapt add raw.apk classes.dex >/dev/null)
zipalign -f -p 4 "$W/raw.apk" "$W/aligned.apk"
if [ -z "${JWT_KEYSTORE:-}" ]; then JWT_KEYSTORE="$W/test.jks"; JWT_KEYSTORE_PASS=testtest; keytool -genkeypair -keystore "$JWT_KEYSTORE" -storepass testtest -alias jwt -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=JWT test build" 2>/dev/null; fi
export JWT_KEYSTORE_PASS
apksigner sign --ks "$JWT_KEYSTORE" --ks-key-alias jwt --ks-pass env:JWT_KEYSTORE_PASS --key-pass env:JWT_KEYSTORE_PASS --out "$OUT/JWT-Worship.apk" "$W/aligned.apk"
rm -f "$OUT"/*.idsig; apksigner verify --verbose --min-sdk-version 23 "$OUT/JWT-Worship.apk" | head -6; ls -la "$OUT/JWT-Worship.apk"
