*@ echo 0
* 引数をそのまま出す
MAIN     tfr d,y
         lda #1
         os9 I$WritLn
         lbcs EXITE
         lbra EXIT0
*@ date 0
tim      rmb 6
* 日付と時刻。  date t なら秒まで
MAIN     lbsr SKIP
         pshs a
         leax tim,u
         os9 F$Time
         lbsr DATE
         puls a
         anda #$DF
         cmpa #'T
         bne DATE9
         lda #':
         lbsr OUTC
         lda ,x
         lbsr DEC2D
DATE9    lbsr ENDL
         lbra EXIT0
*@ list 0
path     rmb 1
parm     rmb 2
buf      rmb 256
* 文字のファイルを表示。いくつでも並べられる
MAIN     lbsr SKIP
         lbeq EXIT0
         lda #READ.
         os9 I$Open
         lbcs EXITE
         sta path
         stx parm
LIST1    lda path
         leax buf,u
         ldy #250
         os9 I$ReadLn
         bcs LIST2
         lda #1
         os9 I$WritLn
         bcc LIST1
         lbra EXITE
LIST2    cmpb #E$EOF
         lbne EXITE
         lda path
         os9 I$Close
         ldx parm
         bra MAIN
*@ merge 4096
path     rmb 1
parm     rmb 2
* ファイルをつないで標準出力へ
MAIN     lbsr SKIP
         lbeq EXIT0
         lda #READ.
         os9 I$Open
         lbcs EXITE
         sta path
         stx parm
MERGE1   lda path
         leax buf,u
         ldy #4096
         os9 I$Read
         bcs MERGE2
         lda #1
         os9 I$Write
         bcc MERGE1
         lbra EXITE
MERGE2   cmpb #E$EOF
         lbne EXITE
         lda path
         os9 I$Close
         ldx parm
         bra MAIN
*@ copy 4096
src      rmb 1
dst      rmb 1
parm     rmb 2
fd       rmb 16
* copy 元 先
MAIN     lbsr SKIP
         beq COPYU
         lda #READ.
         os9 I$Open
         lbcs EXITE
         sta src
         lbsr SKIP
         beq COPYU
         stx parm
         leax fd,u
         ldy #16
         clr ,x
         ldb #SS.FD
         os9 I$GetStt
         ldb fd               元の属性のまま
         bcc COPY0
         ldb #3
COPY0    ldx parm
         lda #WRITE.
         os9 I$Create
         lbcs EXITE
         sta dst
COPY1    lda src
         leax buf,u
         ldy #4096
         os9 I$Read
         bcs COPY2
         lda dst
         os9 I$Write
         bcc COPY1
         lbra EXITE
COPY2    cmpb #E$EOF
         lbne EXITE
         lbra EXIT0
COPYU    leax COPYM,pcr
         lbsr OUTS
         lbsr ENDL
         lbra EXIT0
COPYM    fcn "Use: copy from to"
*@ del 0
mode     rmb 1
* del ファイル...   -x なら実行用のディレクトリから
MAIN     lda #READ.
         sta mode
DEL1     lbsr SKIP
         lbeq EXIT0
         cmpa #'-
         bne DEL2
         lda #EXEC.
         sta mode
         leax 2,x
         bra DEL1
DEL2     lda mode
         os9 I$DeletX
         bcc DEL1
         lbra EXITE
*@ makdir 0
MAIN     lbsr SKIP
         lbeq EXIT0
         ldb #$BF
         os9 I$MakDir
         bcc MAIN
         lbra EXITE
*@ deldir 256
path     rmb 1
fd       rmb 16
parm     rmb 2
ent      rmb 33
sig      rmb 1
* ディレクトリを、中身ごと消す
MAIN     lbsr SKIP
         lbeq EXIT0
         stx parm
         lda #DIR.+UPDAT.     中に入って、1 つずつ消す
         os9 I$Open
         lbcs EXITE
         sta path
         ldx parm
         lda #DIR.+READ.
         os9 I$ChgDir
         lbcs EXITE
DELD1    lda path
         leax ent,u
         ldy #32
         os9 I$Read
         bcs DELD5
         lda ,x
         beq DELD1
         cmpa #'.
         beq DELD1
         cmpa #$AE
         beq DELD1
         os9 I$Delete
         bcc DELD1
         cmpb #E$FNA
         lbne EXITE
         leax ent,u           ディレクトリなら自分をもう 1 つ動かす
DELD2    tst ,x+
         bpl DELD2
         lda -1,x
         anda #127
         sta -1,x
         lda #13
         sta ,x
         leay 33,u
         pshs u
         leax DELDN,pcr
         ldy #30
         lda #$11
         clrb
         leau ent,u
         os9 F$Fork
         puls u
         lbcs EXITE
         os9 F$Wait
         tstb
         beq DELD1
         lbra EXITE
DELDN    fcs "deldir"
DELD5    cmpb #E$EOF
         lbne EXITE
         leax DOTDOT,pcr
         lda #DIR.+READ.
         os9 I$ChgDir
         lbcs EXITE
         lda path             ディレクトリの印を外してから消す
         leax fd,u
         ldy #16
         ldb #SS.FD
         os9 I$GetStt
         lbcs EXITE
         lda fd
         anda #127
         sta fd
         lda path
         ldb #SS.FD
         os9 I$SetStt
         lbcs EXITE
         lda path
         os9 I$Close
         ldx parm             最後の名前だけを使う (もう上に戻っている)
         tfr x,y
DELD6    lda ,x+
         cmpa #'/
         bne DELD7
         tfr x,y
DELD7    cmpa #32
         bhi DELD6
         tfr y,x
         os9 I$Delete
         lbcs EXITE
         lbra EXIT0
DOTDOT   fcs ".."
*@ dir 0
path     rmb 1
opte     rmb 1
optx     rmb 1
col      rmb 1
sub      rmb 1
wid      rmb 1
decf     rmb 1
tim      rmb 6
ent      rmb 32
fd       rmb 16
* dir [e] [x] [ディレクトリ]   e: くわしく  x: 実行用
MAIN     clr opte
         clr optx
DIR1     lbsr SKIP
         beq DIR4
         lda 1,x              1 文字だけなら指定
         cmpa #33
         bhs DIR3
         lda ,x
         anda #$DF
         cmpa #'E
         bne DIR2
         inc opte
         leax 1,x
         bra DIR1
DIR2     cmpa #'X
         bne DIR3
         inc optx
         leax 1,x
         bra DIR1
