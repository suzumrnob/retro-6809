# retro-6809

ブラウザで動く MC6809 の機械のエミュレータです。富士通 FM-11 で OS-9 を使っていた頃の雰囲気を目指しています。FM-11 そのものではなく、画面の見え方（80 桁 25 行・8 色、640×200 の絵）とメモリの切り替え方（4KB ごとの MMR）を参考にした、自作の機械です。

**https://suzumrnob.github.io/retro-6809/**

| 段階 | 状態 |
|---|---|
| 6809 の CPU、アセンブラ、モニター、画面 | 使えます |
| OS-9 互換の OS（自作）、OS-9 用のアセンブラ、C、エディター | 使えます |
| BASIC09 互換の言語 | 使えます |
| Modula-2（MODULE を実行中につなぐ） | 使えます |
| お手元の NitrOS-9 のイメージの起動 | 使えます（本体は入っていません） |

富士通の ROM、Microware の OS-9 や BASIC09 は入っていません。

## OS-9 互換の OS

`os9/` の 6809 アセンブリを一から書いた OS です。Microware のコードは含みません。システムコールの番号と渡し方、モジュールの形（見出しと CRC）、ディスクの形（RBF）を OS-9 に合わせてあります。

- モジュール: `F$Link` `F$Load` `F$UnLink`。実行中に名前でさがし、なければディスクから読み込む
- プロセス: 12 個まで。`F$Fork` `F$Wait` `F$Chain` `F$Send` `F$Icpt` `F$Sleep`。1/60 秒の割り込みで順番を替え、MMR でプロセスごとに 48KB の空間を持つ
- 入出力: `/h0` `/d0` `/d1` `/term` `/p` `/nil` `/pipe`。階層ディレクトリ、行の編集、パイプ
- シェルと 35 本の命令: `dir` `list` `copy` `procs` `mdir` `ident` `edit` `cc` `asm` など

OS-9 と違う所:

- すべてのシステムコールはそろっていません。ドライバーやデバイス記述子はモジュールではなく、OS の本体に入っています
- `F$GPrDsc` `F$GModDr` `F$GBlkMp` `F$CpyMem` の中身は、この OS だけの並びです
- つないだモジュールは、プロセスが終わると自動で外れます。残したいものは `load` を使います
- ディスクは 1 クラスタ 1 セクタ、16MB まで。持ち主以外の属性（pe pw pr）は見ていません
- 本物の OS-9 や実機では動かしていません

