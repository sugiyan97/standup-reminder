#!/usr/bin/env bash
# リリースページの先頭に載せる案内を、標準出力へ書き出す。
# release を渡すと、案内するファイルがそろっていることも確かめる。
#
# 使い方: scripts/release-notes.sh <tag> [release]
set -euo pipefail

tag=${1:?"使い方: $0 <tag> [release]"}
dir=${2:-}
base="https://github.com/${GITHUB_REPOSITORY:-sugiyan97/standup-reminder}"

windows="standup-reminder-$tag-windows-x86_64-setup.exe"
macos="standup-reminder-$tag-macos-universal.dmg"

if [ -n "$dir" ]; then
  for file in "$windows" "$macos"; do
    if [ ! -f "$dir/$file" ]; then
      echo "error: $dir に $file がありません。" >&2
      exit 1
    fi
  done
fi

link() { echo "[$1]($base/releases/download/$tag/$1)"; }

cat <<EOF
## ダウンロード

| Windows | macOS（11 以降） |
|---|---|
| $(link "$windows") | $(link "$macos") |

署名をしていないため、初めて開くときに警告が出ます。開き方は [README の「インストール」]($base/blob/$tag/README.md#インストール) をご覧ください。

EOF
