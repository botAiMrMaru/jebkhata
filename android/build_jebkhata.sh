#!/usr/bin/env bash
# Builds Jebkhata APKs (package in.sohit.jebkhata) without Gradle.
# VARIANT=lite (default) — no READ_SMS, recommended Play Protect-friendly build
# VARIANT=sms            — includes on-device READ_SMS
# VARIANT=all            — builds both
# Keystore in /workspace/jebkhata/keys (never printed, never committed).
set -euo pipefail
ROOT=/workspace/jebkhata
A=$ROOT/android
cd "$A"
TOOLS=/workspace/androidapp
export JAVA_HOME=$TOOLS/jdk PATH=$TOOLS/jdk/bin:$PATH
BT=$TOOLS/sdk/build-tools/35.0.0
AJ=$TOOLS/sdk/platforms/android-35/android.jar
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

build_one() {
  local VARIANT="$1" VERSION_CODE="$2" VERSION_NAME="$3" OUT="$4"
  local W=$A/work-$VARIANT
  rm -rf "$W"
  mkdir -p "$W"/{gen,classes,dex,assets/www,src}

  SITE=$ROOT/site
  cp -r "$SITE"/. "$W/assets/www/"
  for bad in service_role SOHIT_DESK soboterminal ganeshbhandar ganesh-bhandar DESK_APP_PASSWORD; do
    hits=$(grep -rli -e "$bad" --include='*.js' --include='*.json' --include='*.html' "$W/assets/www" || true)
    [ -n "$hits" ] && { echo "refusing: '$bad' found in bundle"; exit 1; }
  done

  # work copy of Java + manifest so lite can drop SMS APIs completely
  mkdir -p "$W/jsrc"
  cp -a "$A/src/." "$W/jsrc/"
  local MANIFEST="$A/AndroidManifest.xml"
  if [ "$VARIANT" = "lite" ]; then
    python3 - "$W/jsrc/in/sohit/jebkhata/MainActivity.java" << 'PY'
import re, sys
from pathlib import Path
p = Path(sys.argv[1])
t = p.read_text()
# Strip SMS JS bridge, helpers, permission hooks, and any sms URI / READ_SMS references.
t = re.sub(r'\s*@JavascriptInterface\s*public void scanSms\([\s\S]*?\n        \}\n', '\n', t, count=1)
t = re.sub(r'\n    private void beginSmsScan\([\s\S]*?\n    private void beginVoice\(', '\n    private void beginVoice(', t, count=1)
t = re.sub(r'\n        if \(code == REQ_SMS\) \{[\s\S]*?\n        \}\n', '\n', t, count=1)
t = t.replace('    private static final int REQ_SMS = 85;\n', '')
t = t.replace('    private int pendingSmsDays;\n', '')
# UA bump is handled by caller string replace below if present
if 'READ_SMS' in t or 'content://sms' in t or 'scanSms' in t or 'beginSmsScan' in t:
    raise SystemExit('lite strip failed: SMS remnants remain in MainActivity.java')
p.write_text(t)
print('lite MainActivity: SMS APIs removed')
PY
    python3 - "$A/AndroidManifest.xml" "$W/AndroidManifest.xml" << 'PY'
import sys
from pathlib import Path
src, dst = Path(sys.argv[1]), Path(sys.argv[2])
t = src.read_text()
t = t.replace('  <uses-permission android:name="android.permission.READ_SMS"/>\n', '')
if 'READ_SMS' in t or 'RECEIVE_SMS' in t or 'READ_CALL_LOG' in t:
    raise SystemExit('lite manifest still has a sensitive permission')
dst.write_text(t)
print('lite manifest: no SMS permission')
PY
    MANIFEST="$W/AndroidManifest.xml"
    # keep UA in step with version
    sed -i "s/JebkhataApp\\/2.0.0/JebkhataApp\\/2.0.1/" "$W/jsrc/in/sohit/jebkhata/MainActivity.java" || true
  else
    sed -i "s/JebkhataApp\\/2.0.0/JebkhataApp\\/2.0.1-sms/" "$W/jsrc/in/sohit/jebkhata/MainActivity.java" || true
  fi

  "$BT/aapt2" compile --dir "$A/res" -o "$W/res.zip"
  "$BT/aapt2" link -o "$W/base.apk" -I "$AJ" --manifest "$MANIFEST" --java "$W/gen" -A "$W/assets" \
     --min-sdk-version 24 --target-sdk-version 35 --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" "$W/res.zip"
  javac -nowarn -Xlint:-options -source 1.8 -target 1.8 -bootclasspath "$AJ" -classpath "$BT/core-lambda-stubs.jar" -d "$W/classes" $(find "$W/jsrc" "$W/gen" -name '*.java')
  "$BT/d8" --release --min-api 24 --lib "$AJ" --output "$W/dex" $(find "$W/classes" -name '*.class')
  cp "$W/base.apk" "$W/unsigned.apk"
  python3 -c "import zipfile,sys; z=zipfile.ZipFile(sys.argv[1],'a',zipfile.ZIP_DEFLATED); z.write(sys.argv[2],'classes.dex'); z.close()" "$W/unsigned.apk" "$W/dex/classes.dex"
  "$BT/zipalign" -p -f 4 "$W/unsigned.apk" "$W/aligned.apk"
  "$BT/apksigner" sign --ks "$KS" --ks-pass "file:$PW" --ks-key-alias jebkhata --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --out "$OUT" "$W/aligned.apk"
  echo "===== $VARIANT $VERSION_NAME ($VERSION_CODE) ====="
  "$BT/apksigner" verify --verbose "$OUT" && echo signature-ok
  "$BT/aapt" dump badging "$OUT"
  python3 - "$OUT" "$VARIANT" << 'PY'
import os, sys, zipfile, subprocess
p, variant = sys.argv[1], sys.argv[2]
n = os.path.getsize(p)
print('apk_bytes', n)
if n > 25 * 1024 * 1024:
    raise SystemExit('apk too large')
# dex/string check: lite must not mention SMS inbox APIs
data = zipfile.ZipFile(p).read('classes.dex')
needles = [b'READ_SMS', b'RECEIVE_SMS', b'content://sms', b'beginSmsScan', b'scanSms']
found = [x.decode() for x in needles if x in data]
if variant == 'lite' and found:
    raise SystemExit('lite dex still contains: ' + ', '.join(found))
if variant == 'sms' and b'scanSms' not in data:
    raise SystemExit('sms dex missing scanSms')
print('dex-sms-strings', found or 'none')
PY
}

VARIANT=${VARIANT:-all}
if [ "$VARIANT" = "lite" ] || [ "$VARIANT" = "all" ]; then
  LITE_OUT=$ROOT/packages/JEBKHATA-LITE.apk
  build_one lite "${LITE_VERSION_CODE:-3}" "${LITE_VERSION_NAME:-2.0.1}" "$LITE_OUT"
  cp -f "$LITE_OUT" "$ROOT/packages/JEBKHATA.apk"
  cp -f "$LITE_OUT" "$ROOT/packages/JEBKHATA-2.0.1.apk"
  echo "lite copied to JEBKHATA.apk"
fi
if [ "$VARIANT" = "sms" ] || [ "$VARIANT" = "all" ]; then
  SMS_OUT=$ROOT/packages/JEBKHATA-SMS.apk
  build_one sms "${SMS_VERSION_CODE:-4}" "${SMS_VERSION_NAME:-2.0.1-sms}" "$SMS_OUT"
  echo "sms written to JEBKHATA-SMS.apk"
fi