ディスクとモジュールの形は、別に作られた道具 [ToolShed](https://github.com/n6il/toolshed) の `os9` で確かめました。この OS が書いたディスクは `os9 dcheck` で食い違いがなく、ToolShed が作ったディスクもこの OS で読み書きできます。


## C コンパイラー

`cc.js` は一から書いた C コンパイラーです。Microware C ではありません。K&R の書き方と、ANSI の書き方の一部（プロトタイプ、`void`、`const` など）が使えます。OS-9 の中の `cc` からも、ページの「プログラム」からも同じものが動きます。コンパイラー本体は JavaScript で動き、できたモジュールは 6809 で動きます。

- `int` 16 ビット、`long` 32 ビット、`float` 4 バイト、`double` 8 バイト（有効な桁は 9 桁ほど。Microware C と中身の並びは違います）
- 使わない関数は入れません。`printf` を使うと 4KB 弱です
- ない機能: ビットフィールド、構造体の値渡し
- `os9/edit.c`（画面エディター）は、この C で書いてあります

## BASIC09 互換の言語

`b09.js` は、公開されている [BASIC09 のマニュアル](https://nitros9.sourceforge.io/wiki/index.php/BASIC09_Programming_Language_Reference_Manual)に合わせて一から作った言語です。Microware の BASIC09 は含みません。`basic09` と打つと「B:」「E:」「D:」の画面で、編集・実行・デバッグができます。

- 手続きを C に直し、上の C コンパイラーで 6809 の機械語にします（I コードは使いません）。REAL と文字列のメモリの中の形、`RUN` の引数の渡し方は BASIC09 に合わせました
- `RUN` の相手が作業場所になければ、OS-9 のモジュールとして探して呼びます（動的リンク）
- `PACK` した手続きは、シェルから名前で動くモジュールになります。呼んでいる手続きが作業場所にあれば一緒に入ります
- 編集と、手続きを機械語に直す所は JavaScript で動きます。実行は 6809 です

BASIC09 と違う所: `LIST` に I コードの番地は出ません。全部の手続きを 1 つにまとめるので、およそ 40KB を超えるプログラムは動きません。大きいものはデバッグなしで動かします。桁の多い REAL の表示は、本物と違うことがあります。本物の BASIC09 と並べて動かしてはいません。

## Modula-2

`m2.js` は、Wirth の「Programming in Modula-2」第 3 版の範囲（と LONGINT・LONGREAL）を目安に一から作ったコンパイラーです。昔の OS-9 用の Modula-2 製品とは関係がなく、命令や標準の部品の名前は合っていないかもしれません。

- `MODULE` ごとに、別々の OS-9 モジュールになります。`IMPORT` した相手は、実行を始めるときに F$Link で探し、なければ F$Load で /h0/CMDS から読み込んでつなぎます。同じ部品を使うプログラムが同時に動けば、メモリの中の部品は 1 つで済みます（変数は別々です）
- モジュールには DEFINITION の版を入れてあります。版が違う部品をつなごうとすると、始まる前に「version conflict」と出て止まります
- `Loader` を使うと、`IMPORT` していない部品も、実行中に名前で読み込み、手続きを名前で探して呼べます
- 標準の部品は `m2lib/` にあります。InOut、RealInOut、MathLib0、Storage、Strings、Terminal、FileSystem、Graph、OS9、Loader
- Modula-2 を C に直し、上の C コンパイラーで機械語にします

違う所: `SET` は 16 個まで、`REAL` は 4 バイト・`LONGREAL` は 8 バイトの場所を取りますが、計算の精度はどちらも C の `double` と同じ、およそ 9 桁です。割り込みの優先順位（`MODULE x [n]`）は読み飛ばします。

## NitrOS-9 の起動

NitrOS-9 の本体は入っていません。CoCo 3・レベル 2・6809 用の起動ディスク（.dsk）を手元で用意して読み込むと、`coco3.js` の回路に切り替えて、イメージをそのまま起動します。タンディの ROM も使いません（起動トラックを読んで飛ぶところだけ、自分で行います）。

- 作った回路: GIME（文字と絵の画面、8KB ごとの MMU、割り込み、タイマー）、VDG の画面、キーボード、音、マウス（ジョイスティック）、WD1773 のフロッピー、Becker 口の DriveWire（ディスクと時計）
- 動かないもの: 6309 用のイメージ、IDE・SCSI、CoCoSDC、シリアル、DriveWire の通信

## 構成

ビルドの要らない JavaScript です。`index.html` を開くと動きます。

- `cpu.js` MC6809（サイクル数、割り込み、SYNC、CWAI）
- `asm.js` アセンブラと逆アセンブラ。OS-9 の `mod` `emod` `os9` にも対応
- `screen.js` 画面と端末、絵の命令
- `devices.js` 本体（512KB の RAM、MMR、キー、時計）とモニター装置
- `rom/monitor.asm` ROM。`node tools/build.mjs` で `rom.js` を作る
- `os9/kernel.asm` `os9/io.asm` OS の本体、`os9/cmds.asm` シェルと命令。`node tools/os9.mjs` で `os9disk.js` を作る
- `cc.js` C コンパイラー、`clib/` ライブラリとヘッダー。`node tools/clib.mjs` で `clib.js` を作る
- `b09.js` BASIC09 互換の言語、`clib/bas.c` その実行時ライブラリ、`os9/basic09.c` 対話の画面
- `m2.js` Modula-2 コンパイラー、`clib/m2rt.c` モジュールをつなぐ所、`m2lib/` 標準の部品
- `coco3.js` NitrOS-9 のための CoCo 3 の回路
- `osc.js` OS の中の `cc` `asm` `m2` と、ページ側のコンパイラーをつなぐ装置
- `rbf.js` `osdisk.js` ページ側のディスクの読み書きと、最初のディスク作り
- `app.js` 画面と実行の制御

モニターの命令の処理（逆アセンブルや 1 命令実行）は、6809 のプログラムではなく `devices.js` の装置が行います。

## テスト

    node test/asm.test.mjs
    node test/monitor.test.mjs
    node test/os9.test.mjs
    node test/crt.test.mjs
    node test/c.test.mjs
    node test/b09.test.mjs
    node test/m2.test.mjs
    node test/coco3.test.mjs [NitrOS-9 の起動ディスク.dsk]
    node test/cpu.test.mjs <結果.json>

C は、でたらめに作った式と代入のプログラム（1 本に 75 文、60 本）を gcc でも動かし、`int` を 16 ビットにそろえて結果が同じになることを確かめました。言語の機能と小数のテストも gcc の結果と比べています。

BASIC09 は、公開されている BASIC09 のサンプル集（同梱していません）でも確かめました。38 本のうち、行の途中に改行が入り、同じ行番号が 2 つある 1 本を除いて機械語に直せました。同じサンプル集のテストのプログラムは 135 項目がすべて PASS になります。グラフィックスの部品（gfx2 など）を使うものは、部品がないので動きません。

NitrOS-9 は、[公開されているソース](https://github.com/nitros9project/nitros9)を手元で組み立てたイメージ（フロッピー用と DriveWire 用）で確かめました。起動、キー入力、窓、絵、ファイルの書き込み、フォーマットが動き、書いたディスクは ToolShed の `os9 dcheck` でも正常でした。配布されているイメージそのものでは確かめていません。

CPU は、別の 6809 エミュレータ（PyPI の [MC6809](https://pypi.org/project/MC6809/)）で、でたらめな命令 約 12 万件を動かした結果と比べました（`tools/cpuref.py` で結果を作ります）。違いが残ったのは DAA の V、SEX、PSHU・PULU の S の 4 命令です。どれも MC6809 のデータシートの説明に合わせてあります。サイクル数は比べた相手と合わない所があり、データシートの表に合わせました。実機では確かめていません。

## ライセンスの表示

retro-6809 のコードの多くは、AI（Claude Opus 5.6 など）が著者の指示を受けて書いたものです。

retro-6809 自身のコードは [MIT License](LICENSE) です（Copyright (c) 2026 suzumrnob）。使う、直す、配る、売るなど自由にできます。条件は、この表示を残すことだけです。

次の部品には、それぞれの条件があり、上の MIT License の対象ではありません。

- 文字の形: Daniel Hepper 氏の font8x8（パブリックドメイン）、美咲フォント（Num Kadoma 氏、自由に利用・改変・再配布可）
