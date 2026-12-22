* ============================================================
* 入出力: パス、端末 (SCF)、パイプ、ディスク (RBF)
* ============================================================
DEVH0    equ 6
* 装置の表: 種類、名前
DEVTAB   fcb MSCF
         fcs "term"
         fcb MSCF
         fcs "p"
         fcb MNIL
         fcs "nil"
         fcb MPIP
         fcs "pipe"
         fcb MRBF
         fcs "d0"
         fcb MRBF
         fcs "d1"
         fcb MRBF
         fcs "h0"
         fcb MRBF
         fcs "dd"
         fcb $FF
* B=システムのパス番号 (1～) → X=記述子
PDPTR    pshs d
         decb
         lda #PDSIZ
         mul
         ldx #PATHS
         leax d,x
         puls d,pc
* A=プロセスのパス番号 → X=<PTR=記述子
GETPD    cmpa #16
         bhs GETPDE
         ldx <CURP
         leax P$Path,x
         ldb a,x
         beq GETPDE
         bsr PDPTR
         stx <PTR
         clrb
         rts
GETPDE   ldb #E$BPNum
         coma
         rts
* 空いた記述子とパス番号を取る → A=番号 X=<PTR
NEWPD    ldx <CURP
         leax P$Path,x
         clra
NEWPD1   tst a,x
         beq NEWPD2
         inca
         cmpa #16
         blo NEWPD1
NEWPDE   ldb #E$PthFul
         coma
         rts
NEWPD2   leay a,x
         ldx #PATHS
         ldb #1
NEWPD3   tst PD.CNT,x
         beq NEWPD4
         leax PDSIZ,x
         incb
         cmpb #NPATH
         bls NEWPD3
         bra NEWPDE
NEWPD4   stb ,y
         pshs a,x
         ldb #PDSIZ
NEWPD5   clr ,x+
         decb
         bne NEWPD5
         puls a,x
         inc PD.CNT,x
         stx <PTR
         sta <NEWNO
         clrb
         rts
* 作りかけの記述子を返す
DROPPD   pshs b,x
         ldx <CURP
         leax P$Path,x
         lda <NEWNO
         clr a,x
         ldx <PTR
         clr PD.CNT,x
         puls b,x
         coma
         rts
* パスの先頭を見て装置を決める。X=パス A=モード → <SDRV 装置、B=種類、<WFD 始めの FD、X は残り
GETDEV   sta <PMODE
         lda ,x
         anda #127
         cmpa #'/
         beq GETDE1
         ldy <CURP            今のディレクトリから
         leay P$DIO,y
         ldb <PMODE
         bitb #EXEC.
         beq GETDE0
         leay 4,y
GETDE0   lda ,y
         sta <SDRV
         lda 1,y
         sta <WFD
         ldd 2,y
         std <WFD+1
         ldb #MRBF
         clra
         rts
GETDE1   lbsr GETNAM
         bcs GETDEX
         stx <PTHEND
         ldy #DEVTAB
         clr <SDRV
GETDE2   lda ,y+
         bmi GETDE4
         sta <PMGR
         tfr y,x
         lbsr CMPNAM
         beq GETDE5
GETDE3   tst ,y+
         bpl GETDE3
         inc <SDRV
         bra GETDE2
GETDE4   ldb #E$MNF
         coma
GETDEX   rts
GETDE5   lda <SDRV
         cmpa #7              /dd は /h0
         bne GETDE6
         dec <SDRV
GETDE6   ldx <PTHEND
         ldb <PMGR
         cmpb #MRBF
         bne GETDE7
         pshs x,b             根のディレクトリ
         ldd #0
         sta <SLSN
         std <SLSN+1
         lbsr FLUSH
         lbsr RDSEC
         bcs GETDE8
         lda 8,x
         sta <WFD
         ldd 9,x
         std <WFD+1
         puls x,b
GETDE7   clra
         rts
GETDE8   leas 3,s
         rts
* ----- I$Open I$Create -----
IOPEN    ldx R$X,u
         lda R$A,u
         pshs u
         bsr KOPEN
IOPEN1   puls u
         bcs IOPENX
         sta R$A,u
         ldx <PTHEND
         stx R$X,u
IOPENX   rts
KOPEN    pshs a,x
         lbsr FLUSH
         lbsr NEWPD
         puls a,x
         bcs IOPENX
         ldy <PTR
         sta PD.MOD,y
         lbsr GETDEV
         bcs KOPENE
         ldy <PTR
         lda <SDRV
         sta PD.DEV,y
         stb PD.MGR,y
         cmpb #MRBF
         beq KOPEN2
         cmpb #MPIP
         bne KOPEN9
         lbsr PIPNEW
         bcs KOPENE
         bra KOPEN9
KOPEN2   lbsr RWALK
         bcs KOPENE
         lbsr RSETUP
         bcs KOPENE
KOPEN9   lda <NEWNO
         clrb
         rts
KOPENE   lbra DROPPD
ICREAT   ldx R$X,u            A=モード B=属性
         ldd R$D,u
         pshs u
         bsr KCREAT
         bra IOPEN1
KCREAT   stb <CATT
         pshs a,x
         lbsr FLUSH
         lbsr NEWPD
         puls a,x
         bcs IOPENX
         ora #WRITE.
         ldy <PTR
         sta PD.MOD,y
         lbsr GETDEV
         bcs KOPENE
         ldy <PTR
         lda <SDRV
         sta PD.DEV,y
         stb PD.MGR,y
         cmpb #MRBF
         bne KCREA2
         lbsr RCREAT
         bcs KOPENE
         bra KOPEN9
KCREA2   cmpb #MPIP
         bne KOPEN9
         lbsr PIPNEW
         bcs KOPENE
         bra KOPEN9
IDUP     lda R$A,u
         pshs u
         lbsr GETPD
         bcs IDUPX
         pshs x
         ldx <CURP
         leax P$Path,x
         lda R$A,u
         ldb a,x
         clra
IDUP1    tst a,x
         beq IDUP2
         inca
         cmpa #16
         blo IDUP1
         puls x
         ldb #E$PthFul
         coma
IDUPX    puls u,pc
IDUP2    stb a,x
         puls x
         inc PD.CNT,x
         puls u
         sta R$A,u
         clrb
         rts
ICLOSE   lda R$A,u
KCLOSE   lbsr GETPD
         bcs KCLOSX
         ldy <CURP
         leay P$Path,y
         clr a,y
         dec PD.CNT,x
         lda PD.MGR,x
         cmpa #MPIP
         bne KCLOS9
         lbra PIPCLO
KCLOS9   clrb
KCLOSX   rts
* ----- 読み書き -----
IREAD    ldd R$Y,u
         beq IOZERO
         lda R$A,u
         ldx R$X,u
         ldy R$Y,u
         pshs u
         bsr KREAD
