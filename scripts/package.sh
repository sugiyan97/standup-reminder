#!/usr/bin/env bash
# 配布用のファイルを作って release/ に置く。リリースと CI の両方で使う。
#
# 使い方: scripts/package.sh <windows|macos> <ファイル名に入れる版>
set -euo pipefail

os=${1:?"使い方: $0 <windows|macos> <版>"}
label=${2:?"使い方: $0 <windows|macos> <版>"}
cd "$(dirname "${BASH_SOURCE[0]}")/.."
mkdir -p release

case "$os" in
  # Windows の通知は、スタートメニューに登録されたアプリからしか出せない。
  # そのため、.exe 単体ではなくインストーラーを配る。
  windows)
    rm -rf src-tauri/target/release/bundle/nsis
    pnpm tauri build --bundles nsis
    cp src-tauri/target/release/bundle/nsis/*-setup.exe \
      "release/standup-reminder-${label}-windows-x86_64-setup.exe"
    ;;
  macos)
    rm -rf src-tauri/target/universal-apple-darwin/release/bundle/dmg
    pnpm tauri build --target universal-apple-darwin --bundles dmg
    cp src-tauri/target/universal-apple-darwin/release/bundle/dmg/*.dmg \
      "release/standup-reminder-${label}-macos-universal.dmg"
    ;;
  *)
    echo "error: 対応していない OS です: $os" >&2
    exit 1
    ;;
esac