DIR4     leax DOT,pcr
DIR3     pshs x               題
         leax DIRM,pcr
         lbsr OUTS
         ldx ,s
DIR5     lda ,x+
         tfr a,b
         anda #127
         cmpa #33
         blo DIR6
         lbsr OUTC
         tstb
         bpl DIR5
DIR6     lbsr SPACE
         lbsr SPACE
         leax tim,u
         os9 F$Time
         lbsr DATE
         lbsr ENDL
         ldx ,s
         lda #DIR.+READ.
         tst optx
         beq DIR7
         ora #EXEC.
DIR7     os9 I$Open
         lbcs EXITE
         sta path
         puls x
         tst opte
         beq DIRL
         lda #DIR.+READ.
         tst optx
         beq DIR8
         lda #DIR.+EXEC.
DIR8     pshs x
         tst optx             実行用の一覧なら、まずそこを見えるようにする
         beq DIR9
         lda path
DIR9     puls x
         lda #DIR.+READ.
         tst optx
         bne DIR10
         os9 I$ChgDir
         lbcs EXITE
DIR10    leax DIRH,pcr
         lbsr OUTS
         lbsr ENDL
         leax DIRH2,pcr
         lbsr OUTS
         lbsr ENDL
DIRL     clr col
DIRL1    lda path
         leax ent,u
         ldy #32
         os9 I$Read
         bcs DIRX
         lda ,x
         beq DIRL1
         cmpa #$AE            「.」「..」は出さない
         beq DIRL1
         ldd ,x
         cmpd #$2EAE
         beq DIRL1
         tst opte
         bne DIRE
         leax ent,u           横に並べる
         ldb col
         beq DIRL3
         tfr x,y
DIRL2    lbsr SPACE           次の 16 の倍数まで
         ldd lptr
         leax line,u
         pshs x
         subd ,s++
         bitb #15
         bne DIRL2
         leax ent,u
         cmpb #64             残りに入らなければ改行
         blo DIRL3
         lbsr ENDL
         leax ent,u
DIRL3    lbsr OUTN
         inc col
         ldd lptr
         leax line,u
         pshs x
         subd ,s++
         cmpb #64
         blo DIRL1
         lbsr ENDL
         clr col
         bra DIRL1
DIRX     cmpb #E$EOF
         lbne EXITE
         tst col
         beq DIRX1
         lbsr ENDL
DIRX1    lbra EXIT0
DIRE     leax ent,u
         tst optx
         beq DIRE1
         lda #EXEC.
         os9 I$Open
         bra DIRE2
DIRE1    lbsr OPENFD
DIRE2    bcs DIRL1
         leax fd,u
         ldy #16
         ldb #SS.FD
         os9 I$GetStt
         os9 I$Close
         ldd fd+1
         clr wid
         lda #4
         sta wid
         ldd fd+1
         lbsr DEC
         lbsr SPACE
         leax fd+3,u
         lbsr DATE
         lbsr SPACE
         lbsr SPACE
         leax ATTC,pcr
         ldb fd
DIRE3    lda ,x+
         beq DIRE5
         aslb
         bcs DIRE4
         lda #'-
DIRE4    lbsr OUTC
         bra DIRE3
DIRE5    lbsr SPACE
         lbsr SPACE
         lda ent+29
         lbsr HEX2
         ldd ent+30
         lbsr HEX4
         lbsr SPACE
         ldd fd+9
         lbsr HEX4
         ldd fd+11
         lbsr HEX4
         lbsr SPACE
         lbsr SPACE
         leax ent,u
         lbsr OUTN
         lbsr ENDL
         lbra DIRL1
DIRM     fcn " Directory of "
DIRH     fcn "Owner  Last modified   Attributes Sector Bytecount Name"
DIRH2    fcn "----- ---------------- ---------- ------ --------- ----------"
ATTC     fcn "dsewrewr"
DOT      fcs "."
*@ attr 0
path     rmb 1
fd       rmb 16
parm     rmb 2
flg      rmb 1
* attr ファイル [-]属性...   属性は d s pe pw pr e w r
MAIN     lbsr SKIP
         lbeq EXIT0
         lbsr OPENFD
         lbcs EXITE
         sta path
         stx parm
         leax fd,u
         ldy #16
         ldb #SS.FD
         os9 I$GetStt
         lbcs EXITE
         ldx parm
ATTR1    lbsr SKIP
         beq ATTR8
         clr flg
         cmpa #'-
         bne ATTR2
         inc flg
         leax 1,x
ATTR2    ldd ,x
         anda #$DF
         ldy #0
         cmpa #'P
         bne ATTR3
         leax 1,x
         leay 3,y
         lda ,x
         anda #$DF
ATTR3    leax 1,x
         ldb #$04             e
         cmpa #'E
         beq ATTR5
         ldb #$02
         cmpa #'W
         beq ATTR5
         ldb #$01
         cmpa #'R
         beq ATTR5
         ldy #0
         ldb #$80
         cmpa #'D
         beq ATTR5
         ldb #$40
         cmpa #'S
         lbne ATTRE
ATTR5    cmpy #0
         beq ATTR6
         aslb
         aslb
         aslb
ATTR6    tst flg
         bne ATTR7
         orb fd
         stb fd
         bra ATTR1
ATTR7    comb
         andb fd
         stb fd
         bra ATTR1
ATTR8    lda path
         leax fd,u
         ldb #SS.FD
         os9 I$SetStt
         lbcs EXITE
         leax ATTC,pcr
         ldb fd
ATTR9    lda ,x+
         beq ATTRA
         aslb
         bcs ATTRB
         lda #'-
ATTRB    lbsr OUTC
         bra ATTR9
ATTRA    lbsr ENDL
         lbra EXIT0
ATTRE    ldb #187
         lbra EXITE
ATTC     fcn "dsewrewr"
*@ rename 0
path     rmb 1
dirp     rmb 2
nam      rmb 2
new      rmb 2
len      rmb 1
pos      rmb 2
ent      rmb 32
dbuf     rmb 80
* rename 元のパス 新しい名前
MAIN     lbsr SKIP
         lbeq EXIT0
         stx dirp
         stx nam
         leay dbuf,u
REN1     lda ,x+              ディレクトリの部分と名前に分ける
         cmpa #33
         blo REN3
         sta ,y+
         cmpa #'/
         bne REN1
         stx nam
         bra REN1
