* ============================================================
* RETRO OS-9: OS-9 レベル 2 と同じシステムコールを持つ、自作の OS（Microware のコードは含まない）
* 番地: 0000～BFFF はプロセスごと（48KB）。C000～FFFF はどのプロセスにも見える OS の本体
* OS の中では割り込みを止めておき、待つときだけ別のプロセスに切り替える
* ============================================================
         use defs.asm
* ----- 装置 -----
CONS     equ $FD00
CONK     equ $FD01
PRNT     equ $FD02
TICKF    equ $FD03
IRQS     equ $FD04
RTC      equ $FD08
DKDRV    equ $FD10
DKLSN    equ $FD11
DKCMD    equ $FD14
DKDAT    equ $FD15
DKCHG    equ $FD16
MMR      equ $FD80
MMRT     equ $FD90
SYSC     equ $FD93
* ----- 大きさ -----
NPROC    equ 12
NPATH    equ 32
PDSIZ    equ 40
NMOD     equ 56
NBUF     equ 4
NSLOT    equ 12               プロセスの窓 (4KB x 12)
NPIPE    equ 4
PIPSZ    equ 128
* ----- プロセス記述子 (256 バイト。後ろ 160 はカーネル用のスタック) -----
P$ID     equ 0
P$PID    equ 1
P$State  equ 2                0 空き 1 動ける 2 待っている(起こされるまで/時間) 3 子を待つ 4 終わった
P$SP     equ 3
P$User   equ 5
P$Prior  equ 7
P$Age    equ 8
P$PagCnt equ 9
P$SigVec equ 10
P$SigDat equ 12
P$Signal equ 14
P$Stat   equ 15
P$Slp    equ 16
P$PMod   equ 18               主なモジュールの番地 (そのプロセスの空間で)
P$Kill   equ 20               0 でなければ強制終了
P$SigF   equ 21               シグナルが来ている
P$Path   equ 24
P$DIO    equ 40               作業: 装置 1、FD の番号 3 / 実行: 同じ
P$Map    equ 48
P$MLC    equ 60               窓ごとのつないだ数
P$Ticks  equ 72
P$Name   equ 76               主なモジュールの名前 (procs 用、19 文字)
* ----- モジュール表 (8 バイト) -----
M.BK     equ 0                最初のブロック (0 なら空き)
M.NB     equ 1                まとまりのブロック数
M.OF     equ 2                まとまりの中の位置
M.SZ     equ 4
M.LC     equ 6                つないでいる数
* ----- パス記述子 -----
PD.MOD   equ 0
PD.CNT   equ 1                0 なら空き
PD.DEV   equ 2
PD.MGR   equ 3
PD.FD    equ 4                RBF: FD の番号 3
PD.POS   equ 7                4
PD.SIZ   equ 11               4
PD.ATT   equ 15
PD.RAW   equ 16
PD.DFD   equ 17               親のディレクトリの FD 3
PD.DPO   equ 20               その中の位置 2
PD.PIP   equ 4                PIPE: 置き場の番地
PD.OPT   equ 4                SCF: 設定
OPT.PAU  equ 7
OPT.PAG  equ 8
OPT.EKO  equ 4
* ----- 装置の種類 -----
MSCF     equ 0
MNIL     equ 2
MPIP     equ 4
MRBF     equ 6
         org $C000
* ============================================================
* 起動
* ============================================================
COLD     orcc #$50
         lda #$FE
         tfr a,dp
         setdp $FE
         lds #IDSTK
         ldx #WORK
COLD1    clr ,x+
         cmpx #DATAE
         blo COLD1
         ldx #$FE00
COLD2    clr ,x+
         cmpx #$FFF0
         blo COLD2
         ldx #MMR             窓: 0～B は空き、C～F は OS
         ldb #$30
COLD3    stb ,x+
         incb
         cmpb #$40
         bne COLD3
         clr MMRT
         lda #$81             MMR を使い、ROM を切り離す
         sta SYSC
         ldx #BMAP+$3C        3CH～3FH は OS
         ldd #$FF04
COLD4    sta ,x+
         decb
         bne COLD4
         sta BMAP             0 番は使わない (0 を「なし」の印にする)
         ldx #SIGNON
COLD5    lda ,x+
         beq COLD6
         sta CONS
         bra COLD5
* 最初のプロセスを作る
COLD6    ldx #PROCS
         stx <CURP
         ldd #$0100
         std P$ID,x
         inc P$State,x
         lda #128
         sta P$Prior,x
         leay P$Map,x
         ldb #NSLOT
COLD7    clr ,y+
         decb
         bne COLD7
         lda #DEVH0           最初のディレクトリは /h0 と /h0/CMDS
         sta P$DIO,x
         sta P$DIO+4,x
         sta <SDRV
         clra
         clrb
         sta <SLSN
         std <SLSN+1
         lbsr RDSEC
         lbcs BOOTER
         ldy <CURP
         lda 8,x
         sta P$DIO+1,y
         sta P$DIO+5,y
         ldd 9,x
         std P$DIO+2,y
         std P$DIO+6,y
         lda #1               割り込み: 1/60 秒。キーは最初の読みから
         ora #2
         sta IRQS
         leas $100,y          ここからはプロセス 1 として動く
         ldx #TERMN
         lda #UPDAT.
         lbsr KOPEN
         lbcs BOOTER
         ldy <CURP
         ldb P$Path,y         0・1・2 を端末に
         stb P$Path+1,y
         stb P$Path+2,y
         lbsr PDPTR
         lda #3
         sta PD.CNT,x
         ldx #CMDSN           実行用のディレクトリ
         lda #EXEC.+DIR.
         lbsr KCHDIR
* SHELL を動かして、終わったらまた動かす
INITLP   ldx #SHELLN
         ldu #STARTN
         ldy #STARTL
INITL1   lda #Prgrm+Objct
         clrb
         lbsr KFORK
         bcs BOOTER
         lbsr KWAIT
         ldx #SHELLN
         ldu #NOPARM
         ldy #1
         bra INITL1
BOOTER   ldx #BOOTM
BOOTE1   lda ,x+
         beq BOOTE2
         sta CONS
         bra BOOTE1
BOOTE2   tfr b,a
         lbsr KHEX
BOOTE3   bra BOOTE3
KHEX     pshs a
         lsra
         lsra
         lsra
         lsra
         bsr KHEX1
         puls a
         anda #15
KHEX1    adda #'0
         cmpa #'9
         bls KHEX2
         adda #7
KHEX2    sta CONS
         rts
SIGNON   fcb 26
         fcc "RETRO OS-9 LEVEL 2 COMPATIBLE  V1.0"
         fcb 13,10
         fcc "ORIGINAL SYSTEM FOR THE RETRO-6809, NOT BASED ON MICROWARE CODE"
         fcb 13,10,10,0
