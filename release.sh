#!/usr/bin/env bash
set -euo pipefail
name="Personal_Finance_2027_v2.1.zip"
test -f dist/sw.js
test -f dist/index.html
git diff --quiet HEAD --
stage=$(mktemp -d)
git archive HEAD | tar -x -C "$stage"
cp -R dist "$stage/"
(
 cd "$stage"
 find . -type f -print0 | sort -z | xargs -0 sha256sum > "$stage.manifest"
 mv "$stage.manifest" SHA256SUMS
 zip -q -r "$stage.zip" .
)
mv "$stage.zip" "$name"
unzip -tq "$name"
sha256sum "$name" > "$name.sha256"
