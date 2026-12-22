import {boot,tester} from './harness.mjs';const T=tester(),{M,c,run,type}=boot();const scr=()=>M.text().trimEnd(),has=(s,m)=>T.ok(scr().includes(s),(m||'')+' ['+s+']\n'+scr()),cls=()=>M.t.clear();
run();has('RETRO-6809 MONITOR');type('?\r');has('DISASSEMBLE');cls();type('1000:86 05 C6 03 4C 5A 26 FC 8E 12 34 39\rL 1000\r');has('1000  8605        LDA   #$05');has('BNE   $1004');cls();type('S 1000\rS\r');has('A=05 B=03');type('K 1008\rG 1000\r');has('* BREAK');has('A=08');has('1008  LDX   #$1234');cls();type('G\r');T.ok(scr().endsWith('*'),'続き');type('R X 5678\rR\r');has('X=5678');cls();type('U\rF 2000 200F 41\rM 2000 2007 3000\rD 3000 300F\r');has('3000  41 41 41 41 41 41 41 41  ');has('AAAAAAAA');T.ok(M.rdm(0x1008)===0x8e,'ブレークポイントが残る');cls();type('ZZ\r');has('?');type('1001:1\bA\r');
const run1=s=>{const r=Asm6809.assemble(s.src);T.ok(!r.errors.length,s.name+JSON.stringify(r.errors));for(const[a,v]of r.bytes)M.wrm(a,v);cls();type('G 1000\r')};
run1(SAMPLES[0]);has('HELLO, WORLD!  THIS IS A 6809.\n*');run1(SAMPLES[1]);has('@ABCDEFG');T.ok(new Set(M.t.at.slice(0,2000)).size>=7,'色 '+[...new Set(M.t.at)]);console.log(scr());run1(SAMPLES[2]);T.ok(M.t.gr.some(x=>x===2)&&M.t.gr[320]!==0,'線');T.ok(M.t.gr[199*640+32]!==0,'最初の線の終わり');run1(SAMPLES[3]);has('0002 0003 0005 0007 0011');has('0997');T.ok((scr().match(/\d{4}/g)||[]).length>=168,'素数の数 '+(scr().match(/\d{4}/g)||[]).length);
// 中断・割り込み・MMR
type('1000:20 FE\r');M.paste('G 1000\r');for(let i=0;i<5000;i++)c.step();T.ok(c.pc===0x1000,'無限ループ');M.reset('mon');run();has('MONITOR');
const asm=s=>{const r=Asm6809.assemble(s);if(r.errors.length)console.log(r.errors);for(const[a,v]of r.bytes)M.wrm(a,v)};
asm(` org $1000
 ldx #ISR
 stx $EFE6
 clr $2000
 lda #1
 sta $FD04
 andcc #$EF
L lda $2000
 cmpa #30
 blo L
 clr $FD04
 orcc #$10
 rts
ISR lda $FD03
 inc $2000
 rti
`);const t0=c.cycles;cls();type('G 1000\r');T.ok(Math.abs((c.cycles-t0)/33333-30)<3,'1/60 秒の割り込み '+(c.cycles-t0)/33333);
asm(` org $1000
 ldx #0
I tfr x,d
 orb #$30
 stb $FD80,x
 leax 1,x
 cmpx #16
 bne I
 lda #$80
 sta $FD93
 lda #$10
 sta $FD88
 lda #$55
 sta $8000
 lda #$11
 sta $FD88
 lda #$66
 sta $8000
 lda #$10
 sta $FD88
 lda $8000
 clr $FD93
 sta $2001
 rts
`);type('G 1000\r');T.ok(M.rdm(0x2001)===0x55&&M.ram[0x10000]===0x55&&M.ram[0x11000]===0x66,'MMR');
// SWI2・SWI3・NMI・FIRQ・SYNC・CWAI
{const m=new Uint8Array(65536),k=new CPU6809({rd:a=>m[a],wr:(a,v)=>{m[a]=v}});[[0xfff2,0x3000],[0xfff4,0x3100],[0xfff6,0x3200],[0xfff8,0x3300],[0xfffa,0x3400],[0xfffc,0x3500],[0xfffe,0x1000]].forEach(([a,v])=>{m[a]=v>>8;m[a+1]=v&255;m[v]=0x3b});k.reset();T.ok(k.pc===0x1000&&k.cc===0x50,'リセット');const P=(...b)=>{m.set(b,0x1000);k.pc=0x1000};k.s=0x2000;P(0x10,0x3f,0x12);let y=k.cycles;k.step();T.ok(k.pc===0x3100&&k.s===0x1ff4&&k.cycles-y===20,'SWI2');k.step();T.ok(k.pc===0x1002&&k.s===0x2000,'RTI');P(0x11,0x3f);k.step();T.ok(k.pc===0x3000,'SWI3');k.step();k.cc=0;P(0x3f);k.step();T.ok(k.pc===0x3400&&(k.cc&0x50)===0x50,'SWI');k.step();
P(0x12,0x12);k.nmiArm=false;k.nmi();k.step();T.ok(k.pc===0x1001,'NMI は S を入れるまで無効');k.nmiArm=true;k.nmi();k.step();T.ok(k.pc===0x3500,'NMI');k.step();k.cc=0;k.firq=true;P(0x12);k.step();T.ok(k.pc===0x3200&&k.s===0x1ffd,'FIRQ');k.firq=false;k.step();T.ok(k.pc===0x1000&&k.s===0x2000,'FIRQ から戻る');P(0x13,0x12);k.cc=0x50;k.step();k.step();T.ok(k.wait===1,'SYNC');k.irq=true;k.step();T.ok(k.pc===0x1002,'SYNC は止めた割り込みでも進む');k.irq=false;P(0x3c,0xef,0x12);k.cc=0x50;k.step();k.step();T.ok(k.wait===2&&k.s===0x1ff4,'CWAI');k.irq=true;k.step();T.ok(k.pc===0x3300&&k.s===0x1ff4,'CWAI から割り込み');k.irq=false;k.step();T.ok(k.pc===0x1002&&k.s===0x2000,'CWAI から戻る')}
// 絵
M.t.reset();for(const ch of'\x1bGF10,10,20,20,3;\x1bGC320,100,80,5;\x1bGT320,100,6;AB\x1bGP5,5;')M.t.put(ch.charCodeAt(0));T.ok(M.t.gr[15*640+15]===3&&M.t.gr[100*640+320]===6&&M.t.gr[100*640+400]===5&&M.t.gr[100*640+402]===0&&M.t.gr[5*640+5]===7&&scr()==='AB','絵の命令');const px=new Uint32Array(128000);M.draw(px);T.ok(new Set(px).size>=5,'描画');T.end('モニターと機械');