BOOTM    fcb 13,10
         fcc "SYSTEM START FAILED - ERROR $"
         fcb 0
TERMN    fcs "/term"
CMDSN    fcs "CMDS"
SHELLN   fcs "shell"
STARTN   fcc "startup -p"
NOPARM   fcb 13
STARTL   equ *-STARTN
* ============================================================
* システムコールの入口と出口
* ============================================================
SVC      orcc #$50
         lda #$FE
         tfr a,dp
         tfr s,u              U = 利用者のレジスタの並び
         ldx <CURP
         leas $100,x
         pshs u
         ldx R$PC,u
         ldb ,x+
         stx R$PC,u
         cmpb #$29
         blo SVC1
         subb #$80-$29
         cmpb #$29
         blo SVCBAD
         cmpb #$29+17
         bhs SVCBAD
SVC1     clra
         aslb
         ldx #SVCTAB
         abx
         jsr [,x]
SVCX     ldu ,s
         bcs SVCERR
         lda R$CC,u
         anda #$FE
         sta R$CC,u
         bra URET
SVCBAD   ldb #E$UnkSvc
SVCERR   stb R$B,u
         lda R$CC,u
         ora #1
         sta R$CC,u
* 利用者へ戻る。シグナルと順番の交代を先に見る
URET     ldx <CURP
         tst P$Kill,x
         bne UKILL
         tst P$SigF,x
         beq URET2
         clr P$SigF,x
         ldd P$SigVec,x
         beq UKILL            受ける所がなければ終わる
         ldu ,s               受ける所へ飛ぶ並びを、いまの並びの下に作る
         leau -12,u
         lda 12+R$CC,u
         sta R$CC,u
         lda P$Signal,x
         clr P$Signal,x
         sta R$B,u
         lda 12+R$DP,u
         sta R$DP,u
         ldd P$SigDat,x
         std R$U,u
         ldd P$SigVec,x
         std R$PC,u
         stu ,s
URET2    tst <RESF
         beq URET3
         clr <RESF
         lbsr YIELD
         bra URET
URET3    lds ,s
         rti
UKILL    ldb P$Signal,x       シグナルで終わる
         lbra KEXIT
SVCTAB   fdb FLINK,FLOAD,FUNLNK,FFORK,FWAIT,FCHAIN,FEXIT,FMEM
         fdb FSEND,FICPT,FSLEEP,FBAD,FID,FSPRI,FOK,FPERR
         fdb FPRSN,FCMPN,FSCHB,FALLB,FDELB,FTIME,FSTIME,FCRC
         fdb FGPRD,FGBLK,FGMOD,FCPYM,FSUSER,FUNLD
         fdb FHOLD,FBAD,FBAD,FBAD,FBAD,FBAD,FBAD,FBAD,FBAD,FBAD,FBAD
         fdb IOK,IOK,IDUP,ICREAT,IOPEN,IMAKD,ICHGD,IDELET
         fdb ISEEK,IREAD,IWRITE,IREADL,IWRITL,IGETS,ISETS,ICLOSE,IDELX
FBAD     ldb #E$UnkSvc
         coma
         rts
FOK
IOK      clra
         rts
* ----- 割り込み -----
IRQ      lda #$FE
         tfr a,dp
         tst <IDLE
         beq IRQ1
         bsr HWIRQ            誰も動いていないとき
         rti
IRQ1     tfr s,u
         ldx <CURP
         leas $100,x
         pshs u
         bsr HWIRQ
         lbra URET
HWIRQ    lda IRQS
         bita #1
         beq HWIRQ5
         lda TICKF            1/60 秒: 眠っている者を数える
         ldd <TICKS+2
         addd #1
         std <TICKS+2
         bcc HWIRQ0
         ldd <TICKS
         addd #1
         std <TICKS
HWIRQ0   ldx #PROCS
         ldb #NPROC
HWIRQ1   lda P$State,x
         cmpa #2
         bne HWIRQ3
         ldy P$Slp,x
         beq HWIRQ3           0 なら起こされるまで
         leay -1,y
         sty P$Slp,x
         bne HWIRQ3
         lda #1
         sta P$State,x
         sta <RESF
HWIRQ3   leax $100,x
         decb
         bne HWIRQ1
         tst <IDLE
         bne HWIRQ4
         ldx <CURP
         ldd P$Ticks,x
         addd #1
         std P$Ticks,x
HWIRQ4   dec <SLICE
         bpl HWIRQ5
         lda #5
         sta <SLICE
         sta <RESF
HWIRQ5   lda IRQS
         bita #2
         beq HWIRQX
* キー: 輪になった置き場へ。Ctrl+C と Ctrl+E はシグナル
HWKEY    ldb <KIN
         incb
         andb #127
         cmpb <KOUT
         bne HWKEY1
         lda #1               いっぱい: 空くまでキーの割り込みを止める
         sta IRQS
         sta <KFULL
         rts
HWKEY1   lda CONS
         beq HWIRQX
         cmpa #3
         beq HWINT
         cmpa #5
         beq HWQUT
         ldb <KIN
         incb
         andb #127
         ldx #KBUF
         pshs b
         ldb <KIN
         abx
         puls b
         sta ,x
         stb <KIN
         ldx <TWAIT
         beq HWKEY
         ldd #0
         std <TWAIT
         lbsr WAKE
         bra HWKEY
HWQUT    ldb #S$Abort
         bra HWSIG
HWINT    ldb #S$Intrpt
HWSIG    lda <TLAST           最後に端末を使ったプロセスへ (1 番は OS なので送らない)
         cmpa #2
         blo HWKEY
         lbsr SIGNAL
         bra HWKEY
HWIRQX   rts
* ============================================================
* プロセスの切り替え
* ============================================================
* A=ID → X=記述子。なければキャリー
GPROC    tsta
         beq GPROCE
         cmpa #NPROC
         bhi GPROCE
         deca
         clrb
         ldx #PROCS
         leax d,x
         tst P$State,x
         beq GPROCE
         clrb
         rts
GPROCE   ldb #E$IPrcID
         coma
         rts
WAKE     lda P$State,x        X を動けるようにする
         cmpa #2
         bne WAKE1
         lda #1
         sta P$State,x
         sta <RESF
WAKE1    rts
* A=ID へ B=シグナル
SIGNAL   pshs b
         bsr GPROC
         puls a
         bcs SIGNAX
         ldb P$State,x
         cmpb #4
         beq SIGNAE
         tsta
         bne SIGNA1
         inc P$Kill,x         0 は強制終了
         bra SIGNA2
