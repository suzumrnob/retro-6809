*= mul        D = D * (2,s)。右の値はスタックから取り除く
z_mul     pshs d
         lda 1,s
         ldb 5,s
         mul
         pshs d
         lda 2,s
         ldb 7,s
         mul
         addb ,s
         stb ,s
         lda 3,s
         ldb 6,s
         mul
         addb ,s
         stb ,s
         puls d
         ldx 2,s
         leas 6,s
         jmp ,x
*= udvc       D / z_dv → D=商 X=余り
z_udvc    std <z_la
         lda #16
         sta <z_ct
         clra
         clrb
z_udvc1   asl <z_la+1
         rol <z_la
         rolb
         rola
         bcs z_udvc2
         cmpd <z_dv
         blo z_udvc3
z_udvc2   subd <z_dv
         inc <z_la+1
z_udvc3   dec <z_ct
         bne z_udvc1
         tfr d,x
         ldd <z_la
         rts
*= udiv       D / (2,s)
z_udiv    ldx 2,s
         stx <z_dv
         lbsr z_udvc
         ldx ,s
         leas 4,s
         jmp ,x
*= umod
z_umod    ldx 2,s
         stx <z_dv
         lbsr z_udvc
         tfr x,d
         ldx ,s
         leas 4,s
         jmp ,x
*= isgn       z_idiv と z_imod の用意
z_isgn    clr <z_sg
         clr <z_sg2
         tst 4,s
         bpl z_isg1
         com <z_sg2
         pshs d
         ldd #0
         subd 6,s
         std <z_dv
         puls d
         bra z_isg2
z_isg1    ldx 4,s
         stx <z_dv
z_isg2    tsta
         bpl z_isg3
         com <z_sg
         com <z_sg2
z_ineg    nega
         negb
         sbca #0
z_isg3    rts
*= idiv       符号付き。余りの符号は割られる数と同じ
z_idiv    lbsr z_isgn
         lbsr z_udvc
         tst <z_sg2
         beq z_idiv3
         lbsr z_ineg
z_idiv3   ldx ,s
         leas 4,s
         jmp ,x
*= imod
z_imod    lbsr z_isgn
         lbsr z_udvc
         tfr x,d
         tst <z_sg
         beq z_imod3
         lbsr z_ineg
z_imod3   ldx ,s
         leas 4,s
         jmp ,x
*= shl        (2,s) << B
z_shl     pshs b
         ldd 3,s
         tst ,s
         beq z_shl2
z_shl1    aslb
         rola
         dec ,s
         bne z_shl1
z_shl2    leas 1,s
         ldx ,s
         leas 4,s
         jmp ,x
*= asr
z_asr     pshs b
         ldd 3,s
         tst ,s
         beq z_asr2
z_asr1    asra
         rorb
         dec ,s
         bne z_asr1
z_asr2    leas 1,s
         ldx ,s
         leas 4,s
         jmp ,x
*= lsr
z_lsr     pshs b
         ldd 3,s
         tst ,s
         beq z_lsr2
z_lsr1    lsra
         rorb
         dec ,s
         bne z_lsr1
z_lsr2    leas 1,s
         ldx ,s
         leas 4,s
         jmp ,x
*= lneg       X:D の符号を変える
z_lneg    coma
         comb
         addd #1
         pshs cc
         exg d,x
         coma
         comb
         puls cc
         bcc z_lneg1
         addd #1
z_lneg1   exg d,x
         rts
*= lcom
z_lcom    coma
         comb
         exg d,x
         coma
         comb
         exg d,x
         rts
*= ladd       (2,s) + X:D
z_ladd    addd 4,s
         exg d,x
         adcb 3,s
         adca 2,s
         exg d,x
z_lret    pshs x               4 バイトを取り除いて戻る
         ldx 2,s
         stx 6,s
         puls x
         leas 4,s
         rts
*= lsub       (2,s) - X:D
z_lsub    pshs d,x
         ldd 8,s
         subd ,s
         std ,s
         ldd 6,s
         sbcb 3,s
         sbca 2,s
         tfr d,x
         puls d
         leas 2,s
         lbra z_lret
*= land
z_land    andb 5,s
         anda 4,s
         exg d,x
         andb 3,s
         anda 2,s
         exg d,x
         lbra z_lret
*= lor
z_lor     orb 5,s
         ora 4,s
         exg d,x
         orb 3,s
         ora 2,s
         exg d,x
         lbra z_lret
*= lxor
z_lxor    eorb 5,s
         eora 4,s
         exg d,x
         eorb 3,s
         eora 2,s
         exg d,x
         lbra z_lret
*= lcmp       (2,s) と X:D を比べる。B=-1 0 1 とフラグ
z_lcmp    pshs d
         cmpx 4,s
         bne z_lcmp1
         cmpd 6,s
         beq z_lcmp0
         blo z_lcmpg
         bra z_lcmpl
z_lcmp1   blt z_lcmpg           (X < 左の上半分 なら左が大きい)
z_lcmpl   ldb #-1
         bra z_lcmp9
z_lcmpg   ldb #1
         bra z_lcmp9
z_lcmp0   clrb
z_lcmp9   leas 2,s
         ldx ,s
         leas 6,s
         tstb
         jmp ,x
*= ulcmp
z_ulcmp   pshs d
         cmpx 4,s
         bne z_ulcm1
         cmpd 6,s
         beq z_ulcm0
z_ulcm1   blo z_ulcmg
         ldb #-1
         bra z_ulcm9
z_ulcmg   ldb #1
         bra z_ulcm9
z_ulcm0   clrb
z_ulcm9   leas 2,s
         ldx ,s
         leas 6,s
         tstb
         jmp ,x