REN3     leax -1,x
         lbsr SKIP
         lbeq RENE
         stx new
         ldd nam
         subd dirp
         beq REN4
         leay dbuf,u
         leay d,y
         lda #32
         sta -1,y
         leax dbuf,u
         bra REN5
REN4     leax DOT,pcr
REN5     lda #DIR.+UPDAT.
         os9 I$Open
         lbcs EXITE
         sta path
         ldx new              新しい名前がもうないか
         os9 F$PrsNam
         lbcs EXITE
         stb len
         stx new
         bsr REN9
         lbcc RENC
         ldx nam
         os9 F$PrsNam
         lbcs EXITE
         stb len
         bsr REN9
         lbcs EXITE
         leax ent,u           名前の所だけを書き換える
         ldb #29
REN6     clr ,x+
         decb
         bne REN6
         ldx new
         os9 F$PrsNam
         leay ent,u
REN7     lda ,x+
         sta ,y+
         decb
         bne REN7
         ora #$80
         sta -1,y
         ldd pos
         bsr RENSK
         leax ent,u
         ldy #29
         lda path
         os9 I$Write
         lbcs EXITE
         lbra EXIT0
RENSK    pshs u
         ldx #0
         tfr d,u
         lda <path
         os9 I$Seek
         puls u,pc
REN9     stx dirp             X・len の名前をさがす。位置は pos
         ldd #0
         bsr RENSK
         ldd #-32
         std pos
REN9A    ldd pos
         addd #32
         std pos
         lda path
         leax ent,u
         ldy #32
         os9 I$Read
         bcs REN9X
         tst ,x
         beq REN9A
         leay ent,u
         ldx dirp
         ldb len
         os9 F$CmpNam
         bcs REN9A
         rts
REN9X    cmpb #E$EOF
         bne REN9Y
         ldb #E$PNNF
REN9Y    coma
         rts
RENC     ldb #E$CEF
         lbra EXITE
RENE     ldb #E$BPNam
         lbra EXITE
DOT      fcs "."
*@ procs 0
wid      rmb 1
decf     rmb 1
id       rmb 1
pd       rmb 96
* 動いているプロセスの一覧
MAIN     leax PRH,pcr
         lbsr OUTS
         lbsr ENDL
         leax PRH2,pcr
         lbsr OUTS
         lbsr ENDL
         clr id
PR1      inc id
         lda id
         cmpa #13
         lbhs EXIT0
         leax pd,u
         os9 F$GPrDsc
         bcs PR1
         lda #3
         sta wid
         ldb pd
         bsr PRD
         ldb pd+1
         bsr PRD
         ldb pd+7
         bsr PRD
         lda pd+2
         asla
         asla
         leax PRS,pcr
         leax a,x
         ldb #4
         lbsr SPACE
PR2      lda ,x+
         lbsr OUTC
         decb
         bne PR2
         ldd pd+72
         lda #7
         sta wid
         ldd pd+72
         lbsr DEC
         lda #4
         sta wid
         ldb pd+9
         bsr PRD
         lbsr SPACE
         lbsr SPACE
         leax pd+76,u
         tst ,x
         bne PR3
         leax PRSYS,pcr
PR3      lbsr OUTS
         lbsr ENDL
         bra PR1
PRD      clra
         lbsr DEC
         lbra SPACE
PRH      fcn "Id  PId Pty State  Ticks Mem  Primary module"
PRH2     fcn "--- --- --- ----- ------ ---  --------------"
PRS      fcc "    run slp waitdead"
PRSYS    fcn "(system)"
*@ mdir 600
opte     rmb 1
cnt      rmb 1
end      rmb 2
cur      rmb 2
wid      rmb 1
decf     rmb 1
hdr      rmb 16
nam      rmb 32
* メモリにあるモジュールの一覧   mdir e でくわしく
MAIN     clr opte
         lbsr SKIP
         anda #$DF
         cmpa #'E
         bne MD1
         inc opte
         leax MDH,pcr
         lbsr OUTS
         lbsr ENDL
         leax MDH2,pcr
         lbsr OUTS
         lbsr ENDL
MD1      leax buf,u
         os9 F$GModDr
         sty end
         stx cur
MD2      ldx cur
         cmpx end
         lbhs MD9
         lda ,x
         lbeq MD8
         tfr a,b
         clra
         ldy #13              見出しを写す
         ldx 2,x
         pshs u
         leau hdr,u
         os9 F$CpyMem
         puls u
         ldx cur
         ldb ,x
         clra
         pshs d
         ldd 2,x
         addd hdr+4
         tfr d,x
         puls d
         ldy #30
         pshs u
         leau nam,u
         os9 F$CpyMem
         puls u
         tst opte
         bne MD5
         leax nam,u
         lbsr OUTN
MD3      lbsr SPACE
         ldd lptr
         leax line,u
         pshs x
         subd ,s++
         bitb #15
         bne MD3
         cmpb #64
         bls MD8
         lbsr ENDL
         bra MD8
MD5      ldx cur
         lda ,x
         lbsr HEX2
         lbsr SPACE
         ldd 2,x
         lbsr HEX4
         lbsr SPACE
         ldd hdr+2
         lbsr HEX4
         lbsr SPACE
         lda hdr+6
         lbsr HEX2
         lbsr SPACE
         lda hdr+7
         anda #15
         lbsr HEX1
         lbsr SPACE
         lda hdr+7
         anda #$F0
         lbsr HEX2
         ldx cur
         ldb 6,x
         clra
         pshs a
         lda #4
         sta wid
         puls a
         lbsr DEC
         lbsr SPACE
         lbsr SPACE
         leax nam,u
         lbsr OUTN
         lbsr ENDL
MD8      ldd cur
         addd #8
         std cur
         lbra MD2
MD9      ldd lptr
         leax line,u
         pshs x
         subd ,s++
         lbeq EXIT0
         lbsr ENDL
         lbra EXIT0
MDH      fcn "Bk Ofst Size Ty R At Uses Module name"
MDH2     fcn "-- ---- ---- -- - -- ---- -----------"
*@ load 0
* モジュールを読み込んで、メモリに置いておく
MAIN     lbsr SKIP
         lbeq EXIT0
         pshs u,x
         clra
         os9 F$Load
         lbcs EXITE
         stx ,s
         ldd 4,u              見出しの名前で「残す」印を付ける
         leax d,u
         clra
         os9 F$Hold
         lbcs EXITE
         puls x,u
         bra MAIN
*@ link 0
MAIN     lbsr SKIP
         lbeq EXIT0
         clra
         os9 F$Hold
         lbcs EXITE
         lbsr SKARG
         bra MAIN
