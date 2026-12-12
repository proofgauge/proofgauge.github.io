# proofgauge の紹介ページ（GitHub Pages）

公開中のページ：**[https://proofgauge.github.io/](https://proofgauge.github.io/)**（GitHub Pages で公開しています）

English: this repository holds the source of https://proofgauge.github.io/, a one-page list of proofgauge's free tools, with an English section for the 9 developer tools (pool-gauge, ext-gauge, done-gauge, trust-gate, paste-safe, agent-noentry, offline-proof, grok-receipts, xai-docs-watch). GitHub: https://github.com/proofgauge · X: https://x.com/proofgauge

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