*= lmul       (2,s) * X:D
z_lmul    std <z_lb+2
         stx <z_lb
         ldd 2,s
         std <z_la
         ldd 4,s
         std <z_la+2
         ldd #0
         std <z_lr
         lda <z_la+3
         ldb <z_lb+3
         mul
         std <z_lr+2
         lda <z_la+3
         ldb <z_lb+2
         mul
         addd <z_lr+1
         std <z_lr+1
         bcc z_lmu1
         inc <z_lr
z_lmu1    lda <z_la+2
         ldb <z_lb+3
         mul
         addd <z_lr+1
         std <z_lr+1
         bcc z_lmu2
         inc <z_lr
z_lmu2    lda <z_la+3
         ldb <z_lb+1
         mul
         addd <z_lr
         std <z_lr
         lda <z_la+2
         ldb <z_lb+2
         mul
         addd <z_lr
         std <z_lr
         lda <z_la+1
         ldb <z_lb+3
         mul
         addd <z_lr
         std <z_lr
         lda <z_la+3
         ldb <z_lb
         mul
         addb <z_lr
         stb <z_lr
         lda <z_la+2
         ldb <z_lb+1
         mul
         addb <z_lr
         stb <z_lr
         lda <z_la+1
         ldb <z_lb+2
         mul
         addb <z_lr
         stb <z_lr
         lda <z_la
         ldb <z_lb+3
         mul
         addb <z_lr
         stb <z_lr
         ldd <z_lr+2
         ldx <z_lr
         lbra z_lret
*= ludv       z_la / z_lb → 商 z_la 余り z_lr
z_ludv    ldd #0
         std <z_lr
         std <z_lr+2
         lda #32
         pshs a
z_ludv1   asl <z_la+3
         rol <z_la+2
         rol <z_la+1
         rol <z_la
         rol <z_lr+3
         rol <z_lr+2
         rol <z_lr+1
         rol <z_lr
         ldd <z_lr+2
         subd <z_lb+2
         tfr d,x
         ldd <z_lr
         sbcb <z_lb+1
         sbca <z_lb
         bcs z_ludv2
         std <z_lr
         stx <z_lr+2
         inc <z_la+3
z_ludv2   dec ,s
         bne z_ludv1
         puls a,pc
*= largs      割り算の用意 (呼び出し元の下の 4 バイトを z_la へ)
z_largs   std <z_lb+2
         stx <z_lb
         ldd 4,s
         std <z_la
         ldd 6,s
         std <z_la+2
         rts
*= lsign      z_la・z_lb を正に。<z_sg は z_la の符号、<z_sg2 は商の符号
z_lsign   clr <z_sg
         clr <z_sg2
         tst <z_la
         bpl z_lsig1
         com <z_sg
         com <z_sg2
         ldx <z_la
         ldd <z_la+2
         lbsr z_lneg
         stx <z_la
         std <z_la+2
z_lsig1   tst <z_lb
         bpl z_lsig2
         com <z_sg2
         ldx <z_lb
         ldd <z_lb+2
         lbsr z_lneg
         stx <z_lb
         std <z_lb+2
z_lsig2   rts
*= uldiv
z_uldiv   lbsr z_largs
         lbsr z_ludv
         ldx <z_la
         ldd <z_la+2
         lbra z_lret
*= ulmod
z_ulmod   lbsr z_largs
         lbsr z_ludv
         ldx <z_lr
         ldd <z_lr+2
         lbra z_lret
*= ldiv
z_ldiv    lbsr z_largs
         lbsr z_lsign
         lbsr z_ludv
         ldx <z_la
         ldd <z_la+2
         tst <z_sg2
         beq z_ldiv1
         lbsr z_lneg
z_ldiv1   lbra z_lret
*= lmod
z_lmod    lbsr z_largs
         lbsr z_lsign
         lbsr z_ludv
         ldx <z_lr
         ldd <z_lr+2
         tst <z_sg
         beq z_lmod1
         lbsr z_lneg
z_lmod1   lbra z_lret
*= lshl       (2,s) の long を B だけずらす
z_lshl    tstb
         beq z_lshl2
z_lshl1   asl 5,s
         rol 4,s
         rol 3,s
         rol 2,s
         decb
         bne z_lshl1
z_lshl2   ldx 2,s
         ldd 4,s
         lbra z_lret
*= lasr
z_lasr    tstb
         beq z_lasr2
z_lasr1   asr 2,s
         ror 3,s
         ror 4,s
         ror 5,s
         decb
         bne z_lasr1
z_lasr2   ldx 2,s
         ldd 4,s
         lbra z_lret
*= llsr
z_llsr    tstb
         beq z_llsr2
z_llsr1   lsr 2,s
         ror 3,s
         ror 4,s
         ror 5,s
         decb
         bne z_llsr1
z_llsr2   ldx 2,s
         ldd 4,s
         lbra z_lret
*= lsto       (2,s) の番地に X:D をしまう。値は残る
z_lsto    pshs x
         ldx 4,s
         std 2,x
         ldx ,s
         pshs d
         tfr x,d
         ldx 6,s
         std ,x
         puls d
         puls x
         pshs x
         ldx 2,s
         stx 4,s
         puls x
         leas 2,s
         rts
*= movs       X から (2,s) の番地へ D バイト。X=先の番地
z_movs    pshs y,u
         ldy 6,s
         tfr d,u
z_movs1   lda ,x+
         sta ,y+
         leau -1,u
         cmpu #0
         bne z_movs1
         puls y,u
         ldd 2,s
         ldx ,s
         leas 4,s
         jmp ,x