*@ unlink 0
MAIN     lbsr SKIP
         lbeq EXIT0
         clra
         os9 F$UnLoad
         bcc MAIN
         lbra EXITE
*@ mfree 128
wid      rmb 1
decf     rmb 1
* 空いているメモリ
MAIN     leax buf,u
         os9 F$GBlkMp
         clrb
         ldy #128
MF1      tst ,x+
         bne MF2
         incb
MF2      leay -1,y
         bne MF1
         clr wid
         clra
         aslb
         rola
         aslb
         rola
         lbsr DEC
         leax MFM,pcr
         lbsr OUTS
         lbsr ENDL
         lbra EXIT0
MFM      fcn "K bytes of free memory (512K total)"
*@ free 256
path     rmb 1
wid      rmb 1
decf     rmb 1
cnt      rmb 2
left     rmb 2
nbuf     rmb 16
* ディスクの空き   free [/d0]
MAIN     lbsr SKIP
         bne FR1
         leax FRH0,pcr
FR1      leay nbuf,u
         ldb #10
FR2      lda ,x+
         anda #127
         cmpa #33
         blo FR3
         cmpa #'@
         beq FR3
         sta ,y+
         tst -1,x
         bmi FR3
         decb
         bne FR2
FR3      ldd #$4020
         std ,y
         leax nbuf,u
         lda #READ.
         os9 I$Open
         lbcs EXITE
         sta path
         leax buf,u
         ldy #256
         os9 I$Read
         lbcs EXITE
         leax buf+31,u
         lbsr OUTN
         leax FRM1,pcr
         lbsr OUTS
         clr wid
         ldd buf+1,u
         std left
         lbsr DEC
         leax FRM2,pcr
         lbsr OUTS
         lbsr ENDL
         ldd #0
         std cnt
FR4      lda path
         leax buf,u
         ldy #256
         os9 I$Read
         lbcs EXITE
         ldy #256
FR5      ldb #8
         lda ,x+
FR6      asla
         bcs FR7
         pshs d
         ldd cnt
         addd #1
         std cnt
         puls d
FR7      pshs d
         ldd left
         subd #1
         std left
         puls d
         beq FR8
         decb
         bne FR6
         leay -1,y
         bne FR5
         bra FR4
FR8      ldd cnt
         lbsr DEC
         leax FRM3,pcr
         lbsr OUTS
         ldd cnt
         lsra
         rorb
         lsra
         rorb
         lbsr DEC
         leax FRM4,pcr
         lbsr OUTS
         lbsr ENDL
         lbra EXIT0
FRH0     fcs "/h0"
FRM1     fcn ": capacity "
FRM2     fcn " sectors (256 bytes)"
FRM3     fcn " free sectors, "
FRM4     fcn "K bytes"
*@ dump 0
path     rmb 1
adr      rmb 2
cnt      rmb 1
buf16    rmb 16
* 16 進の表示   dump [ファイル] (なければ標準入力)
MAIN     clr path
         ldd #0
         std adr
         lbsr SKIP
         beq DU1
         lbsr OPENFD
         lbcs EXITE
         sta path
DU1      lda path
         leax buf16,u
         ldy #16
         os9 I$Read
         bcs DU9
         tfr y,d
         stb cnt
         ldd adr
         lbsr HEX4
         addd #16
         ldd adr
         addd #16
         std adr
         lbsr SPACE
         leax buf16,u
         clrb
DU2      lbsr SPACE
         cmpb #8
         bne DU3
         lbsr SPACE
DU3      cmpb cnt
         bhs DU4
         lda b,x
         pshs b
         lbsr HEX2
         puls b
         bra DU5
DU4      lbsr SPACE
         lbsr SPACE
DU5      incb
         cmpb #16
         bne DU2
         lbsr SPACE
         lbsr SPACE
         ldb cnt
DU6      lda ,x+
         cmpa #32
         blo DU7
         cmpa #127
         blo DU8
DU7      lda #'.
DU8      lbsr OUTC
         decb
         bne DU6
         lbsr ENDL
         bra DU1
DU9      cmpb #E$EOF
         lbne EXITE
         lbra EXIT0
*@ ident 0
path     rmb 1
wid      rmb 1
decf     rmb 1
pos      rmb 2
crc      rmb 3
left     rmb 2
hdr      rmb 16
buf64    rmb 64
* モジュールの見出しを調べる   ident ファイル
MAIN     lbsr SKIP
         lbeq EXIT0
         lbsr OPENFD
         lbcs EXITE
         sta path
         ldd #0
         std pos
ID1      bsr IDSK
         lda path
         leax hdr,u
         ldy #13
         os9 I$Read
         lbcs IDX
         ldd ,x
         cmpd #$87CD
         lbne EXIT0
         ldd pos              名前
         addd hdr+4
         bsr IDSK2
         leax buf64,u
         ldy #30
         lda path
         os9 I$Read
         leax IDM1,pcr
         lbsr OUTS
         leax buf64,u
         lbsr OUTN
         tfr x,y
         lbsr ENDL
         leax IDM2,pcr
         lbsr OUTS
         ldd hdr+2
         bsr IDNUM
         leax IDM3,pcr
         lbsr OUTS
         lda hdr+6
         lbsr HEX2
         lda #32
         lbsr OUTC
         lda hdr+7
         lbsr HEX2
         lbsr ENDL
         leax IDM4,pcr
         lbsr OUTS
         ldd hdr+9
         bsr IDNUM
         leax IDM5,pcr
         lbsr OUTS
         ldd hdr+11
         bsr IDNUM
         lbsr ENDL
         bra IDCRC
IDSK     ldd pos
IDSK2    pshs u
         ldx #0
         tfr d,u
         lda <path
         os9 I$Seek
         puls u,pc
IDNUM    pshs d
         lda #'$
         lbsr OUTC
         ldd ,s
         lbsr HEX4
         lda #32
         lbsr OUTC
         lda #'#
         lbsr OUTC
         clr wid
         puls d
         lbra DEC
IDCRC    bsr IDSK             CRC を確かめる
         ldd #$FFFF
         std crc
         stb crc+2
         ldd hdr+2
         std left
ID3      ldd left
         beq ID5
         ldy #64
         cmpd #64
         bhs ID4
         tfr d,y
ID4      leax buf64,u
         lda path
         os9 I$Read
         bcs ID5
         pshs y,u
         leau crc,u
         os9 F$CRC
         puls y,u
         pshs y
         ldd left
         subd ,s++
         std left
         bra ID3
