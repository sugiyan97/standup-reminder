# StandUp Reminder

座りっぱなしを防ぐ、Windows と macOS のリマインダーアプリ。決めた時間がたつと、通知・音・画面で「立ち上がる時間」を知らせます。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/running-dark.png">
  <img src="docs/images/running-light.png" width="360" alt="残り時間を輪で示すタイマーの画面。下に、間隔・音・手前に出すかどうかの設定が並ぶ">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/due-dark.png">
  <img src="docs/images/due-light.png" width="360" alt="時間になったときの画面。次を始める、5 分後にもう一度、タイマーを止める、から選ぶ">
</picture>

## できること

- **決めた間隔で知らせる**：1〜240 分（初めは 40 分）。一時停止と再開もできます。
- **常駐する**：ウィンドウを閉じても、メニューバー（Windows はタスクトレイ）で動き続けます。アイコンのメニューから、残り時間の確認・開始・一時停止・リセット・終了ができます。
- **見逃さない**：時間になると、OS の通知と音で知らせ、ウィンドウを手前に出します。音と、手前に出す動きは、設定で止められます。
- **5 分だけ延ばす**：手が離せないときは「5 分後にもう一度」を選べます。元の間隔は変わりません。
- **外部と通信しない**：設定は手元のファイルにだけ保存します。

## インストール

[Releases](https://github.com/sugiyan97/standup-reminder/releases) から、お使いの OS のファイルをダウンロードしてください。署名をしていないため、初めて開くときに警告が出ます。

### Windows

`standup-reminder-<tag>-windows-x86_64-setup.exe` を実行します。管理者の権限は要りません。SmartScreen の警告が出たら、「詳細情報」>「実行」を選んでください。

### macOS

macOS 11 以降に対応しています（Intel / Apple シリコン両対応）。`standup-reminder-<tag>-macos-universal.dmg` を開き、「アプリケーション」へコピーします。初回は起動が止められるので、一度開いたあと「システム設定」>「プライバシーとセキュリティ」で「このまま開く」を選んでください。

## 使い方

1. 間隔を決めて「開始」を押す。ウィンドウは閉じてかまいません。
2. 時間になったら立ち上がり、「次を始める」を押す。押すまで次の回は始まりません。

終了するには、メニューバー（タスクトレイ）のアイコンから「終了」を選びます。

- 残り 5 分を切ると、輪と数字の色が変わります。
- 知らせの画面はキーボードでも操作できます（Tab で選び、Esc でタイマーを止める）。入力中に手前へ出ても誤って押さないよう、手が止まるまでキーを受け付けません。
- 動いている間に間隔を変えると、次の回から使います。
- パソコンがスリープしていた時間は数えません。復帰すると、続きから数えます。
- 時計の時刻を変えても、残り時間には影響しません。

## 開発

Rust 1.92 以降、Node.js 24.12 以降、pnpm が必要です。OS ごとの準備は [Tauri の案内](https://v2.tauri.app/start/prerequisites/) を参照してください。

```sh
pnpm install
pnpm tauri dev      # 起動する（ブラウザで開いても動きません）
pnpm tauri build    # 配布用と同じアプリを作る
```

### 構成

Tauri 2 + React。時間の管理・通知・常駐はすべて Rust 側で行い、画面は表示と操作だけを受け持ちます。そのため、ウィンドウを隠していてもタイマーは止まりません。

| 場所 | 役割 |
|---|---|
| `src-tauri/src/timer.rs` | 状態の移り変わり（停止・進行・一時停止・時間）。時計に触れない純粋な処理 |
| `src-tauri/src/clock.rs` | 実際の時間でタイマーを進め、変化を画面とトレイに知らせる。スリープの判定 |
| `src-tauri/src/tray.rs` / `window.rs` | 常駐アイコンとメニュー / ウィンドウの出し入れ |
| `src-tauri/src/settings.rs` | 設定の保存（`settings.json`） |
| `src/` | 画面。文言は `src/lib/text.ts` にまとめている |
| `e2e/` | ビルドした実物のアプリを操作するテスト |

### テスト

```sh
pnpm lint && pnpm fmt:check && pnpm test   # 画面の静的検査と単体テスト
pnpm e2e:build && pnpm e2e                 # 実物のアプリを操作する E2E
cd src-tauri && cargo clippy --all-targets -- -D warnings && cargo test
```

E2E の内容と書き方は [`e2e/README.md`](e2e/README.md) を参照してください。CI では、Rust のテストを Windows と macOS で、E2E を Windows で実行します。macOS の E2E は手元で実行してください。

PR の CI（`package` ジョブ）は、リリースと同じ手順で作った Windows のインストーラーを、成果物 `windows` として 14 日間残します。実機での確認に使えます。

### リリース

1. `src-tauri/Cargo.toml` の `version` を更新する（`Cargo.lock` も変わる）
2. main に入れたあと、`git tag v<version>` を付けて `git push origin v<version>` で push する
3. `.github/workflows/release.yml` が Windows と macOS のファイルを作り、GitHub Release として公開する

アイコンの元は `src-tauri/icons/src/` にあります。`pnpm tauri icon src-tauri/icons/src/icon.svg` で各サイズを作り直せます（トレイ用の `tray.png` は `--png 44` で作ります）。

## ライセンス

[MIT](LICENSE)
