# Phase1: 系図インタラクティブグラフ (20261209_1)

- [x] MongoDB の verses / people 構造と Matt.1.2-16 / Luke.3.23-38 のタグ付け状況を調査
- [x] データ生成スクリプト（隔離・補完・SpouseIs・検証）`viz/scripts/build-data.mjs`
- [x] 3D グラフ（God 中心・螺旋固定配置・3軸回転・拡大縮小・ALL/Matthew/Luke スイッチ）
- [x] Apache VirtualHost 設定 `viz/apache/genealogy.conf`
- [x] 検証: 一時 httpd (8089) + headless Chromium でレンダリング・スイッチ動作・コンソールエラー無し

## Review

- Matthew 50 nodes / 54 edges、Luke 78 nodes / 78 edges、統合 111 nodes / 132 links
- 全男性ノードが God まで到達することをスクリプト内で検証
- 疑義（データ優先方針の適用範囲など）は `memo/Answers/Phase1/20261209_系図インタラクティブグラフ作成.md` に記録