* ============================================================
* 浮動小数。中では FAC (指数 z_fe、仮数 z_fm 4 バイト、符号 z_fs) と ARG。指数 0 は 0 の値
* メモリでは 指数、符号+仮数 (先頭の 1 は省く)。float は 4 バイト、double は 8 バイト (使うのは 5 バイト)
* ============================================================
*= fld8       ,x の double を FAC に
z_fld8    lda 4,x
         sta <z_fm+3
         bra z_fld
z_fld4    clr <z_fm+3
z_fld     lda ,x
         sta <z_fe
         ldd 1,x
         sta <z_fs
         ora #$80
         std <z_fm
         lda 3,x
         sta <z_fm+2
         rts
*= fst8       FAC を ,x へ
z_fst8    lbsr z_fpk
         std 1,x
         ldd <z_fm+2
         std 3,x
         clr 5,x
         clr 6,x
         clr 7,x
         rts
*= fpk
z_fpk     lda <z_fe
         sta ,x
         beq z_fpk1
         ldd <z_fm
         anda #$7F
         tst <z_fs
         bpl z_fpk2
         ora #$80
z_fpk2    rts
z_fpk1    ldd #0
         std <z_fm+2
         rts
*= fst4       (四捨五入して 24 ビットに)
z_fst4    tst <z_fm+3
         bpl z_fst41
         ldd <z_fm+1
         addd #1
         std <z_fm+1
         bcc z_fst41
         inc <z_fm
         bne z_fst41
         ror <z_fm
         inc <z_fe
z_fst41   clr <z_fm+3
         lbsr z_fpk
         std 1,x
         lda <z_fm+2
         sta 3,x
         rts
*= fpsh       FAC をスタックに 6 バイトで積む
z_fpsh    puls x
         ldd <z_fm+3
         pshs d
         ldd <z_fm+1
         pshs d
         ldd <z_fe
         pshs d
         jmp ,x
*= fpar       double の引数として 8 バイト積む
z_fpar    puls d
         leas -8,s
         pshs d
         leax 2,s
         lbra z_fst8
*= farg       戻り番地 2 つの下の 6 バイトを ARG に
z_farg    puls d,x
         pshs d
         ldd 2,s
         std <z_ae
         ldd 4,s
         std <z_am+1
         ldd 6,s
         std <z_am+3
         ldd ,s
         leas 8,s
         pshs x
         tfr d,x
         jmp ,x
*= fneg
z_fneg    com <z_fs
         rts
*= fsub       ARG - FAC
z_fsub    com <z_fs
         lbsr z_farg
         lbra z_fad0
*= fadd       ARG + FAC
z_fadd    lbsr z_farg
z_fad0    lda <z_ae
         beq z_fadx
         ldb <z_fe
         bne z_fad1
z_fadcp   ldd <z_ae             FAC が 0
         std <z_fe
         ldd <z_am+1
         std <z_fm+1
         ldd <z_am+3
         std <z_fm+3
z_fadx    rts
z_fad1    subb <z_ae
         beq z_fad3
         bhs z_fad2
         negb                 大きいほうを FAC に
         pshs b
         ldd <z_ae
         ldx <z_fe
         std <z_fe
         stx <z_ae
         ldd <z_am+1
         ldx <z_fm+1
         std <z_fm+1
         stx <z_am+1
         ldd <z_am+3
         ldx <z_fm+3
         std <z_fm+3
         stx <z_am+3
         puls b
z_fad2    clr <z_ag
         cmpb #32
         bhi z_fadx
z_fad2a   cmpb #8              ARG を右へずらす
         blo z_fad2b
         lda <z_am+3
         sta <z_ag
         lda <z_am+2
         sta <z_am+3
         lda <z_am+1
         sta <z_am+2
         lda <z_am
         sta <z_am+1
         clr <z_am
         subb #8
         bra z_fad2a
z_fad2b   tstb
         beq z_fad4
z_fad2c   lsr <z_am
         ror <z_am+1
         ror <z_am+2
         ror <z_am+3
         ror <z_ag
         decb
         bne z_fad2c
         bra z_fad4
z_fad3    clr <z_ag
z_fad4    lda <z_fs
         eora <z_as
         bmi z_fad6
         ldd <z_fm+2           同じ符号: 足す
         addd <z_am+2
         std <z_fm+2
         ldd <z_fm
         adcb <z_am+1
         adca <z_am
         std <z_fm
         lda <z_ag
         sta <z_fg
         lbcc z_frnd
         ror <z_fm
         ror <z_fm+1
         ror <z_fm+2
         ror <z_fm+3
         ror <z_fg
         inc <z_fe
         lbeq z_fovf
         bra z_frnd
z_fad6    clra                 違う符号: 引く
         suba <z_ag
         sta <z_fg
         ldd <z_fm+2
         sbcb <z_am+3
         sbca <z_am+2
         std <z_fm+2
         ldd <z_fm
         sbcb <z_am+1
         sbca <z_am
         std <z_fm
         bcc z_fnrm
         com <z_fs             (指数が同じで小さかったとき)
         clra
         suba <z_fg
         sta <z_fg
         ldd #0
         sbcb <z_fm+3
         sbca <z_fm+2
         std <z_fm+2
         ldd #0
         sbcb <z_fm+1
         sbca <z_fm
         std <z_fm
z_fnrm    lda <z_fm             頭をそろえる
         bmi z_frnd
         ora <z_fm+1
         ora <z_fm+2
         ora <z_fm+3
         ora <z_fg
         beq z_fzer
z_fnrm1   tst <z_fm
         bne z_fnrm2
         ldb <z_fe
         subb #8
         bls z_fzer
         stb <z_fe
         ldd <z_fm+1
         std <z_fm
         lda <z_fm+3
         ldb <z_fg
         std <z_fm+2
         clr <z_fg
         bra z_fnrm1
