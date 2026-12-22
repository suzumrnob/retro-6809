* ============================================================
* RETRO-6809 の ROM（オリジナル）。モニターと、文字の入出力。F000H～
* モニターの中身の処理は装置 (devices.js の MonDevice) が受け持つ
* ============================================================
KEYD     equ $FD00            読: 打った文字 (なければ 0)  書: 表示
KEYS     equ $FD01            bit7=打たれている  bit0=中断
MOND     equ $FD18            モニター装置: 書 1 文字、読 返事
MONA     equ $FD19            読 次にすること、書 ブレークで止まった
MONL     equ $FD1A            書 レジスタを入れて飛ぶ
STK      equ $EF80            モニターのスタック
BUF      equ $EF80            入力した行
VEC      equ $EFE0            割り込みの飛び先 (SWI3 SWI2 FIRQ IRQ SWI NMI)
         org $F000
* ----- 入口 -----
         jmp COLD             F000 電源を入れたとき
         jmp PUTC             F003 A の文字を表示
         jmp GETC             F006 1 文字待って A へ
         jmp KEY              F009 打たれていれば A、なければ 0
         jmp CRLF             F00C 改行
         jmp PUTS             F00F X から 0 までを表示
         jmp BREAK            F012 中断されていれば Z=0
         jmp PUTHEX           F015 A を 16 進 2 桁で表示
COLD     orcc #$50
         lds #STK
         ldx #VEC             割り込みはどれも「何もしない」に
         ldy #IGN
         ldb #6
COLD1    sty ,x++
         decb
         bne COLD1
         ldx #BRKPT
         stx VEC+8            SWI はブレークポイント
MON      lds #STK
         ldx #MSG
         lbsr PUTS
MONLP    lds #STK
         lbsr CRCHK
         lda #'*
         lbsr PUTC
         ldx #BUF
         clrb
MON1     lbsr GETC
         cmpa #13
         beq MON3
         cmpa #8
         beq MON2
         cmpa #127
         beq MON2
         cmpa #32
         blo MON1
         cmpb #76
         bhs MON1
         sta ,x+
         incb
         lbsr PUTC
         bra MON1
MON2     tstb
         beq MON1
         decb
         leax -1,x
         pshs x
         ldx #MBS
         lbsr PUTS
         puls x
         bra MON1
MON3     sta ,x
         lbsr CRLF
         ldx #BUF
MON4     lda ,x+
         sta MOND
         cmpa #13
         bne MON4
MONOUT   lda MOND             返事を出す
         beq MON5
         cmpa #13
         bne MON6
         lbsr CRLF
         bra MON7
MON6     lbsr PUTC
MON7     lda KEYS             何か打てば止める
         bpl MONOUT
         bra MONLP
MON5     lda MONA
         cmpa #1
         bne MONLP
         sta MONL             装置がレジスタを入れて飛ばす
MONRET   lds #STK             プログラムが RTS した
         bra MONLP
BRKPT    sta MONA             装置がスタックからレジスタを読む
         lds #STK
         orcc #$50
         bra MONOUT
* ----- 文字の入出力 -----
CRCHK    lda KEYS             行の途中なら改行 (bit6=左端)
         bita #$40
         bne RET1
CRLF     pshs a               (A は変えない)
         lda #13
         bsr PUTC
         lda #10
         bsr PUTC
         puls a,pc
PUTC     sta KEYD
RET1     rts
GETC     lda KEYD
         beq GETC
         rts
KEY      lda KEYD
         rts
PUTS1    bsr PUTC
PUTS     lda ,x+
         bne PUTS1
         rts
BREAK    lda KEYS
         anda #1
         rts
PUTHEX   pshs a
         lsra
         lsra
         lsra
         lsra
         bsr HEX1
         lda ,s
         anda #15
         bsr HEX1
         puls a,pc
HEX1     adda #'0
         cmpa #'9
         bls PUTC
         adda #7
         bra PUTC
IGN      rti
MBS      fcb 8,32,8,0
MSG      fcb 13,10
         fcc "RETRO-6809 MONITOR   ? = HELP"
         fcb 13,10,0
* ----- 割り込み: RAM の表を通して飛ぶ -----
SWI3V    jmp [VEC]
SWI2V    jmp [VEC+2]
FIRQV    jmp [VEC+4]
IRQV     jmp [VEC+6]
SWIV     jmp [VEC+8]
NMIV     jmp [VEC+10]
         org $FFF0
         fdb IGN,SWI3V,SWI2V,FIRQV,IRQV,SWIV,NMIV,COLD
         end