ID5      leax IDM6,pcr
         lbsr OUTS
         lda crc
         cmpa #$80
         bne ID6
         ldd crc+1
         cmpd #$0FE3
         bne ID6
         leax IDM7,pcr
         bra ID7
ID6      leax IDM8,pcr
ID7      lbsr OUTS
         lbsr ENDL
         ldd pos
         addd hdr+2
         std pos
         lbra ID1
IDX      cmpb #E$EOF
         lbne EXITE
         lbra EXIT0
IDM1     fcn "Header for: "
IDM2     fcn "Module size: "
IDM3     fcn "   Type/attributes: "
IDM4     fcn "Exec. off:   "
IDM5     fcn "   Data size: "
IDM6     fcn "Module CRC:  "
IDM7     fcn "good"
IDM8     fcn "BAD"
*@ build 0
path     rmb 1
buf      rmb 256
* 打った行をファイルにする。何も打たずに Enter で終わり
MAIN     lbsr SKIP
         lbeq EXIT0
         lda #WRITE.
         ldb #3
         os9 I$Create
         lbcs EXITE
         sta path
BU1      leax BUP,pcr
         ldy #2
         lda #1
         os9 I$Write
         clra
         leax buf,u
         ldy #250
         os9 I$ReadLn
         bcs BU9
         lda ,x
         cmpa #13
         lbeq EXIT0
         lda path
         os9 I$WritLn
         bcc BU1
BU8      lbra EXITE
BU9      cmpb #E$EOF
         bne BU8
         lbra EXIT0
BUP      fcc "? "
*@ tee 0
n        rmb 1
paths    rmb 8
buf      rmb 256
* 標準入力を、標準出力とファイルの両方へ
MAIN     clr n
TE1      lbsr SKIP
         beq TE2
         lda #WRITE.
         ldb #3
         os9 I$Create
         lbcs EXITE
         leay paths,u
         ldb n
         sta b,y
         incb
         stb n
         cmpb #8
         blo TE1
TE2      clra
         leax buf,u
         ldy #250
         os9 I$ReadLn
         bcs TE9
         lda #1
         os9 I$WritLn
         ldb n
TE3      decb
         bmi TE2
         leax paths,u
         lda b,x
         leax buf,u
         pshs b
         ldy #250
         os9 I$WritLn
         puls b
         bcc TE3
TE9      cmpb #E$EOF
         lbne EXITE
         lbra EXIT0
*@ sleep 0
* sleep 60 で 1 秒
MAIN     lbsr SKIP
         lbeq EXIT0
         lbsr GETNUM
         addd #0
         lbeq EXIT0
         cmpd #1
         beq SL1
         tfr d,x
SL1      os9 F$Sleep
         lbra EXIT0
*@ display 0
n        rmb 1
* 16 進の数を文字として出す   display 1b 5b 33 31 6d
MAIN     leay line,u
DI1      lbsr SKIP
         beq DI9
         clr n
DI2      lbsr HEXD
         bcs DI3
         leax 1,x
         ldb n
         aslb
         aslb
         aslb
         aslb
         pshs a
         orb ,s+
         stb n
         bra DI2
DI3      lda n
         sta ,y+
         lda ,x
         cmpa #33
         blo DI1
DI9      tfr y,d
         leax line,u
         pshs x
         subd ,s++
         tfr d,y
         lda #1
         os9 I$Write
         lbra EXIT0
*@ tmode 0
opt      rmb 32
flg      rmb 1
* 端末の設定   tmode [-]echo [-]pause [-]lf
MAIN     pshs x
         clra
         clrb
         leax opt,u
         os9 I$GetStt
         lbcs EXITE
         puls x
TM1      lbsr SKIP
         beq TM8
         lda #1
         sta flg
         lda ,x
         cmpa #'-
         bne TM2
         clr flg
         leax 1,x
TM2      lda ,x
         anda #$DF
         leay opt+4,u
         cmpa #'E
         beq TM3
         leay opt+5,u
         cmpa #'L
         beq TM3
         leay opt+7,u
         cmpa #'P
         beq TM3
         ldb #187
         lbra EXITE
TM3      lda flg
         sta ,y
         lbsr SKARG
         bra TM1
TM8      leax opt,u
         clra
         clrb
         os9 I$SetStt
         leax TMN,pcr
         leay opt+4,u
         bsr TMP1
         leay opt+5,u
         bsr TMP1
         leay opt+7,u
         bsr TMP1
         lbsr ENDL
         lbra EXIT0
TMP1     tst ,y
         bne TMP2
         lda #'-
         lbsr OUTC
TMP2     lbsr OUTS
         lbra SPACE
TMN      fcn "echo"
         fcn "lf"
         fcn "pause"
*@ cmp 0
p1       rmb 1
p2       rmb 1
adr      rmb 2
bad      rmb 2
wid      rmb 1
decf     rmb 1
c1       rmb 1
c2       rmb 1
b1       rmb 128
b2       rmb 128
len1     rmb 2
len2     rmb 2
* 2 つのファイルを比べる
MAIN     lbsr SKIP
         lbeq EXIT0
         lda #READ.
         os9 I$Open
         lbcs EXITE
         sta p1
         lbsr SKIP
         lbeq EXIT0
         lda #READ.
         os9 I$Open
         lbcs EXITE
         sta p2
         ldd #0
         std adr
         std bad
CM1      lda p1
         leax b1,u
         bsr CMRD
         sty len1,u
         lda p2
         leax b2,u
         bsr CMRD
         sty len2,u
         cmpy len1,u          短いほうまで比べる
         bls CM2
         ldy len1,u
CM2      cmpy #0
         beq CM8
         leax b1,u
CM3      lda ,x
         ldb 128,x
         std c1
         cmpa c2
         beq CM4
         ldd bad
         addd #1
         std bad
         pshs x,y
         ldd adr
         lbsr HEX4
         lbsr SPACE
         lda c1
         lbsr HEX2
         lbsr SPACE
         lda c2
         lbsr HEX2
         lbsr ENDL
         puls x,y
CM4      leax 1,x
         pshs x
         ldx adr
         leax 1,x
         stx adr
         puls x
         leay -1,y
         bne CM3
         bra CM1
CMRD     ldy #128
         os9 I$Read
         bcc CMRD1
         ldy #0