IREAD1   puls u
         bcs IOX
         sty R$Y,u
         clrb
IOX      rts
IOZERO   clrb
         rts
IREADL   ldd R$Y,u
         beq IOZERO
         lda R$A,u
         ldx R$X,u
         ldy R$Y,u
         pshs u
         bsr KREADL
         bra IREAD1
IWRITE   ldd R$Y,u
         beq IOZERO
         lda R$A,u
         ldx R$X,u
         ldy R$Y,u
         pshs u
         bsr KWRITE
         bra IREAD1
IWRITL   ldd R$Y,u
         beq IOZERO
         lda R$A,u
         ldx R$X,u
         ldy R$Y,u
         pshs u
         bsr KWRITL
         bra IREAD1
KREAD    clrb
         bra KIO
KREADL   ldb #1
KIO      stb <LINEF           (1 なら行ごと)
         ldb #READ.
         bra KIO1
KWRITE   clrb
         bra KIOW
KWRITL   ldb #1
KIOW     stb <LINEF
         ldb #WRITE.
KIO1     stb <IODIR
         stx <UBUF
         sty <UCNTR
         clr <UDONE
         clr <UDONE+1
         lbra KIO2
IOTAB    fdb SCFRD,SCFWR,NILRD,NILWR,PIPRD,PIPWR,RBFRD,RBFWR
KIO9     ldy <UDONE
         clrb
         rts
* ----- /nil -----
NILRD    ldb #E$EOF
         coma
         rts
NILWR    ldd <UCNTR
         std <UDONE
         clrb
         rts
* ----- 端末 -----
SCFWR    ldx <PTR
         lda PD.DEV,x
         ldy #CONS
         tsta
         beq SCFWR0
         ldy #PRNT
SCFWR0   ldx <CURP            いま使っている人
         lda P$ID,x
         sta <TLAST
         ldx <UBUF
SCFWR1   lda ,x+
         tst <LINEF
         beq SCFWR2
         cmpa #13
         beq SCFWR5
SCFWR2   sta ,y
SCFWR3   ldd <UDONE
         addd #1
         std <UDONE
         cmpd <UCNTR
         blo SCFWR1
         clrb
         rts
SCFWR5   sta ,y               行の終わり: CR LF
         ldd <UDONE
         addd #1
         std <UDONE
         tst TOPT+5
         beq SCFWR6
         lda #10
         sta ,y
SCFWR6   cmpy #CONS
         bne SCFWR9
         tst TOPT+7           画面 1 枚ごとに止まる
         beq SCFWR9
         inc <PAGN
         lda <PAGN
         inca
         cmpa TOPT+8
         blo SCFWR9
         clr <PAGN
         lbsr GETKEY
         bcs SCFWRX
SCFWR9   clrb
SCFWRX   rts
* 1 文字待つ → A。シグナルが来たらエラー
GETKEY   ldb <KOUT
         cmpb <KIN
         beq GETKE1
         ldx #KBUF
         abx
         lda ,x
         incb
         andb #127
         stb <KOUT
         tst <KFULL
         beq GETKE0
         clr <KFULL
         ldb #3
         stb IRQS
GETKE0   clrb
         rts
GETKE1   ldx <CURP
         lda P$ID,x
         sta <TLAST
         stx <TWAIT
         ldd <UDONE           (待つ間にほかの人も入出力するので、値を取っておく)
         pshs d
         ldd <UCNTR
         pshs d
         ldd <UBUF
         pshs d
         ldd <PTR
         pshs d
         ldd <LINEF
         pshs d
         ldx #30              (念のため 0.5 秒ごとに見直す)
         lbsr SLEEPX
         puls d
         std <LINEF
         puls d
         std <PTR
         puls d
         std <UBUF
         puls d
         std <UCNTR
         puls d
         std <UDONE
         ldx <CURP
         cmpx <TWAIT
         bne GETKE2
         clr <TWAIT
         clr <TWAIT+1
GETKE2   lda P$SigF,x
         ora P$Kill,x
         lbeq GETKEY
         ldb P$Signal,x
         coma
         rts
SCFRD    ldx <PTR
         lda PD.DEV,x
         lbne NILRD           (プリンタは読めない)
         clr <PAGN
         tst <LINEF
         lbne SCFRL
SCFRD1   bsr GETKEY           1 文字ずつそのまま
         bcs SCFRDX
         ldx <UBUF
         ldy <UDONE
         bne SCFRD2
         cmpa TOPT+12
         bne SCFRD2
         tst TOPT+12
         beq SCFRD2
         ldb #E$EOF
         coma
SCFRDX   rts
SCFRD2   exg d,y
         leax d,x
         exg d,y
         sta ,x
         leay 1,y
         sty <UDONE
         lbsr ECHO
         ldd <UDONE
         cmpd <UCNTR
         bhs SCFRD3
         ldx <UBUF
         ldd <UDONE
         leax d,x
         lda -1,x
         cmpa #13
         bne SCFRD1
SCFRD3   clrb
         rts
ECHO     tst TOPT+4
         beq ECHOX
         cmpa #13
         beq ECHOCR
         cmpa #32
         blo ECHOX
         sta CONS
ECHOX    rts
ECHOCR   sta CONS
         lda #10
         sta CONS
         lda #13
         rts
* 1 行。BS・Ctrl+X で直せる。Ctrl+A で前の行を出す
SCFRL    lbsr GETKEY
         bcs SCFRDX
         ldy <UDONE
         cmpa #13
         beq SCFRL5
         cmpa #27
         beq SCFRL6
         cmpa #8
         beq SCFRL2
         cmpa #127
         beq SCFRL2
         cmpa #24
         beq SCFRL3
         cmpa #1
         beq SCFRL4
         cmpa #32
         bhs SCFRL1
         cmpa #9
         lbne SCFRL
SCFRL1   leay 1,y             最後の 1 つは CR のために空けておく
         cmpy <UCNTR
         bhs SCFRLB
         ldx <UBUF
         exg d,y
         leax d,x
         std <UDONE
         exg d,y
         sta -1,x
         lbsr ECHO
         bra SCFRL
SCFRLB   lda #7
         sta CONS
         bra SCFRL
SCFRL2   bsr RUB
         bra SCFRL
SCFRL3   bsr RUB
         ldd <UDONE
         bne SCFRL3
         bra SCFRL
SCFRL4   ldx <UBUF            置き場に残っている前の行を続ける
         ldd <UDONE
         leax d,x
         lda ,x
         cmpa #32
         blo SCFRL
         ldy <UDONE
         leay 1,y
         cmpy <UCNTR
         bhs SCFRL
         sty <UDONE
         lbsr ECHO
         bra SCFRL4