z_fnrm2   tst <z_fm
         bmi z_frnd
         asl <z_fg
         rol <z_fm+3
         rol <z_fm+2
         rol <z_fm+1
         rol <z_fm
         dec <z_fe
         bne z_fnrm2
z_fzer    ldd #0
         std <z_fe
         std <z_fm+1
         std <z_fm+3
         rts
z_frnd    asl <z_fg             丸める
         bcc z_frnd1
         ldd <z_fm+2
         addd #1
         std <z_fm+2
         bcc z_frnd1
         ldd <z_fm
         addd #1
         std <z_fm
         bcc z_frnd1
         ror <z_fm
         inc <z_fe
         beq z_fovf
z_frnd1   rts
z_fovf    ldd #$FFFF           大きすぎる: いちばん大きい値
         sta <z_fe
         std <z_fm
         std <z_fm+2
         rts
*= fmul
z_fmul    lbsr z_farg
         lda <z_fe
         beq z_fmz
         lda <z_ae
         beq z_fmz
         lda <z_fs
         eora <z_as
         sta <z_fs
         clra
         ldb <z_fe
         addb <z_ae
         adca #0
         subd #128
         std <z_ex
         ldx #0
         stx <z_pr
         stx <z_pr+2
         stx <z_pr+4
         stx <z_pr+6
         ldb <z_fm+3           下のバイトから順に
         lbsr z_fm8
         lbsr z_fmsh
         ldb <z_fm+2
         lbsr z_fm8
         lbsr z_fmsh
         ldb <z_fm+1
         lbsr z_fm8
         lbsr z_fmsh
         ldb <z_fm
         lbsr z_fm8
         ldd <z_pr
         std <z_fm
         ldd <z_pr+2
         std <z_fm+2
         lda <z_pr+4
         sta <z_fg
         ldd <z_ex
         tst <z_fm
         bmi z_fmu1
         asl <z_fg
         rol <z_fm+3
         rol <z_fm+2
         rol <z_fm+1
         rol <z_fm
         subd #1
z_fmu1    tsta
         bmi z_fmz
         bne z_fmo
         tstb
         beq z_fmz
         stb <z_fe
         lbra z_frnd
z_fmo     lbra z_fovf
z_fmz     lbra z_fzer
z_fmsh    ldd <z_pr+3           右へ 8 ビット
         std <z_pr+4
         ldd <z_pr+1
         std <z_pr+2
         lda <z_pr
         sta <z_pr+1
         clr <z_pr
         rts
z_fm8     stb <z_mb             B * ARG を z_pr の上 5 バイトに足す
         bne z_fm81
         rts
z_fm81    lda <z_am+3
         mul
         addd <z_pr+3
         std <z_pr+3
         bcc z_fm82
         inc <z_pr+2
         bne z_fm82
         inc <z_pr+1
         bne z_fm82
         inc <z_pr
z_fm82    lda <z_am+2
         ldb <z_mb
         mul
         addd <z_pr+2
         std <z_pr+2
         bcc z_fm83
         inc <z_pr+1
         bne z_fm83
         inc <z_pr
z_fm83    lda <z_am+1
         ldb <z_mb
         mul
         addd <z_pr+1
         std <z_pr+1
         bcc z_fm84
         inc <z_pr
z_fm84    lda <z_am
         ldb <z_mb
         mul
         addd <z_pr
         std <z_pr
         rts
*= fdiv       ARG / FAC
z_fdiv    lbsr z_farg
         lda <z_fe
         lbeq z_fovf
         lda <z_ae
         lbeq z_fzer
         lda <z_fs
         eora <z_as
         sta <z_fs
         clra
         ldb <z_ae
         subb <z_fe
         sbca #0
         addd #129
         std <z_ex
         lda #33              1 ビットずつ 33 回
         sta <z_mb
         clr <z_fg
z_fdv1    ldd <z_am+2
         subd <z_fm+2
         tfr d,x
         ldd <z_am
         sbcb <z_fm+1
         sbca <z_fm
         bcs z_fdv2
z_fdv1a   std <z_am
         stx <z_am+2
         orcc #1
         bra z_fdv3
z_fdv2    andcc #$FE
z_fdv3    rol <z_pr+3
         rol <z_pr+2
         rol <z_pr+1
         rol <z_pr
         rol <z_fg
         dec <z_mb
         beq z_fdv5
         asl <z_am+3
         rol <z_am+2
         rol <z_am+1
         rol <z_am
         bcc z_fdv1
         ldd <z_am+2           (あふれた分があるので必ず引ける)
         subd <z_fm+2
         tfr d,x
         ldd <z_am
         sbcb <z_fm+1
         sbca <z_fm
         bra z_fdv1a
z_fdv5    asl <z_am+3           次の 1 ビットを丸めに (z_mb は 0)
         rol <z_am+2
         rol <z_am+1
         rol <z_am
         bcs z_fdv5a
         ldd <z_am+2
         subd <z_fm+2
         ldd <z_am
         sbcb <z_fm+1
         sbca <z_fm
         bcs z_fdv5b
z_fdv5a   lda #$80
         sta <z_mb
z_fdv5b   ldd <z_pr
         std <z_fm
         ldd <z_pr+2
         std <z_fm+2
         lda <z_fg             33 ビット目 = 1 なら 1 以上
         lsra
         bcc z_fdv6
         ror <z_fm
         ror <z_fm+1
         ror <z_fm+2
         ror <z_fm+3
         ror <z_fg
         ldd <z_ex
         bra z_fdv8
z_fdv6    lda <z_mb
         sta <z_fg
         ldd <z_ex
         subd #1
