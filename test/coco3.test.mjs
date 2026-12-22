// CoCo 3 の回路のテスト。小さな起動ディスクを自分で組み立てて動かす。引数に NitrOS-9 の起動ディスクを渡すと、それも起動してみる
import fs from 'node:fs';import{boot,tester}from'./harness.mjs';
const{M,c}=boot(['rbf.js']),T=tester(),run=s=>{const e=c.cycles+s*1789773;while(c.cycles<e){c.step();if(c.cycles>=M.next)M.event()}};
const disk=(src,sides=2)=>{const d=new Uint8Array(40*18*sides*256),r=Asm6809.assemble(' org $2600\n fcc "OS"\n'+src);if(r.errors.length)console.log(r.errors);const at=34*18*sides*256;for(const[a,v]of r.bytes)d[at+a-0x2600]=v;return d},go=(src,sides,s=.5)=>{M.disks[3]={data:disk(src,sides)};M.reset('nos9');run(s);return M.co},rd=(a,n)=>Array.from({length:n},(_,i)=>M.co.ram[a+i]);
// MMU、いつも見える FE00、飛び先
let C=go(` orcc #$50\n clr $FFDF\n lda #$0C\n sta $FFA4\n lda #$AA\n sta $8000\n lda #$0D\n sta $FFA4\n lda #$BB\n sta $8000\n lda #$01\n sta $FF91\n lda #$20\n sta $FFAC\n lda #$CC\n sta $9FFF\n clr $FF91\n lda #$05\n sta $FFA7\n lda #$DD\n sta $FE10\n lda #$44\n sta $FF90\n lda #$EE\n sta $FE10\n ldd $FFF8\n std $2000\nw bra w\n`);
T.ok(rd(0x18000,1)[0]===0xaa&&rd(0x1a000,1)[0]===0xbb,'MMU');T.ok(rd(0x41fff,1)[0]===0xcc,'もう 1 組の MMU');T.ok(rd(0x7fe10,1)[0]===0xdd&&rd(0xbe10,1)[0]===0xee,'FE00 の固定');T.ok(rd(0x72000,2).join()==='254,247','IRQ の飛び先');
// 画面の割り込みとタイマー: 1 秒の数
C=go(` orcc #$50\n clr $FFDF\n lda #$7E\n sta $FEF7\n ldx #irq\n stx $FEF8\n clra\n clrb\n std $2000\n std $2002\n lda #$6C\n sta $FF90\n lda #$20\n sta $FF91\n lda #$28\n sta $FF92\n ldd #$0D\n lda #$0D\n sta $FF94\n lda #$F9\n sta $FF95\n lda #$0D\n sta $FF94\n andcc #$EF\nw bra w\nirq lda $FF92\n bita #8\n beq n\n ldx $2000\n leax 1,x\n stx $2000\nn bita #$20\n beq m\n ldx $2002\n leax 1,x\n stx $2002\nm rti\n`,2,1);
{const[a,b,d,e]=rd(0x72000,4),v=a<<8|b,t=d<<8|e;T.ok(v>=59&&v<=61,'VBORD '+v);T.ok(Math.abs(t-1000)<=4,'タイマー '+t)}
// フロッピー: 面の切り替えと NMI、書き込み
const rw=(cmd,buf)=>` ldb #${cmd}\n stb $FF48\n ldb #$79\n stb $FF40\n lbsr dly\n orb #$80\n stb $FF40\n ldx #${buf}\n`;
const S=` orcc #$50\n clr $FFDF\n lds #$1F00\n lda #$7E\n sta $FEFD\n ldx #nmi\n stx $FEFE\n lda #$09\n sta $FF40\n lda #3\n sta $FF48\nb0 lda $FF48\n bita #1\n bne b0\n lda #7\n sta $FF4B\n lda #$13\n sta $FF48\nb1 lda $FF48\n bita #1\n bne b1\n lda #5\n sta $FF4A\n leay r1,pcr\n${rw('$80','$3000')}l1 lda $FF4B\n sta ,x+\n bra l1\nr1 lda #6\n sta $FF4A\n leay r2,pcr\n${rw('$A0','$3000')}l2 lda ,x+\n sta $FF4B\n bra l2\nr2 lda $FF48\n sta $2000\nw bra w\nnmi leas 12,s\n jmp ,y\ndly lbsr d2\nd2 lbsr d3\nd3 rts\n`;
{const lsn=(7*2+1)*18+4;M.disks[3]={data:disk(S)};const d=M.disks[3].data;for(let i=0;i<256;i++)d[lsn*256+i]=i*7&255;M.reset('nos9');run(1);T.ok(rd(0x73000,256).every((v,i)=>v===(i*7&255)),'読み込み');T.ok(d.subarray(lsn*256+256,lsn*256+512).every((v,i)=>v===(i*7&255)),'書き込み');T.ok(M.disks[3].dirty&&d[lsn*256+512]===0,'書いた印');T.ok((rd(0x72000,1)[0]&0x9d)===0,'状態')}
// 文字の画面とキー
C=go(` orcc #$50\n clr $FFDF\n lda #$4C\n sta $FF90\n lda #3\n sta $FF98\n lda #$15\n sta $FF99\n ldd #$E800\n std $FF9D\n lda #$3F\n sta $FFB8\n clr $FFB0\n ldx #$4000\n lda #$3A\n sta $FFA2\n ldd #$2000\nz std ,x++\n cmpx #$5000\n bne z\n ldx #$4000\n leay t,pcr\nl lda ,y+\n beq k\n sta ,x++\n bra l\nk lda #0\n sta $FF03\n lda #$FF\n sta $FF02\n lda #4\n sta $FF03\n sta $FF01\nq lda #$FD\n sta $FF02\n lda $FF00\n bita #1\n bne q\n lda #$7F\n sta $FF02\n lda $FF00\n sta $2000\nw bra w\nt fcc "Hi `+'^'+`"\n fcb $60,$7F,0\n`);
T.ok(M.text().startsWith('Hi '),'文字の画面 '+JSON.stringify(M.text().slice(0,20)));T.ok(M.text().split('\n')[0].endsWith('^_'),'GIME の字の並び '+JSON.stringify(M.text().split('\n')[0]));M.paste('A');run(.2);T.ok((rd(0x72000,1)[0]&0x40)===0,'SHIFT+A');{const p=new Uint32Array(640*225);M.draw(p);const s=new Set(p);T.ok(s.size===2&&s.has(0xffffffff),'色 '+s.size)}
// 起動できないとき
M.disks[3]=null;M.reset('nos9');run(.1);T.ok(/NO DISK/.test(M.text()),'ディスクなし');M.disks[3]={data:new Uint8Array(368640)};M.reset('nos9');run(.1);T.ok(/NOT A BOOTABLE/.test(M.text()),'起動トラックなし');
// JVC の見出し、面の数
T.ok(CocoGeo({data:new Uint8Array(184320)}).sides===1&&CocoGeo({data:new Uint8Array(737280)}).sides===2,'大きさから面の数');
// DriveWire
{M.reset('nos9');const C=M.co,I=(...b)=>{b.forEach(v=>C.dwIn(v));return C.dw.out.splice(0)};const d=M.disks[3].data;for(let i=0;i<256;i++)d[5*256+i]=i;let o=I(0xd2,0,0,0,5);T.ok(o.length===256&&o[9]===9,'DW 読み込み');T.ok(I(0x7f,0x80)[0]===0,'DW 合計');I(0xd2,0,0,0,5);T.ok(I(0,0)[0]===0xf3,'DW 合計の誤り');T.ok(I(0x57,0,0,0,6,...Array(256).fill(1),1,0)[0]===0&&d[6*256+9]===1,'DW 書き込み');T.ok(I(0x23).length===6,'DW 時計')}
// ほかの機械に戻しても動く
M.reset('mon');T.ok(M.rdm(0xf000)===M.rom[0]&&c.bus===M,'モニターに戻る');
if(process.argv[2]){M.disks[3]={data:new Uint8Array(fs.readFileSync(process.argv[2]))};M.reset('nos9');run(20);console.log(M.text().trimEnd());T.ok(/9/.test(M.text())&&c.bad===0,'NitrOS-9')}
T.end('CoCo 3 の回路');
