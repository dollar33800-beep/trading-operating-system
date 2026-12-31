#!/usr/bin/env bash
# sherpa-onnx (Apache-2.0) and its gigaspeech keyword model (Apache-2.0). Not stored in git.
set -euo pipefail
cd "$(dirname "$0")/../android/app"
tmp=$(mktemp -d)
base=https://github.com/k2-fsa/sherpa-onnx/releases/download
m=sherpa-onnx-kws-zipformer-gigaspeech-3.3M-2024-01-01
curl -sSfL -o "$tmp/s.aar" "$base/v1.13.8/sherpa-onnx-1.13.8.aar"
curl -sSfL -o "$tmp/m.tar.bz2" "$base/kws-models/$m.tar.bz2"
sha256sum -c - <<SUM
633c24321e06b1fe79feafa03ea16cbc0f8a286641e2da3559bac91bdb13bd96  $tmp/s.aar
f170013b4716e41b62b9bfd809687c207cef798ef9bc6534d524e17af9b6561a  $tmp/m.tar.bz2
SUM
tar -xjf "$tmp/m.tar.bz2" -C "$tmp"
mkdir -p libs src/main/assets/kws
cp "$tmp/s.aar" libs/sherpa-onnx.aar
p=epoch-12-avg-2-chunk-16-left-64
cp "$tmp/$m/encoder-$p.int8.onnx" src/main/assets/kws/encoder.onnx
cp "$tmp/$m/decoder-$p.onnx" src/main/assets/kws/decoder.onnx
cp "$tmp/$m/joiner-$p.int8.onnx" src/main/assets/kws/joiner.onnx
cp "$tmp/$m/tokens.txt" src/main/assets/kws/tokens.txt
rm -rf "$tmp"