z_fdv8    tsta
         lbmi z_fzer
         lbne z_fovf
         tstb
         lbeq z_fzer
         stb <z_fe
         tst <z_fm
         lbmi z_frnd
         lbra z_fnrm
*= fcmp       ARG と FAC。B=-1 0 1 とフラグ
z_fcmp    lbsr z_farg
         ldb <z_ae
         bne z_fcm1
         ldb <z_fe             左が 0
         beq z_fcm9
         ldb <z_fs
         bpl z_fcmm
z_fcmp1   ldb #1
         rts
z_fcmm    ldb #-1
         rts
z_fcm1    ldb <z_fe
         bne z_fcm2
         ldb <z_as
         bpl z_fcmp1
         bra z_fcmm
z_fcm2    ldb <z_as
         eorb <z_fs
         bpl z_fcm3
         ldb <z_as
         bpl z_fcmp1
         bra z_fcmm
z_fcm3    lda <z_ae
         cmpa <z_fe
         bne z_fcm4
         ldd <z_am
         cmpd <z_fm
         bne z_fcm4
         ldd <z_am+2
         cmpd <z_fm+2
         bne z_fcm4
         clrb
z_fcm9    rts
z_fcm4    blo z_fcm5
         ldb <z_as
         bpl z_fcmp1
         bra z_fcmm
z_fcm5    ldb <z_as
         bpl z_fcmm
         bra z_fcmp1
*= utof       D (符号なし) を FAC に
z_utof    ldx #0
         lbra z_ultof
*= itof
z_itof    sta <z_fs
         bpl z_itof1
         nega
         negb
         sbca #0
z_itof1   ldx #0
         lbra z_ulf1
*= ltof       X:D を FAC に
z_ltof    pshs d
         tfr x,d
         sta <z_fs
         puls d
         bpl z_ulf1
         lbsr z_lneg
         bra z_ulf1
z_ultof   clr <z_fs
z_ulf1    std <z_fm+2
         stx <z_fm
         lda #160
         sta <z_fe
         clr <z_fg
         lbra z_fnrm
*= ftol       FAC を切り捨てて X:D に
z_ftol    lda <z_fe
         cmpa #129
         blo z_ftol0
         cmpa #160
         bhi z_ftolm
         nega
         adda #160            右へずらす数
         tfr a,b
z_ftol1   tstb
         beq z_ftol2
         lsr <z_fm
         ror <z_fm+1
         ror <z_fm+2
         ror <z_fm+3
         decb
         bra z_ftol1
z_ftol2   ldx <z_fm
         ldd <z_fm+2
         tst <z_fs
         bpl z_ftol9
         lbsr z_lneg
z_ftol9   rts
z_ftol0   ldx #0
         ldd #0
         rts
z_ftolm   ldx #$7FFF
         ldd #$FFFF
         rts
* ============================================================
* システムコール。引数はスタックに 2 バイトずつ。エラーなら errno に入れて -1
* ============================================================
*= errst
z_errst   clra
         std <_errno
         ldd #-1
         rts
*= open
_open    pshs y,u
         ldx 6,s
         lda 9,s
         os9 I$Open
z_opn1    puls y,u
         lbcs z_errst
         tfr a,b
         clra
         rts
*= creat      creat(name, mode)
_creat   pshs y,u
         ldx 6,s
         lda #2
         ldb 9,s
         os9 I$Create
         bcc z_crt9
         cmpb #218
         bne z_crt9
         ldx 6,s              もうあれば、空にして開き直す
         lda #2
         os9 I$Open
         bcs z_crt9
         ldx #0
         ldu #0
         ldb #2
         os9 I$SetStt
z_crt9    puls y,u
         lbcs z_errst
         tfr a,b
         clra
         rts
*= close
_close   lda 3,s
         os9 I$Close
         lbcs z_errst
         ldd #0
         rts
*= read       read(path, buf, n)
_read    pshs y,u
         lda 7,s
         ldx 8,s
         ldy 10,s
         os9 I$Read
z_rd1     bcc z_rd2
         cmpb #211
         bne z_rd3
         ldy #0
z_rd2     tfr y,d
         puls y,u,pc
z_rd3     puls y,u
         lbra z_errst
*= readln
_readln  pshs y,u
         lda 7,s
         ldx 8,s
         ldy 10,s
         os9 I$ReadLn
         lbra z_rd1
*= write
_write   pshs y,u
         lda 7,s
         ldx 8,s
         ldy 10,s
         os9 I$Write
         bcs z_wr3
         tfr y,d
         puls y,u,pc
z_wr3     puls y,u
         lbra z_errst
*= writeln
_writeln pshs y,u
         lda 7,s
         ldx 8,s
         ldy 10,s
         os9 I$WritLn
         bcs z_wl3
         tfr y,d
         puls y,u,pc
z_wl3     puls y,u
         lbra z_errst
*= dup
_dup     pshs y,u
         lda 7,s
         os9 I$Dup
         lbra z_opn1
*= seek0      _seek(path, long pos)
__seek   pshs y,u
         lda 7,s
         ldx 8,s
         ldu 10,s
         os9 I$Seek
         puls y,u
         lbcs z_errst
         ldd #0
         rts
*= gsize      long _gs_size(path)
__gs_size pshs y,u
         lda 7,s
         ldb #2
         os9 I$GetStt
         bra z_gst
*= gpos       long _gs_pos(path)
__gs_pos pshs y,u
         lda 7,s
         ldb #5
         os9 I$GetStt
z_gst     bcs z_gst1
         tfr u,d
         puls y,u,pc
z_gst1    puls y,u
         lbsr z_errst
         ldx #-1
         rts
