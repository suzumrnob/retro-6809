// 端末のキー、タイマー、時計、モニター装置
(function(G){
const H=Asm6809.hex;
// ===== モニター装置 =====
// ROM は 1 行を打たせてここへ送り、返ってきた文字を画面に出すだけ。逆アセンブルや 1 命令実行はここで行う
// FD18: 書 文字(13 で実行) 読 返事(0 で終わり)  FD19: 読 次にすること(1 実行する)  書 SWI で止まった  FD1A: 書 レジスタを入れて飛ぶ
const RG=['cc','a','b','dp','x','y','u','s','pc'];
class MonDevice{
constructor(m){this.m=m;this.l='';this.o='';this.act=0;this.bp=new Map();this.last=0;this.dump=0;this.u=null;this.sp0=0xee00}
in(r){if(r===1)return this.act;if(!this.o)return 0;const c=this.o.charCodeAt(0);this.o=this.o.slice(1);return c}
out(r,v){if(r===1)this.stop();else if(r===2)this.load(this.m.cpu);else if(v!==13)this.l+=String.fromCharCode(v);else{const l=this.l;this.l='';this.act=0;try{this.o=this.run(l.trim().toUpperCase())}catch(e){if(typeof e!=='string')throw e;this.o=e+'\r'}}}
get regs(){return this.u||(this.u={cc:0x50,a:0,b:0,dp:0,x:0,y:0,u:0,s:this.sp0,pc:this.last})}
line(){const u=this.regs,d=Asm6809.dis(a=>this.m.rdm(a),u.pc);return`CC=${[...'EFHINZVC'].map((c,i)=>u.cc>>7-i&1?c:'-').join('')} A=${H(u.a,2)} B=${H(u.b,2)} DP=${H(u.dp,2)} X=${H(u.x,4)} Y=${H(u.y,4)} U=${H(u.u,4)} S=${H(u.s,4)}\r${H(u.pc,4)}  ${d.t}\r`}
load(c){const u=this.regs;for(const k of RG)c[k]=u[k]}
save(c){const u=this.regs;for(const k of RG)u[k]=c[k]}
// ブレークポイントは SWI (3F) を埋め込む
arm(on){for(const[a,o]of this.bp)if(on){this.bp.set(a,this.m.rdm(a));this.m.wrm(a,0x3f)}else if(o!==null)this.m.wrm(a,o)}
// SWI の処理の最初の 1 命令で呼ばれる。S からレジスタが積んである
stop(){this.act=0;const c=this.m.cpu,R=a=>this.m.rdm(a&0xffff),s=c.s,u=this.regs;u.cc=R(s)&~0x80;u.a=R(s+1);u.b=R(s+2);u.dp=R(s+3);['x','y','u','pc'].forEach((k,i)=>u[k]=R(s+4+i*2)<<8|R(s+5+i*2));u.s=s+12&0xffff;const pc=u.pc-1&0xffff;if(this.armed)this.arm(false);this.armed=false;if(this.bp.has(pc))u.pc=pc;this.o='\r* BREAK\r'+this.line()}
go(){this.arm(false);this.stepUser();this.arm(true);this.armed=true;this.act=1}
stepUser(){const c=this.m.cpu,s={};for(const k of RG)s[k]=c[k];const q=[c.irq,c.firq,c.wait];c.irq=c.firq=false;c.wait=0;this.load(c);c.step();this.save(c);[c.irq,c.firq,c.wait]=q;for(const k of RG)c[k]=s[k]}
run(l){const m=this.m;if(this.armed){this.arm(false);this.armed=false}let x;const hx=s=>{const v=parseInt((s||'').replace('$',''),16);if(isNaN(v)||v>0xffff)throw'?';return v};if(!l)return'';
if(x=/^\$?([0-9A-F]{1,4})\s*:\s*(.*)$/.exec(l)||(/^:/.test(l)&&[0,H(this.wp||0,4),l.slice(1)])){let a=hx(x[1]);for(const b of x[2].trim().split(/\s+/).filter(Boolean)){if(!/^[0-9A-F]{1,2}$/.test(b))throw'?';m.wrm(a,parseInt(b,16));a=a+1&0xffff}this.wp=a;return''}
const c=l[0],a=l.slice(1).trim().split(/[\s,]+/).filter(Boolean);
switch(c){case'D':{let s=a[0]?hx(a[0]):this.dump,e=a[1]?hx(a[1]):s+0x7f,o='';for(;s<=e;){let h='',t='';const n=Math.min(16,e-s+1);for(let i=0;i<n;i++){const v=m.rdm(s+i&0xffff);h+=H(v,2)+(i===7?'  ':' ');t+=v>=32&&v<127?String.fromCharCode(v):'.'}o+=H(s&0xffff,4)+'  '+h.padEnd(50)+t+'\r';s+=n;if(o.length>9000)break}this.dump=s&0xffff;return o}
case'L':{let s=a[0]?hx(a[0]):this.last,o='';for(let i=0;i<16;i++){const d=Asm6809.dis(k=>m.rdm(k&0xffff),s),b=Array.from({length:d.n},(_,k)=>H(m.rdm(s+k&0xffff),2)).join('');o+=`${H(s,4)}  ${b.padEnd(12)}${d.t}\r`;s=s+d.n&0xffff}this.last=s;return o}
case'R':if(a.length){const k=a[0].toLowerCase(),v=hx(a[1]);if(k==='d'){this.regs.a=v>>8;this.regs.b=v&255}else if(RG.includes(k)&&(v<256||'xyuspc'.includes(k)))this.regs[k]=v;else throw'?'}return this.line();
case'S':if(a[0])this.regs.pc=hx(a[0]);this.stepUser();return this.line();
case'G':this.regs;if(a[0]){this.u.pc=hx(a[0]);this.u.s=this.sp0-2;m.wrm(this.u.s,this.monRet>>8);m.wrm(this.u.s+1,this.monRet&255)}this.go();return'';
case'K':if(a[0]){if(this.bp.size>=8)throw'?';this.bp.set(hx(a[0]),null)}return[...this.bp.keys()].map(v=>H(v,4)).join(' ')+'\r';
case'U':a[0]?this.bp.delete(hx(a[0])):this.bp.clear();return[...this.bp.keys()].map(v=>H(v,4)).join(' ')+'\r';
case'M':{if(a.length<3)throw'?';const s=hx(a[0]),e=hx(a[1]),d=hx(a[2]),b=[];for(let i=s;i<=e;i++)b.push(m.rdm(i));b.forEach((v,i)=>m.wrm(d+i&0xffff,v));return''}
case'F':{if(a.length<3)throw'?';for(let i=hx(a[0]);i<=hx(a[1]);i++)m.wrm(i,hx(a[2])&255);return''}
case'?':return'D 1000 10FF    DUMP               R / R X 1234   REGISTERS\r1000:86 41 39  WRITE              K 1000 / K     SET / LIST BREAKPOINTS\rL 1000         LIST (DISASSEMBLE) U 1000 / U     REMOVE BREAKPOINT / ALL\rG 1000 / G     GO / CONTINUE      M FROM TO DEST COPY\rS 1000 / S     STEP               F FROM TO BYTE FILL\r'}throw'?'}}
// ===== 本体 =====
// 512KB の RAM を 4KB ずつ 16 個の窓で見る（FM-11 と同じ考えの MMR）。FD00～FDFF は入出力、F000～ は ROM（切り離せる）
class Machine{
constructor(){this.ram=new Uint8Array(0x80000);this.rom=Uint8Array.from(atob(ROM6809.rom),c=>c.charCodeAt(0));this.t=new Terminal();this.mon=new MonDevice(this);this.mon.monRet=ROM6809.MONRET;this.fifo=[];this.lpt='';this.idle=0;this.mmr=new Uint8Array(128);this.ev=[];this.disks=[null,null,null,null,null,null];this.co=null;this.reset()}
reset(boot){this.boot=boot;if(this.cpu)this.cpu.bus=this;if(this.cpu)this.cpu.halt=0;this.co=null;this.t.reset();this.fifo=[];this.brk=false;this.sys=0;this.tb=null;this.toolOut='';this.dkChg=false;this.dk={d:0,l:0,s:0,p:0,w:null,b:null};this.crc=0xffffff;this.task=0;for(let i=0;i<128;i++)this.mmr[i]=0x30+(i&15);this.irqM=0;this.tick=0;this.mon.o=this.mon.l='';this.mon.act=0;this.mon.u=null;this.mon.armed=false;if(this.cpu){this.cpu.reset();this.next=this.cpu.cycles+33333}if(boot==='os9')this.bootOS9();if(boot==='nos9')this.bootNos()}
// NitrOS-9: 別の回路 (coco3.js) に切り替えて、ドライブ 0 のイメージから起動する
bootNos(){this.co=this.coco||(this.coco=new Coco3(this));this.cpu.irq=this.cpu.firq=false;this.cpu.bus=this.co;this.co.reset();this.cpu.wait=0;this.co.bootDisk()}
// 起動用ディスク (/h0) の LSN0 が指す OS9Boot を、最後の 16KB に読み込んで飛ぶ
bootOS9(){const d=this.disks[2];let m='';if(!d)m='NO BOOT DISK';else{const b=d.data,at=(b[21]<<16|b[22]<<8|b[23])*256,n=b[24]<<8|b[25];if(!n||n>0x4000)m='OS9Boot NOT FOUND ON /h0';else{this.ram.fill(0);this.ram.set(b.subarray(at,at+n),0x3c000);this.cpu.pc=0xc000}}for(const c of m)this.t.put(c.charCodeAt(0))}
phys(a){return(this.sys&0x80?this.mmr[this.task*16+(a>>12)]&127:0x30+(a>>12))<<12|a&0xfff}
rd(a){if((a&0xff00)===0xfd00)return this.in(a&255);if(a>=0xf000&&!(this.sys&1))return this.rom[a&0xfff];return this.ram[this.phys(a)]}
wr(a,v){if((a&0xff00)===0xfd00)this.out(a&255,v);else if(a<0xf000||this.sys&1)this.ram[this.phys(a)]=v}
rdm(a){if(this.co)return this.co.rdm(a);if((a&0xff00)===0xfd00)return 255;if(a>=0xf000&&!(this.sys&1))return this.rom[a&0xfff];return this.ram[this.phys(a)]}
wrm(a,v){if(this.co){this.co.wrm(a,v);return}if((a&0xff00)!==0xfd00&&(a<0xf000||this.sys&1))this.ram[this.phys(a)]=v}
key(c){if(this.co){this.co.key(c);return}if(c===3||c===27)this.brk=true;if(this.fifo.length<20000)this.fifo.push(c);this.irqs()}
paste(t){if(this.co){for(const c of t.replace(/\r\n?|\n/g,'\r'))this.co.key(c.charCodeAt(0));return}for(const c of jisEnc(t.replace(/\r\n?|\n/g,'\r')))if(c.charCodeAt(0)<256)this.fifo.push(c.charCodeAt(0));this.irqs()}
get queued(){if(this.co)return this.co.keys.length>0;return this.fifo.length>0}
ready(){if(this.co)return!this.queued;if(this.boot==='os9')return !this.queued&&/OS9:$/.test(this.text().trimEnd());return this.idle>200&&!this.queued}
irqs(){if(this.cpu)this.cpu.irq=!!(this.tick&&this.irqM&1||this.fifo.length&&this.irqM&2)}
event(){if(this.co){this.co.event();return}this.next+=33333;this.tick=0x80;this.irqs()}
in(p){switch(p){case 0:if(this.fifo.length){this.idle=0;const c=this.fifo.shift();this.irqs();return c}this.idle++;return 0;
case 1:{const b=this.brk?1:0;this.brk=false;return(this.fifo.length?128:0)|(this.t.x===0?64:0)|b}
case 3:{const v=this.tick;this.tick=0;this.irqs();return v}case 4:return(this.tick?1:0)|(this.fifo.length?2:0);
case 0x14:return this.dk.s;case 0x16:{const v=this.dkChg?1:0;this.dkChg=false;return v}case 0x30:{const v=this.toolOut?this.toolOut.charCodeAt(0):0;this.toolOut=this.toolOut?this.toolOut.slice(1):'';return v}case 0x31:return this.toolSt|0;case 0x15:return this.dk.b?this.dk.b[this.dk.p++&255]:0;case 0x1d:return this.crc>>16;case 0x1e:return this.crc>>8&255;case 0x1f:return this.crc&255;case 0x18:case 0x19:return this.mon.in(p-0x18);case 0x90:return this.task;case 0x93:return this.sys}
if(p>=8&&p<14){const d=new Date();return[d.getFullYear()-1900,d.getMonth()+1,d.getDate(),d.getHours(),d.getMinutes(),d.getSeconds()][p-8]}
if(p>=0x80&&p<0x90)return this.mmr[this.task*16+p-0x80];return 255}
out(p,v){switch(p){case 0:this.t.put(v);break;case 2:this.lpt+=String.fromCharCode(v);break;case 4:this.irqM=v;this.irqs();break;case 0x10:this.dk.d=v;break;case 0x11:this.dk.l=this.dk.l&0xffff|v<<16;break;case 0x12:this.dk.l=this.dk.l&0xff00ff|v<<8;break;case 0x13:this.dk.l=this.dk.l&0xffff00|v;break;case 0x14:this.dkCmd(v);break;case 0x15:this.dkOut(v);break;case 0x30:this.toolIn(v);break;case 0x1c:this.crc=Asm6809.crc1(this.crc,v);break;case 0x1d:this.crc=this.crc&0xffff|v<<16;break;case 0x1e:this.crc=this.crc&0xff00ff|v<<8;break;case 0x1f:this.crc=this.crc&0xffff00|v;break;case 0x18:case 0x19:case 0x1a:this.mon.out(p-0x18,v);break;case 0x90:this.task=v&7;break;case 0x93:this.sys=v;break;default:if(p>=0x80&&p<0x90)this.mmr[this.task*16+p-0x80]=v}}
// ディスク装置: FD10 番号(0 /d0, 1 /d1, 2 /h0) FD11～13 セクタ FD14 命令(1 読む 2 書く)/状態(0 よい) FD15 中身を 1 バイトずつ
dkCmd(c){const k=this.dk,d=this.disks[k.d],a=k.l*256;k.p=0;k.b=k.w=null;if(!d||a+256>d.data.length){k.s=1;return}k.s=0;this.dkAct=k.d;if(c===1)k.b=d.data.slice(a,a+256);else if(c===2){if(d.ro){k.s=2;return}k.w=new Uint8Array(256)}else k.s=1}
dkOut(v){const k=this.dk;if(!k.w)return;k.w[k.p++]=v;if(k.p===256){const d=this.disks[k.d];d.data.set(k.w,k.l*256);d.dirty=true;k.w=null}}
// 開発用の装置: FD30 書 命令 (種類 1、今のディレクトリと実行用のディレクトリ 8 バイト、引数、13) 読 返事  FD31 0 ならうまくいった
toolIn(v){const b=this.tb=this.tb||[];if(b.length<9||v!==13){if(b.length<400)b.push(v);return}this.tb=null;const r=typeof OSTOOL==='undefined'?{st:208,out:''}:OSTOOL.run(this,String.fromCharCode(b[0]),b.slice(1,9),String.fromCharCode(...b.slice(9)));this.toolOut=r.out;this.toolSt=r.st;this.dkChg=true}
// ページ側からディスクを書き換える前に、OS の本体の途中でない所まで進める
settle(){if(this.boot!=='os9')return;for(let i=0;i<2e6&&this.cpu.pc>=0xc000&&this.cpu.wait!==2;i++){this.cpu.step();if(this.cpu.cycles>=this.next)this.event()}this.dkChg=true}
get clock(){return this.co?1789773:2e6}
get size(){return this.co?225:200}
draw(px){if(this.co){this.co.draw(px);return}this.t.draw(px,this.t.cur&&performance.now()%800<480?this.t.y*80+Math.min(79,this.t.x):-1)}
text(){return(this.co||this.t).text()}
audio(rate){if(this.co)return this.co.audio(rate);const t1=this.cpu.cycles,t0=this.sndT||t1;this.sndT=t1;const n=Math.max(0,Math.min(rate/5|0,Math.round((t1-t0)/this.clock*rate))),b=new Float32Array(n);if(this.t.bell){this.t.bell=false;this.bl=rate*.12|0}for(let i=0;i<n&&this.bl>0;i++,this.bl--){this.bp=((this.bp||0)+1000/rate)%1;b[i]=(this.bp<.5?1:-1)*.07*Math.min(1,this.bl/300)}return b}}
G.MonDevice=MonDevice;G.Machine=Machine;
})(typeof window!=='undefined'?window:globalThis);
