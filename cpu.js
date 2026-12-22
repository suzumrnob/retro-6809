// MC6809 CPU。割り込み (IRQ FIRQ NMI)、SYNC、CWAI、よく知られた未定義命令まで。サイクル数は MC6809E の表に合わせてある
(function(G){
// 基本のサイクル数（番地の計算を含む。インデックスの追加分は別）
const CY=[
6,6,6,6,6,6,6,6,6,6,6,6,6,6,3,6,0,0,2,2,2,2,5,9,2,2,3,2,3,2,8,6,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,4,4,4,4,5,5,5,5,2,5,3,6,20,11,2,19,
2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,6,6,6,6,6,6,6,6,6,6,6,6,6,6,3,6,7,7,7,7,7,7,7,7,7,7,7,7,7,7,4,7,
2,2,2,4,2,2,2,2,2,2,2,2,4,7,3,2,4,4,4,6,4,4,4,4,4,4,4,4,6,7,5,5,4,4,4,6,4,4,4,4,4,4,4,4,6,7,5,5,5,5,5,7,5,5,5,5,5,5,5,5,7,8,6,6,
2,2,2,4,2,2,2,2,2,2,2,2,3,2,3,2,4,4,4,6,4,4,4,4,4,4,4,4,5,5,5,5,4,4,4,6,4,4,4,4,4,4,4,4,5,5,5,5,5,5,5,7,5,5,5,5,5,5,5,5,6,6,6,6];
const C=1,V=2,Z=4,N=8,I=16,H=32,F=64,E=128;
class CPU6809{
constructor(bus){this.bus=bus;this.a=this.b=this.dp=0;this.cc=I|F;this.x=this.y=this.u=this.s=this.pc=0;this.irq=this.firq=false;this.nmiReq=false;this.nmiArm=false;this.wait=0;this.cycles=0;this.bad=0;this.halt=0}
get d(){return this.a<<8|this.b}set d(v){this.a=v>>8&255;this.b=v&255}
rd(a){return this.bus.rd(a&0xffff)}wr(a,v){this.bus.wr(a&0xffff,v&255)}
rd16(a){return this.rd(a)<<8|this.rd(a+1)}wr16(a,v){this.wr(a,v>>8);this.wr(a+1,v)}
reset(){this.dp=0;this.cc|=I|F;this.wait=0;this.nmiArm=false;this.nmiReq=false;this.pc=this.rd16(0xfffe);this.cycles+=5}
nmi(){if(this.nmiArm)this.nmiReq=true}
f8(){const v=this.rd(this.pc);this.pc=this.pc+1&0xffff;return v}
f16(){const v=this.rd16(this.pc);this.pc=this.pc+2&0xffff;return v}
// ----- スタック -----
psh(m,o,sp){const p=v=>{sp=sp-1&0xffff;this.wr(sp,v)},w=v=>{p(v&255);p(v>>8)};if(m&128)w(this.pc);if(m&64)w(o);if(m&32)w(this.y);if(m&16)w(this.x);if(m&8)p(this.dp);if(m&4)p(this.b);if(m&2)p(this.a);if(m&1)p(this.cc);return sp}
pul(m,sp,useS){const p=()=>{const v=this.rd(sp);sp=sp+1&0xffff;return v},w=()=>{const h=p();return h<<8|p()};if(m&1)this.cc=p();if(m&2)this.a=p();if(m&4)this.b=p();if(m&8)this.dp=p();if(m&16)this.x=w();if(m&32)this.y=w();if(m&64){const v=w();if(useS)this.u=v;else{this.s=v;this.nmiArm=true}}if(m&128)this.pc=w();return sp}
static n(m){return(m&1)+(m>>1&1)+(m>>2&1)+(m>>3&1)+2*((m>>4&1)+(m>>5&1)+(m>>6&1)+(m>>7&1))}
int(vec,mask,full){if(this.wait!==2){if(full){this.cc|=E;this.s=this.psh(255,this.u,this.s);this.cycles+=19}else{this.cc&=~E;this.s=this.psh(129,this.u,this.s);this.cycles+=10}}else this.cycles+=7;this.wait=0;this.cc|=mask;this.pc=this.rd16(vec)}
// ----- 番地 -----
ea(op){switch(op>>4&3){case 1:return this.dp<<8|this.f8();case 2:return this.idx();case 3:return this.f16()}}
idx(){const p=this.f8(),k=p>>5&3,R=['x','y','u','s'][k];let a;if(!(p&128)){const o=p&31;this.cycles++;return this[R]+(o<16?o:o-32)&0xffff}
const ind=p&16;switch(p&15){case 0:a=this[R];this[R]=a+1&0xffff;this.cycles+=2;break;case 1:a=this[R];this[R]=a+2&0xffff;this.cycles+=3;break;case 2:a=this[R]=this[R]-1&0xffff;this.cycles+=2;break;case 3:a=this[R]=this[R]-2&0xffff;this.cycles+=3;break;
case 4:a=this[R];break;case 5:a=this[R]+(this.b<<24>>24);this.cycles++;break;case 6:a=this[R]+(this.a<<24>>24);this.cycles++;break;case 8:a=this.f8()<<24>>24;a+=this[R];this.cycles++;break;case 9:a=this.f16();a+=this[R];this.cycles+=4;break;case 11:a=this[R]+this.d;this.cycles+=4;break;
case 12:a=this.f8()<<24>>24;a+=this.pc;this.cycles++;break;case 13:a=this.f16();a+=this.pc;this.cycles+=5;break;case 15:a=this.f16();this.cycles+=2;break;default:a=this[R];this.bad++}
a&=0xffff;if(ind){a=this.rd16(a);this.cycles+=3}return a}
// ----- 計算 -----
nz8(v){this.cc=this.cc&~(N|Z|V)|(v&128?N:0)|(v?0:Z)}
nz16(v){this.cc=this.cc&~(N|Z|V)|(v&0x8000?N:0)|(v?0:Z)}
add8(a,b,c){const r=a+b+c;this.cc=this.cc&~(H|N|Z|V|C)|((a^b^r)&16?H:0)|(r&128?N:0)|(r&255?0:Z)|((a^r)&(b^r)&128?V:0)|(r>255?C:0);return r&255}
sub8(a,b,c){const r=a-b-c;this.cc=this.cc&~(N|Z|V|C)|(r&128?N:0)|(r&255?0:Z)|((a^b)&(a^r)&128?V:0)|(r<0?C:0);return r&255}
add16(a,b){const r=a+b;this.cc=this.cc&~(N|Z|V|C)|(r&0x8000?N:0)|(r&0xffff?0:Z)|((a^r)&(b^r)&0x8000?V:0)|(r>0xffff?C:0);return r&0xffff}
sub16(a,b){const r=a-b;this.cc=this.cc&~(N|Z|V|C)|(r&0x8000?N:0)|(r&0xffff?0:Z)|((a^b)&(a^r)&0x8000?V:0)|(r<0?C:0);return r&0xffff}
// 1 つの値を直す命令 (0～F)
rmw(k,v){let r;const f=(r,c)=>{this.cc=this.cc&~(N|Z|C)|(r&128?N:0)|(r?0:Z)|(c?C:0)};switch(k){
case 0:case 1:r=this.sub8(0,v,0);return r;
case 2:if(this.cc&C){r=~v&255;this.nz8(r);this.cc|=C;return r}return this.sub8(0,v,0);
case 3:r=~v&255;this.nz8(r);this.cc|=C;return r;
case 4:case 5:r=v>>1;f(r,v&1);return r;
case 6:r=v>>1|(this.cc&C?128:0);f(r,v&1);return r;
case 7:r=v>>1|v&128;f(r,v&1);return r;
case 8:r=v<<1&255;f(r,v&128);this.cc=this.cc&~V|((v^v<<1)&128?V:0);return r;
case 9:r=(v<<1|(this.cc&C?1:0))&255;f(r,v&128);this.cc=this.cc&~V|((v^v<<1)&128?V:0);return r;
case 10:case 11:r=v-1&255;this.nz8(r);if(v===128)this.cc|=V;return r;
case 12:r=v+1&255;this.nz8(r);if(v===127)this.cc|=V;return r;
case 13:this.nz8(v);return-1;
default:this.cc=this.cc&~(N|V|C)|Z;return 0}}
cond(k){const c=this.cc;let r;switch(k>>1){case 0:r=true;break;case 1:r=!(c&(C|Z));break;case 2:r=!(c&C);break;case 3:r=!(c&Z);break;case 4:r=!(c&V);break;case 5:r=!(c&N);break;case 6:r=!(c&N)===!(c&V);break;case 7:r=!(c&Z)&&!(c&N)===!(c&V)}return k&1?!r:r}
reg(k){switch(k){case 0:return this.d;case 1:return this.x;case 2:return this.y;case 3:return this.u;case 4:return this.s;case 5:return this.pc;case 8:return this.a|0xff00;case 9:return this.b|0xff00;case 10:return this.cc|this.cc<<8;case 11:return this.dp|this.dp<<8}return 0xffff}
setReg(k,v){switch(k){case 0:this.d=v;break;case 1:this.x=v;break;case 2:this.y=v;break;case 3:this.u=v;break;case 4:this.s=v;this.nmiArm=true;break;case 5:this.pc=v;break;case 8:this.a=v&255;break;case 9:this.b=v&255;break;case 10:this.cc=v&255;break;case 11:this.dp=v&255}}
// ----- 1 命令 -----
step(){
if(this.halt){if(this.halt===1){this.cycles+=4;return}this.halt=1}
if(this.nmiReq){this.nmiReq=false;this.int(0xfffc,I|F,true);return}
if(this.firq&&!(this.cc&F)){this.int(0xfff6,I|F,false);return}
if(this.irq&&!(this.cc&I)){this.int(0xfff8,I,true);return}
if(this.wait){if(this.wait===1&&(this.irq||this.firq)){this.wait=0}else{this.cycles+=2;return}}
const op=this.f8();this.cycles+=CY[op];this.exec(op)}
exec(op){let a,v,r;const hi=op>>4;
switch(hi){
case 0:case 6:case 7:{const k=op&15;a=this.ea(hi===0?0x10:hi===6?0x20:0x30);if(k===14){this.pc=a;return}if(k===15){this.rd(a);r=this.rmw(15,0)}else r=this.rmw(k,this.rd(a));if(r>=0)this.wr(a,r);return}
case 4:r=this.rmw(op&15,this.a);if(r>=0)this.a=r;return;
case 5:r=this.rmw(op&15,this.b);if(r>=0)this.b=r;return;
case 1:switch(op){
case 0x10:{let q=this.f8();while(q===0x10||q===0x11){this.cycles++;q=this.f8()}this.p10(q);return}
case 0x11:{let q=this.f8();while(q===0x10||q===0x11){this.cycles++;q=this.f8()}this.p11(q);return}
case 0x12:case 0x1b:return;case 0x13:this.wait=1;return;
case 0x16:v=this.f16();this.pc=this.pc+v&0xffff;return;
case 0x17:v=this.f16();this.s=this.psh(128,0,this.s);this.pc=this.pc+v&0xffff;return;
case 0x19:{let c=0;const h=this.a>>4,l=this.a&15;if(l>9||this.cc&H)c|=6;if(h>9||this.cc&C||h>8&&l>9)c|=0x60;r=this.a+c;this.a=r&255;this.cc=this.cc&~(N|Z|V)|(r&128?N:0)|(r&255?0:Z)|(r>255?C:0);return}
case 0x1a:this.cc|=this.f8();return;case 0x1c:this.cc&=this.f8();return;
case 0x1d:this.a=this.b&128?255:0;this.cc=this.cc&~(N|Z)|(this.b&128?N:0)|(this.b?0:Z);return;
case 0x1e:{v=this.f8();const p=this.reg(v>>4),q=this.reg(v&15);this.setReg(v>>4,q);this.setReg(v&15,p);return}
case 0x1f:v=this.f8();this.setReg(v&15,this.reg(v>>4));return}
this.bad++;return;
case 2:v=this.f8()<<24>>24;if(this.cond(op&15))this.pc=this.pc+v&0xffff;return;
case 3:switch(op&15){
case 0:this.x=this.idx();this.cc=this.cc&~Z|(this.x?0:Z);return;case 1:this.y=this.idx();this.cc=this.cc&~Z|(this.y?0:Z);return;case 2:this.s=this.idx();this.nmiArm=true;return;case 3:this.u=this.idx();return;
case 4:v=this.f8();this.cycles+=CPU6809.n(v);this.s=this.psh(v,this.u,this.s);return;case 5:v=this.f8();this.cycles+=CPU6809.n(v);this.s=this.pul(v,this.s,true);return;
case 6:v=this.f8();this.cycles+=CPU6809.n(v);this.u=this.psh(v,this.s,this.u);return;case 7:v=this.f8();this.cycles+=CPU6809.n(v);this.u=this.pul(v,this.u,false);return;
case 9:this.s=this.pul(128,this.s,true);return;case 10:this.x=this.x+this.b&0xffff;return;
case 11:this.s=this.pul(1,this.s,true);if(this.cc&E){this.s=this.pul(254,this.s,true);this.cycles+=9}else this.s=this.pul(128,this.s,true);return;
case 12:this.cc&=this.f8();this.cc|=E;this.s=this.psh(255,this.u,this.s);this.wait=2;return;
case 13:r=this.a*this.b;this.d=r;this.cc=this.cc&~(Z|C)|(r?0:Z)|(r&128?C:0);return;
case 15:this.cc|=E;this.s=this.psh(255,this.u,this.s);this.cc|=I|F;this.pc=this.rd16(0xfffa);return}
this.bad++;return;
default:{const m=hi&3,k=op&15,B=op&0x40;
if(k===3||k>=12){if(k===13&&!B){if(m===0){v=this.f8()<<24>>24;this.s=this.psh(128,0,this.s);this.pc=this.pc+v&0xffff}else{a=this.ea(op);this.s=this.psh(128,0,this.s);this.pc=a}return}
if(k===13){if(m===0){this.bad++;return}a=this.ea(op);this.nz16(this.d);this.wr16(a,this.d);return}
if(k===15){if(m===0){this.bad++;return}a=this.ea(op);v=B?this.u:this.x;this.nz16(v);this.wr16(a,v);return}
v=m?this.rd16(this.ea(op)):this.f16();
if(k===3)this.d=B?this.add16(this.d,v):this.sub16(this.d,v);else if(k===12){if(B){this.d=v;this.nz16(v)}else this.sub16(this.x,v)}else{if(B)this.u=v;else this.x=v;this.nz16(v)}return}
const R=B?this.b:this.a;let q=R;if(k===7){if(m===0){this.bad++;return}a=this.ea(op);this.nz8(R);this.wr(a,R);return}
v=m?this.rd(this.ea(op)):this.f8();const c=this.cc&C;
switch(k){case 0:q=this.sub8(R,v,0);break;case 1:this.sub8(R,v,0);return;case 2:q=this.sub8(R,v,c);break;case 4:q=R&v;this.nz8(q);break;case 5:this.nz8(R&v);return;case 6:q=v;this.nz8(q);break;case 8:q=R^v;this.nz8(q);break;case 9:q=this.add8(R,v,c);break;case 10:q=R|v;this.nz8(q);break;case 11:q=this.add8(R,v,0)}
if(B)this.b=q;else this.a=q}}}
p10(q){let a,v;const m=q>>4&3,X=[2,3,2,2][0];if(q>=0x20&&q<0x30){v=this.f16();this.cycles+=5;if(q===0x20||this.cond(q&15)){this.pc=this.pc+v&0xffff;if(q!==0x20)this.cycles++}return}
if(q===0x3f){this.cc|=E;this.s=this.psh(255,this.u,this.s);this.pc=this.rd16(0xfff4);this.cycles+=20;return}
const k=q&0x4f;this.cycles+=CY[q]+1;if(q>=0x80&&[3,12,14,15,0x4e,0x4f].includes(k)){if((k===15||k===0x4f)){if(!m){this.bad++;return}a=this.ea(q);v=k===15?this.y:this.s;this.nz16(v);this.wr16(a,v);return}
v=m?this.rd16(this.ea(q)):this.f16();if(k===3)this.sub16(this.d,v);else if(k===12)this.sub16(this.y,v);else if(k===14){this.y=v;this.nz16(v)}else{this.s=v;this.nmiArm=true;this.nz16(v)}return}
this.bad++}
p11(q){if(q===0x3f){this.cc|=E;this.s=this.psh(255,this.u,this.s);this.pc=this.rd16(0xfff2);this.cycles+=20;return}
this.cycles+=CY[q]+1;const m=q>>4&3,k=q&0x4f;if(q>=0x80&&(k===3||k===12)){const v=m?this.rd16(this.ea(q)):this.f16();this.sub16(k===3?this.u:this.s,v);return}this.bad++}}
G.CPU6809=CPU6809;
})(typeof window!=='undefined'?window:globalThis);