SIGNA1   cmpa #S$Wake
         beq SIGNA3
         tst P$SigF,x         前のシグナルがまだなら断る
         bne SIGNAE
         sta P$Signal,x
         inc P$SigF,x
SIGNA2   ldb P$State,x        子を待っていても起こす
         cmpb #3
         bne SIGNA3
         ldb #2
         stb P$State,x
SIGNA3   bsr WAKE
         clrb
SIGNAX   rts
SIGNAE   ldb #E$USigP
         coma
         rts
* 眠る: X=時間 (0 なら起こされるまで)。戻りはシグナルが来ていれば Z=0
SLEEPX   ldy <CURP
         stx P$Slp,y
         lda #2
         sta P$State,y
         bsr YIELD
         ldy <CURP
         lda P$SigF,y
         ora P$Kill,y
         rts
* ほかのプロセスに替わる。自分の番が来たら戻る
YIELD    pshs u,y,x,dp
         ldx <CURP
         sts P$SP,x
PICK     ldx #PROCS           いちばん年を取ったものを選び、ほかは 1 つ年を取る
         ldu #0
         ldy #NPROC
         clr ,-s
PICK1    lda P$State,x
         cmpa #1
         bne PICK3
         lda P$Age,x
         inca
         beq PICK2
         sta P$Age,x
PICK2    lda P$Age,x
         cmpa ,s
         blo PICK3
         sta ,s
         tfr x,u
PICK3    leax $100,x
         leay -1,y
         bne PICK1
         leas 1,s
         cmpu #0
         bne PICK4
         lds #IDSTK           誰もいない: 割り込みを待つ
         inc <IDLE
         cwai #$EF
         orcc #$10
         clr <IDLE
         bra PICK
PICK4    lda P$Prior,u        選んだものは若返る
         sta P$Age,u
         stu <CURP
         lda #5
         sta <SLICE
         clr <RESF
         bsr SETMAP
         lds P$SP,u
         puls dp,x,y,u,pc
* U のプロセスの窓を開く
SETMAP   pshs x,y,b
         leax P$Map,u
         ldy #MMR
         ldb #NSLOT
SETMA1   lda ,x+
         sta ,y+
         decb
         bne SETMA1
         puls x,y,b,pc
* ============================================================
* メモリ
* ============================================================
* B 個続いた空きブロックをさがす → A=最初。A に渡した印を付ける
ALLBLK   pshs a,b
         ldx #BMAP+1
ALLBL1   ldb 1,s
         tfr x,u
ALLBL2   cmpu #BMAP+128
         bhs ALLBLE
         tst ,u+
         bne ALLBL3
         decb
         bne ALLBL2
         ldb 1,s              見つかった
         lda ,s
         tfr x,u
ALLBL4   sta ,u+
         decb
         bne ALLBL4
         tfr x,d
         subd #BMAP
         tfr b,a
         leas 2,s
         clrb
         rts
ALLBL3   leax 1,x
         bra ALLBL1
ALLBLE   leas 2,s
         ldb #E$MemFul
         coma
         rts
* A から B 個を返す
FREBLK   pshs a,b,x
         ldx #BMAP
         exg a,b
         abx
FREBL1   clr ,x+
         deca
         bne FREBL1
         puls a,b,x,pc
* プロセス U のデータを D バイトにする (窓は 0 から)。足りなければキャリー
SETMEM   clr <SMERR
         addd #255
         bcs SETMEE
         tsta
         bne SETME0
         inca
SETME0   pshs a               ページ数
         adda #15
         rora                 (256 を超えたときのキャリーごと)
         lsra
         lsra
         lsra
         pshs a               要るブロック数
         cmpa #NSLOT
         bhi SETMEF
         lda P$PagCnt,u       いまの数
         adda #15
         rora
         lsra
         lsra
         lsra
SETME1   cmpa ,s
         beq SETME4
         bhi SETME3
         pshs a,u             増やす
         leax P$Map,u
         leax a,x
         tst ,x
         bne SETME2           モジュールとぶつかった
         pshs x
         ldd #$0101
         lbsr ALLBLK
         puls x
         bcs SETME2
         sta ,x
         puls a,u
         inca
         bra SETME1
SETME2   puls a,u             足りない: 元の大きさに戻してからエラーにする
         inc <SMERR
         ldb P$PagCnt,u
         stb 1,s
         addb #15
         rorb
         lsrb
         lsrb
         lsrb
         stb ,s
         bra SETME1
SETMEF   leas 2,s
SETMEE   ldb #E$MemFul
         coma
         rts
SETME3   deca                 減らす
         leax P$Map,u
         leax a,x
         pshs a
         lda ,x
         clr ,x
         ldb #1
         bsr FREBLK
         puls a
         bra SETME1
SETME4   leas 1,s
         puls a
         sta P$PagCnt,u
         cmpu <CURP
         bne SETME5
         lbsr SETMAP
SETME5   tst <SMERR
         bne SETMEE
         clrb
         rts
FMEM     ldd R$D,u            F$Mem: D=大きさ (0 なら調べるだけ)
         beq FMEM1
         pshs u
         ldu <CURP
         lbsr SETMEM
         puls u
         bcs FMEM2
FMEM1    ldx <CURP
         lda P$PagCnt,x
         clrb
         std R$D,u
         std R$Y,u
         clrb
FMEM2    rts
* ============================================================
* モジュール
* ============================================================
* X の名前 (利用者か OS の空間) を NAMB に写す。小文字に、最後の文字の印を取り、0 で終わる
* X は名前の次へ。名前がなければキャリー
GETNAM   ldy #NAMB
         clrb
         lda ,x
         cmpa #'/
         bne GETNA1
         leax 1,x
GETNA1   lda ,x
         anda #127
         sta NAMO-NAMB,y      (大文字・小文字をそのまま残した写し)
         bsr ISNAM
         bcs GETNA3
         cmpb #29
         bhs GETNA2
         sta ,y+
         incb
GETNA2   lda ,x+
         bpl GETNA1
GETNA3   clr ,y
         clr NAMO-NAMB,y
         tstb
         beq GETNAE
         clra
         rts
GETNAE   ldb #E$BPNam
         coma
         rts
* A が名前に使える字ならキャリーなし。大文字は小文字に
ISNAM    cmpa #'.
         beq ISNOK
         cmpa #'_
         beq ISNOK
         cmpa #'$
         beq ISNOK
         cmpa #'0
         blo ISNNG
         cmpa #'9
         bls ISNOK
         cmpa #'A
         blo ISNNG
         cmpa #'Z
         bhi ISNA1
         adda #32
ISNOK    andcc #$FE
         rts
ISNA1    cmpa #'a
         blo ISNNG
         cmpa #'z
         bls ISNOK
