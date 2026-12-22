*= OUTC   A を行に足す
OUTC     pshs x
         ldx lptr
         sta ,x+
         stx lptr
         puls x,pc
*= OUTS   X から 0 までを行に足す
OUTS     lda ,x+
         beq OUTS9
         lbsr OUTC
         bra OUTS
OUTS9    rts
*= OUTN   X から、最後の文字に印がある名前を足す
OUTN     lda ,x
         anda #127
         lbsr OUTC
         tst ,x+
         bpl OUTN
         rts
*= SPACE
SPACE    lda #32
         lbra OUTC
*= PADTO  行の B 文字目まで空白
PADTO    leax line,u
         abx
PADTO1   lbsr SPACE
         cmpx lptr
         bhi PADTO1
         rts
*= ENDL   行を標準出力へ
ENDL     lda #13
         lbsr OUTC
         leax line,u
         stx lptr
         ldy #250
         lda #1
         os9 I$WritLn
         lbcs EXITE
         rts
*= EXITE  B のエラーで終わる
EXITE    os9 F$Exit
*= EXIT0
EXIT0    clrb
         os9 F$Exit
*= HEX2   A を 16 進 2 桁
HEX2     pshs a
         lsra
         lsra
         lsra
         lsra
         lbsr HEX1
         puls a
         lbra HEX1
*= HEX4   D を 16 進 4 桁
HEX4     pshs b
         lbsr HEX2
         puls a
         lbra HEX2
*= HEX1
HEX1     anda #15
         adda #'0
         cmpa #'9
         bls HEX11
         adda #7
HEX11    lbra OUTC
*= DEC    D を 10 進で。幅 <wid (0 なら詰める)
DEC      pshs d,x
         lda wid
         pshs a
         leax DECT,pcr
         clr decf
DEC1     clra
         pshs a
DEC2     ldd 2,s
         subd ,x
         blo DEC3
         std 2,s
         inc ,s
         bra DEC2
DEC3     puls a
         ldb ,s
         tsta
         bne DEC4
         tst decf
         bne DEC4
         ldd ,x
         cmpd #1
         beq DEC5
         ldd 4,x              (残りの桁数を幅と比べる)
         lda 1,x
         pshs x
         leay DECT,pcr
         tfr x,d
         pshs y
         subd ,s++
         lsrb
         puls x
         negb
         addb #5              この桁を含めた残り
         cmpb ,s
         bhi DEC6
         lbsr SPACE
         bra DEC6
DEC5     clra
DEC4     inc decf
         adda #'0
         lbsr OUTC
DEC6     leax 2,x
         ldd ,x
         bne DEC1
         leas 1,s
         puls d,x,pc
DECT     fdb 10000,1000,100,10,1,0
*= DEC2   A を 10 進 2 桁
DEC2D    ldb #'0-1
DEC21    incb
         suba #10
         bhs DEC21
         adda #10+'0
         pshs a
         tfr b,a
         lbsr OUTC
         puls a
         lbra OUTC
*= SKIP   X の空白を飛ばす。A=次の文字 (13 なら終わり)
SKIP     lda ,x+
         cmpa #32
         beq SKIP
         leax -1,x
         cmpa #13
         rts
*= SKARG  X の言葉を飛ばす
SKARG    lda ,x+
         cmpa #32
         beq SKARG1
         cmpa #13
         bne SKARG
SKARG1   leax -1,x
         rts
*= GETNUM X の 10 進 ($ なら 16 進) を D に
GETNUM   ldd #0
         pshs d
         lda ,x
         cmpa #'$
         beq GETNH
GETN1    lda ,x
         suba #'0
         blo GETN9
         cmpa #9
         bhi GETN9
         leax 1,x
         pshs a
         ldd 1,s
         aslb
         rola
         pshs d
         aslb
         rola
         aslb
         rola
         addd ,s++
         addb ,s+
         adca #0
         std ,s
         bra GETN1
GETNH    leax 1,x
GETNH1   lbsr HEXD
         bcs GETN9
         leax 1,x
         pshs a
         ldd 1,s
         aslb
         rola
         aslb
         rola
         aslb
         rola
         aslb
         rola
         orb ,s+
         std ,s
         bra GETNH1
GETN9    puls d,pc
*= HEXD   ,x の 16 進の字を A に。違えばキャリー
HEXD     lda ,x
         suba #'0
         blo HEXDE
         cmpa #9
         bls HEXDO
         anda #$DF
         suba #7
         cmpa #10
         blo HEXDE
         cmpa #15
         bhi HEXDE
HEXDO    andcc #$FE
         rts
HEXDE    orcc #1
         rts
*= OPENFD X のファイルを、読めなければディレクトリ・実行用として開く → A
OPENFD   pshs x
         lda #READ.
         os9 I$Open
         bcc OPENF9
         ldx ,s
         lda #DIR.+READ.
         os9 I$Open
         bcc OPENF9
         ldx ,s
         lda #EXEC.
         os9 I$Open
         bcc OPENF9
         ldx ,s
         lda #WRITE.
         os9 I$Open
OPENF9   leas 2,s
         rts
*= DATE   X の年月日時分を行に
DATE     ldd #$3139           年は 1900 から数える (2026 年は 126)
         tst ,x
         bmi DATE1
         pshs a
         lda ,x
         cmpa #100
         puls a
         blo DATE3
DATE1    ldd #$3230
DATE3    lbsr OUTC
         tfr b,a
         lbsr OUTC
         lda ,x+
         cmpa #100
         blo DATE4
         suba #100
DATE4    equ *
         lbsr DEC2D
         lda #'/
         bsr DATE2
         lda #'/
         bsr DATE2
         lda #32
         bsr DATE2
         lda #':
DATE2    lbsr OUTC
         lda ,x+
         lbra DEC2D
