#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
platform=${1:?Provide absolute SDK android.jar path}
tools=${2:?Provide absolute Android build-tools directory}
version=$(sed -n 's/.*android:versionName="\([^"]*\)".*/\1/p' AndroidManifest.xml)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work"/{classes,dex} dist
"$tools/aapt2" compile --dir res -o "$work/resources.zip"
"$tools/aapt2" link -I "$platform" --manifest AndroidManifest.xml "$work/resources.zip" -A assets --min-sdk-version 26 --target-sdk-version 32 -o "$work/base.apk"
java -m jdk.compiler/com.sun.tools.javac.Main -source 8 -target 8 -encoding UTF-8 -cp "$platform" -d "$work/classes" src/*.java
java -m jdk.jartool/sun.tools.jar.Main cf "$work/classes.jar" -C "$work/classes" .
"$tools/d8" --min-api 26 --lib "$platform" --output "$work/dex" "$work/classes.jar"
(cd "$work/dex" && zip -q ../base.apk classes.dex)
"$tools/zipalign" -f 4 "$work/base.apk" "$work/aligned.apk"
if [[ -z "${MV_KEYSTORE:-}" ]]; then
  cp "$work/aligned.apk" dist/unsigned.apk
  exit 0
fi
out="dist/MV-Storyboard-$version.apk"
"$tools/apksigner" sign --ks "$MV_KEYSTORE" --ks-key-alias storyboard --ks-pass env:MV_KEY_PASSWORD --out "$out" "$work/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs "$out"
"$tools/zipalign" -c 4 "$out"