ISNNG    orcc #1
         rts
* NAMB と X の名前 (最後の文字に印) を比べる。同じなら Z=1
CMPNAM   pshs x,y
         ldy #NAMB
CMPNA1   lda ,x+
         bmi CMPNA2
         bsr ISNAM
         cmpa ,y+
         beq CMPNA1
CMPNAX   puls x,y,pc
CMPNA2   anda #127
         bsr ISNAM
         cmpa ,y+
         bne CMPNAX
         tst ,y
         bra CMPNAX
* 作業用の窓: 利用者の窓 WIN を借りて、ブロック A と A+1 を見る。WREST で戻す
WIN      equ 10               A000～BFFF
WINA     equ WIN*4096
WMAP     pshs a
         sta MMR+WIN
         inca
         cmpa #$80
         blo WMAP1
         deca
WMAP1    sta MMR+WIN+1
         puls a,pc
WREST    pshs a,b,x,cc
         ldx <CURP
         ldd P$Map+WIN,x
         std MMR+WIN
         puls a,b,x,cc,pc
* 名前 NAMB、型 A (0 なら何でも) のモジュールをさがす → X=表の番地
FMOD     sta <FMTYP
         ldx #MODS
         ldb #NMOD
FMOD1    lda M.BK,x
         beq FMOD3
         pshs b,x
         bsr MODWIN           Y=窓の中の番地
         lda <FMTYP
         beq FMOD2
         eora 6,y             型の上 4 ビット、下 4 ビットをそれぞれ (0 なら問わない)
         ldb <FMTYP
         bitb #$F0
         bne FMOD4
         anda #$0F
FMOD4    bitb #$0F
         bne FMOD5
         anda #$F0
FMOD5    tsta
         bne FMOD6
FMOD2    ldd 4,y
         pshs x
         leax d,y
         bsr CMPNAM
         puls x
FMOD6    puls b,x
         beq FMODOK
FMOD3    leax 8,x
         decb
         bne FMOD1
         bsr WREST
         ldb #E$MNF
         coma
         rts
FMODOK   bsr WREST
         clrb
         rts
* X=表 → 見出しが見えるように窓を開き、Y=番地
MODWIN   ldd M.OF,x
         lsra
         lsra
         lsra
         lsra
         adda M.BK,x
         bsr WMAP
         ldd M.OF,x
         anda #15
         addd #WINA
         tfr d,y
         rts
* 表 X のモジュールを、プロセス U の窓につなぐ → Y=その空間での見出しの番地
MAPMOD   pshs x,u
         leay P$Map,u         もう見えているか
         clrb
MAPMO1   lda b,y
         cmpa M.BK,x
         beq MAPMO5
         incb
         cmpb #NSLOT
         blo MAPMO1
         ldb #NSLOT           上から空きをさがす
MAPMO2   subb M.NB,x
         blo MAPMOE
         pshs b
         leay b,y
         lda M.NB,x
MAPMO3   tst ,y+
         bne MAPMO4
         deca
         bne MAPMO3
         ldb ,s               見つかった
         leay P$Map,u
         leay b,y
         lda M.BK,x
         ldb M.NB,x
MAPM3A   sta ,y+
         inca
         decb
         bne MAPM3A
         puls b
         bra MAPMO5
MAPMO4   puls b
         addb M.NB,x
         decb
         leay P$Map,u
         bra MAPMO2
MAPMOE   ldb #E$MemFul
         coma
         puls x,u,pc
MAPMO5   leay P$MLC,u
         inc b,y
         inc M.LC,x
         tfr b,a
         asla
         asla
         asla
         asla
         clrb
         addd M.OF,x
         tfr d,y
         cmpu <CURP
         bne MAPMO6
         lbsr SETMAP
MAPMO6   clrb
         puls x,u,pc
* F$Link: A=型 X=名前 → A=型 B=属性 X=名前の次 Y=入口 U=見出し
FLINK    ldx R$X,u
         lbsr GETNAM
         bcs FLINKX
         stx R$X,u
         lda R$A,u
         lbsr FMOD
         bcs FLINKX
FLINK1   pshs u
         ldu <CURP
         bsr MAPMOD
         puls u
         bcs FLINKX
         sty R$U,u
         ldd 6,y
         std R$D,u
         ldd 9,y
         leay d,y
         sty R$Y,u
         clrb
FLINKX   rts
* F$UnLink: U=見出し
FUNLNK   ldd R$U,u
         ldu <CURP
UNLNK    std <UADR            (D=番地、U=プロセス)
         lsra
         lsra
         lsra
         lsra
         cmpa #NSLOT
         bhs UNLNKX
         sta <USLOT
         leay P$Map,u
         ldb a,y
         beq UNLNKX
         stb <UBLK
         ldx #MODS            そのブロックを含むまとまりを表でさがす
         lda #NMOD
         sta <UCNT
UNLNK1   lda M.BK,x
         beq UNLNK2
         lda <UBLK
         suba M.BK,x
         blo UNLNK2
         cmpa M.NB,x
         bhs UNLNK2
         ldb <UADR            まとまりの中の位置が合うか
         andb #15
         pshs b
         asla
         asla
         asla
         asla
         ora ,s+
         ldb <UADR+1
         cmpd M.OF,x
         beq UNLNK3
UNLNK2   leax 8,x
         dec <UCNT
         bne UNLNK1
UNLNKX   clrb
         rts
UNLNK3   lda <UBLK            まとまりの最初の窓
         suba M.BK,x
         pshs a
         lda <USLOT
         suba ,s+
         lbsr DROPMC
         tst M.LC,x
         beq UNLNK4
         dec M.LC,x
UNLNK4   lda M.BK,x
         bra CHKGRP
* プロセス U の窓 A のつなぎを 1 つ減らし、0 なら窓を外す (X=表)
DROPMC   leay P$MLC,u
         tst a,y
         beq DROPM2
         dec a,y
         bne DROPM2
         leay P$Map,u
         leay a,y
         ldb M.NB,x
DROPM1   clr ,y+
         decb
         bne DROPM1
         cmpu <CURP
         bne DROPM2
         lbsr SETMAP
DROPM2   rts
* ブロック A から始まるまとまりを、誰もつないでいなければ消す
CHKGRP   pshs a,b,x
         ldx #MODS
         ldb #NMOD
CHKGR1   cmpa M.BK,x
         bne CHKGR2
         tst M.LC,x
         bne CHKGR9
CHKGR2   leax 8,x
         decb
         bne CHKGR1
         ldx #MODS
         ldb #NMOD
         clr ,-s
CHKGR3   cmpa M.BK,x
         bne CHKGR4
         ldb M.NB,x
         stb ,s
         clr M.BK,x