CMRD1    rts
CM8      ldd len1,u
         cmpd len2,u
         beq CM9
         leax CMM2,pcr
         lbsr OUTS
         lbsr ENDL
CM9      ldd adr
         clr wid
         lbsr DEC
         leax CMM1,pcr
         lbsr OUTS
         ldd bad
         lbsr DEC
         leax CMM3,pcr
         lbsr OUTS
         lbsr ENDL
         lbra EXIT0
CMM1     fcn " bytes compared, "
CMM2     fcn "(the lengths are different)"
CMM3     fcn " bytes different"
*@ pwd 0
path     rmb 1
me       rmb 3
top      rmb 2
ent      rmb 32
pbuf     rmb 256
* いまのディレクトリ
MAIN     leax pbuf+255,u
         lda #13
         sta ,x
         stx top
PW1      leax DOT,pcr
         lda #DIR.+READ.
         os9 I$Open
         lbcs EXITE
         sta path
         leax ent,u           「..」
         ldy #32
         os9 I$Read
         lbcs EXITE
         ldd ent+30
         pshs d
         lda path
         os9 I$Read           「.」
         lbcs EXITE
         ldd ent+30
         std me
         cmpd ,s++
         beq PW9              同じなら根
         lda path
         os9 I$Close
         leax DOTD,pcr
         lda #DIR.+READ.
         os9 I$ChgDir
         lbcs EXITE
         leax DOT,pcr
         lda #DIR.+READ.
         os9 I$Open
         lbcs EXITE
         sta path
         leax ent,u
         ldy #32
         os9 I$Read
         os9 I$Read
PW2      lda path
         ldy #32
         os9 I$Read
         lbcs EXITE
         tst ,x
         beq PW2
         ldd ent+30
         cmpd me
         bne PW2
         lda path
         os9 I$Close
         leax ent,u           名前を前に足す
PW3      tst ,x+
         bpl PW3
         ldy top
PW4      lda ,-x
         anda #127
         sta ,-y
         leas -2,s
         pshs y
         leay ent,u
         sty 2,s
         puls y
         cmpx ,s++
         bne PW4
         lda #'/
         sta ,-y
         sty top
         lbra PW1
PW9      lda #'/
         lbsr OUTC
         lda path
         leax ent,u
         ldb #SS.DevNm
         os9 I$GetStt
         lbsr OUTN
         ldx top
PW10     lda ,x+
         cmpa #13
         beq PW11
         lbsr OUTC
         bra PW10
PW11     lbsr ENDL
         lbra EXIT0
DOT      fcs "."
DOTD     fcs ".."
*@ help 0
path     rmb 1
buf      rmb 256
MAIN     leax HEPN,pcr
         lda #READ.
         os9 I$Open
         lbcs EXITE
         sta path
HE1      lda path
         leax buf,u
         ldy #250
         os9 I$ReadLn
         lbcs EXIT0
         lda #1
         os9 I$WritLn
         bra HE1
HEPN     fcs "/h0/SYS/help"
*@ cc 0
parm     rmb 2
len      rmb 2
pd       rmb 96
* C のソースを実行できるモジュールにする
MAIN     stx parm
         std len
         os9 F$ID
         leax pd,u
         os9 F$GPrDsc
         lda #'C
         sta $FD30
         leax pd+40,u         今のディレクトリと、実行用のディレクトリ
         ldb #8
TL1      lda ,x+
         sta $FD30
         decb
         bne TL1
         ldx parm
TL2      lda ,x+
         sta $FD30
         cmpa #13
         bne TL2
TL3      lda $FD30            返事を表示する
         beq TL9
         cmpa #13
         beq TL4
         lbsr OUTC
         bra TL3
TL4      lbsr ENDL
         bra TL3
TL9      ldb $FD31
         os9 F$Exit
*@ m2 0
parm     rmb 2
len      rmb 2
pd       rmb 96
* Modula-2 のソースをモジュールにする
MAIN     stx parm
         std len
         os9 F$ID
         leax pd,u
         os9 F$GPrDsc
         lda #'M
         sta $FD30
         leax pd+40,u         今のディレクトリと、実行用のディレクトリ
         ldb #8
TL1      lda ,x+
         sta $FD30
         decb
         bne TL1
         ldx parm
TL2      lda ,x+
         sta $FD30
         cmpa #13
         bne TL2
TL3      lda $FD30            返事を表示する
         beq TL9
         cmpa #13
         beq TL4
         lbsr OUTC
         bra TL3
TL4      lbsr ENDL
         bra TL3
TL9      ldb $FD31
         os9 F$Exit
*@ asm 0
parm     rmb 2
len      rmb 2
pd       rmb 96
* アセンブラ
MAIN     stx parm
         std len
         os9 F$ID
         leax pd,u
         os9 F$GPrDsc
         lda #'A
         sta $FD30
         leax pd+40,u         今のディレクトリと、実行用のディレクトリ
         ldb #8
TL1      lda ,x+
         sta $FD30
         decb
         bne TL1
         ldx parm
TL2      lda ,x+
         sta $FD30
         cmpa #13
         bne TL2
TL3      lda $FD30            返事を表示する
         beq TL9
         cmpa #13
         beq TL4
         lbsr OUTC
         bra TL3
TL4      lbsr ENDL
         bra TL3
TL9      ldb $FD31
         os9 F$Exit
*@ shell 0
cur      rmb 2                いま読んでいる所
nam      rmb 2
plen     rmb 2
mem      rmb 1
term     rmb 1
rin      rmb 2
rout     rmb 2
rerr     rmb 2
sv0      rmb 1
sv1      rmb 1
sv2      rmb 1
pin      rmb 1                前の命令からのパイプ
npid     rmb 1
pids     rmb 8
stat     rmb 1
inter    rmb 1                1 端末で使っている
abort    rmb 1
echof    rmb 1
last     rmb 1
code     rmb 1
sig      rmb 1
wid      rmb 1
decf     rmb 1
opts     rmb 32
ibuf     rmb 256
pbuf     rmb 256
MAIN     clr sig
         clr inter
         clr echof
         clr sv0
         clr sv1
         clr sv2
         clr pin
         clr npid
         clr stat
         lda #1
         sta abort
         pshs x
         leax ICPT,pcr
         os9 F$Icpt
         puls x
         lbsr SKIP
         beq SH1
         leay ibuf,u          引数があれば、それを命令として 1 回だけ
SH0      lda ,x+
         sta ,y+
         cmpa #13
         bne SH0
         leax ibuf,u
         lbsr RUNLN
         ldb stat
         os9 F$Exit
