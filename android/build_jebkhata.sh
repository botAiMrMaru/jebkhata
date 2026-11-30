#!/usr/bin/env bash
# Builds JEBKHATA.apk (package in.sohit.jebkhata) without Gradle.
# Bundles only /workspace/jebkhata/site. Own keystore in /workspace/jebkhata/keys (never printed, never committed).
set -euo pipefail
ROOT=/workspace/jebkhata
A=$ROOT/android
cd "$A"
TOOLS=/workspace/androidapp
export JAVA_HOME=$TOOLS/jdk PATH=$TOOLS/jdk/bin:$PATH
BT=$TOOLS/sdk/build-tools/35.0.0
AJ=$TOOLS/sdk/platforms/android-35/android.jar
W=$A/work
rm -rf "$W"
mkdir -p "$W"/{gen,classes,dex,assets/www}

# bundle the PWA (code only, no keys)
SITE=$ROOT/site
cp -r "$SITE"/. "$W/assets/www/"
# refuse secrets or other apps leaking in
for bad in service_role SOHIT_DESK soboterminal ganeshbhandar ganesh-bhandar DESK_APP_PASSWORD; do
  hits=$(grep -rli -e "$bad" --include='*.js' --include='*.json' --include='*.html' "$W/assets/www" || true)
  [ -n "$hits" ] && { echo "refusing: '$bad' found in bundle"; exit 1; }
done

OUT=$ROOT/packages/JEBKHATA.apk
KS=$ROOT/keys/jebkhata-release.jks
PW=$ROOT/keys/password.txt
mkdir -p "$ROOT/keys" "$ROOT/packages"
chmod 700 "$ROOT/keys"
if [ ! -f "$KS" ]; then
  umask 077
  python3 -c "import secrets; print(secrets.token_urlsafe(24))" > "$PW"
  chmod 600 "$PW"
  keytool -genkeypair -keystore "$KS" -storepass:file "$PW" -keypass:file "$PW" -alias jebkhata -keyalg RSA -keysize 3072 -validity 10000 \
    -dname "CN=Jebkhata, O=Jebkhata, L=Siliguri, ST=West Bengal, C=IN" >/dev/null 2>&1
  chmod 600 "$KS" "$PW"
fi

"$BT/aapt2" compile --dir "$A/res" -o "$W/res.zip"
"$BT/aapt2" link -o "$W/base.apk" -I "$AJ" --manifest "$A/AndroidManifest.xml" --java "$W/gen" -A "$W/assets" \
   --min-sdk-version 24 --target-sdk-version 35 --version-code "${VERSION_CODE:-1}" --version-name "${VERSION_NAME:-1.0.0}" "$W/res.zip"
javac -nowarn -Xlint:-options -source 1.8 -target 1.8 -bootclasspath "$AJ" -classpath "$BT/core-lambda-stubs.jar" -d "$W/classes" $(find "$A/src" "$W/gen" -name '*.java')
"$BT/d8" --release --min-api 24 --lib "$AJ" --output "$W/dex" $(find "$W/classes" -name '*.class')
cp "$W/base.apk" "$W/unsigned.apk"
python3 -c "import zipfile,sys; z=zipfile.ZipFile(sys.argv[1],'a',zipfile.ZIP_DEFLATED); z.write(sys.argv[2],'classes.dex'); z.close()" "$W/unsigned.apk" "$W/dex/classes.dex"
"$BT/zipalign" -p -f 4 "$W/unsigned.apk" "$W/aligned.apk"
"$BT/apksigner" sign --ks "$KS" --ks-pass "file:$PW" --ks-key-alias jebkhata --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --out "$OUT" "$W/aligned.apk"
"$BT/apksigner" verify --verbose "$OUT" && echo signature-ok
"$BT/aapt" dump badging "$OUT" | head -16
python3 -c "import os,shutil,sys; p=sys.argv[1]; n=os.path.getsize(p); print('apk_bytes', n); shutil.copy(p, '/workspace/jebkhata/packages/JEBKHATA-1.0.0.apk'); sys.exit(0 if n<=25*1024*1024 else 1)" "$OUT"
