// NitrOS-9 のための機械: タンディ CoCo 3 の回路 (公開されている資料による)。ROM は持たず、起動の手順だけを自分で行う
// GIME(画面、8KB ごとの MMU、割り込み)、PIA(キー、音)、WD1773(フロッピー)、Becker 口の DriveWire
(function(G){
const PH=0x7ffff,LINE=29830/262;
// 割り込みなどの飛び先。FFF2～FFFF は GIME がいつも決まった値を返す
const VEC=[0x8c,0x1b,0xfe,0xee,0xfe,0xf1,0xfe,0xf4,0xfe,0xf7,0xfe,0xfa,0xfe,0xfd,0x8c,0x1b];
// 文字 → キーの位置 (行*8+列)。+64 SHIFT  +128 CTRL
const KEY=(()=>{const m=new Map(),row=(r,s)=>[...s].forEach((c,i)=>m.set(c.charCodeAt(0),r*8+i));row(0,'@abcdefg');row(1,'hijklmno');row(2,'pqrstuvw');row(3,'xyz');row(4,'01234567');row(5,'89:;,-./');m.set(32,31);for(let i=0;i<26;i++){m.set(65+i,m.get(97+i)|64);m.set(1+i,m.get(97+i)|128)}'!"#$%&\''.split('').forEach((c,i)=>m.set(c.charCodeAt(0),33+i|64));'()*+<=>?'.split('').forEach((c,i)=>m.set(c.charCodeAt(0),40+i|64));
for(const[c,k]of[[13,48],[8,29],[9,30],[27,50|128],[5,50],[96,64],['[',40|128],[']',41|128],['{',44|128],['}',46|128],['\\',47|128],['|',33|128],['^',39|128],['_',45|128],['~',35|128],[256,27],[257,28],[258,29],[259,30],[260,49],[261,49|64],[262,53],[263,54],[264,29|64]])m.set(typeof c==='string'?c.charCodeAt(0):c,k);return m})();
class Coco3{
constructor(m){this.m=m;this.ram=new Uint8Array(0x80000);this.g=new Uint8Array(16);this.mmu=new Uint8Array(16);this.pal=new Uint8Array(16);this.map=new Int32Array(8);this.font=jisFont().slice();this.gfont();this.keys=[];this.mx=this.my=32;this.mb=0;this.snd=[];this.reset()}
// GIME の字の並びは 5E ↑、5F ←、60 ^、7F _
gfont(){const F=this.font;for(let i=0;i<8;i++){F[0x300+i]=F[0x2f0+i];F[0x3f8+i]=F[0x2f8+i]}F.set([0x18,0x3c,0x7e,0x18,0x18,0x18,0x18,0],0x2f0);F.set([0,0x10,0x30,0x7f,0x30,0x10,0,0],0x2f8)}
get cpu(){return this.m.cpu}
reset(){const g=this.g;g.fill(0);g[0]=0xcc;g[1]=1;g[13]=0xe0;for(let i=0;i<16;i++)this.mmu[i]=0x38+(i&7);[18,54,9,36,63,27,45,38,0,18,0,63,0,18,0,38].forEach((v,i)=>this.pal[i]=v);this.samF=2;this.samV=0;this.ie=this.ip=this.fe=this.fp=0;this.pia=[{d:[0,255],o:[0,0],c:[0x34,0x34],f:[0,0]},{d:[0xfe,0xf8],o:[0,0],c:[0x34,0x34],f:[0,0]}];this.kd=0;this.kn=9;this.kt=this.ks=0;this.keys.length=0;this.dac=32;this.snd.length=0;this.frame=0;
this.fdc={cmd:0,st:0x04,tr:0,sec:1,dat:0,dir:1,head:[0,0,0,0],busy:false,drq:false,buf:null,p:0,wr:false,at:Infinity,ph:0};this.dsk=0;this.dw={in:[],out:[],n:0};this.tmr=Infinity;this.remap();const c=this.cpu;if(c){this.vs=c.cycles+29830;this.setNext();c.halt=0}}
remap(){const t=this.g[1]&1?8:0,on=this.g[0]&0x40;for(let i=0;i<8;i++)this.map[i]=((on?this.mmu[t+i]:0x38+i)&63)<<13}
rd(a){if(a<0xfe00)return this.ram[this.map[a>>13]|a&0x1fff];if(a<0xff00)return this.ram[this.g[0]&8?0x70000|a:this.map[7]|a&0x1fff];return this.in(a&255)}
wr(a,v){if(a<0xfe00)this.ram[this.map[a>>13]|a&0x1fff]=v;else if(a<0xff00)this.ram[this.g[0]&8?0x70000|a:this.map[7]|a&0x1fff]=v;else this.out(a&255,v)}
rdm(a){return a<0xff00?this.rd(a):a>=0xfff0?VEC[a&15]:255}wrm(a,v){if(a<0xff00)this.wr(a,v)}
// ----- 起動 -----
// Disk BASIC の DOS 命令と同じ: 34 番トラックを 2600H に読み、「OS」の印があれば 2602H へ飛ぶ
bootDisk(){const d=this.m.disks[3];if(!d)return this.say('NO DISK IN DRIVE 0');const q=geo(d),at=q.off+34*q.spt*q.sides*256,b=d.data.subarray(at,at+18*256);if(b[0]!==0x4f||b[1]!==0x53)return this.say('NOT A BOOTABLE NITROS-9 DISK');this.ram.fill(0);for(let i=0;i<512;i++)this.ram[0x70400+i]=96;this.g[1]=0;this.remap();for(let i=0;i<b.length;i++)this.wr(0x2600+i,b[i]);const c=this.cpu;c.pc=0x2602;c.s=0x7f36;c.dp=0;c.cc=0x50}
say(s){for(let i=0;i<512;i++)this.ram[0x70400+i]=i>=33&&i<33+s.length?s.charCodeAt(i-33)&63|64:96;this.ram[0]=0x20;this.ram[1]=0xfe;this.ram[0x70000]=0x20;this.ram[0x70001]=0xfe;this.cpu.pc=0;this.cpu.cc=0x50}
// ----- 時間で起きること -----
setNext(){this.m.next=Math.min(this.vs,this.tmr,this.fdc.at)}
event(){const t=this.cpu.cycles;if(t>=this.fdc.at)this.fdcTick();if(t>=this.tmr){this.tmr+=this.tper;if(this.tmr<t)this.tmr=t+this.tper;this.gint(0x20)}if(t>=this.vs){this.vs+=29830;this.frame++;this.pia[0].f[1]=0x80;this.keyTick();this.gint(8);this.pirq()}this.setNext()}
gint(b){if(this.ie&b)this.ip|=b;if(this.fe&b)this.fp|=b;this.pirq()}
pirq(){const c=this.cpu,p=this.pia;c.irq=!!(this.g[0]&0x20&&this.ip&this.ie||p[0].c[0]&1&&p[0].f[0]||p[0].c[1]&1&&p[0].f[1]);c.firq=!!(this.g[0]&0x10&&this.fp&this.fe)}
timer(){const n=(this.g[4]&15)<<8|this.g[5];if(!n){this.tmr=Infinity;this.setNext();return}this.tper=Math.max(20,(n+1)*(this.g[1]&0x20?.5:LINE));this.tmr=this.cpu.cycles+this.tper;this.setNext()}
// ----- キー -----
key(c){if(this.keys.length<8000)this.keys.push(c);this.setNext()}
// OS がキーを見に来た回数を数え、2 回見られたら離し、離れたのを見られたら次のキーへ進む
keyTick(){this.kt++;if(this.ks){this.ks=0;this.kn++}if(this.kd){if(this.kn>=2||this.kt>90){this.kd=0;this.kn=this.kt=0}return}if(this.kn<2&&this.kt<90||!this.keys.length)return;const k=KEY.get(this.keys.shift());if(k===undefined)return;this.kd=k+1;this.kn=this.kt=0;this.gint(2)}
rows(){const s=this.pia[0].o[1]|~this.pia[0].d[1]&255;let r=0x7f;const hit=k=>{if(!(s>>(k&7)&1))r&=~(1<<(k>>3))};if(!this.kd)this.ks=1;else{const k=this.kd-1;if(!(s>>(k&7)&1))this.ks=1;hit(k&63);if(k&64)hit(55);if(k&128)hit(52)}if(this.mb&1)r&=~1;if(this.mb&2)r&=~4;const p=this.pia[0].c,ax=p[1]&8?32:p[0]&8?this.my:this.mx;return r|(ax>=(this.pia[1].o[0]>>2)?0x80:0)}
// ----- 入出力 -----
in(a){if(a>=0xf0)return VEC[a&15];if(a<0x40){const p=this.pia[a>>5&1],n=a>>1&1;if(a>=0x40)return 255;if(a&1){return p.c[n]&0x3f|p.f[n]}if(!(p.c[n]&4))return p.d[n];p.f[n]=0;this.pirq();if(p===this.pia[0])return n?p.o[1]:this.rows();return n?p.o[1]&p.d[1]|~p.d[1]&4:p.o[0]&p.d[0]|1}
if(a<0x60){const f=this.fdc;switch(a){case 0x48:this.nmi=false;return f.st&~3|(f.busy?1:0)|(f.busy&&f.drq&&f.cmd>=0x80?2:0)|(this.disk()?0:0x80);case 0x49:return f.tr;case 0x4a:return f.sec;case 0x4b:return this.fdcIn();case 0x41:return this.dw.out.length?2:0;case 0x42:return this.dw.out.length?this.dw.out.shift():0}return 255}
if(a>=0x90&&a<0xa0){if(a===0x92){const v=this.ip;this.ip=0;this.pirq();return v}if(a===0x93){const v=this.fp;this.fp=0;this.pirq();return v}return this.g[a-0x90]}
if(a>=0xa0&&a<0xb0)return this.mmu[a-0xa0];if(a>=0xb0&&a<0xc0)return this.pal[a-0xb0];return 255}
out(a,v){if(a<0x40){const p=this.pia[a>>5&1],n=a>>1&1;if(a&1){p.c[n]=v&0x3f;this.pirq()}else if(p.c[n]&4){p.o[n]=v;if(p===this.pia[1])this.level()}else p.d[n]=v;return}
if(a<0x60){if(a===0x40)this.dskreg(v);else if(a===0x42)this.dwIn(v);else if(a===0x48)this.fdcCmd(v);else if(a===0x49)this.fdc.tr=v;else if(a===0x4a)this.fdc.sec=v;else if(a===0x4b)this.fdcOut(v);return}
if(a>=0x90&&a<0xa0){const r=a-0x90;this.g[r]=v;if(r<2){this.remap();this.pirq()}else if(r===2){this.ie=v&63;this.ip&=v;this.pirq()}else if(r===3){this.fe=v&63;this.fp&=v;this.pirq()}else if(r===4)this.timer();else if(r===5&&this.tmr===Infinity)this.timer();return}
if(a>=0xa0&&a<0xb0){this.mmu[a-0xa0]=v&63;this.remap();return}if(a>=0xb0&&a<0xc0){this.pal[a-0xb0]=v&63;return}
if(a>=0xc0&&a<0xd4){const b=a-0xc0>>1,on=a&1;if(b<3)this.samV=this.samV&~(1<<b)|on<<b;else this.samF=this.samF&~(1<<b-3)|on<<b-3}}
// ----- 音 (6 ビットの DAC と 1 ビットの音) -----
level(){const p=this.pia[1],v=(p.c[1]&8||1?p.o[0]>>2:32)+(p.o[1]&2?16:0);if(v!==this.dac){this.dac=v;if(this.snd.length<40000)this.snd.push([this.cpu.cycles,v])}}
audio(rate){const t1=this.cpu.cycles,t0=this.at||t1;this.at=t1;const n=Math.max(0,Math.min(rate/5|0,Math.round((t1-t0)/this.m.clock*rate))),b=new Float32Array(n),S=this.snd;let j=0,l=this.lv===undefined?32:this.lv,dc=this.dc===undefined?l:this.dc;for(let i=0;i<n;i++){const t=t0+(t1-t0)*(i+1)/n;while(j<S.length&&S[j][0]<=t)l=S[j++][1];dc+=(l-dc)*.002;b[i]=(l-dc)/64*.35}this.lv=S.length?S[S.length-1][1]:l;this.dc=dc;S.length=0;return b}
// ----- フロッピー WD1773 -----
drv(){return this.dsk&1?0:this.dsk&2?1:this.dsk&4?2:this.dsk&0x40?3:-1}
disk(){const d=this.drv();return d>=0&&d<3?this.m.disks[3+d]:null}
dskreg(v){this.dsk=v;this.halt()}
// HALT は、いまの次の命令が終わってから効く
halt(){const f=this.fdc;this.cpu.halt=this.dsk&0x80&&f.busy&&!f.drq?this.cpu.halt||2:0}
intrq(){const f=this.fdc;f.busy=false;f.drq=false;f.buf=null;f.at=Infinity;this.dsk&=0x7f;this.cpu.halt=0;if(this.dsk&0x20)this.cpu.nmiReq=true;this.setNext()}
wait(n,k){this.fdc.at=this.cpu.cycles+n;this.fdc.ph=k;this.setNext()}
fdcCmd(v){const f=this.fdc,d=this.disk(),k=v>>4;f.st=0;f.drq=false;f.buf=null;f.cmd=v;if(k===13){f.busy=false;f.at=Infinity;f.st=f.tr?0:4;this.cpu.halt=0;if(v&8)this.intrq();this.setNext();return}f.busy=true;const u=Math.max(0,this.drv());
if(k<8){let h=f.head[u];if(k===0){h=0;f.tr=0}else if(k===1){h+=f.dat-f.tr;f.tr=f.dat}else{const s=k<4?f.dir:k<6?1:-1;f.dir=s;h+=s;if(k&1)f.tr=f.tr+s&255}h=Math.max(0,Math.min(90,h));const n=Math.abs(h-f.head[u]);f.head[u]=h;f.st=(h?0:4)|0x20;this.wait(300+n*400,1);return}
this.wait(400,5)}
// 面の選択は命令を書いたあとに来ることがあるので、少し待ってから場所を決める
fdcLoad(){const f=this.fdc,d=this.disk(),k=f.cmd>>4,u=Math.max(0,this.drv());if(!d){f.st=0x80;this.wait(2000,1);return}const q=geo(d),side=this.dsk&0x40?1:0,t=f.head[u];f.q=q;
if(k===12){if(side>=q.sides||t*q.sides*q.spt*256+q.off>=d.data.length){f.st=0x10;this.wait(9000,1);return}f.buf=Uint8Array.of(t,side,1,1,0,0);f.wr=false}
else if(k===14){f.st=0x10;this.wait(9000,1);return}
else if(k===15){if(d.ro){f.st=0x40;this.wait(300,1);return}f.buf=new Uint8Array(6250);f.wr=true;f.trk=[t,side]}
else{const l=(t*q.sides+side)*q.spt+f.sec-1,o=q.off+l*256;if(side>=q.sides||f.sec<1||f.sec>q.spt||f.tr!==t||o+256>d.data.length){f.st=0x10;this.wait(9000,1);return}if(k&2){if(d.ro){f.st=0x40;this.wait(300,1);return}f.buf=new Uint8Array(256);f.wr=true;f.o=o}else{f.buf=d.data.slice(o,o+256);f.wr=false}}
f.p=0;this.m.dkAct=3+u;this.wait(60,2)}
fdcTick(){const f=this.fdc;f.at=Infinity;if(f.ph===1)this.intrq();else if(f.ph===2){f.drq=true;if(!f.wr)f.dat=f.buf[f.p];this.cpu.halt=0;if(!(this.dsk&0x80))this.wait(6000,3)}else if(f.ph===3){if(f.drq&&f.busy){f.st|=4;this.intrq()}}else if(f.ph===4)this.fdcEnd();else if(f.ph===5)this.fdcLoad()}
more(){const f=this.fdc;f.drq=false;f.p++;this.wait(f.p>=f.buf.length?90:30,f.p>=f.buf.length?4:2);this.halt()}
fdcIn(){const f=this.fdc,v=f.dat;if(f.busy&&f.drq&&!f.wr)this.more();return v}
fdcOut(v){const f=this.fdc;f.dat=v;if(f.busy&&f.drq&&f.wr){f.buf[f.p]=v;this.more()}}
fdcEnd(){const f=this.fdc,d=this.disk();if(f.wr&&d){if(f.cmd>>4===15)this.format(d,f.buf);else{if(f.o+256<=d.data.length)d.data.set(f.buf,f.o);d.dirty=true}}this.intrq()}
// トラックへ書く (format): FE 番地の印、FB 中身
format(d,b){const q=this.fdc.q,[t,sd]=this.fdc.trk;let id=null;if(sd&&q.sides<2){q.sides=2;d.sides=2}for(let i=0;i<b.length;i++){if(b[i]===0xfe&&b[i-1]===0xf5){id=b.subarray(i+1,i+5);i+=4}else if(b[i]===0xfb&&b[i-1]===0xf5&&id){const o=q.off+((t*q.sides+sd)*q.spt+id[2]-1)*256;if(id[2]>=1&&id[2]<=q.spt&&o<4e6){if(o+256>d.data.length){const n=new Uint8Array(o+256);n.set(d.data);d.data=n}d.data.set(b.subarray(i+1,i+257),o)}i+=256;id=null}}d.dirty=true}
// ----- DriveWire (Becker 口 FF41/FF42) -----
dwIn(v){const w=this.dw,I=w.in;I.push(v);const op=I[0],need=op>=0x80&&op<=0x9e?2:{0x52:5,0x72:5,0xd2:5,0xf2:5,0x57:263,0x77:263,0x47:3,0x53:3,0x50:2,0x5a:2,0x63:3,0xc3:3,0x45:2,0xc5:2,0x44:3,0xc4:3,0x64:3}[op]||1;
if(w.ck){if(I.length<2)return;const s=I[0]<<8|I[1];w.out.push(s===w.ck[0]?0:0xf3);w.ck=null;w.in=[];return}
if(w.skip){w.skip--;w.in=[];return}
if(op===0xc4&&I.length===3&&I[2]===0x28){w.skip=26}
if(I.length<need)return;w.in=[];const D=()=>this.m.disks[3+I[1]],L=()=>I[2]<<16|I[3]<<8|I[4],sum=b=>b.reduce((a,x)=>a+x,0)&0xffff;
switch(op){case 0xd2:case 0xf2:case 0x52:case 0x72:{const d=D(),o=d?geo(d).off+L()*256:0,ok=d&&o+256<=d.data.length,b=ok?d.data.slice(o,o+256):new Uint8Array(256);if(op&0x80){w.out.push(...b);w.ck=[ok?sum(b):-1]}else if(ok)w.out.push(0,sum(b)>>8,sum(b)&255,...b);else w.out.push(0xf4);this.m.dkAct=3+I[1];break}
case 0x57:case 0x77:{const d=D(),b=I.slice(5,261);if(!d)w.out.push(0xf6);else if(d.ro)w.out.push(0xf2);else if(sum(b)!==(I[261]<<8|I[262]))w.out.push(0xf3);else{const o=geo(d).off+L()*256;if(o+256>d.data.length&&o<32e6){const n=new Uint8Array(o+256);n.set(d.data);d.data=n}d.data.set(b,o);d.dirty=true;w.out.push(0)}break}
case 0x23:{const d=new Date();w.out.push(d.getFullYear()-1900,d.getMonth()+1,d.getDate(),d.getHours(),d.getMinutes(),d.getSeconds());break}case 0x5a:w.out.push(0);break;case 0x43:w.out.push(0,0);break;case 0x64:w.skip=I[2];break}}
// ----- 画面 640x225 -----
rgb(v){const q=b=>(v>>b+3&1)*170+(v>>b&1)*85;return(255<<24|q(0)<<16|q(1)<<8|q(2))>>>0}
draw(px){const g=this.g,P=Array.from(this.pal,v=>this.rgb(v)),R=this.ram,coco=g[0]&0x80,lpf=coco?192:[192,200,210,225][g[9]>>5&3],top=225-lpf>>1,bd=coco?0xff000000:this.rgb(g[10]&63);px.fill(bd,0,top*640);px.fill(bd,(top+lpf)*640,225*640);if(coco)this.drawVdg(px,P,top);else if(g[8]&0x80)this.drawGr(px,P,top,lpf);else this.drawTx(px,P,top,lpf,bd)}
get base(){return(this.g[13]<<11|this.g[14]<<3)&PH}
lpr(tx){return[1,tx?2:1,3,8,9,10,11,999][this.g[8]&7]}
cols(){return[32,40,32,40,64,80,64,80][this.g[9]>>2&7]}
drawTx(px,P,top,H,bd){const g=this.g,R=this.ram,at=g[9]&1,W=this.cols(),L=this.lpr(1),dx=W<=40?2:1,x0=640-W*8*dx>>1,hv=g[15]&0x80,row=hv?256:W*(at?2:1),off=(g[15]&127)*2,bl=performance.now()%1000<500;let a=this.base,l=g[12]&15;
for(let y=0;y<H;y++){let o=(top+y)*640;for(let i=0;i<x0;i++)px[o+i]=px[o+639-i]=bd;o+=x0;for(let c=0;c<W;c++){let p=hv?a+((off+c*(at?2:1))&255):a+c*(at?2:1);const ch=R[p&PH]&127;let f=P[1],b=P[0],u=0;if(at){const t=R[p+1&PH];f=P[8+(t>>3&7)];b=P[t&7];u=t&64;if(t&128&&bl)f=b}let v=l<8?this.font[ch*8+l]:0;if(u&&l===(L>8?8:7))v=255;if(dx===1)for(let i=128;i;i>>=1)px[o++]=v&i?f:b;else for(let i=128;i;i>>=1){const k=v&i?f:b;px[o++]=k;px[o++]=k}}if(++l>=L){l=0;a+=row}}}
drawGr(px,P,top,H){const g=this.g,R=this.ram,bw=[16,20,32,40,64,80,128,160][g[9]>>2&7],cr=g[9]&3,bp=[1,2,4,4][cr],L=this.lpr(0),hv=g[15]&0x80,row=hv?256:bw,off=(g[15]&127)*2,n=8/bp,w=bw*n,s=w>=640?1:w>=512?1:w>=320?2:w>=256?2:4,x0=640-w*s>>1,mk=(1<<bp)-1,bd=this.rgb(g[10]&63);let a=this.base,l=0;for(let y=0;y<H;y++){let o=(top+y)*640;for(let i=0;i<x0;i++)px[o+i]=px[o+639-i]=bd;o+=Math.max(0,x0);for(let c=0;c<bw;c++){const v=R[(hv?a+(off+c&255):a+c)&PH];for(let k=8-bp;k>=0;k-=bp){const q=P[v>>k&mk];for(let i=0;i<s;i++)px[o++]=q}}if(++l>=L){l=0;a+=row}}}
get vbase(){return((this.g[13]&0xe0)<<11|this.samF<<9|(this.g[14]&63)<<3)&PH}
drawVdg(px,P,top){const R=this.ram,m=this.pia[1].o[1]&0xf8,A=this.vbase,F=this.font,bk=0xff000000;for(let y=0;y<192;y++){const o=(top+y)*640;for(let i=0;i<64;i++)px[o+i]=px[o+639-i]=bk}
if(!(m&0x80)){for(let r=0;r<16;r++)for(let c=0;c<32;c++){const ch=R[A+r*32+c&PH],o0=(top+r*12)*640+64+c*16;for(let y=0;y<12;y++){let o=o0+y*640;if(ch&128){const q=ch>>(y<6?2:0)&3,k=P[ch>>4&7];for(let x=0;x<16;x++)px[o++]=q>>(x<8?1:0)&1?k:bk;continue}let i=ch&63,inv=!(ch&64),lo=m&0x10&&ch<32;if(lo){i=ch+96;inv=true}else i=i<32?i+64:i;const z=m&8?14:12,v=y>=2&&y<10?F[i*8+y-2]:0,f=P[inv?z+1:z],b=P[inv?z:z+1];for(let x=0;x<8;x++){const k=v>>7-x&1?f:b;px[o++]=k;px[o++]=k}}}return}
const gm=m>>4&7,css=m&8?1:0,[bw,h,cg]=[[16,64,1],[16,64,0],[32,64,1],[16,96,0],[32,96,1],[16,192,0],[32,192,1],[32,192,0]][gm],rep=192/h,s=16*32/bw/16;for(let y=0;y<192;y++){let o=(top+y)*640+64;const a=A+(y/rep|0)*bw;for(let c=0;c<bw;c++){const v=R[a+c&PH];if(cg)for(let k=6;k>=0;k-=2){const q=P[css*4+(v>>k&3)];for(let i=0;i<4*s;i++)px[o++]=q}else for(let k=7;k>=0;k--){const q=v>>k&1?P[css*2+9]:P[css*2+8];for(let i=0;i<2*s;i++)px[o++]=q}}}}
// 画面の文字 (文字の画面のときだけ)
text(){const g=this.g,R=this.ram,o=[];if(g[0]&0x80){if(this.pia[1].o[1]&0x80)return'';for(let r=0;r<16;r++){let s='';for(let c=0;c<32;c++){const h=R[this.vbase+r*32+c&PH],k=h&63;s+=h&128?' ':String.fromCharCode(this.pia[1].o[1]&0x10&&h<32?h+96:k<32?k+64:k)}o.push(s.trimEnd())}return o.join('\n')}if(g[8]&0x80)return'';const w=this.cols(),st=g[9]&1?2:1,n=g[9]&0x60?25:24;for(let r=0;r<n;r++){let s='';for(let c=0;c<w;c++){const h=R[this.base+(r*w+c)*st&PH]&127;s+=h===0x60?'^':h===0x7f?'_':h<32?' ':String.fromCharCode(h)}o.push(s.trimEnd())}return o.join('\n')}
}
// イメージの形: 端数は JVC の見出し。面の数は OS-9 の LSN0 から、なければ大きさから決める
function geo(d){if(d.geo&&d.geo.n===d.data.length&&(!d.sides||d.geo.sides===d.sides))return d.geo;const b=d.data,off=b.length%256;let spt=18,sides=1;const n=(b.length-off)/256;if(off)spt=b[0]||18;const o=off,fm=b[o+16],tk=b[o+3],tot=b[o]<<16|b[o+1]<<8|b[o+2];if(off>1)sides=b[1]||1;else if(tk===18&&tot&&tot<=n*1.01+1)sides=fm&1?2:1;else sides=n>=1440?2:1;if(d.sides)sides=d.sides;return d.geo={n:b.length,off,spt,sides}}
G.Coco3=Coco3;G.CocoGeo=geo;
})(typeof window!=='undefined'?window:globalThis);
