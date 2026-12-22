// アセンブラのサンプル
const SAMPLES=[
{name:'ハローワールド',src:`* ハローワールド：ROM の PUTS (F00FH) で文字列を表示する
* モニターなら  G 1000  で実行
PUTS     equ $F00F
         org $1000
START    leax MSG,pcr         どの番地に置いても動く書き方
         jsr PUTS
         rts
MSG      fcb 13,10
         fcc "HELLO, WORLD!  THIS IS A 6809."
         fcb 13,10,0
         end START
`},
{name:'文字の表と色',src:`* 8 色で文字の表を出す。色は ESC [ 3n m
PUTC     equ $F003
CRLF     equ $F00C
         org $1000
START    lda #$20
LOOP     bsr COLOR
         ldb #32              1 行に 32 文字
LINE     jsr PUTC
         inca
         beq DONE
         decb
         bne LINE
         jsr CRLF
         bra LOOP
DONE     clra
         bsr COLOR            元の色に
         jmp CRLF
COLOR    pshs a,b             A の上 3 ビットで色を決める
         lda #27
         jsr PUTC
         lda #'[
         jsr PUTC
         lda ,s
         lsra
         lsra
         lsra
         lsra
         lsra
         beq WHITE
         pshs a
         lda #'3
         jsr PUTC
         puls a
         adda #'0
         bra LAST
WHITE    lda #'0
LAST     jsr PUTC
         lda #'m
         jsr PUTC
         puls a,b,pc
         end START
`},
{name:'絵を描く（線の模様）',src:`* 画面装置に「ESC G L x1,y1,x2,y2,色;」と送ると線を引く
PUTC     equ $F003
PUTS     equ $F00F
         org $1000
START    leax CLR,pcr
         jsr PUTS
         ldd #0
LOOP     std <N               N = 0,8,16 … 192
         leax LINE,pcr        ESC G L
         jsr PUTS
         ldd #320
         bsr NUM              x1
         ldd #0
         bsr NUM              y1
         ldd <N
         lslb                 x2 = N*3
         rola
         addd <N
         addd #32
         bsr NUM
         ldd #199
         bsr NUM              y2
         lda <N+1
         lsra
         lsra
         lsra
         anda #7
         bne COL
         lda #7
COL      adda #'0
         jsr PUTC
         lda #';
         jsr PUTC
         ldd <N
         addd #8
         cmpd #200
         blo LOOP
         rts
* D を 10 進で出して、コンマを付ける
NUM      ldx #TAB
         clr <Z
NUM1     clr <Q
NUM2     subd ,x
         bcs NUM3
         inc <Q
         bra NUM2
NUM3     addd ,x++
         pshs a,b
         lda <Q
         ora <Z               先頭の 0 は出さない
         sta <Z
         beq NUM4
         lda <Q
         adda #'0
         jsr PUTC
NUM4     puls a,b
         cmpx #TAB+8
         bne NUM1
         tfr b,a
         adda #'0
         jsr PUTC
         lda #',
         jmp PUTC
TAB      fdb 10000,1000,100,10
CLR      fcb 26,27,'G,'E,';,0
LINE     fcb 27,'G,'L,0
N        equ $20              作業用 (DP=0)
Q        equ $22
Z        equ $23
         end START
`},
{name:'素数（エラトステネスのふるい）',src:`* 1000 までの素数。表は 2000H から
PUTC     equ $F003
CRLF     equ $F00C
FLAG     equ $2000
MAX      equ 1000
         org $1000
START    ldx #FLAG            表を 1 で埋める
         lda #1
FILL     sta ,x+
         cmpx #FLAG+MAX
         blo FILL
         ldu #2               U = 調べる数
NEXT     lda FLAG,u
         beq SKIP
         bsr PRINT
         leax FLAG,u          倍数を 0 に
MULT     tfr u,d
         leax d,x
         cmpx #FLAG+MAX
         bhs SKIP
         clr ,x
         bra MULT
SKIP     leau 1,u
         cmpu #MAX
         blo NEXT
         jmp CRLF
PRINT    pshs u               U を 4 桁で表示
         leay TAB,pcr
         lda #4
         pshs a               桁の数
         tfr u,d
PR1      ldx #0               桁の数字を X に数える
PR2      subd ,y
         bcs PR3
         leax 1,x
         bra PR2
PR3      addd ,y++
         pshs a,b
         tfr x,d
         tfr b,a
         adda #'0
         jsr PUTC
         puls a,b
         dec ,s
         bne PR1
         lda #32
         jsr PUTC
         puls a,u,pc
TAB      fdb 1000,100,10,1
         end START
`}];