SCFRL5   ldx <UBUF
         ldd <UDONE
         leax d,x
         lda #13
         sta ,x
         ldd <UDONE
         addd #1
         std <UDONE
         lda #13
         lbsr ECHO
         clrb
         rts
SCFRL6   ldd <UDONE           行の始めの ESC はファイルの終わり
         lbne SCFRL
         ldb #E$EOF
         coma
         rts
RUB      ldd <UDONE
         beq RUBX
         subd #1
         std <UDONE
         tst TOPT+4
         beq RUBX
         lda #8
         sta CONS
         lda #32
         sta CONS
         lda #8
         sta CONS
RUBX     rts
* ----- パイプ ----- 置き場: 使用中 1、頭 1、数 1、待つ人 2、中身
PIP.U    equ 0
PIP.H    equ 1
PIP.N    equ 2
PIP.W    equ 3
PIP.B    equ 5
PIPNEW   ldy #PIPES
         ldb #NPIPE
PIPNE1   tst PIP.U,y
         beq PIPNE2
         leay PIPSZ+5,y
         decb
         bne PIPNE1
         ldb #E$MemFul
         coma
         rts
PIPNE2   ldd #0
         std PIP.H,y
         std PIP.W,y
         inc PIP.U,y
         ldx <PTR
         sty PD.PIP,x
         rts
PIPCLO   ldy PD.PIP,x
         tst PD.CNT,x
         bne PIPWAK
         clr PIP.U,y
         clrb
         rts
PIPWAK   ldx PIP.W,y          待っている人を起こす
         beq PIPWA1
         ldd #0
         std PIP.W,y
         lbsr WAKE
PIPWA1   clrb
         rts
PIPSLP   bsr PIPWAK           相手を起こして、自分は待つ
         ldx <CURP
         stx PIP.W,y
         ldx <PTR
         ldd <UCNTR
         pshs d,x,y
         ldx <UBUF
         ldd <UDONE
         pshs d,x
         ldd <LINEF
         pshs d
         ldx #30              (念のため 0.5 秒ごとに見直す)
         lbsr SLEEPX
         puls d
         std <LINEF
         puls d,x
         std <UDONE
         stx <UBUF
         puls d,x,y
         std <UCNTR
         stx <PTR
         ldx <CURP
         lda P$SigF,x
         ora P$Kill,x
         beq PIPSL1
         ldb P$Signal,x
         coma
PIPSL1   rts
PIPRD    ldx <PTR
         ldy PD.PIP,x
PIPRD1   tst PIP.N,y
         bne PIPRD2
         lda PD.CNT,x         書く人がいなくなるまで待つ
         cmpa #1
         beq PIPRDE
         lbsr PIPSLP
         bcs PIPSL1
         bra PIPRD
PIPRDE   ldd <UDONE           少しでも読めていれば、それを渡す
         bne PIPRD8
         ldb #E$EOF
         coma
         rts
PIPRD2   ldb PIP.H,y
         leax PIP.B,y
         abx
         lda ,x
         incb
         andb #PIPSZ-1
         stb PIP.H,y
         dec PIP.N,y
         ldx <UBUF
         sta ,x+
         stx <UBUF
         ldx <UDONE
         leax 1,x
         stx <UDONE
         cmpx <UCNTR
         bhs PIPRD8
         ldx <PTR
         tst <LINEF
         beq PIPRD1
         cmpa #13
         beq PIPRD8
         tst PIP.N,y
         bne PIPRD1
         lda PD.CNT,x         行の途中で空になったら、続きを待つ
         cmpa #1
         beq PIPRD8
         lbsr PIPSLP
         bcc PIPRD
         rts
PIPRD8   lbra PIPWAK
PIPWR    ldx <PTR
         ldy PD.PIP,x
PIPWR1   ldb PIP.N,y
         cmpb #PIPSZ
         blo PIPWR2
         lda PD.CNT,x
         cmpa #1
         beq PIPWRE
         lbsr PIPSLP
         bcc PIPWR
         rts
PIPWRE   ldb #E$Write
         coma
         rts
PIPWR2   addb PIP.H,y
         andb #PIPSZ-1
         leax PIP.B,y
         abx
         ldd <UBUF
         addd #1
         std <UBUF
         pshs x
         ldx <UBUF
         lda -1,x
         puls x
         sta ,x
         inc PIP.N,y
         ldx <UDONE
         leax 1,x
         stx <UDONE
         cmpx <UCNTR
         bhs PIPWR8
         ldx <PTR
         tst <LINEF
         beq PIPWR1
         cmpa #13
         bne PIPWR1
PIPWR8   lbra PIPWAK
* ============================================================
* ディスク (RBF)。形は OS-9 の標準のもの。クラスタは 1 セクタ、番号は 16 ビットまで
* ============================================================
* セクタの置き場 (NBUF 個)。見出し: 装置+1、番号 3、使った順 1
FLUSH    pshs b,x
         ldx #BTAG
         ldb #NBUF*5
FLUSH1   clr ,x+
         decb
         bne FLUSH1
         puls b,x,pc
* <SDRV <SLSN のセクタ → X=置き場
RDSEC    pshs y
         lda DKCHG            ページ側がディスクを書き換えたら、覚えている分を捨てる
         beq RDSEC0
         lbsr FLUSH
RDSEC0   equ *
         ldy #BTAG
         ldx #SBUF
         ldb #NBUF
         stb <BN
RDSEC1   lda <SDRV
         inca
         cmpa ,y
         bne RDSEC2
         ldd <SLSN
         cmpd 1,y
         bne RDSEC2
         lda <SLSN+2
         cmpa 3,y
         beq RDSECH
RDSEC2   leay 5,y
         leax 256,x
         dec <BN
         bne RDSEC1
         ldy #BTAG            いちばん古いものに読み込む
         ldx #SBUF
         ldb #NBUF
         stb <BN
         clr <BAGE
RDSEC3   lda <BCLK
         suba 4,y
         tst ,y
         bne RDSEC4
         lda #255
RDSEC4   cmpa <BAGE
         blo RDSEC5
         sta <BAGE
         sty <BOLD
         stx <BOLDX
RDSEC5   leay 5,y
         leax 256,x
         dec <BN
         bne RDSEC3
         ldy <BOLD
         ldx <BOLDX
         clr ,y
         bsr SETDK
         lda #1
         sta DKCMD
         lda DKCMD
         bne RDSECE
         pshs x
         ldb #128
RDSEC6   lda DKDAT
         sta ,x+
         lda DKDAT
         sta ,x+
         decb
         bne RDSEC6
         puls x
         lda <SDRV
         inca
         sta ,y
         ldd <SLSN
         std 1,y
         lda <SLSN+2
         sta 3,y
RDSECH   inc <BCLK
         lda <BCLK
         sta 4,y
         stx <BCUR
         clrb
         puls y,pc
