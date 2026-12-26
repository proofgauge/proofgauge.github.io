# proofgauge の紹介ページ（GitHub Pages）

公開中のページ：**[https://proofgauge.github.io/](https://proofgauge.github.io/)**（GitHub Pages で公開しています）

The [project gallery](https://proofgauge.github.io/gallery/) lists the public projects. [Browse selected test suites](https://proofgauge.github.io/gallery/#evidence=1&view=list) to inspect the code behind a check, find its run history and reproduce it locally.

## これは何？
proofgauge が公開している無料の道具を、1ページにまとめて紹介するホームページです。初めての人でも、道具ごとの「何をするものか」「どんな人向けか」「はじめかた（3ステップ）」が分かり、それぞれの最新版の配布ページ（GitHub の Releases）からダウンロードできます。「開発者向けの道具」には、困りごとで道具を選べる表（日本語）があります。ページの一番上の「English ↓」から、英語の説明（開発者向けの9つの道具と、その検証結果・できないこと）へ移れます。

## 中身
- `index.html` … 紹介ページ本体。1つのファイルだけで動きます。外部のスクリプト（プログラム）、広告・アクセス解析、外部のフォント、画像は使っていません。
- `main` ブランチの一番上のフォルダ（`/ (root)`）が、そのまま https://proofgauge.github.io/ に公開されます。push すると、数分で反映されます。

## 手元で見る（3ステップ）
1. このリポジトリを Code → Download ZIP でダウンロードして展開します。
2. `index.html` をダブルクリックします。
3. ブラウザで紹介ページが開きます。

## 道具の新しい版が出たら
各カードの「最新版 vX.Y.Z」の文字だけを書き換えます（done-gauge・trust-gate・paste-safe・pool-gauge・ext-gauge は、配布ページ（Releases）を作っておらず、「ダウンロード（ZIP）」で最新のコードを取るため、カードの v0.1.0 の表示だけ合わせます）。「ダウンロード（最新版）」のリンクは `/releases/latest`（いつも最新の配布ページに移る住所）なので、リンクはそのままで大丈夫です。

## 関連リンク
- GitHub の proofgauge：https://github.com/proofgauge
- X の公式アカウント：https://x.com/proofgauge

## 免責
このページと、ここで紹介する道具は、現状のまま提供します。技術や決まりは変わるため、絶対はありません。このページや道具を使ったことで生じた損害（API キーなどの漏れや、それによる請求・賠償の求めを含みます）について、作った人は責任を負いません。道具がもとにした決まりは、変わることがあります。税金のノートは令和8年分（2026年12月時点）の決まりにもとづく一般的な案内で、個別の税務相談ではありません。

## Project gallery

[全プロジェクトの一覧](https://proofgauge.github.io/gallery/) は英語で、リポジトリごとに利用条件が異なります。[テスト手順のある項目を表示](https://proofgauge.github.io/gallery/#evidence=1&view=list)すると、選んだプロジェクトのテストコード、GitHub Actions の実行履歴、手元で実行するコマンドを確認できます。リンクの有無からテストの成否は判断できません。結果を引用するときは対象のブランチとコミットも確認してください。

- 検索語は空白区切りで指定します。全角英数字と半角英数字のどちらも使えます。`/` で入力欄へ移動し、`Esc` で検索語を消せます。日本語は変換確定後に検索します。入力中の変更はブラウザーの履歴で1件にまとめ、`Enter` または検索欄からのフォーカス移動で区切ります。
- **Copy search link** で検索語、カテゴリ、言語、テストリンクの絞り込み、表示形式を含む公開ページ用の URL をコピーします。検索語は相手にも読めます。開いたときのクエリパラメーターやローカルのファイルパスはコピーしません。クリップボードを利用できない場合は表示された URL を手動でコピーして、`Esc` で欄を閉じます。
- 一覧は `gallery/index.html` だけで検索できます。画像表示では GitHub の公開画像を遅延読み込みします。画像リクエストを避ける場合は最初から `gallery/index.html#view=list` を開きます。検索語は URL のフラグメントに入ります。入力内容の送信や外部スクリプトの読み込みはありません。
- `gallery/repos.json` に掲載情報、`gallery/checks.json` に確認済みのテスト手順と検索用語を記録します。組織ページ用の `.github` は公開リポジトリ数にだけ含めます。テスト手順を追加する場合は、各リポジトリの `main` 上のテストディレクトリ、ワークフローのファイル名、依存関係と実行コマンドを照合します。
- HTML 内の生成区間は下記のコマンドで更新し、JSON と同じ変更に含めます。手動での公開操作や認証情報は不要です。

```sh
python scripts/build_gallery.py
python scripts/build_gallery.py --check
python -m unittest discover -s tests
```

ブラウザーの動作確認には Node.js 22 以降と Playwright の Chromium を使います。テストはループバックでページを開くかブラウザー内で応答を生成し、外部への画像リクエストを遮断します。操作テストでは合成データとテスト用のクリップボードを使います。任意で `CHROMIUM_PATH` に既存の Chromium の実行ファイルを指定できます。

```sh
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
node tests/gallery.cjs
node --test tests/navigation.cjs
```