CHKGR4   leax 8,x
         cmpx #MODS+NMOD*8
         blo CHKGR3
         ldb ,s+
         beq CHKGR9
         lbsr FREBLK
CHKGR9   clrb
         puls a,b,x,pc
* F$Hold ($1E。この OS だけ): A=型 X=名前のモジュールを、プロセスが終わっても残す
FHOLD    ldx R$X,u
         lbsr GETNAM
         bcs FHOLDX
         lda R$A,u
         lbsr FMOD
         bcs FHOLDX
         inc M.LC,x
FHOLDX   rts
* F$UnLoad: A=型 X=名前
FUNLD    ldx R$X,u
         lbsr GETNAM
         bcs FUNLDX
         stx R$X,u
         lda R$A,u
         lbsr FMOD
         bcs FUNLDX
         tst M.LC,x
         beq FUNLD1
         dec M.LC,x
FUNLD1   lda M.BK,x
         lbsr CHKGRP
         clrb
FUNLDX   rts
* F$Load: A=型 X=パス → F$Link と同じ
FLOAD    ldx R$X,u
         pshs u
         lbsr KLOAD
         puls u
         bcs FLOADX
         stx <TMPX
         ldx <PTHEND
         stx R$X,u
         ldx <TMPX
         lbsr FLINK1
         bcc FLOADX
         pshs b               つなげなければ捨てる
         ldx <TMPX
         lda M.BK,x
         lbsr CHKGRP
         puls b
         coma
FLOADX   rts
* X のパスのファイルを読み込んで、モジュールを表に載せる → X=最初の表
KLOAD    lda #EXEC.
         lbsr KOPEN           A=パス番号 (そのプロセスの)
         bcs FLOADX
         sta <LPATH
         ldx <PTR             (いま開いたパス記述子)
         tst PD.SIZ,x
         lbne KLOADE
         ldd PD.SIZ+1,x       大きさ/256 → ブロック数
         addd #15             (端数の 1 ページ分も含めて切り上げ)
         tst PD.SIZ+3,x
         beq KLOAD0
         addd #1
KLOAD0   lsra
         rorb
         lsra
         rorb
         lsra
         rorb
         lsra
         rorb
         tsta
         lbne KLOADE
         tstb
         lbeq KLOADE
         cmpb #NSLOT
         lbhi KLOADE
         stb <LNB
         ldd PD.SIZ+2,x
         std <LSIZ            (64KB 未満)
         lda #2
         ldb <LNB
         lbsr ALLBLK
         lbcs KLOADC
         sta <LBK
         sta <LCUR
KLOAD1   lda <LCUR            4KB ずつ読む
         lbsr WMAP
         ldx #WINA
         ldy #4096
         lda <LPATH
         lbsr KREAD
         bcs KLOAD2
         inc <LCUR
         lda <LCUR
         suba <LBK
         cmpa <LNB
         blo KLOAD1
         bra KLOAD3
KLOAD2   cmpb #E$EOF
         lbne KLOADF
* 中のモジュールを順に調べる
KLOAD3   ldd #0
         std <LOFF
         std <LFIRST
KLOAD4   ldd <LOFF
         addd #14
         cmpd <LSIZ
         lbhs KLOAD9
         ldx #TMPMD           表と同じ形で番地を作り、窓を開く
         lda <LBK
         ldb <LNB
         std M.BK,x
         ldd <LOFF
         std M.OF,x
         lbsr MODWIN
         ldd ,y
         cmpd #$87CD
         bne KLOAD9
         ldb #9
         pshs b,y
         clra
KLOAD5   eora ,y+
         decb
         bne KLOAD5
         puls b,y
         inca
         lbne KLOADG
         ldd 2,y
         std TMPMD+M.SZ
         addd <LOFF
         cmpd <LSIZ
         lbhi KLOADG
         ldd TMPMD+M.SZ
         lbsr CRCMOD
         lbcs KLOADG
         ldd 4,y              同じ名前があれば古いほうを使い、数だけ増やさない
         pshs y
         leax d,y
         lbsr GETNAM
         puls y
         lda 6,y
         lbsr FMOD
         bcc KLOAD6           もうある
         ldx #MODS            空いた所に載せる
         ldb #NMOD
KLOAD7   tst M.BK,x
         beq KLOAD8
         leax 8,x
         decb
         bne KLOAD7
         ldb #E$MemFul
         lbra KLOADG1
KLOAD8   ldd TMPMD
         std ,x
         ldd TMPMD+2
         std 2,x
         ldd TMPMD+4
         std 4,x
         clr M.LC,x
KLOAD6   ldd <LFIRST
         bne KLOA6A
         stx <LFIRST
KLOA6A   ldd <LOFF
         addd TMPMD+M.SZ
         std <LOFF
         lbra KLOAD4
KLOAD9   lbsr WREST
         lda <LPATH
         lbsr KCLOSE
         lda <LBK             1 つも載らなければ場所を返す
         ldx #MODS
         ldb #NMOD
KLOA9A   cmpa M.BK,x
         beq KLOA9B
         leax 8,x
         decb
         bne KLOA9A
         ldb <LNB
         lbsr FREBLK
         ldx <LFIRST
         bne KLOA9C
         ldb #E$MNF
         coma
         rts
KLOA9B   ldx <LFIRST
KLOA9C   clrb
         rts
KLOADG   ldb #E$BMCRC
KLOADG1  pshs b
         lda <LBK             途中まで載せた分も消す
         lbsr CHKGRP
         puls b
KLOADF   pshs b
         lbsr WREST
         lda <LBK
         ldb <LNB
         lbsr FREBLK
         puls b
KLOADC   pshs b
         lda <LPATH
         lbsr KCLOSE
         puls b
         coma
         rts
KLOADE   ldb #E$MemFul
         bra KLOADC
* CRC の回路 (FD1C に 1 バイトずつ送り、FD1D～1F で読む) でモジュールを確かめる
CRCP     equ $FD1C
CRCMOD   pshs y               D=大きさ、TMPMD=場所
         tfr d,y
         lda #$FF
         sta CRCP+1
         sta CRCP+2
         sta CRCP+3
         ldd <LOFF
         pshs d
CRCMO1   ldx #TMPMD
         ldd ,s
         std M.OF,x
         pshs y
         lbsr MODWIN
         tfr y,x
         puls y
CRCMO2   lda ,x+
         sta CRCP
         leay -1,y
         beq CRCMO3
         cmpx #WINA+4096
         blo CRCMO2
         ldd ,s
         anda #$F0
         clrb
         addd #4096
         std ,s
         bra CRCMO1
