// 逆アセンブルした文を組み立て直して、元のバイト列になるか
import '../asm.js';const A=Asm6809;let n=0,bad=0;const ok=(c,m)=>{n++;if(!c){bad++;if(bad<30)console.log('NG',m)}};
const asm=(t,o)=>A.assemble(t,o),hx=b=>[...b].map(x=>A.hex(x,2)).join('');
for(let p of[-1,0x10,0x11])for(let o=0;o<256;o++)for(let k=0;k<256;k+=(o>>4===6||o>>4===10||o>>4===14||o>=0x30&&o<0x34)?1:o===0x1f||o===0x1e||o>=0x34&&o<0x38?7:85){const b=(p<0?[o]:[p,o]).concat([k,0x12,0x34]),m=new Uint8Array(65536);m.set(b,0x4000);const d=A.dis(a=>m[a],0x4000);if(d.t.startsWith('FCB')||/\?/.test(d.t))continue;if(o===0x3f&&p===0x10)continue;
let t=d.t;const r=asm(' ORG $4000\n '+t+'\n'),g=[...r.bytes.values()];if(r.errors.length){ok(/大きさの違う/.test(r.errors[0].msg),t+' '+r.errors[0].msg);continue}
// 同じ意味で短い形になるものは、もう一度逆アセンブルして比べる
const m2=new Uint8Array(65536);m2.set(g,0x4000);const d2=A.dis(a=>m2[a],0x4000);ok(hx(g)===hx(b.slice(0,d.n))||norm(d2.t)===norm(t),t+' → '+hx(g)+' '+d2.t+' / '+hx(b.slice(0,d.n)))}
function norm(t){return t.replace(/([-,[ ])\$?0*([0-9A-F]+),/g,(m,a,v)=>a+(/^\d+$/.test(v)&&!m.includes('$')?+v:parseInt(v,16))+',').replace(/\[?0,/,x=>x.replace('0,',',')).replace(/ 0,/,' ,')}
const T=(s,w)=>{const r=asm(s);ok(!r.errors.length&&hx(r.bytes.values())===w,s+' → '+hx(r.bytes.values())+' '+JSON.stringify(r.errors))};
T(' org 0\n lda #$12\n ldb <$34\n ldx >$0056\n std ,x++\n ldd [$1234]\n','8612D634BE0056ED81EC9F1234');T('A equ 5\n org $100\nL lda A\n bra L\n lbra L\n leax L,pcr\n','960520FC16FFF9308CF6');T(' fcc "AB"\n fcs /CD/\n fcb 1,$2,%11,\'Z\n fdb L+1,*\nL nop\n','414243C40102035A000D000812');
T(' pshs a,b,x,pc\n puls d,x,pc\n tfr d,x\n exg a,dp\n','349635961F011E8B');T(' lda 5,x\n lda -17,y\n lda 200,u\n lda $1234,s\n lda b,x\n lda ,--y\n lda [,x]\n lda [5,x]\n','A605A6A8EFA6C900C8A6E91234A685A6A3A694A69805');T(' ifeq 0\n nop\n else\n rts\n endc\n ifne 0\n rts\n endc\nM macro\n lda #\\1\n endm\n M 7\n','128607');T(' os9 F$Exit\n os9 I$WritLn\n','103F06103F8C');T(' orcc #$50\n andcc #$AF\n cwai #0\n sync\n swi2\n','1A501CAF3C0013103F');
// モジュール: 見出しの検査と CRC
{const r=asm(' nam Hello\nname fcs /x/\n',{os9:1});const s=` mod eom,name,$11,$81,start,size\n rmb 200\nsize equ .\nname fcs /Hello/\n fcb 1\nstart leax msg,pcr\n ldy #20\n lda #1\n os9 I$WritLn\n clrb\n os9 F$Exit\nmsg fcc /Hello/\n fcb 13\n emod\neom equ *\n`,q=asm(s);ok(!q.errors.length&&q.mods.length===1,'mod '+JSON.stringify(q.errors));const b=q.mods[0];if(b){let p=0;for(let i=0;i<9;i++)p^=b[i];ok(p===255,'見出しの検査');ok(A.crc(b)===0x800fe3,'CRC '+A.hex(A.crc(b),6));ok((b[2]<<8|b[3])===b.length,'大きさ '+b.length);ok((b[11]<<8|b[12])===200,'データの大きさ')}}
for(const[s,w]of[[' lda #300\n','1 バイト'],[' foo\n','知らない'],[' bra $4000\n','遠すぎます'],[' lda NONE\n','未定義'],['A equ 1\nA equ 2\n','二重'],[' tfr a,x\n','大きさの違う'],[' sta #1\n','使えません'],[' ifeq 0\n','ENDC']]){const r=asm(s);ok(r.errors.length&&r.errors[0].msg.includes(w),s+JSON.stringify(r.errors))}
console.log(n+' 件',bad?'失敗 '+bad:'すべて成功');process.exitCode=bad?1:0;