RDSECE   ldb #E$NotRdy
         coma
         puls y,pc
SETDK    lda <SDRV
         suba #4
         sta DKDRV
         lda <SLSN
         sta DKLSN
         ldd <SLSN+1
         std DKLSN+1
         rts
* <SDRV <SLSN へ X の置き場を書く (X は RDSEC で得たもの)
WRSEC    pshs x
         bsr SETDK
         lda #2
         sta DKCMD
         ldb #128
WRSEC1   lda ,x+
         sta DKDAT
         lda ,x+
         sta DKDAT
         decb
         bne WRSEC1
         ldb DKCMD
         clra
         tstb
         beq WRSECX
         ldb #E$NotRdy
         coma
WRSECX   puls x,pc
* <MFD のファイルの <LSEC 番目のセクタ → <SLSN。まだなければキャリー
MAPL     lda <MFD
         sta <SLSN
         ldd <MFD+1
         std <SLSN+1
         lbsr RDSEC
         bcs MAPLX
         ldd <LSEC
         std <LTMP
         leax $10,x
         ldb #48
         stb <MCNT
MAPL1    ldd 3,x
         beq MAPLN
         cmpd <LTMP
         bhi MAPL2
         ldd <LTMP
         subd 3,x
         std <LTMP
         leax 5,x
         dec <MCNT
         bne MAPL1
MAPLN    ldb #E$Read
         coma
MAPLX    rts
MAPL2    ldd 1,x
         addd <LTMP
         std <SLSN+1
         lda ,x
         adca #0
         sta <SLSN
         clrb
         rts
* ----- 空きの表 -----
* D=セクタ番号 → 表のセクタを読み、X=バイト A=ビット
MBIT     pshs d
         lsra
         lsra
         lsra
         inca
         clr <SLSN
         clr <SLSN+1
         sta <SLSN+2
         lbsr RDSEC
         puls d
         bcs MBITX
         pshs b
         lsra
         rorb
         lsra
         rorb
         lsra
         rorb
         abx
         puls b
         andb #7
         lda #$80
MBIT1    decb
         bmi MBIT2
         lsra
         bra MBIT1
MBIT2    andcc #$FE
MBITX    rts
* 1 セクタ取る。<HINT から先に見る → D=番号
ALLSEC   ldd #0
         sta <SLSN
         std <SLSN+1
         lbsr RDSEC
         bcs ALLSEX
         ldd 1,x              全部の数
         std <DTOT
         ldd <HINT
         cmpd <DTOT
         bhs ALLSE1
         bsr MBIT
         bcs ALLSEX
         bita ,x
         bne ALLSE1
         ldy <HINT
         bra ALLSE5
ALLSE1   ldy #0               表を頭から
ALLSE2   cmpy <DTOT
         bhs ALLSEF
         tfr y,d
         bsr MBIT
         bcs ALLSEX
ALLSE3   lda ,x+
         cmpa #255
         bne ALLSE4
         leay 8,y
         tfr y,d
         bitb #255
         bne ALLSE3
         bita #7
         bne ALLSE3
         bra ALLSE2
ALLSE4   leax -1,x
         ldb #$80
ALLS4A   bitb ,x
         beq ALLS4B
         leay 1,y
         lsrb
         bra ALLS4A
ALLS4B   cmpy <DTOT
         bhs ALLSEF
         tfr b,a
ALLSE5   ora ,x
         sta ,x
         ldx <BCUR
         lbsr WRSEC
         bcs ALLSEX
         tfr y,d
         andcc #$FE
         rts
ALLSEF   ldb #E$Full
         coma
ALLSEX   rts
* D=セクタを返す
FRESEC   lbsr MBIT
         bcs ALLSEX
         coma
         anda ,x
         sta ,x
         ldx <BCUR
         lbra WRSEC
* <MFD のファイルを 1 セクタのばす → <SLSN=新しいセクタ
EXTEND   lbsr RDFD
         bcs ALLSEX
         leay $10,x
         ldb #48
         ldu #0
EXTEN1   ldd 3,y
         beq EXTEN2
         tfr y,u
         leay 5,y
         inc <ECNT
         lda <ECNT
         cmpa #48
         blo EXTEN1
         ldb #E$SLF
         coma
         rts
EXTEN2   cmpu #0              最後のかたまりのすぐ後ろを狙う
         beq EXTEN3
         ldd 1,u
         addd 3,u
         bra EXTEN4
EXTEN3   ldd <MFD+1
         addd #1
EXTEN4   std <HINT
         tfr y,d
         subd <BCUR
         pshs d               (置き場の中の位置で覚える)
         cmpu #0
         beq EXTEN5
         tfr u,d
         subd <BCUR
         tfr d,u
EXTEN5   pshs u
         lbsr ALLSEC
         bcs EXTENE
         std <NEWS
         bsr RDFD
         bcs EXTENE
         puls d
         tstb
         beq EXTEN6
         ldy <NEWS
         cmpy <HINT
         bne EXTEN6
         abx                  続いていれば数を増やす
         ldd 3,x
         addd #1
         std 3,x
         leas 2,s
         bra EXTEN7
EXTEN6   puls d
         abx
         clr ,x
         ldd <NEWS
         std 1,x
         ldd #1
         std 3,x
EXTEN7   ldx <BCUR
         lbsr WRSEC
         clr <SLSN
         ldd <NEWS
         std <SLSN+1
         clrb
         rts
EXTENE   leas 4,s
         coma
         rts
RDFD     clr <ECNT
         lda <MFD
         sta <SLSN
         ldd <MFD+1
         std <SLSN+1
         lbra RDSEC
* ----- ディレクトリ -----
* <WFD のディレクトリから NAMB をさがす。見つかれば <WFD に、親を <WDFD に、位置を <WDPO に
* なければキャリー。<WFRE に空いた位置 (なければ終わり)
DFIND    lda <WFD
         sta <MFD
         sta <WDFD
         ldd <WFD+1
         std <MFD+1
         std <WDFD+1
         bsr RDFD
         bcs DFINDX
         tst ,x               ディレクトリか
         bpl DFINDN
         ldd 11,x
         std <DSIZ
         std <WFRE
         ldy #0
DFIND1   cmpy <DSIZ
         bhs DFINDE
         tfr y,d
         tfr a,b
         clra
         std <LSEC
         lbsr MAPL
         bcs DFINDX
         lbsr RDSEC
         bcs DFINDX
DFIND2   tst ,x
         bne DFIND3
         ldd <WFRE            最初の空きを覚える
         cmpd <DSIZ
         bne DFIND4
         sty <WFRE
         bra DFIND4
DFIND3   lbsr CMPNAM
         beq DFIND5
DFIND4   leax 32,x
         leay 32,y
         tfr y,d
         tstb
         bne DFIND2
         bra DFIND1