CRCMO3   puls d
         ldd <LOFF
         ldx #TMPMD
         std M.OF,x
         lbsr MODWIN          窓を元の位置に
         lda CRCP+1
         cmpa #$80
         bne CRCMOE
         ldd CRCP+2
         cmpd #$0FE3
         bne CRCMOE
         clrb
         puls y,pc
CRCMOE   orcc #1
         puls y,pc
* F$CRC: X=番地 Y=数 U=3 バイトの置き場
FCRC     pshs u
         ldy R$U,u
         lda ,y
         sta CRCP+1
         ldd 1,y
         std CRCP+2
         ldx R$X,u
         ldy R$Y,u
         beq FCRC2
FCRC1    lda ,x+
         sta CRCP
         leay -1,y
         bne FCRC1
FCRC2    ldx R$U,u
         lda CRCP+1
         sta ,x
         ldd CRCP+2
         std 1,x
         clrb
         puls u,pc
* ============================================================
* プロセスを作る・終わる
* ============================================================
FFORK    pshs u
         ldd R$D,u
         ldx R$X,u
         ldy R$Y,u
         ldu R$U,u
         bsr KFORK
         puls u
         bcs FFORKX
         sta R$A,u
         ldx <PTHEND
         stx R$X,u
         clrb
FFORKX   rts
* X=名前 A=型 B=足すページ Y=引数の長さ U=引数 → A=子の ID
KFORK    std <FTYP
         sty <FPSZ
         stu <FPAR
         stx <FNAM
         ldx #PROCS           空いた記述子
         ldb #1
KFOR1    tst P$State,x
         beq KFOR2
         leax $100,x
         incb
         cmpb #NPROC
         bls KFOR1
         ldb #E$PrcFul
         coma
         rts
KFOR2    stx <FCHD
         clra
KFOR3    clr a,x              (0～95)
         inca
         cmpa #96
         blo KFOR3
         stb P$ID,x
         ldx <FNAM
         lbsr GETNAM          メモリにあるか、なければ読み込む
         lbcs KFORX
         lda ,x               (「/」が続くならパスなので、そのまま読み込みへ)
         cmpa #'/
         beq KFOR4
         ldx <FNAM
         lda ,x
         cmpa #'/
         beq KFOR4
         lbsr GETNAM
         stx <PTHEND
         lda <FTYP
         lbsr FMOD
         bcc KFOR5
KFOR4    ldx <FNAM
         lbsr KLOAD
         lbcs KFORX
KFOR5    stx <FMDE
         lbsr MODWIN          大きさと入口を読む
         ldd 6,y
         tfr a,b
         andb #$F0
         cmpb #Prgrm
         lbne KFORNE
         anda #15
         cmpa #Objct
         lbne KFORNE
         ldd 9,y
         std <FENT
         ldd 11,y
         std <FMEMS
         ldd 4,y              名前を写す
         leax d,y
         lbsr GETNAM
         lbsr WREST
         ldu <FCHD
         leay P$Name,u
         ldx #NAMB
         ldb #19
KFOR6    lda ,x+
         sta ,y+
         beq KFOR7
         decb
         bne KFOR6
         clr -1,y
KFOR7    ldx <FMDE
         lbsr MAPMOD
         lbcs KFORR
         sty P$PMod,u
         tfr y,d
         addd <FENT
         std <FENT
         ldd <FMEMS           要る大きさ = モジュール + 足すページ + 引数
         adda <FTYP+1
         bcs KFORM
         addd <FPSZ
         bcs KFORM
         lbsr SETMEM
         lbcs KFORR
         lda P$PagCnt,u
         clrb
         std <FTOP            メモリの上端
         subd <FPSZ
         std <FPAD            引数の番地
* 引数を写す (128 バイトずつ OS の置き場を通す)
         ldx <FPAR
         ldy <FPSZ
         ldd <FPAD
KFOR8    cmpy #0
         beq KFOR10
         pshs d,y
         ldb #128
         cmpy #128
         bhs KFOR9
         tfr y,d
KFOR9    stb <FCNT
         ldy #TMPB
KFOR9A   lda ,x+
         sta ,y+
         decb
         bne KFOR9A
         puls d,y
         pshs x
         lbsr PUTCHD
         puls x
         pshs d
         clra
         ldb <FCNT
         pshs d
         tfr y,d
         subd ,s++
         tfr d,y
         puls d
         addb <FCNT
         adca #0
         bra KFOR8
KFORNE   lbsr WREST
         ldb #E$NEMod
         bra KFORR
KFORM    ldb #E$MemFul
KFORR    pshs b
         ldu <FCHD
         lbsr RELMEM
         ldx <FMDE            読み込んだだけのものは捨てる
         lda M.BK,x
         beq KFORR1
         lbsr CHKGRP
KFORR1   puls b
KFORX    coma
         rts
* 最初のレジスタの並び
KFOR10   ldx #TMPB
         lda #$80
         sta R$CC,x
         ldd <FPSZ
         std R$D,x
         clr R$DP,x
         ldd <FPAD
         std R$X,x
         ldd <FTOP
         std R$Y,x
         ldd #0
         std R$U,x
         ldd <FENT
         std R$PC,x
         lda #12
         sta <FCNT
         ldd <FPAD
         subd #12
         pshs d
         lbsr PUTCHD
         ldx <FCHD
         leay $100,x          カーネル用のスタックに、帰り道を作る
         puls d
         std ,--y
         ldd #URET
         std ,--y
         leay -7,y
         lda #$FE
         sta ,y
         sty P$SP,x
         ldu <CURP            親から受け継ぐ
         lda P$ID,u
         sta P$PID,x
         lda P$Prior,u
         sta P$Prior,x
         sta P$Age,x
         ldd P$User,u
         std P$User,x
         ldd P$DIO,u
         std P$DIO,x
         ldd P$DIO+2,u
         std P$DIO+2,x
         ldd P$DIO+4,u
         std P$DIO+4,x
         ldd P$DIO+6,u
         std P$DIO+6,x
         clrb
KFOR11   leay P$Path,u        標準の 3 つのパス
         lda b,y
         leay P$Path,x
         sta b,y
         beq KFOR12
         pshs b,x
         tfr a,b
         lbsr PDPTR
         inc PD.CNT,x
         puls b,x
KFOR12   incb
         cmpb #3
         blo KFOR11
         lda #1
         sta P$State,x
         sta <RESF
         lda P$ID,x
         clrb
         rts
* TMPB の FCNT バイトを、子 (FCHD) の番地 D へ書く。D・Y は変えない
PUTCHD   pshs d,y
         lbsr CHWIN           X=窓の中の番地
         ldy #TMPB
         ldb <FCNT
PUTCH1   lda ,y+
         sta ,x+
         decb
         bne PUTCH1
         lbsr WREST
         puls d,y,pc
