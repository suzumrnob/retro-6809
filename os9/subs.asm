* BASIC09 から RUN で呼ぶ部品。スタック: 戻り番地、引数の数、番地・大きさ、…
         use os9defs
* RUN inkey(s$) : 打たれた 1 文字。なければ空
         mod e1,n1,Sbrtn+Objct,ReEnt+1,s1
n1       fcs "inkey"
         fcb 1
s1       ldd 2,s
         cmpd #1
         bne perr
         pshs y,u
         ldx 8,s              文字列の番地
         lda #$FF
         sta ,x
         clra
         ldb #SS.Ready
         os9 I$GetStt
         bcs none
         leas -64,s
         clra
         clrb
         leax ,s              エコーを切って 1 文字読む
         os9 I$GetStt
         leax 32,s
         os9 I$GetStt
         clr 36,s
         clr 44,s
         os9 I$SetStt
         ldx 72,s
         ldy #1
         clra
         os9 I$Read
         pshs cc,b
         clra
         clrb
         leax 2,s
         os9 I$SetStt
         puls cc,b
         leas 64,s
         bcs err
         ldx 8,s
         ldd 10,s
         cmpd #2
         blo none
         lda #$FF
         sta 1,x
none     andcc #$FE
         puls y,u,pc
err      orcc #1
         puls y,u,pc
perr     ldb #56
         orcc #1
         rts
         emod
e1       equ *
* RUN syscall(番号, regs)  TYPE registers=cc,a,b,dp:BYTE; x,y,u:INTEGER
         mod e2,n2,Sbrtn+Objct,ReEnt+1,s2
n2       fcs "syscall"
         fcb 1
s2       ldd 2,s
         cmpd #2
         bne perr2
         ldd 10,s
         cmpd #10
         bne perr2
         pshs y,u,dp
         ldx 9,s              番号 (BYTE か INTEGER)
         ldd 11,s
         cmpd #1
         beq sc1
         leax 1,x
sc1      ldb ,x
         ldu 13,s
         lda #$39
         exg a,b
         pshs d
         ldd #$103F
         pshs d
         pshs u
         ldd 1,u
         ldx 4,u
         ldy 6,u
         ldu 8,u
         jsr 2,s
         pshs u,cc
         ldu 3,s
         std 1,u
         lda ,s
         sta ,u
         stx 4,u
         sty 6,u
         ldd 1,s
         std 8,u
         leas 9,s
         andcc #$FE
         puls y,u,dp,pc
perr2    ldb #56
         orcc #1
         rts
         emod
e2       equ *
