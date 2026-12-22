# retro-6809

ブラウザで動く MC6809 の機械のエミュレータです。富士通 FM-11 で OS-9 を使っていた頃の雰囲気を目指しています。FM-11 そのものではなく、画面の見え方（80 桁 25 行・8 色、640×200 の絵）とメモリの切り替え方（4KB ごとの MMR）を参考にした、自作の機械です。

**https://suzumrnob.github.io/retro-6809/**

| 段階 | 状態 |
|---|---|
| 6809 の CPU、アセンブラ、モニター、画面 | 使えます |
| OS-9 互換の OS（自作）と、OS-9 用のアセンブラ | 使えます |
| C、BASIC09 互換の言語、Modula-2 | 予定 |
| お手元の NitrOS-9 のイメージの起動 | 予定 |

富士通の ROM、Microware の OS-9 や BASIC09 は入っていません。

## OS-9 互換の OS

`os9/` の 6809 アセンブリを一から書いた OS です。Microware のコードは含みません。システムコールの番号と渡し方、モジュールの形（見出しと CRC）、ディスクの形（RBF）を OS-9 に合わせてあります。

- モジュール: `F$Link` `F$Load` `F$UnLink`。実行中に名前でさがし、なければ円盤から読み込む
- プロセス: 12 個まで。`F$Fork` `F$Wait` `F$Chain` `F$Send` `F$Icpt` `F$Sleep`。1/60 秒の割り込みで順番を替え、MMR でプロセスごとに 48KB の空間を持つ
- 入出力: `/h0` `/d0` `/d1` `/term` `/p` `/nil` `/pipe`。階層ディレクトリ、行の編集、パイプ
- シェルと 29 本の命令: `dir` `list` `copy` `procs` `mdir` `ident` など

OS-9 と違う所:

- すべてのシステムコールはそろっていません。ドライバーやデバイス記述子はモジュールではなく、OS の本体に入っています
- `F$GPrDsc` `F$GModDr` `F$GBlkMp` `F$CpyMem` の中身は、この OS だけの並びです
- つないだモジュールは、プロセスが終わると自動で外れます。残したいものは `load` を使います
- ディスクは 1 クラスタ 1 セクタ、16MB まで。持ち主以外の属性（pe pw pr）は見ていません
- 本物の OS-9 や実機では動かしていません

ディスクとモジュールの形は、別に作られた道具 [ToolShed](https://github.com/nitros9project/toolshed) の `os9` で確かめました。この OS が書いた円盤は `os9 dcheck` で食い違いがなく、ToolShed が作った円盤もこの OS で読み書きできます。


## 構成

ビルドの要らない JavaScript です。`index.html` を開くと動きます。

- `cpu.js` MC6809（サイクル数、割り込み、SYNC、CWAI）
- `asm.js` アセンブラと逆アセンブラ。OS-9 の `mod` `emod` `os9` にも対応
- `screen.js` 画面と端末、絵の命令
- `devices.js` 本体（512KB の RAM、MMR、キー、時計）とモニター装置
- `rom/monitor.asm` ROM。`node tools/build.mjs` で `rom.js` を作る
- `os9/kernel.asm` `os9/io.asm` OS の本体、`os9/cmds.asm` シェルと命令。`node tools/os9.mjs` で `os9disk.js` を作る
- `rbf.js` `osdisk.js` ページ側のディスクの読み書きと、最初の円盤作り
- `app.js` 画面と実行の制御

モニターの命令の処理（逆アセンブルや 1 命令実行）は、6809 のプログラムではなく `devices.js` の装置が行います。

## テスト

    node test/asm.test.mjs
    node test/monitor.test.mjs
    node test/os9.test.mjs
    node test/cpu.test.mjs <結果.json>

CPU は、別の 6809 エミュレータ（PyPI の [MC6809](https://pypi.org/project/MC6809/)）で、でたらめな命令 約 12 万件を動かした結果と比べました（`tools/cpuref.py` で結果を作ります）。違いが残ったのは DAA の V、SEX、PSHU・PULU の S の 4 命令です。どれも MC6809 のデータシートの説明に合わせてあります。サイクル数は比べた相手と合わない所があり、データシートの表に合わせました。実機では確かめていません。

## ライセンスの表示

- 文字の形: Daniel Hepper 氏の font8x8（パブリックドメイン）、美咲フォント（Num Kadoma 氏、自由に利用・改変・再配布可）