SH1      leax opts,u
         clra
         clrb
         os9 I$GetStt
         bcs SHLP
         tst opts
         bne SHLP
         inc inter
SHLP     clr stat
         tst inter
         beq SHL1
         leax opts,u          端末の設定を元に戻して、待つ
         clra
         clrb
         os9 I$SetStt
         leax PROMPT,pcr
         ldy #4
         lda #1
         os9 I$Write
SHL1     clra
         leax ibuf,u
         ldy #250
         os9 I$ReadLn
         bcc SHL3
         cmpb #E$EOF
         beq SHEOF
         tst inter
         beq SHERR
         lbsr ENDL
         bra SHLP
SHERR    os9 F$Exit
SHEOF    tst inter
         beq SHEOF1
         leax EOFM,pcr
         lbsr OUTS
         lbsr ENDL
SHEOF1   clrb
         os9 F$Exit
SHL3     tst inter
         bne SHL4
         tst echof
         beq SHL4
         lda #1
         os9 I$WritLn
         leax ibuf,u
SHL4     tst inter            打った設定 (tmode) を覚える
         bsr RUNLN
         tst inter
         beq SHL5
         leax opts,u
         clra
         clrb
         os9 I$GetStt
         bra SHLP
SHL5     tst stat
         beq SHLP
         tst abort
         beq SHLP
         ldb stat
         os9 F$Exit
ICPT     stb sig,u
         rti
PROMPT   fcc "OS9:"
EOFM     fcn "eof"
* ----- X の 1 行を実行する -----
RUNLN    stx cur
RL1      ldx cur
         clr mem
         ldd #0
         std rin
         std rout
         std rerr
         lbsr SKIP
         beq RL9
         cmpa #'*
         beq RL9
         cmpa #';
         bne RL2
         leax 1,x
         stx cur
         bra RL1
RL9      rts
RL2      stx nam
         leay pbuf,u
         cmpa #'(
         bne RL4
         leax 1,x             ( ) は別のシェルで
         clrb
RL3      lda ,x+
         cmpa #13
         lbeq SYNT
         cmpa #'(
         bne RL3A
         incb
RL3A     cmpa #')
         bne RL3B
         decb
         bmi RL3C
RL3B     sta ,y+
         bra RL3
RL3C     pshs x
         leax SHNAM,pcr
         stx nam
         puls x
         bra SCAN
RL4      lbsr BUILTN          中で処理する命令か
         lbcc RL8
         leay pbuf,u
RL5      lda ,x+
         lbsr DELIM
         bne RL5
         leax -1,x
         lda ,x
         cmpa #32
         bne SCAN
         lbsr SKIP
SCAN     lda ,x+
         cmpa #13
         beq SCANE
         cmpa #';
         beq SCANX
         cmpa #'&
         beq SCANX
         cmpa #'!
         beq SCANX
         cmpa #'|
         beq SCANX
         cmpa #'"
         beq SCANQ
         cmpa #'<
         bne SCAN1
         stx rin
         bra SCANP
SCAN1    cmpa #'>
         bne SCAN3
         cmpa ,x
         bne SCAN2
         leax 1,x
         stx rerr
         bra SCANP
SCAN2    stx rout
SCANP    lbsr SKIP            行き先の名前を飛ばす
SCANP1   lda ,x+
         lbsr DELIM
         bne SCANP1
         leax -1,x
         bra SCAN
SCAN3    cmpa #'#             #10K や #20 はメモリの大きさ
         bne SCAN5
         ldb ,x
         cmpb #'0
         blo SCAN5
         cmpb #'9
         bhi SCAN5
         ldb -2,x
         cmpb #32
         bne SCAN5
         pshs y
         lbsr GETNUM
         puls y
         lda ,x
         anda #$DF
         cmpa #'K
         bne SCAN4
         leax 1,x
         aslb
         aslb
SCAN4    stb mem
         bra SCAN
SCANQ    sta ,y+              " " の中はそのまま
         lda ,x+
         cmpa #13
         beq SCANE
         cmpa #'"
         bne SCANQ
SCAN5    sta ,y+
         bra SCAN
SCANE    leax -1,x
SCANX    sta term
         stx cur
         leax pbuf,u          終わりの空白を取る
         pshs x
SCANY    cmpy ,s
         beq SCANZ
         lda ,-y
         cmpa #32
         beq SCANY
         leay 1,y
SCANZ    leas 2,s
         lda #13
         sta ,y+
         tfr y,d
         leax pbuf,u
         pshs x
         subd ,s++
         std plen
         lbsr FORKIT
         bcs RLE
         lda term
         cmpa #'!
         lbeq RL1
         cmpa #'|
         lbeq RL1
         cmpa #'&
         beq RLBG
         lbsr WAITAL
         ldb stat
         lbeq RL1
         bra RLE
RLBG     lda #'&              うしろで動かす
         lbsr OUTC
         clr wid
         clra
         ldb last
         lbsr DEC
         lbsr ENDL
         clr npid
         lbra RL1
RL8      bcs RLE
         lbra RL1
RLE      stb stat
         pshs b
         lda pin              残ったパイプを片付ける
         beq RLE1
         os9 I$Close
         clr pin
RLE1     tst npid
         beq RLE2
         lbsr WAITAL
RLE2     puls b
         stb stat
         os9 F$PErr
         rts
SYNT     ldb #187
         bra RLE
SHNAM    fcs "shell"
* A が区切りなら Z=1
DELIM    cmpa #32
         beq DELIM9
         cmpa #13
         beq DELIM9
         cmpa #';
         beq DELIM9
         cmpa #'&
         beq DELIM9
         cmpa #'!
         beq DELIM9
         cmpa #'|
         beq DELIM9
         cmpa #'<
         beq DELIM9
         cmpa #'>
DELIM9   rts
* ----- パスを付け替えて、プロセスを作る -----
FORKIT   lda pin              前のパイプを標準入力に
         beq FK1
         clra
         lbsr SAVE
         lda pin
         os9 I$Dup
         lda pin
         os9 I$Close
         clr pin
FK1      ldx rin
         beq FK2
         clra
         lbsr SAVE
         ldx rin
         lda #READ.
         lbsr SKOPEN
         lbcs FKERR
FK2      lda term
         cmpa #'!
         beq FK3
         cmpa #'|
         bne FK4
FK3      leax PIPNAM,pcr
         lda #UPDAT.
         os9 I$Open
         lbcs FKERR
         sta pin
         lda #1
         lbsr SAVE
         lda pin
         os9 I$Dup
