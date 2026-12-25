# Amazon 短縮URLコピー

表示中の Amazon 商品ページの長い URL を、最短形式（`https://www.amazon.co.jp/dp/<ASIN>`）でコピーできる Chrome / Edge 向けブラウザ拡張機能（Manifest V3）です。

## 主な機能

- **URLを最短形式に短縮**: 余計な商品名スラッグやトラッキングパラメータ（`?_encoding=...&ref_=...` 等）を除去し、`/dp/<ASIN>` 形式に変換します。
- **右クリックメニューから即コピー**:
  - Amazon ページ上で右クリック → **「このページのAmazon短縮URLをコピー」**
  - Amazon 商品リンク上で右クリック → **「リンク先のAmazon短縮URLをコピー」**
  - コピー完了時に画面右上へ控えめなトースト通知を表示します。
- **シンプルなポップアップ画面**: 拡張機能アイコンから短縮URLの確認・文字数削減の確認・ワンクリックコピーができます。
- **幅広いURL形式に対応**: `/dp/`、`/gp/product/`、`/gp/aw/d/`、`/o/ASIN/`、スポンサー商品リンク（`/sspa/click`）、およびページ内 DOM からの ASIN 検出に対応しています。

## インストール方法（Chrome / Edge）

1. このリポジトリをクローン、または ZIP ダウンロードして展開します。
2. ブラウザで拡張機能管理ページを開きます。
   - Chrome: `chrome://extensions/`
   - Edge: `edge://extensions/`
3. **「デベロッパー モード」** をオンにします。
4. **「パッケージ化されていない拡張機能を読み込む」**（Edge は「展開して読み込み」）をクリックし、このフォルダを選択します。

## ファイル構成

- `manifest.json` — 拡張機能マニフェスト（Manifest V3）
- `url-shortener.js` — Amazon URL 解析・ASIN 抽出・短縮ロジック
- `background.js` — 右クリックメニュー登録・クリップボードコピー・トースト通知
- `popup.html` / `popup.css` / `popup.js` — ポップアップ画面
- `icons/` — 拡張機能アイコン（16 / 48 / 128px）
