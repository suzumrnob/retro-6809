// OS-9 用アセンブラのサンプル。mod ～ emod が 1 つのモジュールになる
const SAMPLES_OS9=[
{name:'OS-9 ハロー',run:'hello OS-9',src:`* OS-9 のモジュールの形。どの番地に置いても動くように書く
         use os9defs
         mod eom,name,Prgrm+Objct,ReEnt+1,start,size
         rmb 200              スタックと引数の場所
size     equ .
name     fcs "hello"
         fcb 1                版の番号

start    pshs x,d             X=引数 D=引数の長さ
         leax msg,pcr
         ldy #7
         lda #1               1 = 標準出力
         os9 I$Write
         bcs err
         puls y               打った引数をそのまま出す
         puls x
         lda #1
         os9 I$WritLn
         bcs err
         clrb                 0 = 正しく終わった
err      os9 F$Exit
msg      fcc "HELLO, "
         emod
eom      equ *
`},
{name:'OS-9 動的リンク（部品を実行中に読み込む）',run:'talk english; talk japanese; talk french',src:`* 3 つのモジュールを作る。talk は、引数の名前のモジュールを
* 実行中にさがして (F$Link)、なければディスクから読み込んで (F$Load) 呼び出す
* talk を直さずに、部品だけを足したり入れ替えたりできる
         use os9defs
         mod eom1,name1,Prgrm+Objct,ReEnt+1,start,size
parm     rmb 2
         rmb 250
size     equ .
name1    fcs "talk"

start    stx parm
         lda #Sbrtn+Objct
         os9 F$Link           メモリにあるか
         bcc call
         ldx parm
         lda #Sbrtn+Objct
         os9 F$Load           なければ /h0/CMDS から
         bcs none
call     jsr ,y               Y=部品の入口  U=部品の見出し
         os9 F$UnLink         使い終わったら返す
         clrb
         os9 F$Exit
none     leax nomsg,pcr
         lda #1
         ldy #80
         os9 I$WritLn
         clrb
         os9 F$Exit
nomsg    fcc "That module is not found."
         fcb 13
         emod
eom1     equ *

         mod eom2,name2,Sbrtn+Objct,ReEnt+1,ent2
name2    fcs "english"
ent2     leax msg2,pcr
         ldy #80
         lda #1
         os9 I$WritLn
         rts
msg2     fcc "Good morning from the module ENGLISH."
         fcb 13
         emod
eom2     equ *

         mod eom3,name3,Sbrtn+Objct,ReEnt+1,ent3
name3    fcs "japanese"
ent3     leax msg3,pcr
         ldy #80
         lda #1
         os9 I$WritLn
         rts
msg3     fcc "OHAYOU GOZAIMASU from the module JAPANESE."
         fcb 13
         emod
eom3     equ *
`},
{name:'OS-9 フィルター（パイプでつなぐ）',run:'list sys/motd ! upper ! dump',src:`* 標準入力を大文字にして標準出力へ。パイプ (!) でつないで使う
         use os9defs
         mod eom,name,Prgrm+Objct,ReEnt+1,start,size
buf      rmb 200
         rmb 200
size     equ .
name     fcs "upper"

start    clra                 0 = 標準入力
         leax buf,u           U=データの場所
         ldy #200
         os9 I$ReadLn
         bcs done
         pshs y
loop     lda ,x
         cmpa #'a
         blo next
         cmpa #'z
         bhi next
         suba #32
next     sta ,x+
         leay -1,y
         bne loop
         puls y
         leax buf,u
         lda #1
         os9 I$WritLn
         bcc start
done     cmpb #E$EOF          入力の終わりなら正しい終わり
         bne err
         clrb
err      os9 F$Exit
         emod
eom      equ *
`},
{name:'OS-9 シグナルと時間（うしろで動かす）',run:'ticker &',src:`* 1 秒ごとに数える。  ticker &  でうしろで動かし、procs で見て、
* kill 番号 で止める。前で動かしたときは Ctrl+C で止まる
         use os9defs
         mod eom,name,Prgrm+Objct,ReEnt+1,start,size
stop     rmb 1
count    rmb 1
buf      rmb 20
         rmb 200
size     equ .
name     fcs "ticker"

start    clr stop
         lda #'1
         sta count
         leax icpt,pcr        シグナルを受ける所
         os9 F$Icpt
loop     ldx #60              60 = 1 秒
         os9 F$Sleep
         tst stop
         bne bye
         leax buf,u
         lda count
         sta ,x
         lda #13
         sta 1,x
         ldy #10
         lda #1
         os9 I$WritLn
         inc count
         lda count
         cmpa #'9
         bls loop
         clrb
         os9 F$Exit
bye      leax msg,pcr
         ldy #40
         lda #1
         os9 I$WritLn
         clrb
         os9 F$Exit
icpt     inc stop,u           U=データの場所  B=シグナルの番号
         rti
msg      fcc "stopped by a signal"
         fcb 13
         emod
eom      equ *
`}];