*= gsother    getstat(code, path, buf)
_getstat pshs y,u
         ldb 7,s
         lda 9,s
         ldx 10,s
         ldy #16
         os9 I$GetStt
         puls y,u
         lbcs z_errst
         ldd #0
         rts
*= setstat
_setstat pshs y,u
         ldb 7,s
         lda 9,s
         ldx 10,s
         ldy #16
         os9 I$SetStt
         puls y,u
         lbcs z_errst
         ldd #0
         rts
*= unlink
_unlink  pshs y,u
         ldx 6,s
         os9 I$Delete
         puls y,u
         lbcs z_errst
         ldd #0
         rts
*= mknod      mknod(name, mode)
_mknod   pshs y,u
         ldx 6,s
         ldb 9,s
         os9 I$MakDir
         puls y,u
         lbcs z_errst
         ldd #0
         rts
*= chdir
_chdir   pshs y,u
         ldx 6,s
         lda #$81
         os9 I$ChgDir
         puls y,u
         lbcs z_errst
         ldd #0
         rts
*= chxdir
_chxdir  pshs y,u
         ldx 6,s
         lda #$84
         os9 I$ChgDir
         puls y,u
         lbcs z_errst
         ldd #0
         rts
*= os9fork    os9fork(name, paramsize, param, type, lang, datasize)
_os9fork pshs y,u
         ldx 6,s
         ldy 8,s
         ldu 10,s
         lda 13,s
         asla
         asla
         asla
         asla
         ora 15,s
         ldb 17,s
         os9 F$Fork
         lbra z_opn1
*= chain
_chain   ldx 2,s
         ldd 4,s
         ldu 6,s
         pshs d
         lda 11,s
         asla
         asla
         asla
         asla
         ora 13,s
         ldb 15,s
         puls y
         os9 F$Chain
         os9 F$Exit
*= wait       wait(&status)
_wait    pshs y,u
         os9 F$Wait
         puls y,u
         lbcs z_errst
         ldx 2,s
         beq z_wait1
         pshs d
         clra
         std ,x
         puls d
z_wait1   tfr a,b
         clra
         rts
*= kill
_kill    lda 3,s
         ldb 5,s
         os9 F$Send
         lbcs z_errst
         ldd #0
         rts
*= getpid
_getpid  pshs y,u
         os9 F$ID
         tfr a,b
         clra
         puls y,u,pc
*= getuid
_getuid  pshs y,u
         os9 F$ID
         tfr y,d
         puls y,u,pc
*= setpr
_setpr   lda 3,s
         ldb 5,s
         os9 F$SPrior
         lbcs z_errst
         ldd #0
         rts
*= tsleep     1/60 秒の数だけ眠る
_tsleep  pshs y,u
         ldx 6,s
         os9 F$Sleep
         tfr x,d
         puls y,u,pc
*= icpt       intercept(func)
_intercept pshs y,u
         ldd 6,s
         std z_icfn,y
         leau ,y
         leax z_icin,pcr
         os9 F$Icpt
         clra
         clrb
         puls y,u,pc
z_icin    leay ,u
         tfr u,d
         tfr a,dp
         ldb R$B,s
         clra
         ldx z_icfn,y
         beq z_icin1
         pshs d
         jsr ,x
         leas 2,s
z_icin1   rti
*= modlink    modlink(name, type, lang) → 見出しの番地
_modlink pshs y,u
         ldx 6,s
         lbsr z_mtyp
         os9 F$Link
z_mlk1    tfr u,d
         puls y,u
         lbcs z_errs2
         rts
z_mtyp    lda 11,s
         asla
         asla
         asla
         asla
         ora 13,s
         rts
z_errs2   ldb #221
         lbra z_errst
*= modload
_modload pshs y,u
         ldx 6,s
         lda 9,s
         asla
         asla
         asla
         asla
         ora 11,s
         os9 F$Load
         bcs z_mlo1
         tfr u,d
         puls y,u,pc
z_mlo1   puls y,u
         lbra z_errst
*= munlink
_munlink pshs y,u
         ldu 6,s
         os9 F$UnLink
         puls y,u
         lbcs z_errst
         ldd #0
         rts
*= getime
_getime  pshs y,u
         ldx 6,s
         os9 F$Time
         puls y,u
         ldd #0
         rts
*= ssize      _memsz(n) F$Mem で n バイトに → 実際の上端
__memsz  pshs y,u
         ldd 6,s
         os9 F$Mem
         tfr y,d
         puls y,u
         bcs z_msz1
         rts
z_msz1    ldd #0
         rts
*= os9call    _os9(code, regs)  regs: cc a b dp x y u
__os9    pshs y,u
         ldu 8,s
         ldb 7,s
         lda #$39
         exg a,b
         pshs d               code, rts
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
         lda ,u
         bita #1
         puls y,u
         bne z_os91
         ldd #0
         rts
z_os91    ldx 4,s
         ldb 2,x
         lbra z_errst
*= xexit
__exit   ldb 3,s
         os9 F$Exit
*= setjmp
_setjmp  ldx 2,s
         stu ,x
         sts 2,x
         ldd ,s
         std 4,x
         ldd #0
         rts
*= longjmp
_longjmp ldx 2,s
         ldd 4,s
         bne z_ljm1
         incb
z_ljm1    ldu ,x
         lds 2,x
         ldx 4,x
         stx ,s
         rts
*= strlen
_strlen  ldx 2,s
z_strl1   tst ,x+
         bne z_strl1
         tfr x,d
         subd 2,s
         subd #1
         rts
*= strcpy
_strcpy  pshs u
         ldu 4,s
         ldx 6,s
z_strc1   lda ,x+
         sta ,u+
         bne z_strc1
         ldd 4,s
         puls u,pc
*= strcmp
_strcmp  pshs u
         ldx 4,s
         ldu 6,s