DFIND5   lda 29,x
         sta <WFD
         ldd 30,x
         std <WFD+1
         sty <WDPO
         clrb
         rts
DFINDN   ldb #E$FNA
         coma
         rts
DFINDE   ldb #E$PNNF
         coma
DFINDX   rts
* X=残りのパスをたどる。<WNEW=1 なら最後の名前だけがなかった
RWALK    clr <WNEW
         clr <WRAW
         clr <WLAST
RWALK1   lda ,x
         tst <WLAST
         bne RWALK8
         anda #127
         cmpa #'/
         bne RWALK2
         leax 1,x
         lda ,x
         anda #127
RWALK2   cmpa #'@             /d0@ はディスクそのもの
         beq RWALKR
         lbsr ISNAM
         bcs RWALK8
         lbsr GETNAM
         bcs RWALKX
         lda -1,x             最後の文字に印があれば終わり
         bpl RWALK3
         inc <WLAST
RWALK3   ldy #NAMB            「.」「..」「...」
         clrb
RWALK4   lda ,y+
         beq RWALK5
         incb
         cmpa #'.
         beq RWALK4
         pshs x
         lbsr DFIND
         puls x
         bcc RWALK1
         cmpb #E$PNNF
         bne RWALKE
         lda ,x
         tst <WLAST
         bne RWALKN
         cmpa #'/
         beq RWALKE
RWALKN   inc <WNEW            最後の名前がない
RWALKE   stx <PTHEND
         coma
RWALKX   rts
RWALK5   decb                 点の数-1 回、上へ
         beq RWALK1
         pshs b,x
         ldd #$2E2E
         std NAMB
         clr NAMB+2
         lbsr DFIND
         puls b,x
         bcs RWALKX
         bra RWALK5
RWALKR   leax 1,x
         inc <WRAW
RWALK8   stx <PTHEND
         clrb
         rts
* 見つけたファイルを <PTR の記述子に
RSETUP   ldy <PTR
         tst <WRAW
         bne RSETUR
         lda <WFD
         sta <MFD
         sta PD.FD,y
         ldd <WFD+1
         std <MFD+1
         std PD.FD+1,y
         lda <WDFD
         sta PD.DFD,y
         ldd <WDFD+1
         std PD.DFD+1,y
         ldd <WDPO
         std PD.DPO,y
         lbsr RDFD
         bcs RWALKX
         ldy <PTR
         ldd 9,x
         std PD.SIZ,y
         ldd 11,x
         std PD.SIZ+2,y
         lda ,x
         sta PD.ATT,y
         ldb PD.MOD,y         ディレクトリは DIR. を付けて開く
         bita #DIR.
         beq RSETU1
         bitb #DIR.
         beq RSETUE
RSETU1   andb #7              許されているか (持ち主の印だけを見る)
         pshs b
         anda ,s
         cmpa ,s+
         bne RSETUE
         ldb PD.MOD,y         ディレクトリでないのに DIR.
         bpl RSETU2
         lda PD.ATT,y
         bpl RSETUE
RSETU2   clrb
         rts
RSETUE   ldb #E$FNA
         coma
         rts
RSETUR   ldd #0
         sta <SLSN
         std <SLSN+1
         lbsr RDSEC
         bcs RSETUX
         ldy <PTR
         ldd ,x               大きさ = 全部のセクタ x 256
         std PD.SIZ,y
         lda 2,x
         clrb
         std PD.SIZ+2,y
         inc PD.RAW,y
         clrb
RSETUX   rts
* ----- 読み書き -----
* いまの位置のセクタを <SLSN に。Y=<PTR。なければキャリー
POSSEC   ldy <PTR
         lda PD.POS,y
         bne POSSEE
         ldd PD.POS+1,y
         std <LSEC
         tst PD.RAW,y
         bne POSSE1
         lda PD.FD,y
         sta <MFD
         ldd PD.FD+1,y
         std <MFD+1
         lbra MAPL
POSSE1   clr <SLSN
         std <SLSN+1
         clrb
         rts
POSSEE   ldb #E$Read
         coma
         rts
RBFRD    ldx <PTR
         lda PD.DEV,x
         sta <SDRV
RBFRD1   ldx <PTR             残り = 大きさ - 位置
         ldd PD.SIZ+2,x
         subd PD.POS+2,x
         std <LEFT+2
         ldd PD.SIZ,x
         sbcb PD.POS+1,x
         sbca PD.POS,x
         std <LEFT
         bcs RBFRDE
         bne RBFRD2
         ldd <LEFT+2
         beq RBFRDE
RBFRD2   ldd <UCNTR
         subd <UDONE
         beq RBFRD9
         std <CHNK            頼まれた残り
         ldx <LEFT
         bne RBFRD3
         ldx <LEFT+2
         cmpx <CHNK
         bhs RBFRD3
         stx <CHNK
RBFRD3   bsr POSSEC
         bcs RBFRDX
         lbsr RDSEC
         bcs RBFRDX
         ldy <PTR
         clra
         ldb PD.POS+3,y
         abx                  セクタの中の位置
         ldd #256
         subb PD.POS+3,y
         sbca #0
         cmpd <CHNK
         bhs RBFRD4
         std <CHNK
RBFRD4   ldy <UBUF
         ldd <CHNK
         std <CHN2
         tst <LINEF
         bne RBFRD6
RBFRD5   lda ,x+
         sta ,y+
         ldd <CHN2
         subd #1
         std <CHN2
         bne RBFRD5
         bra RBFRD7
RBFRD6   lda ,x+              行: CR まで
         sta ,y+
         pshs a
         ldd <CHN2
         subd #1
         std <CHN2
         puls a
         cmpa #13
         beq RBFRD8
         ldd <CHN2
         bne RBFRD6
RBFRD7   sty <UBUF
         lbsr ADVAN
         lbra RBFRD1
RBFRD8   ldd <CHNK            CR で終わり
         subd <CHN2
         std <CHNK
         lbsr ADVAN
RBFRD9   clrb
         rts
RBFRDE   ldd <UDONE
         bne RBFRD9
         ldb #E$EOF
         coma
RBFRDX   rts
ADVAN    ldd <UDONE           <CHNK だけ進める
         addd <CHNK
         std <UDONE
         ldx <PTR
         ldd PD.POS+2,x
         addd <CHNK
         std PD.POS+2,x
         ldd PD.POS,x
         adcb #0
         adca #0
         std PD.POS,x
         rts
RBFWR    ldx <PTR
         lda PD.DEV,x
         sta <SDRV
         tst <LINEF           行なら CR までの長さに縮める
         beq RBFWR1
         ldx <UBUF
         ldy #0
RBFWR0   leay 1,y
         lda ,x+
         cmpa #13
         beq RBFW0A
         cmpy <UCNTR
         blo RBFWR0
