# Genealogy of Jesus — interactive 3D graph

Matthew 1:2-16 と Luke 3:23-38 の系図を、ローカル MongoDB (`theo`) から生成し 3D ノードグラフで表示する静的サイト。

## 構成

| パス | 役割 |
| --- | --- |
| `scripts/build-data.mjs` | MongoDB (`verses` / `people`) → `public/data/genealogy.json` |
| `src/main.js` | 3D グラフ（3d-force-graph / three-spritetext） |
| `public/` | Apache の DocumentRoot（`index.html`, `assets/`, `data/`） |
| `apache/genealogy.conf` | VirtualHost 設定 |

## コマンド

```sh
cd viz
yarn install
yarn data      # MongoDB から JSON を再生成（../.env.local の DB_USER / DB_PASSWORD / DB を使用）
yarn build:js  # src/main.js → public/assets/app.js
yarn build     # 上記 2 つ
```

`public/data/genealogy.json` と `public/assets/app.js` は生成物だがコミットする（サーバーは `git pull` のみで MongoDB / Node 不要）。

## データ規則

1. 範囲内 verses の `people` を本文順に取得・重複削除
2. `memberOf` に `Genealogy of Jesus` を含む人物のみ残し、他は隔離（report に記録）
3. 関係は people の `father` / `mother`（データ優先、子 → 親）
4. データ上で鎖が途切れる箇所は補完（すべて `Genealogy of Jesus` のメンバー、黄色枠で表示）
   - 父系ブリッジ: 父の系統を最大 4 世代辿り集合内の人物に届けば中間を追加
   - 母系ブリッジ: 父系が行き止まりで、母の父が集合内にいる場合（Luke の Mary → Heli）
   - 「〜の妻」: 隔離された人物（同じ節にタグ付け）の配偶者である母（Bathsheba / Uriah）
5. `SpouseIs`（夫 → 妻）は子の両親がともに集合内にいる場合

## レイアウト

God を中心に、世代数（God からの距離）を半径・角度とする螺旋上に固定配置。共通の祖先から分岐した片方の書だけの系統は層を分ける（Matthew: +z、Luke: -z）。トラックボール操作で 3 軸回転、ホイールで拡大・縮小。

## Apache

`apache/genealogy.conf` の `GENEALOGY_ROOT` / `GENEALOGY_HOST` / `GENEALOGY_LOGS` をサーバーに合わせて変更し、httpd.conf から `Include` する。

```sh
apachectl configtest && apachectl graceful
```