z_strm1   ldb ,x+
         beq z_strm2
         cmpb ,u+
         beq z_strm1
         leau -1,u
z_strm2   subb ,u
         sex
         bcc z_strm3
         lda #-1
         bra z_strm4
z_strm3   clra
z_strm4   puls u,pc
*= memcpy
_memcpy  pshs y,u
         ldu 6,s
         ldx 8,s
         ldy 10,s
         beq z_mcp2
z_mcp1    lda ,x+
         sta ,u+
         leay -1,y
         bne z_mcp1
z_mcp2    ldd 6,s
         puls y,u,pc
*= memset
_memset  pshs y
         ldx 4,s
         ldb 7,s
         ldy 8,s
         beq z_mst2
z_mst1    stb ,x+
         leay -1,y
         bne z_mst1
z_mst2    ldd 4,s
         puls y,pc
*= stkov
z_stkov   leax z_stkm,pcr
         ldy #40
         lda #2
         os9 I$WritLn
         ldb #240
         os9 F$Exit
z_stkm    fcc "**** STACK OVERFLOW ****"
         fcb 13
*= sbrk       記憶を後ろへ n バイトのばす。前の終わりを返す
_sbrk    pshs y,u
         ldd <z_memend
         tfr d,u
         addd 6,s
         bcs z_sbrk1
         pshs d
         os9 F$Mem
         puls d
         bcs z_sbrk1
         std <z_memend
         tfr u,d
         puls y,u,pc
z_sbrk1   ldb #207
         puls y,u
         lbra z_errst
*= modcall    modcall(見出し, 値) 部品の入口を D=値 で呼ぶ
_modcall pshs y,u,dp
         ldx 7,s
         ldd 9,x
         leax d,x
         ldd 9,s
         jsr ,x
         puls y,u,dp,pc
*= fld5       BASIC09 の REAL (指数 2 の補数、仮数、最後のビットが符号)
z_fld5   ldd ,x
         tstb
         beq z_fld50
         eora #$80
         std <z_fe
         ldd 2,x
         std <z_fm+1
         lda 4,x
         clrb
         lsra
         rorb
         asla
         std <z_fm+3
         rts
z_fld50  lbra z_fzer
*= fst5
z_fst5   ldd <z_fm+2          31 ビットに丸める
         addd #1
         std <z_fm+2
         bcc z_fst51
         ldd <z_fm
         addd #1
         std <z_fm
         bcc z_fst51
         ror <z_fm
         inc <z_fe
z_fst51  lda <z_fe
         beq z_fst50
         eora #$80
         ldb <z_fm
         std ,x
         lda <z_fm+1
         sta 2,x
         lda <z_fm+2
         ldb <z_fm+3
         andb #$FE
         tst <z_fs
         bpl z_fst52
         incb
z_fst52  std 3,x
         rts
z_fst50  clra
         clrb
         std ,x
         std 2,x
         sta 4,x
         rts
*= xcall      _xcall(n, 番地, 大きさ, ...) _xent の部品を BASIC09 の決まりで呼ぶ。戻り A=CC B=エラー
__xcall  pshs y,u,dp
         ldb 8,s
         lda #4
         mul
         addd #9
         leax d,s
         ldb 8,s
         aslb
         incb
z_xc1    ldu ,--x
         pshs u
         decb
         bne z_xc1
         ldx __xent,y
         jsr ,x
         tfr cc,a
         tfr d,x
         ldb 1,s
         lda #4
         mul
         addd #2
         leas d,s
         tfr x,d
         puls y,u,dp,pc
*= devio      _dput(c) _dget() 開発用の装置
__dput   lda 3,s
         sta $FD30
         rts
__dget   clra
         ldb $FD30
         rts
*= spread     _spread(引数の並び, 関数) n と引数を積み直して呼ぶ
__spread pshs u
         ldx 4,s
         ldu 4,s
         ldb 1,x
         lda #4
         mul
         addd #2
         leax d,x
         ldd 6,s
         pshs d,u
         tfr s,u
z_spr1   ldd ,--x
         pshs d
         cmpx 2,u
         bne z_spr1
         jsr [,u]
         leas 4,u
         puls u,pc
*= fcb        B を FAC に
z_fcb    sex
         lbra z_itof
*= fl5p
z_fl5p   lbsr z_fld5
         lbra z_fpsh
*= ix         添字の検査。後ろに続く 2 バイトが要素の数
z_ix     ldx ,s
         cmpd ,x++
         bhs z_ix1
         stx ,s
         rts
z_ix1    ldd #55
         pshs d
         lbsr __err
*= st         文の始まり。後ろに続く 2 バイトが文の番号
z_st     ldx ,s
         ldd ,x++
         stx ,s
         std __ln,y
         ldd __tr,y
         beq z_st1
         lbsr __tc
z_st1    rts
*= x_pS
z_X_pS pshs x
         lbsr __pS
         leas 2,s
         rts
*= x_plit
z_X_plit pshs x
         lbsr __plit
         leas 2,s
         rts
*= d_pI
z_D_pI pshs d
         lbsr __pI
         leas 2,s
         rts
*= d_pL
z_D_pL pshs d
         lbsr __pL
         leas 2,s
         rts
*= d_pt
z_D_pt pshs d
         lbsr __pt
         leas 2,s
         rts
*= d_schr
z_D_schr pshs d
         lbsr __schr
         leas 2,s
         rts
*= d_sstI
z_D_sstI pshs d
         lbsr __sstI
         leas 2,s
         rts
*= d_slen
z_D_slen pshs d
         lbsr __slen
         leas 2,s
         rts
*= d_sval
z_D_sval pshs d
         lbsr __sval
         leas 2,s
         rts