RBFW0A   sty <UCNTR
RBFWR1   ldd <UCNTR
         subd <UDONE
         beq RBFWR8
         std <CHNK
RBFWR2   lbsr POSSEC
         bcc RBFWR3
         cmpb #E$Read
         bne RBFRDX
         ldx <PTR
         tst PD.RAW,x
         bne RBFWRE
         lda PD.POS,x
         bne RBFWRE
         pshs u
         lbsr EXTEND          足りなければのばす
         puls u
         bcs RBFRDX
         bra RBFWR2
RBFWRE   ldb #E$Write
         coma
         rts
RBFWR3   lbsr RDSEC
         bcs RBFRDX
         ldy <PTR
         ldb PD.POS+3,y
         abx
         ldd #256
         subb PD.POS+3,y
         sbca #0
         cmpd <CHNK
         bhs RBFWR4
         std <CHNK
RBFWR4   ldy <UBUF
         ldb <CHNK+1          (256 なら 0 で 256 回)
RBFWR5   lda ,y+
         sta ,x+
         decb
         bne RBFWR5
         sty <UBUF
         ldx <BCUR
         lbsr WRSEC
         bcs RBFWRX
         lbsr ADVAN
         bra RBFWR1
RBFWR8   ldx <PTR             大きくなったら FD に書く
         tst PD.RAW,x
         bne RBFWR9
         ldd PD.POS,x
         cmpd PD.SIZ,x
         bhi RBFWRA
         blo RBFWR9
         ldd PD.POS+2,x
         cmpd PD.SIZ+2,x
         bls RBFWR9
RBFWRA   ldd PD.POS,x
         std PD.SIZ,x
         ldd PD.POS+2,x
         std PD.SIZ+2,x
         bsr PUTSIZ
         bcs RBFWRX
RBFWR9   clrb
RBFWRX   rts
* <PTR の大きさと日付を FD に書く
PUTSIZ   ldy <PTR
         lda PD.FD,y
         sta <MFD
         ldd PD.FD+1,y
         std <MFD+1
         lbsr RDFD
         bcs RBFWRX
         ldy <PTR
         ldd PD.SIZ,y
         std 9,x
         ldd PD.SIZ+2,y
         std 11,x
         leay 3,x
         bsr PUTDAT
         lbra WRSEC
PUTDAT   pshs x               Y に年月日時分
         ldx #RTC
         ldb #5
PUTDA1   lda ,x+
         sta ,y+
         decb
         bne PUTDA1
         puls x,pc
* ----- 作る -----
RCREAT   lbsr RWALK
         bcs RCREA1
         ldb #E$CEF           もうある
         coma
         rts
RCREA1   tst <WNEW
         beq RBFWRX
         ldx #NAMO            名前を取っておく
         ldy #NAMC
RCREA2   lda ,x+
         sta ,y+
         bne RCREA2
         ldd <WDFD+1
         addd #1
         std <HINT
         lbsr ALLSEC          FD の場所
         bcs RBFWRX
         std <NFD+1
         clr <NFD
         clr <SLSN
         std <SLSN+1
         lbsr RDSEC
         bcs RBFWRX
         clrb
RCREA3   clr b,x              (0～127)
         incb
         bpl RCREA3
         leay 128,x
         ldb #128
RCRE3A   clr ,y+
         decb
         bne RCRE3A
         lda <CATT
         sta ,x
         ldy <CURP
         ldd P$User,y
         std 1,x
         leay 3,x
         bsr PUTDAT
         lda #1
         sta 8,x
         ldy #RTC
         ldd ,y
         std 13,x
         lda 2,y
         sta 15,x
         lbsr WRSEC
         bcs RCREAX
* 親のディレクトリに書き足す
         ldx #TMPB
         ldy #NAMC
         ldb #29
RCREA4   lda ,y+
         beq RCREA5
         sta ,x+
         decb
         bne RCREA4
RCREA5   lda -1,x
         ora #$80
         sta -1,x
RCREA6   cmpx #TMPB+29
         bhs RCREA7
         clr ,x+
         bra RCREA6
RCREA7   lda <NFD
         sta ,x
         ldd <NFD+1
         std 1,x
         ldd <PTR
         pshs d
         bsr DIRPD            親を書くための仮の記述子
         ldd <WFRE
         std PD.POS+2,x
         ldx #TMPB
         ldy #32
         bsr KWRTMP
         puls x
         stx <PTR
         bcs RCREAX
         lda <WDFD            新しいファイルを記述子に
         ldb <NFD
         stb <WFD
         ldd <NFD+1
         std <WFD+1
         ldd <WFRE
         std <WDPO
         ldy <PTR
         lda PD.MOD,y         (書くために作るので、属性にかかわらず開く)
         pshs a
         lda #DIR.
         anda <CATT
         sta PD.MOD,y
         lbsr RSETUP
         puls a
         bcs RCREAX
         ldy <PTR
         sta PD.MOD,y
         clrb
RCREAX   rts
* TPD を <WDFD のディレクトリのための記述子にする → X=<PTR
DIRPD    ldx #TPD
         ldb #PDSIZ
DIRPD1   clr ,x+
         decb
         bne DIRPD1
         ldx #TPD
         stx <PTR
         lda <SDRV
         sta PD.DEV,x
         lda <WDFD
         sta PD.FD,x
         ldd <WDFD+1
         std PD.FD+1,x
         ldd <DSIZ
         std PD.SIZ+2,x
         rts
* X から Y バイトを <PTR へ
KWRTMP   stx <UBUF
         sty <UCNTR
         ldd #0
         std <UDONE
         clr <LINEF
         lbra RBFWR
* I$MakDir: X=名前 B=属性
IMAKD    ldx R$X,u
         ldb R$B,u
         orb #DIR.
         stb <CATT
         lbsr FLUSH
         lda #WRITE.
         lbsr GETDEV
         bcs RCREAX
         cmpb #MRBF
         bne IMAKDE
         ldx #MPD             使い捨ての記述子
         stx <PTR
         ldx R$X,u
         lda #WRITE.
         lbsr GETDEV
         pshs u
         lbsr RCREAT
         bcs IMAKDX
         ldx #TMPB            「..」と「.」
         ldb #64
IMAKD1   clr ,x+
         decb
         bne IMAKD1
         ldx #TMPB
         ldd #$2EAE
         std ,x
         stb 32,x
         lda <WDFD
         sta 29,x
         ldd <WDFD+1
         std 30,x
         lda <NFD
         sta 61,x
         ldd <NFD+1
         std 62,x
         ldy #MPD
         sty <PTR
         lda <SDRV
         sta PD.DEV,y
         ldd #0
         std PD.POS,y
         std PD.POS+2,y
         ldy #64
         bsr KWRTMP
