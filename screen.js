// FM-11 風の画面：80 桁 25 行・8 色の文字と、640x200・8 色の絵を重ねて表示する
// ch=文字の番号（ASCII と JIS カナ）、at=属性: 0～2 色  3 反転  4 下線
const PAL8=[[0,0,0],[40,80,255],[255,48,48],[255,64,255],[32,232,64],[32,232,255],[255,240,48],[240,240,240]];
class Screen{
constructor(){this.ch=new Uint8Array(2000).fill(32);this.at=new Uint8Array(2000).fill(7);this.gr=new Uint8Array(128000);this.grOn=false;this.pal=PAL8.map(([r,g,b])=>(255<<24|b<<16|g<<8|r)>>>0);this.pal[0]=(255<<24|10<<16|6<<8|4)>>>0;this.font=jisFont()}
draw(px,cur=-1){const F=this.font,P=this.pal,G=this.gr;for(let r=0;r<25;r++)for(let c=0;c<80;c++){const i=r*80+c,ch=this.ch[i],a=this.at[i],on=P[a&7],o0=r*5120+c*8,rv=(a&8?255:0)^(cur===i?255:0);for(let y=0;y<8;y++){let b=F[ch*8+y];if(a&16&&y===7)b=255;b^=rv;const o=o0+y*640;for(let x=0;x<8;x++)px[o+x]=b>>7-x&1?on:P[G[o+x]]}}}
// ----- 絵 -----
dot(x,y,c){if(x>=0&&x<640&&y>=0&&y<200){this.gr[y*640+x]=c;this.grOn=true}}
line(x,y,X,Y,c){const dx=Math.abs(X-x),dy=Math.abs(Y-y),sx=x<X?1:-1,sy=y<Y?1:-1;let e=dx-dy,n=0;while(n++<4000){this.dot(x,y,c);if(x===X&&y===Y)break;const k=2*e;if(k>-dy){e-=dy;x+=sx}if(k<dx){e+=dx;y+=sy}}}
fillBox(x,y,X,Y,c){if(x>X)[x,X]=[X,x];if(y>Y)[y,Y]=[Y,y];x=Math.max(0,x);X=Math.min(639,X);for(y=Math.max(0,y);y<=Math.min(199,Y);y++)if(X>=x)this.gr.fill(c,y*640+x,y*640+X+1);this.grOn=true}
// 円は縦が 2 倍に見えるので、縦の半径を半分にする
circle(x,y,r,c){let a=r,b=0,d=1-r;const p=(u,v)=>{for(const[s,t]of[[1,1],[1,-1],[-1,1],[-1,-1]])this.dot(x+s*u,y+t*(v>>1),c)};if(r>2000)return;while(a>=b){p(a,b);p(b,a);b++;if(d<0)d+=2*b+1;else{a--;d+=2*(b-a)+1}}}
paint(x,y,c){if(x<0||x>639||y<0||y>199)return;const G=this.gr,t=G[y*640+x];if(t===c)return;const st=[y*640+x];while(st.length){let p=st.pop();if(G[p]!==t)continue;const y0=p/640|0;let a=p,b=p;while(a>y0*640&&G[a-1]===t)a--;while(b<y0*640+639&&G[b+1]===t)b++;for(let i=a;i<=b;i++){G[i]=c;if(y0&&G[i-640]===t&&(i===a||G[i-641]!==t))st.push(i-640);if(y0<199&&G[i+640]===t&&(i===a||G[i+639]!==t))st.push(i+640)}}}
text(){const o=[];for(let r=0;r<25;r++)o.push(Array.from(this.ch.subarray(r*80,r*80+80),c=>c<32||c>126?' ':String.fromCharCode(c)).join('').trimEnd());return o.join('\n')}
// 「ESC G 命令 数,数,…;」: P 点 x,y,色  L 線 x1,y1,x2,y2,色  B 四角  F 塗った四角  C 円 x,y,半径,色  T 塗りつぶし x,y,色  E 消す
gcmd(s){const k=s[0].toUpperCase(),n=s.slice(1).split(/[, ]+/).filter(Boolean).map(x=>parseInt(x)||0),c=v=>(v===undefined?7:v)&7;switch(k){case'P':this.dot(n[0],n[1],c(n[2]));break;case'L':this.line(n[0],n[1],n[2],n[3],c(n[4]));break;case'B':{const[x,y,X,Y,k]=n;this.line(x,y,X,y,c(k));this.line(X,y,X,Y,c(k));this.line(X,Y,x,Y,c(k));this.line(x,Y,x,y,c(k));break}case'F':this.fillBox(n[0],n[1],n[2],n[3],c(n[4]));break;case'C':this.circle(n[0],n[1],n[2],c(n[3]));break;case'T':this.paint(n[0],n[1],c(n[2]));break;case'E':this.gr.fill(0);this.grOn=false;break}}}
// 端末: ADM-3A / TeleVideo と ANSI (VT100) の両方の書き方が分かる
class Terminal extends Screen{
constructor(){super();this.reset()}
reset(){this.gr.fill(0);this.x=this.y=0;this.fg=7;this.fl=0;this.st=0;this.p='';this.sv=[0,0];this.top=0;this.bot=24;this.cur=true;this.ans=0;this.fillAll()}
get attr(){return this.fg|this.fl}
fill(a,b){this.ch.fill(32,a,b);this.at.fill(this.fg,a,b)}fillAll(){this.fill(0,2000)}
clear(){this.fillAll();this.x=this.y=0}
up(t=this.top){const a=t*80,e=this.bot*80;this.ch.copyWithin(a,a+80,e+80);this.at.copyWithin(a,a+80,e+80);this.fill(e,e+80)}
down(t=this.top){const a=t*80,e=this.bot*80;this.ch.copyWithin(a+80,a,e);this.at.copyWithin(a+80,a,e);this.fill(a,a+80)}
lf(){if(this.y===this.bot)this.up();else if(this.y<24)this.y++}
put(c){const o=this.y*80;if(this.st){this.esc(c);return}
if(c>=32&&c!==127){if(this.x>79){this.x=0;this.lf()}const i=this.y*80+this.x++;this.ch[i]=c;this.at[i]=this.attr;return}
switch(c){case 7:this.bell=true;break;case 8:if(this.x>79)this.x=79;if(this.x)this.x--;break;case 9:this.x=Math.min(79,(this.x|7)+1);break;case 10:this.lf();break;case 11:if(this.y)this.y--;break;case 12:if(this.x<79)this.x++;break;case 13:this.x=0;break;case 26:this.clear();break;case 27:this.st=1;this.p=[];break;case 30:this.x=this.y=0}}
esc(c){const o=this.y*80,s=String.fromCharCode(c),P=this.p;if(this.st===1){this.st=0;const need={'=':2,'.':1,'(':0,')':0}[s];
if(s==='['){this.st=3;this.p='';return}if(s==='G'){this.st=4;this.p='';return}if(need){this.k=s;this.n=need;this.st=2;return}
switch(s){case'T':case't':this.fill(o+Math.min(79,this.x),o+80);break;case'Y':case'y':this.fill(o+Math.min(79,this.x),2000);break;case'*':case'+':case':':case';':this.clear();break;case'E':this.down(this.y);break;case'R':this.up(this.y);break;
case'7':this.sv=[this.x,this.y];break;case'8':[this.x,this.y]=this.sv;break;case'D':this.lf();break;case'M':if(this.y===this.top)this.down();else if(this.y)this.y--;break;case'c':this.reset();break;case'(':case')':break}return}
if(this.st===4){if(s===';'||c<32){this.st=0;if(this.p)this.gcmd(this.p)}else if(this.p.length<60)this.p+=s;return}
if(this.st===2){P.push(c);if(P.length<this.n)return;this.st=0;const[a,b,d]=P;
if(this.k==='='){this.y=Math.min(24,Math.max(0,a-32));this.x=Math.min(79,Math.max(0,b-32))}return}
if(c<0x40){this.p+=s;if(this.p.length>30)this.st=0;return}
this.st=0;const q=this.p[0]==='?',v=this.p.replace(/^\?/,'').split(';').map(x=>parseInt(x)||0),n=Math.max(1,v[0]);
switch(s){case'H':case'f':this.y=Math.min(24,Math.max(1,v[0])-1);this.x=Math.min(79,Math.max(1,v[1]||1)-1);break;case'A':this.y=Math.max(0,this.y-n);break;case'B':this.y=Math.min(24,this.y+n);break;case'C':this.x=Math.min(79,this.x+n);break;case'D':this.x=Math.max(0,Math.min(79,this.x)-n);break;
case'J':if(v[0]===2){this.fillAll()}else if(v[0]===1)this.fill(0,o+this.x+1);else this.fill(o+Math.min(79,this.x),2000);break;
case'K':if(v[0]===2)this.fill(o,o+80);else if(v[0]===1)this.fill(o,o+Math.min(79,this.x)+1);else this.fill(o+Math.min(79,this.x),o+80);break;
case'L':for(let i=0;i<Math.min(n,25);i++)this.down(this.y);break;case'M':for(let i=0;i<Math.min(n,25);i++)this.up(this.y);break;
case'r':this.top=Math.min(24,Math.max(1,v[0])-1);this.bot=Math.min(24,(v[1]||25)-1);if(this.bot<=this.top){this.top=0;this.bot=24}this.x=this.y=0;break;
case's':this.sv=[this.x,this.y];break;case'u':[this.x,this.y]=this.sv;break;case'h':if(q&&v[0]===25)this.cur=true;break;case'l':if(q&&v[0]===25)this.cur=false;break;
case'm':for(const k of v){if(!k){this.fl=0;this.fg=7}else if(k===7)this.fl|=8;else if(k===27)this.fl&=~8;else if(k===4)this.fl|=16;else if(k===24)this.fl&=~16;else if(k>=30&&k<38)this.fg=[0,2,4,6,1,3,5,7][k-30];else if(k===39)this.fg=7}}}}
