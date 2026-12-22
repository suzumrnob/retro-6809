# retro-6809

ブラウザで動く MC6809 の機械のエミュレータです。富士通 FM-11 で OS-9 を使っていた頃の雰囲気を目指しています。FM-11 そのものではなく、画面の見え方（80 桁 25 行・8 色、640×200 の絵）とメモリの切り替え方（4KB ごとの MMR）を参考にした、自作の機械です。

**https://suzumrnob.github.io/retro-6809/**

| 段階 | 状態 |
|---|---|
| 6809 の CPU、アセンブラ、モニター、画面 | 使えます |
| OS-9 互換の OS（自作） | 作成中 |
| アセンブラと C、BASIC09 互換の言語、Modula-2 | 予定 |
| お手元の NitrOS-9 のイメージの起動 | 予定 |

富士通の ROM、Microware の OS-9 や BASIC09 は入っていません。

## 構成

ビルドの要らない JavaScript です。`index.html` を開くと動きます。

- `cpu.js` MC6809（サイクル数、割り込み、SYNC、CWAI）
- `asm.js` アセンブラと逆アセンブラ。OS-9 の `mod` `emod` `os9` にも対応
- `screen.js` 画面と端末、絵の命令
- `devices.js` 本体（512KB の RAM、MMR、キー、時計）とモニター装置
- `rom/monitor.asm` ROM。`node tools/build.mjs` で `rom.js` を作る
- `app.js` 画面と実行の制御

モニターの命令の処理（逆アセンブルや 1 命令実行）は、6809 のプログラムではなく `devices.js` の装置が行います。

## テスト

    node test/asm.test.mjs
    node test/monitor.test.mjs
    node test/cpu.test.mjs <結果.json>

CPU は、別の 6809 エミュレータ（PyPI の [MC6809](https://pypi.org/project/MC6809/)）で、でたらめな命令 約 12 万件を動かした結果と比べました（`tools/cpuref.py` で結果を作ります）。違いが残ったのは DAA の V、SEX、PSHU・PULU の S の 4 命令です。どれも MC6809 のデータシートの説明に合わせてあります。サイクル数は比べた相手と合わない所があり、データシートの表に合わせました。実機では確かめていません。

## ライセンスの表示

- 文字の形: Daniel Hepper 氏の font8x8（パブリックドメイン）、美咲フォント（Num Kadoma 氏、自由に利用・改変・再配布可）