IMAKDX   puls u
         ldx <PTHEND
         stx R$X,u
         rts
IMAKDE   ldb #E$BMode
         coma
         rts
* I$ChgDir: A=モード X=パス
ICHGD    ldx R$X,u
         lda R$A,u
         pshs u
         bsr KCHDIR
         puls u
         lbcs ICHGDX
         ldx <PTHEND
         stx R$X,u
ICHGDX   rts
KCHDIR   sta <CMODE
         lbsr FLUSH
         lbsr GETDEV
         lbcs ICHGDX
         cmpb #MRBF
         bne IMAKDE
         lbsr RWALK
         lbcs ICHGDX
         lda <WFD
         sta <MFD
         ldd <WFD+1
         std <MFD+1
         lbsr RDFD
         lbcs ICHGDX
         tst ,x
         bpl KCHDIE
         ldx <CURP
         leax P$DIO,x
         lda <CMODE
         bita #EXEC.
         beq KCHDI1
         leax 4,x
KCHDI1   lda <SDRV
         sta ,x
         lda <WFD
         sta 1,x
         ldd <WFD+1
         std 2,x
         clrb
         rts
KCHDIE   ldb #E$FNA
         coma
         rts
* I$Delete / I$DeletX: X=パス
IDELET   lda #WRITE.
         bra IDEL1
IDELX    lda R$A,u
IDEL1    ldx R$X,u
         pshs u
         bsr KDEL
         puls u
         lbcs ICHGDX
         ldx <PTHEND
         stx R$X,u
         rts
KDEL     lbsr FLUSH
         lbsr GETDEV
         lbcs ICHGDX
         cmpb #MRBF
         lbne IMAKDE
         lbsr RWALK
         lbcs ICHGDX
         tst <WRAW
         bne KCHDIE
         lda <WFD
         sta <MFD
         ldd <WFD+1
         std <MFD+1
         lbsr RDFD
         lbcs ICHGDX
         lda ,x
         bita #DIR.           ディレクトリは属性を外してから
         lbne KCHDIE
         bita #WRITE.
         beq KCHDIE
         ldd #0
         bsr TRUNC            中身を返す
         lbcs ICHGDX
         ldd <WFD+1
         lbsr FRESEC
         lbcs ICHGDX
         ldd <WDPO            一覧から消す
         std <DSIZ            (仮の大きさ。のびないので使われない)
         lbsr DIRPD
         ldd <WDPO
         addd #32
         std PD.SIZ+2,x
         ldd <WDPO
         std PD.POS+2,x
         clr TMPB
         ldx #TMPB
         ldy #1
         lbra KWRTMP
* <MFD のファイルを、先頭から D セクタだけ残して返す
TRUNC    std <TKEEP
TRUNC1   lbsr RDFD
         bcs TRUNCX
         leax $10,x
         ldy <TKEEP
         ldb #48
         stb <MCNT
         clra
         clrb
         std <LTMP            最後のかたまりの前までの数
TRUNC2   ldd 3,x
         beq TRUNC9
         dec <MCNT
         beq TRUNC5
         ldd 8,x              次があるなら進む
         beq TRUNC5
         ldd 3,x
         addd <LTMP
         std <LTMP
         leax 5,x
         bra TRUNC2
TRUNC5   ldd 3,x
         addd <LTMP
         cmpd <TKEEP
         bls TRUNC9
         ldd 3,x
         bra TRUNC3
TRUNC9   clrb
TRUNCX   rts
TRUNC3   addd 1,x             かたまりの最後の 1 つを返す
         subd #1
         std <NEWS
         ldd 3,x
         subd #1
         std 3,x
         bne TRUNC4
         std ,x
         clr 2,x
TRUNC4   ldx <BCUR
         lbsr WRSEC
         bcs TRUNCX
         ldd <NEWS
         lbsr FRESEC
         bcs TRUNCX
         bra TRUNC1
ISEEK    lda R$A,u            X:U=位置
         lbsr GETPD
         bcs TRUNCX
         lda PD.MGR,x
         cmpa #MRBF
         bne ISEEK1
         ldd R$X,u
         std PD.POS,x
         ldd R$U,u
         std PD.POS+2,x
ISEEK1   clrb
         rts
* ----- I$GetStt / I$SetStt -----
IGETS    lda R$A,u
         lbsr GETPD
         bcs TRUNCX
         ldb R$B,u
         beq GSOPT
         cmpb #SS.Ready
         beq GSRDY
         cmpb #SS.EOF
         beq GSEOF
         cmpb #SS.DevNm
         lbeq GSNAM
         cmpb #SS.ScSiz
         lbeq GSSCR
         lda PD.MGR,x
         cmpa #MRBF
         bne GSBAD
         cmpb #SS.Size
         lbeq GSSIZ
         cmpb #SS.Pos
         lbeq GSPOS
         cmpb #SS.FD
         lbeq GSFD
GSBAD    ldb #E$UnkSvc
         coma
         rts
GSOPT    lda PD.MGR,x         32 バイト
         ldy R$X,u
         cmpa #MSCF
         bne GSOPT2
         ldx #TOPT
         ldb #32
GSOPT1   lda ,x+
         sta ,y+
         decb
         bne GSOPT1
         clrb
         rts
GSOPT2   lsra                 0 端末 1 ディスク 2 パイプ
         cmpa #3
         bne GSOPT3
         lda #1
GSOPT3   sta ,y+
         ldb #31
GSOPT4   clr ,y+
         decb
         bne GSOPT4
         clrb
         rts
GSRDY    lda PD.MGR,x
         cmpa #MRBF
         beq GSEOF
         cmpa #MPIP
         beq GSRDP
         ldb <KIN
         subb <KOUT
         andb #127
GSRDY1   beq GSNRDY
         stb R$B,u
         clrb
         rts
GSRDP    ldy PD.PIP,x
         ldb PIP.N,y
         bra GSRDY1
GSNRDY   ldb #E$NotRdy
         coma
         rts
GSEOF    lda PD.MGR,x
         cmpa #MRBF
         bne GSEOF1
         ldd PD.POS,x
         cmpd PD.SIZ,x
         blo GSEOF1
         bhi GSEOF2
         ldd PD.POS+2,x
         cmpd PD.SIZ+2,x
         blo GSEOF1
GSEOF2   ldb #E$EOF
         coma
         rts
GSEOF1   clr R$B,u
         clrb
         rts
GSSCR    ldd #80
         std R$X,u
         ldd #25
         std R$Y,u
         clrb
         rts
GSSIZ    ldd PD.SIZ,x
         std R$X,u
         ldd PD.SIZ+2,x
         std R$U,u
         clrb
         rts
GSPOS    ldd PD.POS,x
         std R$X,u
         ldd PD.POS+2,x
         std R$U,u
         clrb
         rts