* プロセス FCHD の番地 D を窓で見る → X。4KB の境は 2 つ目の窓で続く
CHWIN    pshs d
         lsra
         lsra
         lsra
         lsra
         ldx <FCHD
         leax P$Map,x
         leax a,x
         ldb ,x
         stb MMR+WIN
         ldb 1,x
         stb MMR+WIN+1
         puls d
         anda #15
         addd #WINA
         tfr d,x
         rts
* プロセス U のメモリとモジュールを返す
RELMEM   ldd #0
         sta <RSLOT
RELME1   leay P$MLC,u         つないだモジュール
         lda <RSLOT
         ldb a,y
         beq RELME4
         stb <RCNT
         clr a,y
         leay P$Map,u
         ldb a,y
         stb <RBLK
         ldx #MODS            数を引く
RELME2   lda M.BK,x
         cmpa <RBLK
         bne RELME3
         lda M.NB,x           (窓は後でまとめて消す)
         sta <RNB
         lda <RCNT
         beq RELME3
         cmpa M.LC,x
         bls RELM2A
         suba M.LC,x
         sta <RCNT
         clr M.LC,x
         bra RELME3
RELM2A   nega
         adda M.LC,x
         sta M.LC,x
         clr <RCNT
RELME3   leax 8,x
         cmpx #MODS+NMOD*8
         blo RELME2
         leay P$Map,u
         lda <RSLOT
         leay a,y
         ldb <RNB
RELM3A   clr ,y+
         decb
         bne RELM3A
         lda <RBLK
         lbsr CHKGRP
RELME4   inc <RSLOT
         lda <RSLOT
         cmpa #NSLOT
         blo RELME1
         leay P$Map,u         残りはデータ
         ldb #NSLOT
RELME5   lda ,y
         beq RELME6
         clr ,y
         pshs b
         ldb #1
         lbsr FREBLK
         puls b
RELME6   leay 1,y
         decb
         bne RELME5
         clr P$PagCnt,u
         rts
FEXIT    ldb R$B,u
* B=終わりの値。戻らない
KEXIT    ldx <CURP
         stb P$Stat,x
         clr P$SigF,x
         clr P$Kill,x
         clra                 開いているパスを閉じる
KEXIT1   pshs a
         lbsr KCLOSE
         puls a
         inca
         cmpa #16
         blo KEXIT1
         ldu <CURP
         lbsr RELMEM
         ldu <CURP
         ldx #PROCS           子は親なしに
         ldb #NPROC
KEXIT2   lda P$PID,x
         cmpa P$ID,u
         bne KEXIT4
         clr P$PID,x
         lda P$State,x
         cmpa #4
         bne KEXIT4
         clr P$State,x
KEXIT4   leax $100,x
         decb
         bne KEXIT2
         lda <TLAST
         cmpa P$ID,u
         bne KEXIT5
         lda P$PID,u          端末の相手は親へ
         sta <TLAST
KEXIT5   lda P$PID,u
         beq KEXIT7
         ldb #4
         stb P$State,u
         lbsr GPROC
         bcs KEXIT7
         lda P$State,x        親が待っていれば起こす
         cmpa #3
         bne KEXIT6
         lda #1
         sta P$State,x
KEXIT6   lbra PICK
KEXIT7   clr P$State,u
         lbra PICK
FWAIT    pshs u
         bsr KWAIT
         puls u
         bcs FWAITX
         std R$D,u
FWAITX   rts
* → A=子 B=終わりの値。シグナルなら A=0 B=シグナル
KWAIT    ldu <CURP
         ldx #PROCS
         ldb #NPROC
         clr ,-s
KWAIT1   tst P$State,x
         beq KWAIT2
         lda P$PID,x
         cmpa P$ID,u
         bne KWAIT2
         inc ,s
         lda P$State,x
         cmpa #4
         beq KWAIT5
KWAIT2   leax $100,x
         decb
         bne KWAIT1
         lda ,s+
         bne KWAIT3
         ldb #E$NoChld
         coma
         rts
KWAIT3   lda P$SigF,u
         ora P$Kill,u
         bne KWAIT4
         lda #3
         sta P$State,u
         lbsr YIELD
         bra KWAIT
KWAIT4   clra
         ldb P$Signal,u
         andcc #$FE
         rts
KWAIT5   leas 1,s
         clr P$State,x
         lda P$ID,x
         ldb P$Stat,x
         andcc #$FE
         rts
* F$Chain: いまのプロセスのまま別のプログラムに替わる
FCHAIN   pshs u
         ldd R$D,u
         ldx R$X,u
         ldy R$Y,u
         ldu R$U,u
         lbsr KFORK           子として作り、自分はメモリとパスを返して終わりを待つ
         puls u               (番号は変わらないので、親からは同じプロセスに見える)
         bcs FCHAIX
         sta <TMPX
         pshs a
         clra
FCHAI1   pshs a
         lbsr KCLOSE
         puls a
         inca
         cmpa #16
         blo FCHAI1
         ldu <CURP
         lbsr RELMEM
FCHAI2   lbsr KWAIT
         bcs FCHAI3
         tsta
         bne FCHAI3
         lda ,s               シグナルは子へ渡す
         ldx <CURP
         clr P$SigF,x
         clr P$Kill,x
         lbsr SIGNAL
         bra FCHAI2
FCHAI3   lbra KEXIT
FCHAIX   rts
FICPT    ldx <CURP            F$Icpt: X=受ける所 U=データ
         ldd R$X,u
         std P$SigVec,x
         ldd R$U,u
         std P$SigDat,x
         clrb
         rts
FSEND    lda R$A,u
         ldb R$B,u
         tsta
         bne FSEND1
         lda #1               0 なら全員へ (自分と 1 番のほか)
FSEND2   inca
         cmpa #NPROC
         bhi FSENDX
         ldx <CURP
         cmpa P$ID,x
         beq FSEND2
         pshs a,b
         lbsr SIGNAL
         puls a,b
         bra FSEND2
FSENDX   clrb
         rts
FSEND1   lbra SIGNAL
FSLEEP   ldx R$X,u            F$Sleep: X=1/60 秒の数 (0 はずっと、1 は譲るだけ)
         cmpx #1
         bne FSLEE1
         lbsr YIELD
         bra FSLEE2
FSLEE1   pshs u
         lbsr SLEEPX
         puls u
         ldy <CURP
         ldd P$Slp,y
         std R$X,u
         clrb
         rts
FSLEE2   ldd #0
         std R$X,u
         clrb
         rts
FID      ldx <CURP
         lda P$ID,x
         sta R$A,u
         ldd P$User,x
         std R$Y,u
         clrb
         rts