FK4      ldx rout
         beq FK5
         lda #1
         lbsr SAVE
         ldx rout
         lbsr SKCREA
         lbcs FKERR
FK5      ldx rerr
         beq FK6
         lda #2
         lbsr SAVE
         ldx rerr
         lbsr SKCREA
         lbcs FKERR
FK6      ldx nam
         lda #$11
         ldb mem
         ldy plen
         pshs u
         leau pbuf,u
         os9 F$Fork
         puls u
         bcc FKOK
         cmpb #E$PNNF         なければ、命令を書いたファイルとして
         beq FK7
         cmpb #E$BPNam
         beq FK7
         cmpb #E$MNF
         bne FKERR
FK7      stb code
         ldx nam
         lda #READ.
         os9 I$Open
         bcs FKER2
         pshs a
         clra
         bsr SAVE
         lda ,s
         os9 I$Dup
         puls a
         os9 I$Close
         leax SHNAM,pcr
         leay CRONLY,pcr
         pshs u
         tfr y,u
         ldy #1
         lda #$11
         clrb
         os9 F$Fork
         puls u
         bcs FKERR
FKOK     sta last
         leax pids,u
         ldb npid
         sta b,x
         incb
         stb npid
         bsr RESTOR
         clrb
         rts
FKER2    ldb code
FKERR    pshs b
         bsr RESTOR
         puls b
         coma
         rts
PIPNAM   fcs "/pipe"
CRONLY   fcb 13
SKCREA   lbsr SKIP
         lda #WRITE.
         ldb #3
         os9 I$Create
         rts
SKOPEN   pshs a
         lbsr SKIP
         puls a
         os9 I$Open
         rts
* 標準のパス A を取っておいて閉じる
SAVE     leay sv0,u
         leay a,y
         tst ,y
         bne SAVE1
         pshs a
         os9 I$Dup
         tfr a,b
         puls a
         bcs SAVE1
         stb ,y
SAVE1    os9 I$Close
         rts
RESTOR   leay sv0,u
         clra
REST1    ldb ,y
         beq REST2
         pshs a
         os9 I$Close
         lda ,y
         os9 I$Dup
         lda ,y
         os9 I$Close
         clr ,y
         puls a
REST2    leay 1,y
         inca
         cmpa #3
         blo REST1
         rts
* ----- 待つ -----
WAITAL   clr stat
WA1      tst npid
         beq WA9
         clr sig
         os9 F$Wait
         bcs WA8
         tsta
         beq WA5
         leax pids,u          どれが終わったか
         pshs b
         ldb npid
WA2      cmpa ,x+
         beq WA3
         decb
         bne WA2
         puls b
         bra WA1
WA3      ldb npid             最後のものと入れ替えて減らす
         decb
         stb npid
         leay pids,u
         ldb b,y
         stb -1,x
         puls b
         cmpa last
         bne WA1
         stb stat
         bra WA1
WA5      tstb                 シグナルは子へ
         beq WA1
         leax pids,u
         lda npid
         pshs a
WA6      lda ,x+
         os9 F$Send
         dec ,s
         bne WA6
         puls a
         bra WA1
WA8      clr npid
WA9      rts
* ----- 中の命令 ----- X=言葉。違えばキャリーなしで… 戻りは C=1 なら外の命令
BUILTN   pshs x
         leay BITAB,pcr
BI1      ldx ,s
         tst ,y
         beq BIN
BI2      lda ,x+
         cmpa #'A
         blo BI2A
         cmpa #'Z
         bhi BI2A
         adda #32
BI2A     ldb ,y+
         bmi BI3
         pshs b
         cmpa ,s+
         beq BI2
BI2B     tst -1,y             次の言葉へ
         bmi BI2C
         tst ,y+
         bra BI2B
BI2C     leay 2,y
         bra BI1
BI3      andb #127
         pshs b
         cmpa ,s+
         bne BI2C
         lda ,x
         lbsr DELIM
         bne BI2C
         leas 2,s
         pshs x               引数と、その先の区切り
         lda ,x+
BI4      cmpa #13
         beq BI5
         cmpa #';
         beq BI5
         lda ,x+
         bra BI4
BI5      leax -1,x
         stx cur
         ldd ,y
         leay BITAB,pcr
         leay d,y
         puls x
         lbsr SKIP
         leas 2,s             (RUNLN へ直に戻る)
         jsr ,y
         lbcs RLE
         lbra RL1
BIN      puls x
         coma
         rts
BITAB    fcs "chd"
         fdb BCHD-BITAB
         fcs "chx"
         fdb BCHX-BITAB
         fcs "ex"
         fdb BEX-BITAB
         fcs "kill"
         fdb BKILL-BITAB
         fcs "setpr"
         fdb BSETP-BITAB
         fcs "w"
         fdb BW-BITAB
         fcs "x"
         fdb BX-BITAB
         fcs "-x"
         fdb BNX-BITAB
         fcs "t"
         fdb BT-BITAB
         fcs "-t"
         fdb BNT-BITAB
         fcb 0
BCHD     lda #DIR.+READ.
         os9 I$ChgDir
         rts
BCHX     lda #DIR.+EXEC.
         os9 I$ChgDir
         rts
BKILL    lbsr GETNUM
         tfr b,a
         cmpa #2
         blo BKILLE
         clrb
         os9 F$Send
         rts
BKILLE   ldb #E$IPrcID
         coma
         rts
BSETP    lbsr GETNUM
         pshs b
         lbsr SKIP
         lbsr GETNUM
         puls a
         os9 F$SPrior
         rts
BW       os9 F$Wait
         bcs BW1
         tsta
         bne BW
BW1      clrb
         rts
BX       lda #1
         sta abort
         clrb
         rts
BNX      clr abort
         clrb
         rts
BT       lda #1
         sta echof
         clrb
         rts
BNT      clr echof
         clrb
         rts
BEX      lda ,x               ほかのプログラムに替わる
         cmpa #13
         lbeq EXIT0
         stx nam
BEX1     lda ,x+
         cmpa #33
         bhs BEX1
         leax -1,x
         lbsr SKIP
         tfr x,y
BEX2     lda ,y+
         cmpa #13
         bne BEX2
         tfr y,d
         pshs x
         subd ,s
         tfr d,y
         ldx nam
         puls u
         lda #$11
         clrb
         os9 F$Chain
         os9 F$Exit