*= d_xk
z_D_xk pshs d
         lbsr __xk
         leas 2,s
         rts
*= f_fix
z_F_fix lbsr z_fpar
         lbsr __fix
         leas 8,s
         rts
*= f_int
z_F_int lbsr z_fpar
         lbsr __int
         leas 8,s
         rts
*= f_rnd
z_F_rnd lbsr z_fpar
         lbsr __rnd
         leas 8,s
         rts
*= f_pR
z_F_pR lbsr z_fpar
         lbsr __pR
         leas 8,s
         rts
*= f_sqt
z_F_sqt lbsr z_fpar
         lbsr __sqt
         leas 8,s
         rts
*= f_sin
z_F_sin lbsr z_fpar
         lbsr __sin
         leas 8,s
         rts
*= f_cos
z_F_cos lbsr z_fpar
         lbsr __cos
         leas 8,s
         rts
*= f_tan
z_F_tan lbsr z_fpar
         lbsr __tan
         leas 8,s
         rts
*= f_atn
z_F_atn lbsr z_fpar
         lbsr __atn
         leas 8,s
         rts
*= f_asn
z_F_asn lbsr z_fpar
         lbsr __asn
         leas 8,s
         rts
*= f_acs
z_F_acs lbsr z_fpar
         lbsr __acs
         leas 8,s
         rts
*= f_lg
z_F_lg lbsr z_fpar
         lbsr __lg
         leas 8,s
         rts
*= f_sgR
z_F_sgR lbsr z_fpar
         lbsr __sgR
         leas 8,s
         rts
*= f_sstR
z_F_sstR lbsr z_fpar
         lbsr __sstR
         leas 8,s
         rts
*= f_yR
z_F_yR lbsr z_fpar
         lbsr __yR
         leas 8,s
         rts
*= svi        文字列の変数の写しを作る。X=番地、後ろに最大の長さ
z_sv     ldd [,s]
         pshs d
         pshs x
         lbsr __sv
         leas 4,s
         puls x
         leax 2,x
         jmp ,x
*= pcall      手続きの値を呼ぶ。X=入口 D=相手のデータの場所。戻り番地と自分の Y は別の置き場へ
z_pcall  pshs u
         pshs d
         ldu <z_lsp
         ldd 4,s
         std ,u++
         sty ,u++
         stu <z_lsp
         cmpu <z_lse
         bhs z_pcov
         puls y
         puls u
         leas 2,s
         jsr ,x
         leas -2,s
         pshs d,x
         ldx <z_lsp
         ldy ,--x
         ldd ,--x
         stx <z_lsp
         std 4,s
         puls d,x,pc
z_pcov   lbra z_stkov
*= pv         _pv(手続き) 手続きの値 (入口と Y)
__pv     ldx 2,s
         tfr y,d
         rts
*= gldv       一緒に動いている主なモジュールの窓口
__m2gv   ldx <z_ldv
         ldd <z_ldv+2
         rts
*= sldv
__m2sv   ldd 2,s
         std <z_ldv
         ldd 4,s
         std <z_ldv+2
         rts
*= slnk       _m2ls(置き場, 終わり)
__m2ls   ldd 2,s
         std <z_lsp
         ldd 4,s
         std <z_lse
         rts
*= m2hd       モジュールの頭の番地 / 名前の番地
__m2hd   leax 0,pcr
         tfr x,d
         rts
__m2nm   leax modnam,pcr
         tfr x,d
         rts
*= ixm        添字の検査。後ろに要素の数と行番号
z_ixm    ldx ,s
         cmpd ,x
         bhs z_ixm1
         leax 4,x
         stx ,s
         rts
z_ixm1   ldd 2,x
         pshs d
         ldd #1
         pshs d
         lbsr __m2e
*= m2ca       開いた配列の写しをスタックに作る _m2ca(番地, 大きさ)
__m2ca   sty <z_la
         stu <z_la+2
         ldy 2,s
         ldd 4,s
         std <z_lb
         ldx ,s
         tfr s,d
         addd #6
         subd <z_lb
         tfr d,u
         subd <z_stklim
         blo z_m2ov
         cmpd #40
         blo z_m2ov
         leas -4,u
         pshs u
         ldd <z_lb
         beq z_m2ca2
         pshs d
z_m2ca1  lda ,y+
         sta ,u+
         ldd ,s
         subd #1
         std ,s
         bne z_m2ca1
         leas 2,s
z_m2ca2  puls d
         ldy <z_la
         ldu <z_la+2
         jmp ,x
z_m2ov   lbra z_stkov
*= m2tr       TRANSFER(p1, p2)
__m2tr   pshs y,u
         ldd <z_lsp
         pshs d
         ldd <z_lse
         pshs d
         ldd <z_stklim
         pshs d
         ldx [14,s]
         sts [12,s]
         tfr x,s
         puls d
         std <z_stklim
         puls d
         std <z_lse
         puls d
         std <z_lsp
         puls y,u,pc
*= m2np       NEWPROCESS(手続き long, 場所, 大きさ, 変数)
__m2np   pshs u
         ldd 8,s
         addd 10,s
         tfr d,u              U=場所の上端
         ldd 6,s
         pshu d
         ldd 4,s
         pshu d
         leax z_cor,pcr
         pshu x
         ldd ,s
         pshu d
         pshu y
         ldx 8,s              下の 130 バイトは手続きの戻り番地の置き場
         pshu x
         leax 128,x
         pshu x
         leax 40,x
         pshu x
         stu [12,s]
         puls u,pc
z_cor    puls x
         puls d
         lbsr z_pcall
         clra
         clrb
         pshs d
         ldb #5
         pshs d
         lbsr __m2e