FSUSER   ldx <CURP
         ldd R$Y,u
         std P$User,x
         clrb
         rts
FSPRI    lda R$A,u
         lbsr GPROC
         bcs FSPRIX
         lda R$B,u
         sta P$Prior,x
         clrb
FSPRIX   rts
* F$PErr: エラー番号を標準エラーへ
FPERR    ldx #ERRTXT
         ldy #TMPB
FPERR1   lda ,x+
         sta ,y+
         bne FPERR1
         leay -1,y
         ldb R$B,u
         lda #'0-1
FPERR2   inca
         subb #100
         bhs FPERR2
         addb #100
         sta ,y+
         lda #'0-1
FPERR3   inca
         subb #10
         bhs FPERR3
         addb #10
         sta ,y+
         addb #'0
         lda #13
         stb ,y+
         sta ,y
         ldx #TMPB
         ldy #40
         lda #2
         lbra KWRITL
ERRTXT   fcc "ERROR #"
         fcb 0
* F$PrsNam: X=文字列 → X=名前 Y=次 B=長さ
FPRSN    ldx R$X,u
         lda ,x
         cmpa #'/
         bne FPRSN1
         leax 1,x
FPRSN1   stx R$X,u
         clrb
FPRSN2   lda ,x+
         bmi FPRSN4
         lbsr ISNAM
         bcs FPRSN3
         incb
         bra FPRSN2
FPRSN4   incb                 最後の文字に印
         bra FPRSN5
FPRSN3   leax -1,x
FPRSN5   stb R$B,u
         stx R$Y,u
         tstb
         beq FPRSNE
         clrb
         rts
FPRSNE   ldb #E$BPNam
         coma
         rts
* F$CmpNam: X=文字列 B=長さ Y=名前 (最後に印)
FCMPN    ldx R$X,u
         ldy R$Y,u
         ldb R$B,u
FCMPN1   lda ,x+
         anda #127
         lbsr ISNAM
         pshs a
         lda ,y+
         pshs cc
         anda #127
         lbsr ISNAM
         puls cc
         bmi FCMPN2
         cmpa ,s+
         bne FCMPNE
         decb
         bne FCMPN1
FCMPNE   ldb #E$BPNam         (違う)
         coma
         rts
FCMPN2   cmpa ,s+
         bne FCMPNE
         decb
         bne FCMPNE
         clrb
         rts
* ビットの表: X=表 D=始まり Y=数 (U=終わり)
BITPOS   pshs d               D → X=バイト A=ビット
         lsra
         rorb
         lsra
         rorb
         lsra
         rorb
         leax d,x
         ldb 1,s
         andb #7
         lda #$80
BITPO1   decb
         bmi BITPO2
         lsra
         bra BITPO1
BITPO2   leas 2,s
         rts
FALLB    ldx R$X,u
         ldd R$D,u
         bsr BITPOS
         ldy R$Y,u
         beq FALLB9
FALLB1   pshs a
         ora ,x
         sta ,x
         puls a
         lsra
         bne FALLB2
         lda #$80
         leax 1,x
FALLB2   leay -1,y
         bne FALLB1
FALLB9   clrb
         rts
FDELB    ldx R$X,u
         ldd R$D,u
         bsr BITPOS
         ldy R$Y,u
         beq FALLB9
FDELB1   pshs a
         coma
         anda ,x
         sta ,x
         puls a
         lsra
         bne FDELB2
         lda #$80
         leax 1,x
FDELB2   leay -1,y
         bne FDELB1
         clrb
         rts
FSCHB    ldd R$D,u            空きが Y 個続く所をさがす
         std <SBEG
         ldd #0
         std <SBST
         std <SBLN
         std <SRUN
         ldd R$D,u
FSCHB1   cmpd R$U,u
         bhs FSCHB8
         pshs d
         ldx R$X,u
         bsr BITPOS
         anda ,x
         bne FSCHB3
         ldd <SRUN
         addd #1
         std <SRUN
         cmpd <SBLN
         bls FSCHB2
         std <SBLN
         ldd <SBEG
         std <SBST
         ldd <SRUN
         cmpd R$Y,u
         bhs FSCHB7
FSCHB2   puls d
         addd #1
         bra FSCHB1
FSCHB3   ldd #0
         std <SRUN
         puls d
         addd #1
         std <SBEG
         bra FSCHB1
FSCHB7   puls d
         bsr FSCHB9
         clrb
         rts
FSCHB8   bsr FSCHB9
         clrb
         coma
         rts
FSCHB9   ldd <SBST
         std R$D,u
         ldd <SBLN
         std R$Y,u
         rts
FTIME    ldx R$X,u
         ldy #RTC
         ldb #6
FTIME1   lda ,y+
         sta ,x+
         decb
         bne FTIME1
FTIME2   clrb                 (時計はパソコンのものなので、合わせる命令は何もしない)
         rts
FSTIME   equ FTIME2
* F$GPrDsc: A=ID X=置き場 → 記述子の最初の 96 バイト
FGPRD    lda R$A,u
         lbsr GPROC
         bcs FGPRDX
         ldy R$X,u
         ldb #96
FGPRD1   lda ,x+
         sta ,y+
         decb
         bne FGPRD1
         clrb
FGPRDX   rts
* F$GBlkMp: X=置き場 → D=ブロックの大きさ Y=数
FGBLK    ldy R$X,u
         ldx #BMAP
         ldb #128
FGBLK1   lda ,x+
         sta ,y+
         decb
         bne FGBLK1
         ldd #4096
         std R$D,u
         ldd #128
         std R$Y,u
         clrb
         rts
* F$GModDr: X=置き場 → 表 (8 バイトずつ) Y=終わり
FGMOD    ldy R$X,u
         ldx #MODS
FGMOD1   ldd ,x++
         std ,y++
         cmpx #MODS+NMOD*8
         blo FGMOD1
         sty R$Y,u
         clrb
         rts
* F$CpyMem: D=最初のブロック X=その中の位置 Y=数 U=置き場 (この OS だけの使い方)
FCPYM    ldd R$X,u
         lsra
         lsra
         lsra
         lsra
         adda R$B,u
         lbsr WMAP
         ldd R$X,u
         anda #15
         addd #WINA
         tfr d,x
         ldd R$Y,u
         cmpd #128
         bhi FCPYME
         stb <FCNT
         ldy #TMPB
FCPYM1   lda ,x+
         sta ,y+
         decb
         bne FCPYM1
         lbsr WREST
         ldx #TMPB
         ldy R$U,u
         ldb <FCNT
FCPYM2   lda ,x+
         sta ,y+
         decb
         bne FCPYM2
         clrb
         rts
FCPYME   lbsr WREST
         ldb #E$IBA
         coma
         rts
         use io.asm