GSFD     lda PD.DEV,x         X へ Y バイト
         sta <SDRV
         lda PD.FD,x
         sta <MFD
         ldd PD.FD+1,x
         std <MFD+1
         lbsr RDFD
         lbcs GSFDX
         ldd R$Y,u
         ldy R$X,u
GSFD1    lda ,x+
         sta ,y+
         decb
         bne GSFD1
         clrb
GSFDX    rts
GSNAM    ldb PD.DEV,x
         ldy #DEVTAB
GSNAM1   leay 1,y
         decb
         bmi GSNAM3
GSNAM2   lda ,y+
         bpl GSNAM2
         bra GSNAM1
GSNAM3   ldx R$X,u
GSNAM4   lda ,y+
         sta ,x+
         bpl GSNAM4
         clrb
         rts
ISETS    lda R$A,u
         lbsr GETPD
         lbcs GSFDX
         ldb R$B,u
         beq SSOPT
         lda PD.MGR,x
         cmpa #MRBF
         lbne GSBAD
         cmpb #SS.Size
         beq SSSIZ
         cmpb #SS.FD
         beq SSFD
         lbra GSBAD
SSOPT    lda PD.MGR,x
         bne SSOPT2
         ldy R$X,u
         ldx #TOPT
         ldb #32
SSOPT1   lda ,y+
         sta ,x+
         decb
         bne SSOPT1
SSOPT2   clrb
         rts
SSFD     lda PD.DEV,x         属性・持ち主・日付だけを書き換える
         sta <SDRV
         lda PD.FD,x
         sta <MFD
         ldd PD.FD+1,x
         std <MFD+1
         lbsr RDFD
         lbcs GSFDX
         ldy R$X,u
         ldb #8
SSFD1    lda ,y+
         sta ,x+
         decb
         bne SSFD1
         ldx <BCUR
         ldy R$X,u
         ldd 13,y
         std 13,x
         lda 15,y
         sta 15,x
         lbra WRSEC
SSSIZ    lda PD.DEV,x         X:U=新しい大きさ
         sta <SDRV
         ldd R$X,u
         std PD.SIZ,x
         ldd R$U,u
         std PD.SIZ+2,x
         lda PD.FD,x
         sta <MFD
         ldd PD.FD+1,x
         std <MFD+1
         ldd PD.SIZ+1,x       残すセクタの数
         tst PD.SIZ+3,x
         beq SSSIZ1
         addd #1
SSSIZ1   lbsr TRUNC
         lbcs GSFDX
         lbra PUTSIZ
* 読み書きの行き先を選ぶ (A=パス番号)
KIO2     lbsr GETPD
         bcs KIO4
         lda PD.MOD,x
         anda <IODIR
         bne KIO3
         lda <IODIR           実行のために開いたものは読める
         cmpa #READ.
         bne KIO5
         lda PD.MOD,x
         bita #EXEC.
         beq KIO5
KIO3     ldb PD.MGR,x
         aslb
         lda <IODIR
         lsra
         lsra
         bcc KIO6
         addb #2
KIO6     ldy #IOTAB
         jsr [b,y]
         lbcc KIO9
KIO4     rts
KIO5     ldb #E$BMode
         coma
         rts
IGNRTI   rti
* ----- 端末の設定 (SS.Opt の 32 バイト) -----
TOPT     fcb 0,0,1,0,1,1,0,0,24,8,24,13,27,4,1,23,3,5,8,7
         fcb 0,0,0,0,0,0,0,0,0,0,0,0
* ============================================================
* 作業用の場所
* ============================================================
CODEND   equ *
WORK     equ *
MODS     rmb NMOD*8
BMAP     rmb 128
PATHS    rmb NPATH*PDSIZ
PIPES    rmb NPIPE*133
BTAG     rmb NBUF*5
TPD      rmb PDSIZ
MPD      rmb PDSIZ
TMPB     rmb 128
TMPMD    rmb 8
NAMB     rmb 32
NAMC     rmb 32
NAMO     rmb 32
KBUF     rmb 128
IDSTK0   rmb 80
IDSTK    equ *
         rmb (0-*)&255
SBUF     rmb NBUF*256
PROCS    rmb NPROC*256
DATAE    equ *
* ----- ダイレクトページ -----
         org $FE00
CURP     rmb 2
IDLE     rmb 1
RESF     rmb 1
SLICE    rmb 1
TICKS    rmb 4
KIN      rmb 1
KOUT     rmb 1
TWAIT    rmb 2
TLAST    rmb 1
KFULL    rmb 1
SMERR    rmb 1
PAGN     rmb 1
FMTYP    rmb 1
UADR     rmb 2
USLOT    rmb 1
UBLK     rmb 1
UCNT     rmb 1
TMPX     rmb 2
PTHEND   rmb 2
PTHSAV   rmb 2
PTR      rmb 2
LPATH    rmb 1
LNB      rmb 1
LBK      rmb 1
LCUR     rmb 1
LSIZ     rmb 2
LOFF     rmb 2
LFIRST   rmb 2
FTYP     rmb 2
FPSZ     rmb 2
FPAR     rmb 2
FNAM     rmb 2
FCHD     rmb 2
FMDE     rmb 2
FENT     rmb 2
FMEMS    rmb 2
FTOP     rmb 2
FPAD     rmb 2
FCNT     rmb 1
RSLOT    rmb 1
RCNT     rmb 1
RBLK     rmb 1
RNB      rmb 1
SBEG     rmb 2
SBST     rmb 2
SBLN     rmb 2
SRUN     rmb 2
PMODE    rmb 1
PMGR     rmb 1
NEWNO    rmb 1
CATT     rmb 1
CMODE    rmb 1
LINEF    rmb 1
IODIR    rmb 1
UBUF     rmb 2
UCNTR    rmb 2
UDONE    rmb 2
SDRV     rmb 1
SLSN     rmb 3
BN       rmb 1
BAGE     rmb 1
BCLK     rmb 1
BOLD     rmb 2
BOLDX    rmb 2
BCUR     rmb 2
MFD      rmb 3
LSEC     rmb 2
LTMP     rmb 2
MCNT     rmb 1
HINT     rmb 2
DTOT     rmb 2
NEWS     rmb 2
ECNT     rmb 1
WFD      rmb 3
WDFD     rmb 3
WDPO     rmb 2
WFRE     rmb 2
DSIZ     rmb 2
WNEW     rmb 1
WRAW     rmb 1
WLAST    rmb 1
LEFT     rmb 4
CHNK     rmb 2
CHN2     rmb 2
NFD      rmb 3
TKEEP    rmb 2
DPEND    equ *
         org $FFF0
         fdb IGNRTI,IGNRTI,SVC,IGNRTI,IRQ,IGNRTI,IGNRTI,COLD
