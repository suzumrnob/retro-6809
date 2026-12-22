// C コンパイラー（K&R ＋ ANSI の一部）。6809 のアセンブリを作り、Asm6809 で OS-9 のモジュールにする
// Y=データの始まり、U=フレーム、DP=データの始まりのページ。値は D、long は X:D、double は FAC
(function(G){
const T={void:{k:'void',z:1},char:{k:'char',z:1},uchar:{k:'char',u:1,z:1},int:{k:'int',z:2},uint:{k:'int',u:1,z:2},long:{k:'long',z:4},ulong:{k:'long',u:1,z:4},float:{k:'float',z:4},double:{k:'double',z:8},real:{k:'double',z:5}};
const ptr=t=>({k:'ptr',to:t,z:2,u:1}),arr=(t,n)=>({k:'arr',to:t,n,z:n*t.z}),fn=(r,ps)=>({k:'func',ret:r,ps,z:0});
const isI=t=>t.k==='int'||t.k==='char',isF=t=>t.k==='double'||t.k==='float',isL=t=>t.k==='long',isP=t=>t.k==='ptr',num=t=>isI(t)||isF(t)||isL(t);
class CErr extends Error{}
// ===== 前処理と字句 =====
const P3=['<<=','>>=','...'],P2=['->','++','--','<<','>>','<=','>=','==','!=','&&','||','+=','-=','*=','/=','%=','&=','|=','^=','##'];
const ESC={n:13,l:10,r:13,t:9,b:8,f:12,v:11,a:7,0:0,"'":39,'"':34,'\\':92,e:27};
function lexLine(s,line,file,o,keepSp){let i=0;const n=s.length,E=m=>{const e=new CErr(m);e.line=line;e.file=file;throw e};while(i<n){const c=s[i];if(c===' '||c==='\t'||c==='\f'||c==='\r'){i++;continue}const p0=i;let t;
if(/[A-Za-z_]/.test(c)){let j=i;while(j<n&&/\w/.test(s[j]))j++;t={t:'id',v:s.slice(i,j)};i=j}
else if(/[0-9]/.test(c)||c==='.'&&/[0-9]/.test(s[i+1]||'')){const r=s.slice(i);let m;if(m=/^0[xX]([0-9a-fA-F]+)([uUlL]*)/.exec(r)){const v=parseInt(m[1],16);t={t:'num',v,L:/l/i.test(m[2])||v>65535,u:/u/i.test(m[2])||v>32767&&v<65536}}else if(m=/^(\d+\.\d*|\.\d+|\d+)([eE][-+]?\d+)?/.exec(r),/[.eE]/.test(m[0])){t={t:'fnum',v:parseFloat(m[0])};const f=/^[fFlL]/.exec(r.slice(m[0].length));m=[m[0]+(f?f[0]:'')]}else{const q=/^(\d+)([uUlL]*)/.exec(r),v=/^0\d/.test(q[1])?parseInt(q[1],8):parseInt(q[1],10);if(v>4294967295)E('数が大きすぎます');t={t:'num',v,L:/l/i.test(q[2])||v>65535||v>32767&&!/u/i.test(q[2])&&!/^0/.test(q[1]),u:/u/i.test(q[2])||v>32767&&/^0/.test(q[1])};m=q}i+=m[0].length;if(/\w/.test(s[i]||''))E('数の書き方が正しくありません')}
else if(c==="'"||c==='"'){const b=[];i++;while(i<n&&s[i]!==c){let v;if(s[i]==='\\'){i++;const d=s[i];let m;if(m=/^[0-7]{1,3}/.exec(s.slice(i))){v=parseInt(m[0],8)&255;i+=m[0].length}else if(m=/^x([0-9a-fA-F]{1,2})/.exec(s.slice(i))){v=parseInt(m[1],16);i+=m[0].length}else{v=ESC[d]!==undefined?ESC[d]:d.charCodeAt(0);i++}b.push(v)}else{const cs=s.charCodeAt(i);if(cs>255){const e=typeof jisEnc==='function'?jisEnc(s[i]):'?';for(const q of e)b.push(q.charCodeAt(0)&255)}else b.push(cs);i++}}if(i>=n)E(c==='"'?'文字列が閉じていません':'文字が閉じていません');i++;if(c==="'"){if(b.length<1||b.length>2)E('文字の書き方が正しくありません');let v=b.length===2?b[0]<<8|b[1]:b[0]>127?b[0]-256:b[0];t={t:'num',v,ch:1}}else t={t:'str',v:b}}
else{let p=P3.find(x=>s.startsWith(x,i))||P2.find(x=>s.startsWith(x,i))||c;if(!/[-+*/%&|^~!=<>?:;,.(){}\[\]#]/.test(p[0]))E('使えない文字です: '+c);t={t:'p',v:p};i+=p.length}
t.line=line;t.file=file;t.sp=p0>0&&/\s/.test(s[p0-1]);t.raw=s.slice(p0,i);o.push(t)}return o}
function stripC(src,file){let o='',i=0;const n=src.length;while(i<n){const c=src[i];if(c==='/'&&src[i+1]==='*'){const e=src.indexOf('*/',i+2);if(e<0){const x=new CErr('/* が閉じていません');x.line=src.slice(0,i).split('\n').length;x.file=file;throw x}o+=' '+src.slice(i,e+2).replace(/[^\n]/g,'');i=e+2}else if(c==='/'&&src[i+1]==='/'){while(i<n&&src[i]!=='\n')i++}else if(c==='"'||c==="'"){let j=i+1;while(j<n&&src[j]!==c&&src[j]!=='\n'){if(src[j]==='\\')j++;j++}o+=src.slice(i,j+1);i=j+1}else{o+=c;i++}}return o}
function preprocess(src,file,opt,mac){const out=[];const E=(m,line,f)=>{const e=new CErr(m);e.line=line;e.file=f;throw e};
const expand=(ts,hide)=>{const o=[];for(let i=0;i<ts.length;i++){const t=ts[i];if(t.t!=='id'||hide.has(t.v)||t.no){o.push(t);continue}if(t.v==='__LINE__'){o.push({...t,t:'num',v:t.line});continue}const m=mac.get(t.v);if(!m){o.push(t);continue}let body,args=null;if(m.ps){let j=i+1;if(j>=ts.length||ts[j].v!=='('||ts[j].t!=='p'){o.push(t);continue}args=[[]];let d=1;j++;for(;j<ts.length;j++){const q=ts[j];if(q.t==='p'){if(q.v==='(')d++;else if(q.v===')'){if(!--d)break}else if(q.v===','&&d===1){args.push([]);continue}}args[args.length-1].push(q)}if(d)E('マクロの ( ) が閉じていません: '+t.v,t.line,t.file);if(m.ps.length===0&&args.length===1&&!args[0].length)args=[];if(args.length!==m.ps.length)E('マクロの引数の数が合いません: '+t.v,t.line,t.file);i=j}
body=[];for(let k=0;k<m.b.length;k++){const q=m.b[k];if(q.v==='#'&&q.t==='p'&&m.ps&&m.b[k+1]&&m.ps.includes(m.b[k+1].v)){const a=args[m.ps.indexOf(m.b[k+1].v)];body.push({t:'str',v:[...a.map((x,z)=>(z&&x.sp?' ':'')+x.raw).join('')].map(c=>c.charCodeAt(0)&255),raw:'""'});k++;continue}const nx=m.b[k+1];if(nx&&nx.v==='##'&&nx.t==='p'&&m.b[k+2]){const g=x=>{const z=m.ps?m.ps.indexOf(x.v):-1;return z>=0?args[z].map(y=>y.raw).join(''):x.raw};lexLine(g(q)+g(m.b[k+2]),t.line,t.file,body);k+=2;continue}const z=m.ps&&q.t==='id'?m.ps.indexOf(q.v):-1;if(z>=0)body.push(...expand(args[z],hide));else body.push(q)}
const h=new Set(hide);h.add(t.v);o.push(...expand(body.map(x=>({...x,line:t.line,file:t.file})),h))}return o};
const cexpr=(ts,line,f)=>{const q=[];for(let i=0;i<ts.length;i++){if(ts[i].v==='defined'){let n;if(ts[i+1]&&ts[i+1].v==='('){n=ts[i+2];i+=3}else n=ts[++i];q.push({t:'num',v:mac.has(n&&n.v)?1:0})}else q.push(ts[i])}const s=expand(q,new Set()).map(t=>t.t==='num'?t.v:t.t==='id'?0:t.v).join(' ');if(!/^[-+*/%&|^~!=<>?:() 0-9]*$/.test(s))E('#if の式が正しくありません',line,f);try{return!!Function('return('+s+')')()}catch(e){E('#if の式が正しくありません',line,f)}};
const file1=(src,file,dep)=>{if(dep>10)E('#include が深すぎます',0,file);const L=stripC(src,file).split('\n'),st=[];let buf=[];const flush=()=>{if(buf.length){for(const t of expand(buf,new Set()))out.push(t);buf=[]}};
for(let i=0;i<L.length;i++){let s=L[i];const line=i+1;while(/\\\s*$/.test(s)&&i+1<L.length)s=s.replace(/\\\s*$/,'')+L[++i];const m=/^\s*#\s*(\w*)\s*(.*)$/.exec(s),on=st.every(x=>x.on);
if(!m){if(on)lexLine(s,line,file,buf);continue}const d=m[1],a=m[2].trim();
if(d==='ifdef'||d==='ifndef'){st.push({on:mac.has(a.split(/\W/)[0])===(d==='ifdef'),p:on});st[st.length-1].was=st[st.length-1].on;continue}if(d==='if'){const v=on&&cexpr(lexLine(a,line,file,[]),line,file);st.push({on:v,was:v,p:on});continue}
if(d==='elif'){const x=st[st.length-1];if(!x)E('#if がありません',line,file);x.on=!x.was&&x.p&&cexpr(lexLine(a,line,file,[]),line,file);x.was=x.was||x.on;continue}if(d==='else'){const x=st[st.length-1];if(!x)E('#if がありません',line,file);x.on=!x.was;x.was=true;continue}if(d==='endif'){if(!st.pop())E('#if がありません',line,file);continue}if(!on)continue;flush();
if(d==='define'){const q=/^(\w+)(\(([^)]*)\))?\s*(.*)$/.exec(a);if(!q)E('#define が正しくありません',line,file);const fnl=q[2]!==undefined&&a[q[1].length]==='(';mac.set(q[1],{ps:fnl?q[3].split(',').map(x=>x.trim()).filter(Boolean):null,b:lexLine(fnl?q[4]:a.slice(q[1].length),line,file,[])})}
else if(d==='undef')mac.delete(a);else if(d==='include'){const q=/^["<]([^">]+)[">]/.exec(a);if(!q)E('#include が正しくありません',line,file);const h=q[1];let t=null;if(a[0]==='"')t=opt.include&&opt.include(h);if(t===null||t===undefined)t=(G.CLIB.h||{})[h.replace(/^.*\//,'')];if((t===null||t===undefined)&&a[0]==='<')t=opt.include&&opt.include(h);if(t===null||t===undefined)E('ファイルがありません: '+h,line,file);file1(t,h,dep+1)}
else if(d==='asm'){const b=[];while(++i<L.length&&!/^\s*#\s*endasm/.test(L[i]))b.push(L[i]);if(i>=L.length)E('#endasm がありません',line,file);out.push({t:'asm',v:b,line,file})}
else if(d==='error')E('#error '+a,line,file);else if(d===''||d==='pragma'||d==='line');else E('知らない命令です: #'+d,line,file)}if(st.length)E('#endif がありません',L.length,file);flush()};file1(src,file,0);out.push({t:'eof',v:'',line:src.split('\n').length,file});return out}
// ===== コンパイラー =====
const KW=new Set('auto break case char continue default do double else enum extern float for goto if int long register return short signed sizeof static struct switch typedef union unsigned void volatile const while direct _real'.split(' '));
class Compiler{
constructor(opt){this.opt=opt||{};this.G=new Map();this.fns=[];this.lab=0;this.strs=new Map();this.used=new Set();this.warn=[];this.uf=false}
E(m,t){const e=new CErr(m);t=t||this.k;e.line=t.line;e.file=t.file;throw e}
label(n,st){const base=(st?'_s'+(++this.stn||(this.stn=1))+'_':'_')+n,l=base.toLowerCase();if(this.used.has(l)){return base+'__'+(++this.lab)}this.used.add(l);return base}
L(){return'L'+(++this.lab)}
unit(toks){(this.sts=this.sts||[]).push(this.stat=new Map());this.t=toks;this.p=0;this.k=toks[0];this.sc=[this.G];this.tags=[new Map()];while(this.k.t!=='eof'){if(this.k.t==='asm'){this.fns.push({n:'(asm)',lab:null,c:this.k.v.slice(),keep:!this.lib,asm:1});this.nx();continue}if(this.k.v===';'){this.nx();continue}this.ext()}}
nx(){const t=this.k;this.k=this.t[++this.p]||this.k;return t}
is(v){return this.k.t==='p'&&this.k.v===v}isk(v){return this.k.t==='id'&&this.k.v===v}
ac(v){if(this.is(v)){this.nx();return true}return false}ack(v){if(this.isk(v)){this.nx();return true}return false}
ex(v){if(!this.ac(v))this.E(`「${v}」が要ります（${this.k.t==='eof'?'ファイルの終わり':this.k.raw||this.k.v} の前）`)}
id(){if(this.k.t!=='id'||KW.has(this.k.v))this.E('名前が要ります（'+(this.k.raw||'終わり')+' の所）');return this.nx().v}
find(n){for(let i=this.sc.length-1;i>=0;i--){if(i===0&&this.stat.has(n))return this.stat.get(n);const s=this.sc[i].get(n);if(s&&!(i===0&&s.st))return s}return null}
isType(){if(this.k.t!=='id')return false;const v=this.k.v;if(KW.has(v))return/^(auto|char|double|enum|extern|float|int|long|register|short|signed|static|struct|typedef|union|unsigned|void|volatile|const|direct|_real)$/.test(v);const s=this.find(v);return!!s&&s.c==='typedef'}
// 型
spec(){let c=null,t=null,u=false,sg=false,L=0,S=0,any=false;for(;;){if(this.k.t!=='id')break;const v=this.k.v;if(/^(auto|register|static|extern|typedef|direct)$/.test(v)){if(v!=='direct'&&!(c==='static'&&v==='register'))c=v==='register'?'auto':v;any=true;this.nx();continue}if(v==='const'||v==='volatile'){any=true;this.nx();continue}if(v==='unsigned'){u=true;any=true;this.nx();continue}if(v==='signed'){sg=true;any=true;this.nx();continue}if(v==='long'){L++;any=true;this.nx();continue}if(v==='short'){S++;any=true;this.nx();continue}if(/^(char|int|float|double|void|_real)$/.test(v)){if(t)this.E('型が 2 つあります');t=v==='_real'?T.real:T[v];any=true;this.nx();continue}if(v==='struct'||v==='union'){t=this.struct();any=true;continue}if(v==='enum'){t=this.enum();any=true;continue}if(!t&&!u&&!L&&!S&&!sg){const s=!KW.has(v)&&this.find(v);if(s&&s.c==='typedef'){t=s.t;any=true;this.nx();continue}}break}
if(L)t=t&&isF(t)?T.double:u?T.ulong:T.long;else if(u)t=t===T.char?T.uchar:T.uint;else if(!t)t=T.int;return{c,t,any}}
tag(n){for(let i=this.tags.length-1;i>=0;i--){const x=this.tags[i].get(n);if(x)return x}return null}
struct(){const un=this.nx().v==='union';let n=null;if(this.k.t==='id')n=this.id();let t;if(this.is('{')){t=n&&this.tags[this.tags.length-1].get(n);if(!t||t.m){t={k:'struct',z:0,m:null,n};if(n)this.tags[this.tags.length-1].set(n,t)}this.nx();const m=new Map();let off=0,mx=0;while(!this.ac('}')){const s=this.spec();if(!s.any)this.E('型が要ります');if(this.ac(';'))continue;do{const d=this.decl(s.t);if(!d.n)this.E('名前が要ります');if(this.is(':'))this.E('ビットフィールドは使えません');if(d.t.k==='func')this.E('構造体に関数は入れられません');if(!d.t.z||d.t.k==='struct'&&!d.t.m)this.E('大きさの決まらない要素です: '+d.n);if(m.has(d.n))this.E('同じ名前の要素があります: '+d.n);m.set(d.n,{o:un?0:off,t:d.t});if(un)mx=Math.max(mx,d.t.z);else off+=d.t.z}while(this.ac(','));this.ex(';')}t.m=m;t.z=un?mx:off;return t}
if(!n)this.E('構造体の名前が要ります');t=this.tag(n);if(!t){t={k:'struct',z:0,m:null,n};this.tags[this.tags.length-1].set(n,t)}return t}
enum(){this.nx();if(this.k.t==='id')this.id();if(this.ac('{')){let v=0;while(!this.ac('}')){const n=this.id();if(this.ac('='))v=this.cint();this.sc[this.sc.length-1].set(n,{c:'enum',v,t:T.int});v++;if(!this.ac(',')&&!this.is('}'))this.ex(',')}}return T.int}
// 宣言子。関数の引数の名前 (K&R) も返す
decl(t){const r={n:null,kr:null};const f=this.dcl(r);r.t=f(t);return r}
dcl(r){if(this.ac('*')){while(this.ack('const')||this.ack('volatile'));const f=this.dcl(r);return t=>f(ptr(t))}let inn=null;if(this.is('(')){const q=this.t[this.p+1];if(q.v==='*'||q.v==='('||q.t==='id'&&!(KW.has(q.v)||this.find(q.v)&&this.find(q.v).c==='typedef')&&!r.abs){this.nx();inn=this.dcl(r);this.ex(')')}}else if(this.k.t==='id'&&!KW.has(this.k.v)){r.tk=this.k;r.n=this.id()}
const sf=[];for(;;){if(this.ac('[')){let n=0;if(!this.is(']'))n=this.cint();this.ex(']');if(n<0)this.E('配列の大きさが正しくありません');sf.push(t=>arr(t,n))}else if(this.is('(')){this.nx();let ps=null,names=null;if(this.ac(')'));else if(this.isType()){ps=[];names=[];if(this.isk('void')&&this.t[this.p+1].v===')'){this.nx();this.nx()}else{for(;;){if(this.ac('...')){ps.va=true;break}const s=this.spec(),d=this.decl2(s.t);let pt=d.t;if(pt.k==='arr')pt=ptr(pt.to);if(pt.k==='func')pt=ptr(pt);ps.push(pt);names.push({n:d.n,t:pt});if(!this.ac(','))break}this.ex(')')}}else{names=[];do names.push({n:this.id(),t:null});while(this.ac(','));this.ex(')')}if(!inn&&!r.pn){r.pn=names||[];r.ansi=!!ps}sf.push(t=>fn(t,ps))}else break}
return t=>{for(let i=sf.length-1;i>=0;i--)t=sf[i](t);return inn?inn(t):t}}
decl2(t){const r={n:null,abs:0};const f=this.dcl(r);r.t=f(t);return r}
tname(){const s=this.spec();if(!s.any)this.E('型が要ります');const r={n:null,abs:1};return this.dcl(r)(s.t)}
cint(){const e=this.fold(this.asg());if(e.o!=='num')this.E('定数が要ります');return e.v}
// ===== 外側の宣言 =====
ext(){const k0=this.k,s=this.spec();if(this.ac(';'))return;let first=true;do{const d=this.decl(s.t);if(!d.n)this.E(s.any?'名前が要ります（'+(this.k.raw||'終わり')+' の所）':'宣言が正しくありません（'+(this.k.raw||'終わり')+' の所）');
if(s.c==='typedef'){this.G.set(d.n,{c:'typedef',t:d.t});first=false;continue}
if(d.t.k==='func'){if(first&&(this.is('{')||!this.is(',')&&!this.is(';')&&!this.is('=')&&(this.isType()))){this.func(d,s);return}this.gsym(d.n,d.t,s.c==='static','extern',d.tk);first=false;continue}
const g=this.gsym(d.n,d.t,s.c==='static',s.c,d.tk);if(this.ac('=')){if(g.init)this.E('2 度初期化しています: '+d.n);g.def=true;this.ginit(g)}else if(s.c!=='extern')g.def=true;first=false}while(this.ac(','));this.ex(';')}
gsym(n,t,st,c,tk){const m=st?this.stat:this.G;let g=this.stat.get(n)||m.get(n);if(!g&&st&&this.G.get(n)&&this.G.get(n).imp&&!this.G.get(n).fn){g=this.G.get(n);this.stat.set(n,g);this.G.delete(n)}if(g&&g.c==='typedef')this.E('型の名前と重なっています: '+n,tk);if(g){if(g.t.k==='func'!==(t.k==='func'))this.E('前の宣言と違います: '+n,tk);if(t.k==='arr'&&!g.t.n)g.t=t;else if(t.k==='func'&&(t.ps||!g.t.ps||g.imp)){if(g.imp||t.ps||t.ret!==T.int){g.t=t;g.imp=false}}else if(t.k!=='func'&&t.k!=='arr'&&this.lib!==g.lib&&g.lib===undefined);return g}g={c:'g',n,t,lab:this.label(n,st),st,data:t.k!=='func'};m.set(n,g);return g}
ginit(g){const im={b:[],r:[]};g.t=this.init(g.t,im);g.init=im}
// 初めの値: b=バイト列、r=[位置, ラベル, 足す数, 'text'か'data']
init(t,im,brace){const put=(v,n)=>{for(let i=n-1;i>=0;i--)im.b.push(Math.floor(v/256**i)&255)};
if(t.k==='arr'){if(t.to.k==='char'&&(this.k.t==='str'||this.is('{')&&this.t[this.p+1].t==='str')){const br=this.ac('{');const s=this.strv();if(br)this.ex('}');if(!t.n)t=arr(t.to,s.length+1);if(s.length>t.n)this.E('文字列が長すぎます');for(let i=0;i<t.n;i++)im.b.push(i<s.length?s[i]:0);return t}
const br=this.ac('{');if(!br&&!brace)this.E('「{」が要ります');let n=0;while(!(br&&this.is('}'))&&(!t.n||n<t.n)){this.init(t.to,im,true);n++;if(br){if(!this.ac(','))break}else if(n<t.n){if(this.is(',')&&!(this.t[this.p+1].v==='}'))this.nx();else break}}if(br){this.ac(',');if(!this.ac('}'))this.E(t.n&&n>=t.n?'初めの値が多すぎます':'「}」が要ります')}if(!t.n)t=arr(t.to,n);else for(let i=n*t.to.z;i<t.z;i++)im.b.push(0);return t}
if(t.k==='struct'){const br=this.ac('{'),b0=im.b.length,ms=[...t.m.values()];let i=0;for(;i<ms.length&&!(br&&this.is('}'));i++){this.init(ms[i].t,im,true);if(ms.length>1&&ms[1].o===0){i++;break}if(i+1<ms.length||br){if(this.is(',')&&!(this.t[this.p+1].v==='}'))this.nx();else{i++;break}}}if(br){this.ac(',');this.ex('}')}while(im.b.length<b0+t.z)im.b.push(0);return t}
const br=this.ac('{'),k=this.k,e=this.fold(this.conv(this.asg(),t));if(br)this.ex('}');if(isF(t)){const v=e.o==='fnum'||e.o==='num'?e.v:this.E('定数が要ります',k);im.b.push(...fbytes(v,t.z));return t}
if(e.o==='num'){put(e.v,t.z);return t}const a=this.symaddr(e);if(!a||t.z!==2)this.E('定数が要ります',k);im.r.push([im.b.length,a.lab,a.off,a.text]);im.b.push(0,0);return t}
symaddr(e){if(e.o==='cast'&&e.t.z===2)return this.symaddr(e.a);if(e.o==='addr'){let a=e.a,k=0;while(a.o==='off'){k+=a.n;a=a.a}if(a.o==='str')return{lab:this.str(a.v),off:k,text:1};if(a.o==='var'&&a.s.c==='g'){this.ref(a.s);return{lab:a.s.lab,off:k,text:a.s.t.k==='func'?1:0}}return null}if(e.o==='bin'&&(e.op==='+'||e.op==='-')&&e.b.o==='num'){const a=this.symaddr(e.a);if(a)a.off+=e.op==='+'?e.b.v:-e.b.v;return a}return null}
ref(s){if(this.f)this.f.refs.add(s);else(this.grefs=this.grefs||new Set()).add(s)}
strv(){let b=[];while(this.k.t==='str')b=b.concat(this.nx().v);return b}
str(b){const k=b.join();let s=this.strs.get(k);if(!s){s={lab:'S'+(this.strs.size+1),b};this.strs.set(k,s)}if(this.f)this.f.strs.add(s);else s.keep=true;return s.lab}
// ===== 関数 =====
func(d,s){const g=this.gsym(d.n,d.t,s.c==='static',s.c,d.tk);if(g.fn)this.E('2 度定義しています: '+d.n,d.tk);const ps=d.pn||[];if(!d.ansi){while(!this.is('{')){const q=this.spec();if(!q.any)this.E('引数の型の宣言か「{」が要ります（'+(this.k.raw||'終わり')+' の所）');do{const x=this.decl(q.t),p=ps.find(y=>y.n===x.n);if(!p)this.E('引数にない名前です: '+x.n);let t=x.t;if(t.k==='arr')t=ptr(t.to);if(t.k==='func')t=ptr(t);if(t===T.float)t=T.double;p.t=t}while(this.ac(','));this.ex(';')}for(const p of ps)if(!p.t)p.t=T.int}
const f=this.f={n:d.n,g,lab:g.lab,c:[],refs:new Set(),strs:new Set(),rt:new Set(),sz:0,mx:0,ret:g.t.ret,end:this.L(),lb:new Map(),brk:[],cnt:[]};g.fn=f;g.def=true;let o=4;const m=new Map();this.sc.push(m);this.tags.push(new Map());for(const p of ps){if(!p.n)this.E('引数の名前が要ります',d.tk);if(p.t.k==='struct')this.E('構造体は引数にできません（番地を渡してください）',d.tk);let z=p.t.z,off=o;if(z===1){off=o+1;z=2}if(p.t===T.float){z=8}m.set(p.n,{c:'l',o:off,t:p.t});o+=z}
if(f.ret.k==='struct')this.E('構造体は返せません（番地を返してください）',d.tk);this.block(true);if(d.n==='main'){this.o('clra');this.o('clrb')}for(const[n,l]of f.lb)if(!l.def)this.E('goto の行き先がありません: '+n,l.k);this.sc.pop();this.tags.pop();
const c=f.c;f.c=[];this.e(f.lab,'pshs','u');this.e('','leau',',s');if(f.mx)this.e('','leas',-f.mx+',s');if(!this.lib||f.mx>40){this.e('','cmps','<z_stklim');this.e('','lblo','z_stkov')}f.c.push(...c);this.e(f.end,'leas',',u');this.e('','puls','u,pc');this.fns.push(f);this.f=null}
e(l,op,a){this.f.c.push([l,op,a||''])}o(op,a){this.f.c.push(['',op,a||''])}lb(l){this.f.c.push([l,'',''])}rt(n){this.o('lbsr',n)}
alloc(z){const f=this.f;f.sz+=z;f.mx=Math.max(f.mx,f.sz);return-f.sz}
block(top){this.ex('{');const s0=this.f.sz;if(!top){this.sc.push(new Map());this.tags.push(new Map())}while(!this.is('}')){if(this.k.t==='eof')this.E('「}」が足りません');if(this.isType()&&!(this.t[this.p+1].v===':'))this.local();else this.stmt()}this.nx();if(!top){this.sc.pop();this.tags.pop()}this.f.sz=s0}
local(){const s=this.spec();if(this.ac(';'))return;const m=this.sc[this.sc.length-1];do{const d=this.decl(s.t);if(!d.n)this.E('名前が要ります');if(m.has(d.n))this.E('名前が二重に定義されています: '+d.n,d.tk);if(s.c==='typedef'){m.set(d.n,{c:'typedef',t:d.t});continue}if(d.t.k==='func'||s.c==='extern'){const o=this.sc;m.set(d.n,this.gsym(d.n,d.t,false,'extern',d.tk));continue}
if(s.c==='static'){const g={c:'g',n:d.n,t:d.t,lab:this.label(d.n,true),st:true,data:true,def:true};(this.ls=this.ls||[]).push(g);m.set(d.n,g);if(this.ac('=')){const f=this.f;this.f=null;this.ginit(g);this.f=f}if(!g.t.z)this.E('大きさがわかりません: '+d.n,d.tk);continue}
if(this.is('=')&&(d.t.k==='arr'||d.t.k==='struct')){this.nx();const g={c:'g',n:d.n,t:d.t,lab:this.label(d.n+'_i',true),st:true,data:true,def:true};(this.ls=this.ls||[]).push(g);const f=this.f;this.f=null;this.ginit(g);this.f=f;const v={c:'l',o:this.alloc(g.t.z),t:g.t};m.set(d.n,v);this.copy({o:'var',s:v,t:g.t},{o:'var',s:g,t:g.t},g.t.z);continue}
if(!d.t.z||d.t===T.void)this.E('大きさがわかりません: '+d.n,d.tk);const v={c:'l',o:this.alloc(d.t.z),t:d.t};m.set(d.n,v);if(this.ac('=')){const e=this.asg();this.eff(this.mkasg({o:'var',s:v,t:d.t},e))}}while(this.ac(','));this.ex(';')}
stmt(){const f=this.f,k=this.k;if(k.t==='asm'){for(const l of k.v)f.c.push(l);this.nx();return}if(this.is('{'))return this.block();if(this.ac(';'))return;
if(k.t==='id'){if(this.t[this.p+1].v===':'&&this.t[this.p+1].t==='p'&&!KW.has(k.v)){const l=this.glab(k.v);if(l.def)this.E('ラベルが 2 つあります: '+k.v);l.def=true;this.nx();this.nx();this.lb(l.l);return this.is('}')?0:this.stmt()}
switch(k.v){case'if':{this.nx();this.ex('(');const e=this.expr();this.ex(')');const a=this.L();this.cond(e,a,false);this.stmt();if(this.ack('else')){const b=this.L();this.jmp(b);this.lb(a);this.stmt();this.lb(b)}else this.lb(a);return}
case'while':{this.nx();this.ex('(');const e=this.expr();this.ex(')');const a=this.L(),b=this.L(),t=this.L();f.brk.push(b);f.cnt.push(t);this.jmp(t);this.lb(a);this.stmt();this.lb(t);this.cond(e,a,true);this.lb(b);f.brk.pop();f.cnt.pop();return}
case'do':{this.nx();const a=this.L(),b=this.L(),t=this.L();f.brk.push(b);f.cnt.push(t);this.lb(a);this.stmt();if(!this.ack('while'))this.E('while が要ります');this.ex('(');const e=this.expr();this.ex(')');this.ex(';');this.lb(t);this.cond(e,a,true);this.lb(b);f.brk.pop();f.cnt.pop();return}
case'for':{this.nx();this.ex('(');this.sc.push(new Map());const s0=f.sz;if(this.isType())this.local();else{if(!this.is(';'))this.eff(this.expr());this.ex(';')}let c=null,i=null;if(!this.is(';'))c=this.expr();this.ex(';');if(!this.is(')'))i=this.expr();this.ex(')');const a=this.L(),b=this.L(),t=this.L(),q=this.L();f.brk.push(b);f.cnt.push(q);if(c)this.jmp(t);this.lb(a);this.stmt();this.lb(q);if(i)this.eff(i);this.lb(t);if(c)this.cond(c,a,true);else this.jmp(a);this.lb(b);f.brk.pop();f.cnt.pop();this.sc.pop();f.sz=s0;return}
case'switch':{this.nx();this.ex('(');const e=this.rv(this.expr());this.ex(')');if(!isI(e.t)&&!isL(e.t))this.E('switch には整数が要ります',k);this.gen(this.conv(e,T.int));const b=this.L(),d=this.L();f.brk.push(b);const sw=f.sw;f.sw={cs:[],def:null};this.jmp(d);this.stmt();this.jmp(b);this.lb(d);for(const[v,l]of f.sw.cs){this.o('cmpd','#'+v);this.o('lbeq',l)}if(f.sw.def)this.jmp(f.sw.def);this.lb(b);f.sw=sw;f.brk.pop();return}
case'case':{if(!f.sw)this.E('switch の外の case です');this.nx();const v=this.cint()<<16>>16;this.ex(':');if(f.sw.cs.some(x=>x[0]===v))this.E('同じ case が 2 つあります: '+v,k);const l=this.L();f.sw.cs.push([v,l]);this.lb(l);return this.is('}')?0:this.stmt()}
case'default':{if(!f.sw)this.E('switch の外の default です');this.nx();this.ex(':');f.sw.def=this.L();this.lb(f.sw.def);return this.is('}')?0:this.stmt()}
case'break':this.nx();if(!f.brk.length)this.E('繰り返しの外の break です',k);this.ex(';');this.jmp(f.brk[f.brk.length-1]);return;case'continue':this.nx();if(!f.cnt.length)this.E('繰り返しの外の continue です',k);this.ex(';');this.jmp(f.cnt[f.cnt.length-1]);return;
case'goto':{this.nx();const n=this.id();this.ex(';');this.jmp(this.glab(n,k).l);return}
case'return':{this.nx();if(!this.is(';')){const e=this.expr();if(f.ret===T.void)this.eff(e);else this.gen(this.conv(e,f.ret===T.float?T.double:f.ret))}else if(f.n==='main'){this.o('clra');this.o('clrb')}this.ex(';');this.jmp(f.end);return}
case'else':this.E('if のない else です');case'asm':}}
const e=this.expr();this.ex(';');this.eff(e)}
glab(n,k){let l=this.f.lb.get(n);if(!l){l={l:this.L(),def:false,k:k||this.k};this.f.lb.set(n,l)}return l}
jmp(l){this.o('lbra',l)}
// ===== 式 =====
expr(){let e=this.asg();while(this.ac(',')){const b=this.asg();e={o:'comma',a:e,b:this.rv(b),t:this.rv(b).t}}return e}
asg(){const a=this.ternary();if(this.k.t==='p'){const v=this.k.v;if(v==='='){this.nx();return this.mkasg(a,this.asg())}if(/^(\+|-|\*|\/|%|&|\||\^|<<|>>)=$/.test(v)){const k=this.nx();return this.mkop(a,v.slice(0,-1),this.asg(),k)}}return a}
lvchk(a){if(!['var','deref','off'].includes(a.o)||a.t.k==='func'||a.t.k==='arr')this.E('代入できない式です')}
mkasg(a,b){this.lvchk(a);if(a.t.k==='struct'){if(b.t!==a.t)this.E('構造体の型が違います');return{o:'scopy',a,b,t:a.t}}return{o:'asg',a,b:this.conv(b,a.t),t:a.t}}
mkop(a,op,b,k){this.lvchk(a);b=this.rv(b);if(isP(a.t)){if(op!=='+'&&op!=='-'||!isI(b.t)&&!isL(b.t))this.E('ポインターに使えない計算です',k);return{o:'opasg',op,a,b:this.fold(this.mul(this.conv(b,T.int),this.psz(a.t))),ct:a.t,t:a.t}}if(!num(a.t)||!num(b.t))this.E('計算できない型です',k);let ct=op==='<<'||op==='>>'?this.prom(a.t):this.usual(a.t,b.t);if(isF(ct)&&/^(%|&|\||\^|<<|>>)$/.test(op))this.E('double には使えない計算です: '+op,k);return{o:'opasg',op,a,b:this.conv(b,op==='<<'||op==='>>'?T.int:ct),ct,t:a.t}}
ternary(){const c=this.bin(0);if(!this.ac('?'))return c;let a=this.rv(this.expr());this.ex(':');let b=this.rv(this.ternary()),t;this.scalar(c);if(num(a.t)&&num(b.t))t=this.usual(a.t,b.t);else if(a.t===T.void||b.t===T.void)t=T.void;else t=isP(a.t)?a.t:b.t;if(t!==T.void){a=this.conv(a,t);b=this.conv(b,t)}return this.fold({o:'cond',c:this.rv(c),a,b,t})}
bin(l){const O=[['||'],['&&'],['|'],['^'],['&'],['==','!='],['<','>','<=','>='],['<<','>>'],['+','-'],['*','/','%']];if(l===O.length)return this.unary();let a=this.bin(l+1);while(this.k.t==='p'&&O[l].includes(this.k.v)){const k=this.nx(),b=this.bin(l+1);a=this.mkbin(k.v,a,b,k)}return a}
scalar(e){const t=this.rv(e).t;if(t.k==='struct'||t===T.void)this.E('値が要ります')}
rv(e){if(e.t.k==='arr')return{o:'addr',a:e,t:ptr(e.t.to)};if(e.t.k==='func')return{o:'addr',a:e,t:ptr(e.t)};return e}
prom(t){return t.k==='char'?T.int:isF(t)?T.double:t}
usual(a,b){if(isF(a)||isF(b))return T.double;a=this.prom(a);b=this.prom(b);if(isL(a)||isL(b))return a===T.ulong||b===T.ulong?T.ulong:T.long;return a.u||b.u?T.uint:T.int}
psz(t){const z=t.to.z;if(t.to.k==='struct'&&!t.to.m||t.to.k==='func')this.E('大きさのわからない型の計算です');return z}
mul(e,n){return n===1?e:this.fold({o:'bin',op:'*',a:e,b:{o:'num',v:n,t:T.int},t:e.t})}
mkbin(op,a,b,k){a=this.rv(a);b=this.rv(b);if(a.t===T.void||b.t===T.void||a.t.k==='struct'||b.t.k==='struct')this.E('計算できない型です',k);if(op==='&&'||op==='||')return this.fold({o:'log',op,a,b,t:T.int});
if(/^[<>=!]=?$/.test(op)&&op!=='='){if(isP(a.t)||isP(b.t)){if(isF(a.t)||isF(b.t))this.E('比べられない型です',k);return this.fold({o:'cmp',op,a:this.conv(a,T.uint),b:this.conv(b,T.uint),t:T.int})}const t=this.usual(a.t,b.t);return this.fold({o:'cmp',op,a:this.conv(a,t),b:this.conv(b,t),t:T.int})}
if(isP(a.t)||isP(b.t)){if(op==='-'&&isP(a.t)&&isP(b.t)){const d={o:'bin',op:'-',a,b,t:T.int},z=this.psz(a.t);return this.fold(z===1?d:{o:'bin',op:'/',a:d,b:{o:'num',v:z,t:T.int},t:T.int})}if(op==='+'&&isP(b.t))[a,b]=[b,a];if(op!=='+'&&op!=='-'||!isI(b.t)&&!isL(b.t))this.E('ポインターに使えない計算です',k);return this.fold({o:'bin',op,a,b:this.mul(this.conv(b,T.int),this.psz(a.t)),t:a.t})}
if(op==='<<'||op==='>>'){const t=this.prom(a.t);if(isF(t)||isF(b.t))this.E('double には使えない計算です: '+op,k);return this.fold({o:'bin',op,a:this.conv(a,t),b:this.conv(b,T.int),t})}
const t=this.usual(a.t,b.t);if(isF(t)&&/^[%&|^]$/.test(op))this.E('double には使えない計算です: '+op,k);return this.fold({o:'bin',op,a:this.conv(a,t),b:this.conv(b,t),t})}
conv(e,t){e=this.rv(e);if(e.t===t)return e;if(t===T.void)return{o:'cast',a:e,t};if(e.t===T.void)this.E('値を返さない関数の値を使っています');if(e.t.k==='struct'||t.k==='struct'||t.k==='arr'||t.k==='func')this.E('変えられない型です');if(isP(t)&&isF(e.t)||isP(e.t)&&isF(t))this.E('変えられない型です');return this.fold({o:'cast',a:e,t})}
unary(){const k=this.k;if(k.t==='p')switch(k.v){case'-':{this.nx();const e=this.rv(this.unary());if(!num(e.t))this.E('計算できない型です',k);return this.fold({o:'neg',a:this.conv(e,this.prom(e.t)),t:this.prom(e.t)})}case'+':this.nx();return this.rv(this.unary());case'!':{this.nx();const e=this.rv(this.unary());this.scalar(e);return this.fold({o:'not',a:e,t:T.int})}case'~':{this.nx();const e=this.rv(this.unary());if(!isI(e.t)&&!isL(e.t))this.E('計算できない型です',k);return this.fold({o:'com',a:this.conv(e,this.prom(e.t)),t:this.prom(e.t)})}
case'*':{this.nx();return this.deref(this.unary(),k)}case'&':{this.nx();const e=this.unary();if(e.t.k==='func')return this.rv(e);if(!['var','deref','off','str'].includes(e.o))this.E('番地を取れない式です',k);return this.fold({o:'addr',a:e,t:ptr(e.t)})}
case'++':case'--':{this.nx();return this.inc(this.unary(),k.v==='++'?1:-1,false,k)}
case'(':if(this.t[this.p+1].t==='id'){this.nx();if(this.isType()){const t=this.tname();this.ex(')');return this.conv(this.unary(),t)}this.p--;this.k=this.t[this.p]}}
if(this.isk('sizeof')){this.nx();let t;if(this.is('(')){this.nx();if(this.isType()){t=this.tname();this.ex(')')}else{this.p--;this.k=this.t[this.p];t=this.unary().t}}else t=this.unary().t;return{o:'num',v:t.z,t:T.int}}
return this.postfix()}
deref(e,k){e=this.rv(e);if(!isP(e.t))this.E('ポインターではありません',k);if(e.t.to.k==='func')return{o:'deref',a:e,t:e.t.to};if(e.t.to===T.void)this.E('void * の中身は使えません',k);if(e.o==='addr'&&e.a.t===e.t.to)return e.a;if(e.o==='addr'&&e.a.o!=='str')return{o:'off',a:e.a,n:0,t:e.t.to};return{o:'deref',a:e,t:e.t.to}}
inc(a,d,post,k){this.lvchk(a);if(a.t.k==='struct')this.E('計算できない型です',k);return{o:'inc',a,d:isP(a.t)?d*this.psz(a.t):d,post,t:a.t}}
postfix(){let e=this.primary();for(;;){const k=this.k;if(k.t!=='p')return e;if(this.ac('[')){const i=this.expr();this.ex(']');e=this.index(e,i,k)}else if(this.ac('('))e=this.call(e,k);else if(this.is('.')||this.is('->')){this.nx();if(k.v==='->')e=this.deref(e,k);if(e.t.k!=='struct')this.E('構造体ではありません',k);const n=this.id(),m=e.t.m&&e.t.m.get(n);if(!m)this.E('要素がありません: '+n,this.t[this.p-1]);e={o:'off',a:e,n:m.o,t:m.t}}else if(this.is('++')||this.is('--')){this.nx();e=this.inc(e,k.v==='++'?1:-1,true,k)}else return e}}
index(e,i,k){i=this.rv(i);const r=this.rv(e);if(!isP(r.t)){if(isP(i.t))return this.index(i,e,k);this.E('配列ではありません',k)}if(!isI(i.t)&&!isL(i.t))this.E('番号が整数ではありません',k);const o=this.fold(this.mul(this.conv(i,T.int),this.psz(r.t)));if(o.o==='num'&&r.o==='addr'&&r.a.o!=='str')return{o:'off',a:r.a,n:o.v,t:r.t.to};return this.deref(this.fold({o:'bin',op:'+',a:r,b:o,t:r.t}),k)}
call(f,k){const a=[];if(!this.is(')'))do a.push(this.asg());while(this.ac(','));this.ex(')');let ft=f.t;if(isP(ft)&&ft.to.k==='func'){ft=ft.to;f={o:'deref',a:f,t:ft}}if(ft.k!=='func')this.E('関数ではありません',k);if(ft.ps&&(a.length<ft.ps.length||a.length>ft.ps.length&&!ft.ps.va))this.E('引数の数が合いません'+(f.s?': '+f.s.n:''),k);const args=a.map((x,i)=>{x=this.rv(x);if(x.t.k==='struct')this.E('構造体は引数にできません（番地を渡してください）',k);if(x.t===T.void)this.E('値を返さない関数の値を使っています',k);if(ft.ps&&i<ft.ps.length)x=this.conv(x,ft.ps[i]);return this.conv(x,this.prom(x.t))});return{o:'call',f,a:args,t:ft.ret===T.float?T.double:ft.ret}}
primary(){const k=this.k;if(k.t==='num'){this.nx();const t=k.L?(k.u?T.ulong:T.long):k.u?T.uint:T.int;return{o:'num',v:norm(k.v,t),t}}if(k.t==='fnum'){this.nx();this.uf=true;return{o:'fnum',v:k.v,t:T.double}}if(k.t==='str'){const v=this.strv();return{o:'str',v,t:arr(T.char,v.length+1)}}if(this.ac('(')){const e=this.expr();this.ex(')');return e}
if(k.t==='id'&&!KW.has(k.v)){this.nx();let s=this.find(k.v);if(!s){if(this.is('(')){s=this.gsym(k.v,fn(T.int,null),false,'extern',k);s.imp=true;s.k0=s.k0||k}else this.E('宣言されていない名前です: '+k.v,k)}if(s.c==='typedef')this.E('型の名前は値に使えません: '+k.v,k);if(s.c==='enum')return{o:'num',v:s.v,t:T.int};if(s.c==='g'&&!s.k0)s.k0=k;return{o:'var',s,t:s.t}}this.E('式が正しくありません（'+(k.t==='eof'?'ファイルの終わり':k.raw||k.v)+' の所）')}
// 定数の計算
fold(e){const C=x=>x.o==='num'||x.o==='fnum',N=(v,t)=>isF(t)?{o:'fnum',v,t:T.double}:{o:'num',v:norm(v,t),t};
if(e.o==='cast'){const a=e.a;if(C(a)&&e.t!==T.void){if(isF(e.t)){this.uf=true;return{o:'fnum',v:a.v,t:e.t}}return{o:'num',v:norm(Math.trunc(a.v),e.t),t:e.t}}if(e.t.z===2&&a.t.z===2&&!isF(a.t))return a.o==='cast'||a.o==='num'||a.o==='addr'?{...a,t:e.t}:e;return e}
if(e.o==='neg'&&C(e.a))return N(-e.a.v,e.t);if(e.o==='com'&&C(e.a))return N(~e.a.v,e.t);if(e.o==='not'&&C(e.a))return N(e.a.v?0:1,T.int);
if(e.o==='addr'&&e.a.o==='deref')return{...e.a.a,t:e.t};if(e.o==='cond'&&C(e.c))return e.c.v?e.a:e.b;
if(e.o==='log'&&C(e.a)){if(e.op==='&&'?!e.a.v:e.a.v)return N(e.op==='&&'?0:1,T.int);if(C(e.b))return N(e.b.v?1:0,T.int);return{o:'cmp',op:'!=',a:e.b,b:N(0,e.b.t),t:T.int}}
if((e.o==='bin'||e.o==='cmp')&&C(e.a)&&C(e.b)){const x=e.a.v,y=e.b.v,t=e.t;switch(e.op){case'+':return N(x+y,t);case'-':return N(x-y,t);case'*':return isF(t)?N(x*y,t):isL(t)?N(Number(BigInt.asIntN(32,BigInt(x)*BigInt(y))),t):N(x*y,t);case'/':if(isF(t))return y?N(x/y,t):e;if(!y)this.E('0 で割っています');return N(Math.trunc(x/y),t);case'%':if(!y)this.E('0 で割っています');return N(x%y,t);case'&':return N(x&y,t);case'|':return N(x|y,t);case'^':return N(x^y,t);case'<<':return N(x*2**(y&31),t);case'>>':return N(Math.floor(x/2**(y&31)),t);case'==':return N(x===y?1:0,T.int);case'!=':return N(x!==y?1:0,T.int);case'<':return N(x<y?1:0,T.int);case'>':return N(x>y?1:0,T.int);case'<=':return N(x<=y?1:0,T.int);case'>=':return N(x>=y?1:0,T.int)}}
if(e.o==='bin'){if(e.op==='+'&&C(e.a)&&!isP(e.t))return this.fold({...e,a:e.b,b:e.a});if((e.op==='+'||e.op==='-')&&e.b.o==='num'){if(!e.b.v&&!isF(e.t))return{...e.a,t:e.t};if(e.a.o==='bin'&&(e.a.op==='+'||e.a.op==='-')&&e.a.b.o==='num'&&e.t.z===2){const v=(e.a.op==='+'?e.a.b.v:-e.a.b.v)+(e.op==='+'?e.b.v:-e.b.v);return this.fold({...e,op:'+',a:e.a.a,b:{o:'num',v:norm(v,T.int),t:T.int}})}}if(e.op==='*'&&C(e.a)&&!isF(e.t))return this.fold({...e,a:e.b,b:e.a});if((e.op==='*'||e.op==='/')&&e.b.o==='num'&&e.b.v===1)return e.a}
return e}
// ===== コード =====
// 番地の決まった場所なら、オペランドの文字列を返す
dir(e,k=0){if(e.o==='off')return this.dir(e.a,k+e.n);if(e.o==='var'){if(e.s.c==='l')return(e.s.o+k)+',u';if(e.s.t.k==='func')return null;this.ref(e.s);return`\u0001${e.s.lab}\u0002${k}\u0003`}if(e.o==='deref'&&e.a.o==='num')return'>'+((e.a.v+k)&0xffff);return null}
// 左辺: X を使うなら X に番地を作り、位置から オペランドを返す関数にする
lv(e){if(this.dir(e)!==null)return k=>this.dir(e,k);let k0=0;while(e.o==='off'){k0+=e.n;e=e.a}if(e.o==='str'){const l=this.str(e.v);return k=>`${l}+${k0+k},pcr`}if(e.o!=='deref')this.E('番地を取れない式です');let p=e.a;if(p.o==='bin'&&p.b.o==='num'&&(p.op==='+'||p.op==='-')){k0+=p.op==='+'?p.b.v:-p.b.v;p=p.a}this.gx(p);return k=>(k0+k?k0+k:'')+',x'}
gx(p){while(p.o==='cast'&&p.a.t.z===2&&p.t.z===2&&!isF(p.a.t))p=p.a;const d=p.o==='addr'?null:p.t.z===2&&this.dir(p);if(d){this.o('ldx',d);return}if(p.o==='num'){this.o('ldx','#'+p.v);return}if(p.o==='addr'){this.lea(p.a);return}
if(p.o==='bin'&&p.op==='+'&&isP(p.t)){const s=this.smp(p.a);if(s){this.gen(p.b);this.gx(p.a)}else if(this.nox(p.b)){this.gx(p.a);this.gen(p.b)}else{this.gen(p.b);this.o('pshs','d');this.gx(p.a);this.o('puls','d')}this.o('leax','d,x');return}
if(p.o==='inc'&&p.post&&isP(p.t)){const m=this.dir(p.a);if(m){this.o('ldx',m);if(p.d===1||p.d===2){this.o('leax',p.d+',x');this.o('stx',m);this.o('leax',-p.d+',x')}else{this.o('leax',p.d+',x');this.o('stx',m);this.o('leax',-p.d+',x')}return}}
this.gen(p);this.o('tfr','d,x')}
lea(e){let k0=0,b=e;while(b.o==='off'){k0+=b.n;b=b.a}if(b.o==='var'&&b.s.t.k==='func'){this.ref(b.s);this.o('leax',b.s.lab+',pcr');return}if(b.o==='str'){this.o('leax',this.str(b.v)+(k0?'+'+k0:'')+',pcr');return}const m=this.lv(e)(0);if(m===',x')return;if(m[0]==='>')this.o('ldx','#'+m.slice(1));else this.o('leax',m.replace('\u0001','\u0004'))}
smp(p){while(p.o==='cast'&&p.a.t.z===2)p=p.a;return p.o==='num'||p.o==='addr'&&(p.a.o==='str'||this.dir(p.a)!==null||p.a.o==='var')||p.t.z===2&&p.o!=='addr'&&this.dir(p)!==null}
nox(e){if(e.o==='num')return!isL(e.t);if(e.o==='var'||e.o==='off')return!isL(e.t)&&!isF(e.t)&&e.t.k!=='arr'&&this.dir(e)!==null;if(e.o==='cast')return isI(e.t)&&this.nox(e.a);if(e.o==='bin'&&e.t.z===2){if('+-&|^'.includes(e.op))return this.nox(e.a)&&this.opn(e.b)!==null;if(e.op==='*'||e.op==='<<')return this.nox(e.a)&&e.b.o==='num'&&(e.op==='<<'?e.b.v<=8:[2,4,8,16].includes(e.b.v))}return false}
// D に直接足せるオペランド (2 バイト)
opn(e){if(e.o==='num')return'#'+e.v;while(e.o==='cast'&&e.t.z===2&&e.a.t.z===2)e=e.a;if(e.o==='num')return'#'+e.v;if((e.o==='var'||e.o==='off')&&e.t.z===2&&e.t.k!=='arr'&&!isF(e.t)&&e.t.k!=='struct')return this.dir(e);return null}
opl(m,k){return m[0]==='#'?null:m}
// 値だけの作用 (結果は使わない)
eff(e){switch(e.o){case'comma':this.eff(e.a);this.eff(e.b);return;case'num':case'fnum':case'var':return;case'cast':return this.eff(e.a);case'asg':this.asgn(e,false);return;case'opasg':this.opas(e,false);return;case'inc':this.incr(e,false);return;case'scopy':this.copy(e.a,e.b,e.t.z);return;case'cond':{const a=this.L(),b=this.L();this.cond(e.c,a,false);this.eff(e.a);this.jmp(b);this.lb(a);this.eff(e.b);this.lb(b);return}case'log':{const a=this.L();this.cond(e.a,a,e.op==='||');this.eff(e.b);this.lb(a);return}case'call':this.callg(e);return;default:if(e.t.k==='struct')return;this.gen(this.rv(e))}}
load(e){const t=e.t,m=this.lv(e);if(t.k==='char'){this.o('ldb',m(0));this.o(t.u?'clra':'sex')}else if(isL(t)){const q=m(2);this.o('ldd',q);this.o('ldx',m(0))}else if(isF(t)){const q=m(0);if(q!==',x')this.o(q[0]==='>'?'ldx':'leax',q[0]==='>'?'#'+q.slice(1):q.replace('\u0001','\u0004'));this.rt('z_fld'+t.z)}else this.o('ldd',m(0))}
store(t,m){if(t.k==='char')this.o('stb',m(0));else if(isL(t)){this.o('std',m(2));this.o('stx',m(0))}else if(isF(t)){const q=m(0);if(q!==',x')this.o(q[0]==='>'?'ldx':'leax',q[0]==='>'?'#'+q.slice(1):q.replace('\u0001','\u0004'));this.rt('z_fst'+t.z)}else this.o('std',m(0))}
// X の番地をスタックに
pushlv(e){const m=this.lv(e)(0);if(m!==',x')this.o('leax',m.replace('\u0001','\u0004'));this.o('pshs','x')}
popst(t,val){if(t.k==='char')this.o('stb','[,s++]');else if(isL(t))this.rt('z_lsto');else if(isF(t)){this.o('puls','x');this.rt('z_fst'+t.z)}else this.o('std','[,s++]')}
asgn(e,val){const{a,b,t}=e,d=this.dir(a);if(d!==null){if(!val&&b.o==='num'&&b.v===0&&t.k==='char'){this.o('clr',d);return}if(t.k==='char'&&!val)this.genb(b);else this.gen(b);this.store(t,k=>this.dir(a,k));return}if(t.z<=2&&this.nox(b)){const m=this.lv(a);if(t.k==='char'&&!val){if(b.o==='num'&&b.v===0){this.o('clr',m(0));return}this.genb(b)}else this.gen(b);this.store(t,m);return}
let q=a;while(q.o==='off')q=q.a;const ok=q.o==='deref'&&(this.smp(q.a)||q.a.o==='bin'&&q.a.b.o==='num'&&(q.a.op==='+'||q.a.op==='-')&&this.smp(q.a.a));if(isF(t)&&ok){this.gen(b);this.store(t,this.lv(a));return}
if(t.z<=2&&ok){if(t.k==='char'&&!val)this.genb(b);else this.gen(b);this.store(t,this.lv(a));return}
this.pushlv(a);this.gen(b);this.popst(t,val)}
genb(e){while(e.o==='cast'&&isI(e.t)&&(isI(e.a.t)||isP(e.a.t)))e=e.a;if(e.o==='num'){this.o('ldb','#'+(e.v&255));return}if((e.o==='var'||e.o==='off'||e.o==='deref')&&e.t.k==='char'){this.o('ldb',this.lv(e)(0));return}this.gen(e)}
incr(e,val){const{a,d,post,t}=e;if(isF(t)||isL(t)){const one=isF(t)?{o:'fnum',v:1,t:T.double}:{o:'num',v:1,t};if(!val||!post){this.opas({o:'opasg',op:d>0?'+':'-',a,b:one,ct:isF(t)?T.double:t,t},val);return}this.opas({o:'opasg',op:d>0?'+':'-',a,b:one,ct:isF(t)?T.double:t,t},true);if(isF(t)){this.rt('z_fpsh');this.fcon(1);this.rt(d>0?'z_fsub':'z_fadd')}else{this.o(d>0?'subd':'addd','#1');const l=this.L();this.o('bcc',l);this.o('leax',(d>0?-1:1)+',x');this.lb(l)}return}
const m=this.lv(a)(0);if(t.k==='char'){if(!val||post){if(val)this.o('ldb',m);if(d===1||d===-1)this.o(d>0?'inc':'dec',m)}else{this.o(d>0?'inc':'dec',m);this.o('ldb',m)}if(val)this.o(t.u?'clra':'sex');return}
if(!val&&/^-?\d+,u$/.test(m)&&false);this.o('ldd',m);this.o(d>0?'addd':'subd','#'+Math.abs(d));this.o('std',m);if(val&&post)this.o(d>0?'subd':'addd','#'+Math.abs(d))}
opas(e,val){const{op,a,b,ct,t}=e;if(ct.z===2&&t.z===2){const o=this.opn(b);if(this.dir(a)!==null){this.gen({o:'bin',op,a,b,t:ct});this.o('std',this.dir(a));return}if(o!==null&&'+-'.includes(op)){const m=this.lv(a)(0);this.o('ldd',m);this.o(op==='+'?'addd':'subd',o);this.o('std',m);return}}
if(this.dir(a)!==null){const v=this.conv({o:'bin',op,a:this.conv(a,ct),b,t:ct},t);this.gen(v);this.store(t,k=>this.dir(a,k));return}
// 番地を 1 度だけ計算する: 一時的な場所に番地を置く
const s0=this.f.sz,tmp={c:'l',o:this.alloc(2),t:ptr(t)};this.lea(a);this.o('stx',tmp.o+',u');const p={o:'deref',a:{o:'var',s:tmp,t:ptr(t)},t};this.gen(this.conv({o:'bin',op,a:this.conv(p,ct),b,t:ct},t));if(isF(t)||t.z<=2)this.store(t,(this.o('ldx',tmp.o+',u'),k=>(k||'')+',x'));else{this.o('pshs','d,x');this.o('ldx',tmp.o+',u');this.o('puls','d');this.o('std','2,x');this.o('ldd',',s');this.o('std',',x');this.o('ldd','2,x');this.o('puls','x')}this.f.sz=s0}
copy(a,b,z){if(z<=4&&this.dir(a)!==null&&this.dir(b)!==null){for(let i=0;i<z;i+=2){const w=z-i===1?'b':'d';this.o('ld'+w,this.dir(b,i));this.o('st'+w,this.dir(a,i))}return}this.pushlv(a);this.lea(b);this.o('ldd','#'+z);this.rt('z_movs')}
callg(e){if(this.opt.m2&&!this.lib&&e.f.o==='var'){const nm=e.f.s.n;if(nm==='_ix'){this.gen(e.a[0]);this.rt('z_ixm');this.o('fdb',e.a[1].v+','+e.a[2].v);return}}if(this.opt.m2&&e.f.o==='var'&&/^_pc[IULRP]$/.test(e.f.s.n)){const a=e.a;let n=0;for(let i=a.length-1;i>0;i--){const x=a[i];if(isF(x.t)){this.gen(x);this.rt('z_fpar');n+=8}else if(isL(x.t)){this.gen(x);this.o('pshs','d');this.o('pshs','x');n+=4}else if(this.smp(x)&&x.o==='addr'){this.gx(x);this.o('pshs','x');n+=2}else{this.gen(x);this.o('pshs','d');n+=2}}this.gen(a[0]);this.rt('z_pcall');if(n)this.o('leas',n+',s');return}if(this.opt.basic&&!this.lib&&e.f.o==='var'){const nm=e.f.s.n;if(nm==='_ix'&&e.a[1].o==='num'){this.gen(e.a[0]);this.rt('z_ix');this.o('fdb',String(e.a[1].v));return}if(nm==='_sv'&&e.a[1].o==='num'&&e.a[1].v>0){this.gx(e.a[0]);this.rt('z_sv');this.o('fdb',String(e.a[1].v));return}if(FAST[nm]===3&&e.a.length===1){this.ref(e.f.s);this.gen(this.conv(e.a[0],T.double));this.rt('z_F'+nm);return}if(FAST[nm]&&e.a.length===1){const x=e.a[0];this.ref(e.f.s);if(FAST[nm]===2){this.gx(x);this.rt('z_X'+nm)}else{this.gen(x);this.rt('z_D'+nm)}return}}let n=0;for(let i=e.a.length-1;i>=0;i--){const x=e.a[i];if(isF(x.t)){this.gen(x);this.rt('z_fpar');n+=8}else if(isL(x.t)){this.gen(x);this.o('pshs','d');this.o('pshs','x');n+=4}else{if(this.smp(x)&&x.o==='addr'){this.gx(x);this.o('pshs','x')}else{this.gen(x);this.o('pshs','d')}n+=2}}
if(e.f.o==='var'){this.ref(e.f.s);this.o('lbsr',e.f.s.lab)}else{this.gx(e.f.a);this.o('jsr',',x')}if(n)this.o('leas',n+',s')}
fcon(v){this.uf=true;if(this.opt.basic&&Number.isInteger(v)&&v>=-128&&v<128){this.o('ldb','#'+v);this.rt('z_fcb');return}const b=fbytes(v,8);const k='F'+b.slice(0,5).join('_');let s=this.strs.get(k);if(!s){s={lab:'K'+(this.strs.size+1),b:b.slice(0,5),raw:1};this.strs.set(k,s)}this.f.strs.add(s);this.o('leax',s.lab+',pcr');this.rt('z_fld8')}
pushv(t){if(isF(t))this.rt('z_fpsh');else if(isL(t)){this.o('pshs','d');this.o('pshs','x')}else this.o('pshs','d')}
// 値を作る。int・ポインターは D、long は X:D、double は FAC
gen(e){const t=e.t;switch(e.o){case'num':if(isL(t)){this.o('ldd','#'+(e.v&0xffff));this.o('ldx','#'+(Math.floor(e.v/65536)&0xffff))}else if(isF(t))this.fcon(e.v);else if(e.v===0){this.o('clra');this.o('clrb')}else this.o('ldd','#'+e.v);return;case'fnum':this.fcon(e.v);return;
case'var':case'off':case'deref':if(t.k==='arr'||t.k==='func'){this.lea(e);this.o('tfr','x,d');return}this.load(e);return;case'str':case'addr':this.gx(e.o==='str'?this.rv(e):e);this.o('tfr','x,d');return;case'comma':this.eff(e.a);this.gen(e.b);return;
case'asg':this.asgn(e,true);if(e.t.k==='char')this.o(e.t.u?'clra':'sex');return;case'opasg':this.opas(e,true);if(e.t.k==='char')this.o(e.t.u?'clra':'sex');return;case'inc':this.incr(e,true);return;case'scopy':this.copy(e.a,e.b,e.t.z);return;case'call':this.callg(e);if(e.t.k==='char')this.o(e.t.u?'clra':'sex');return;
case'neg':this.gen(e.a);if(isF(t))this.rt('z_fneg');else if(isL(t))this.rt('z_lneg');else{this.o('nega');this.o('negb');this.o('sbca','#0')}return;case'com':this.gen(e.a);if(isL(t))this.rt('z_lcom');else{this.o('coma');this.o('comb')}return;
case'not':case'cmp':case'log':{const a=this.L(),b=this.L();this.cond(e,a,false);this.o('ldd','#1');this.o('lbra',b);this.lb(a);this.o('clra');this.o('clrb');this.lb(b);return}
case'cond':{const a=this.L(),b=this.L();this.cond(e.c,a,false);if(t===T.void)this.eff(e.a);else this.gen(e.a);this.jmp(b);this.lb(a);if(t===T.void)this.eff(e.b);else this.gen(e.b);this.lb(b);return}
case'cast':return this.cast(e);case'bin':return this.binop(e)}throw Error('gen '+e.o)}
cast(e){const a=e.a,f=a.t,t=e.t;if(t===T.void){this.eff(a);return}this.gen(a);if(isF(t)){if(isF(f)){if(t===T.float&&f!==T.float);return}if(isL(f))this.rt(f.u?'z_ultof':'z_ltof');else this.rt(f.u&&f.k!=='char'?'z_utof':'z_itof');return}if(isF(f)){this.rt('z_ftol');if(!isL(t)&&t.k==='char')this.o(t.u?'clra':'sex');return}
if(isL(t)){if(isL(f))return;if(f.u)this.o('ldx','#0');else{const l=this.L();this.o('ldx','#0');this.o('tsta');this.o('bpl',l);this.o('leax','-1,x');this.lb(l)}return}if(t.k==='char'&&f.k!=='char')this.o(t.u?'clra':'sex');else if(t.k==='char'&&f.k==='char'&&!!f.u!==!!t.u)this.o(t.u?'clra':'sex')}
binop(e){const{op,a,b,t}=e;if(isF(t)){this.gen(a);this.rt('z_fpsh');this.gen(b);this.rt({'+':'z_fadd','-':'z_fsub','*':'z_fmul','/':'z_fdiv'}[op]);return}
if(isL(t)){if(op==='<<'||op==='>>'){if(b.o==='num'&&b.v===16){this.gen(a);if(op==='<<'){this.o('tfr','d,x');this.o('clra');this.o('clrb')}else{this.o('tfr','x,d');this.o('ldx','#0');if(!t.u){const l=this.L();this.o('tsta');this.o('bpl',l);this.o('leax','-1,x');this.lb(l)}}return}this.gen(a);this.pushv(t);this.gen(b);this.rt(op==='<<'?'z_lshl':t.u?'z_llsr':'z_lasr');return}this.gen(a);this.pushv(t);this.gen(b);this.rt({'+':'z_ladd','-':'z_lsub','*':'z_lmul','/':t.u?'z_uldiv':'z_ldiv','%':t.u?'z_ulmod':'z_lmod','&':'z_land','|':'z_lor','^':'z_lxor'}[op]);return}
const n=b.o==='num'?b.v:null,o=this.opn(b);
if(op==='+'||op==='-'){if(op==='+'&&isP(t)&&this.smp(a)&&a.o==='addr'){this.gx(e);this.o('tfr','x,d');return}if(o!==null){this.gen(a);this.o(op==='+'?'addd':'subd',o);return}if(op==='+'&&this.opn(a)!==null){this.gen(b);this.o('addd',this.opn(a));return}if(op==='+'){this.gen(a);this.o('pshs','d');this.gen(b);this.o('addd',',s++');return}this.gen(b);this.o('pshs','d');this.gen(a);this.o('subd',',s++');return}
if('&|^'.includes(op)&&op.length===1){const h={'&':'and','|':'or','^':'eor'}[op];if(n!==null){this.gen(a);const hi=n>>8&255,lo=n&255;const q=(r,v)=>{if(op==='&'){if(v===0)this.o('clr'+r);else if(v!==255)this.o('and'+r,'#'+v)}else if(v!==0)this.o(h+r,'#'+v)};q('b',lo);q('a',hi);return}this.gen(a);this.o('pshs','d');this.gen(b);this.o(h+'a',',s+');this.o(h+'b',',s+');return}
if(op==='<<'||op==='>>'){if(n!==null){const k=n&15;this.gen(a);let c=k;if(op==='<<'){if(c>=8){this.o('tfr','b,a');this.o('clrb');c-=8;while(c--)this.o('asla')}else while(c--){this.o('aslb');this.o('rola')}}else{if(c>=8){this.o('tfr','a,b');this.o(t.u?'clra':'sex');c-=8;while(c--)this.o(t.u?'lsrb':'asrb')}else while(c--){this.o(t.u?'lsra':'asra');this.o('rorb')}}return}this.gen(a);this.o('pshs','d');this.gen(b);this.rt(op==='<<'?'z_shl':t.u?'z_lsr':'z_asr');return}
if(op==='*'){if(n!==null){if(n===0){this.eff(a);this.o('clra');this.o('clrb');return}const p=Math.log2(n);if(n>0&&Number.isInteger(p)){this.binop({...e,op:'<<',b:{o:'num',v:p,t:T.int}});return}if([3,5,6,9,10,12].includes(n)){this.gen(a);const s=n%2===0?(n===12?2:1):0,m=n>>s;for(let i=0;i<s;i++){this.o('aslb');this.o('rola')}this.o('pshs','d');for(let i=0;i<(m===3?1:m===5?2:3);i++){this.o('aslb');this.o('rola')}this.o('addd',',s++');return}}this.gen(a);this.o('pshs','d');this.gen(b);this.rt('z_mul');return}
if(op==='/'||op==='%'){if(n!==null&&t.u){const p=Math.log2(n);if(n>0&&Number.isInteger(p)){this.binop(op==='/'?{...e,op:'>>',b:{o:'num',v:p,t:T.int}}:{...e,op:'&',b:{o:'num',v:n-1,t:T.int}});return}}if(n!==null)this.o('ldd','#'+n);else this.gen(b);this.o('pshs','d');this.gen(a);this.rt((t.u?'z_u':'z_i')+(op==='/'?'div':'mod'));return}throw Error('bin '+op)}
// 条件。e が真 (偽) なら l へ
cond(e,l,s){switch(e.o){case'num':case'fnum':if(!!e.v===s)this.jmp(l);return;case'not':this.cond(e.a,l,!s);return;case'comma':this.eff(e.a);this.cond(e.b,l,s);return;
case'log':if((e.op==='||')===s){this.cond(e.a,l,s);this.cond(e.b,l,s)}else{const q=this.L();this.cond(e.a,q,!s);this.cond(e.b,l,s);this.lb(q)}return;
case'cmp':{let{op,a,b}=e,t=a.t;const NG={'==':'!=','!=':'==','<':'>=','>=':'<','>':'<=','<=':'>'},SW={'==':'==','!=':'!=','<':'>','>':'<','<=':'>=','>=':'<='};if(!s)op=NG[op];
if(isF(t)||isL(t)){this.gen(a);this.pushv(t);this.gen(b);this.rt(isF(t)?'z_fcmp':t.u?'z_ulcmp':'z_lcmp');this.o({'==':'lbeq','!=':'lbne','<':'lblt','>':'lbgt','<=':'lble','>=':'lbge'}[op],l);return}
if(a.o==='num'&&b.o!=='num'){[a,b]=[b,a];op=SW[op]}
let q=a;while(q.o==='cast'&&isI(q.t))q=q.a;if(b.o==='num'&&q.t.k==='char'&&q.o!=='num'&&(q.t.u||!t.u||/[=!]=/.test(op))&&(b.v>=0&&b.v<128||!q.t.u&&b.v>=-128&&b.v<0)&&(q.o==='var'||q.o==='off'||q.o==='deref'||q.o==='inc')){const u=!!q.t.u;if(q.o==='inc'){this.gen(q)}else this.o('ldb',this.lv(q)(0));if(b.v!==0||u&&!/[=!]=/.test(op)||q.o==='inc')this.o('cmpb','#'+(b.v&255));this.o(this.br(op,u),l);return}
if(b.o==='num'&&b.v===0&&(op==='=='||op==='!=')){this.tst(a,l,op==='!=');return}
const o=this.opn(b);if(o!==null){this.gen(a);this.o('cmpd',o)}else if(this.opn(a)!==null){this.gen(b);this.o('cmpd',this.opn(a));op=SW[op]}else{this.gen(b);this.o('pshs','d');this.gen(a);this.o('cmpd',',s++')}this.o(this.br(op,t.u),l);return}}
this.tst(e,l,s)}
tst(e,l,s){e=this.rv(e);const t=e.t;let q=e;while(q.o==='cast'&&isI(q.t)&&isI(q.a.t)&&(q.t.z>=q.a.t.z))q=q.a;if(q.t.k==='char'&&(q.o==='var'||q.o==='off'||q.o==='deref')){const m=this.lv(q)(0);if(/pcr$/.test(m))this.o('ldb',m);else this.o('tst',m)}else if(q.o==='bin'&&q.op==='&'&&q.b.o==='num'&&q.t.z===2&&!(q.b.v&0xff00)){this.genb(q.a);this.o('bitb','#'+q.b.v)}else{this.gen(e);if(isF(t))this.o('tst','<z_fe');else if(isL(t)){this.o('pshs','x');this.o('orb',',s+');this.o('orb',',s+');this.o('pshs','a');this.o('orb',',s+')}else{const p=this.f.c[this.f.c.length-1];if(!(Array.isArray(p)&&/^(ldd|addd|subd)$/.test(p[1])))this.o('subd','#0')}}this.o(s?'lbne':'lbeq',l)}
br(op,u){return'lb'+(u?{'==':'eq','!=':'ne','<':'lo','>':'hi','<=':'ls','>=':'hs'}:{'==':'eq','!=':'ne','<':'lt','>':'gt','<=':'le','>=':'ge'})[op]}
}
const norm=(v,t)=>{if(t.k==='char')return t.u?v&255:v<<24>>24;if(isL(t)){v=Number(BigInt.asUintN(32,BigInt(Math.trunc(v))));return t.u||v<2147483648?v:v-4294967296}v=((v%65536)+65536)%65536;return t.u||v<32768?v:v-65536};
// 数 → メモリの形 (指数、符号+仮数)
const fbytes=(v,z)=>{const o=Array(z).fill(0);if(!v||!isFinite(v)&&isNaN(v))return o;const s=v<0;v=Math.abs(v);let e=Math.floor(Math.log2(v))+1,b=z===4?24:32;let m=Math.round(v*2**(b-e));if(m<2**(b-1)){e--;m=Math.round(v*2**(b-e))}if(m>=2**b){e++;m=Math.round(v*2**(b-e))}e+=128;if(e<=0)return o;if(e>255){e=255;m=2**b-1}o[0]=e;for(let i=0;i<b/8;i++)o[1+i]=Math.floor(m/2**(b-8-8*i))&255;o[1]=o[1]&127|(s?128:0);return o};
// ===== つなぎ合わせ =====
const FAST={_pS:2,_plit:2,_pI:1,_pL:1,_pt:1,_schr:1,_sstI:1,_slen:1,_sval:1,_xk:1,_fix:3,_int:3,_rnd:3,_pR:3,_sqt:3,_sin:3,_cos:3,_tan:3,_atn:3,_asn:3,_acs:3,_lg:3,_sgR:3,_sstR:3,_yR:3};
const RT=()=>{if(G.CLIB.parts)return G.CLIB.parts;const o=[];for(const p of G.CLIB.rt.split(/^\*= .*\n/m).slice(1)){const def=[...p.matchAll(/^([A-Za-z_]\w*)\s/gm)].map(m=>m[1]);o.push({t:p,def,ref:null})}return G.CLIB.parts=o};
const REF=/^\S*[ \t]+(?:l?b[a-z]{2}|leax|jsr)[ \t]+(z?_\w+)/gim;
// files: [{n, src}] → {errors, mod, asm, size}
function compile(files,opt={}){const errors=[],c=new Compiler(opt);const mac0=()=>new Map([['OSK9',{ps:null,b:lexLine('1',0,'',[])}],['OS9',{ps:null,b:lexLine('1',0,'',[])}]]);let nerr=0;
for(const f of files){try{if(/\.a(sm)?$/i.test(f.n)){c.fns.push({n:f.n,lab:null,asm:1,keep:1,c:f.src.split('\n')});continue}c.unit(preprocess(f.src,f.n,opt,mac0()))}catch(e){if(!(e instanceof CErr))throw e;errors.push({line:e.line||0,file:e.file||f.n,msg:e.message})}}if(errors.length)return{errors};
if(!opt.m2&&(!c.G.get('main')||!c.G.get('main').fn&&!c.fns.some(f=>f.asm&&f.c.some(l=>/^_main\b/.test(l)))))return{errors:[{line:0,file:files[0]&&files[0].n||'',msg:'main がありません'}]};
c.lib=true;try{const m=mac0();if(opt.m2==='main')m.set('M2MAIN',{ps:null,b:[]});if(opt.debug)m.set('B09DBG',{ps:null,b:[]});if(opt.debug||opt.msg)m.set('B09MSG',{ps:null,b:[]});if(opt.float||c.uf||[...c.G.values()].some(s=>s.t&&isF(s.t)))m.set('USEFLOAT',{ps:null,b:[]});for(const n in G.CLIB.c)if(n==='bas.c'?opt.basic:n==='m2rt.c'?opt.m2:true)c.unit(preprocess(G.CLIB.c[n],n,opt,new Map(m)))}catch(e){if(!(e instanceof CErr))throw e;return{errors:[{line:e.line,file:e.file,msg:'(ライブラリ) '+e.message}]}}
// 使うものだけを集める
const parts=RT(),pdef=new Map();for(const p of parts)for(const d of p.def)pdef.set(d.toLowerCase(),p);const adef=new Map(),glab=new Map();for(const f of c.fns)if(f.asm){f.def=f.c.map(l=>{const m=/^([A-Za-z_]\w*)/.exec(l);return m&&m[1].toLowerCase()}).filter(Boolean);for(const d of f.def)adef.set(d,f)}for(const g of[...c.G.values(),...(c.allst||[])])if(g.lab)glab.set(g.lab.toLowerCase(),g);
const uP=new Set(),uF=new Set(),uG=new Set(),uS=new Set(),miss=new Map(),q=[];const need=(l,l0)=>{const k=l.toLowerCase();if(adef.has(k)){addF(adef.get(k));return true}if(pdef.has(k)){const p=pdef.get(k);if(!uP.has(p)){uP.add(p);for(const m of p.t.matchAll(REF))need(m[1])}return true}if(glab.has(k)&&k!==l0){addG(glab.get(k));return true}return false};
const addF=f=>{if(uF.has(f))return;uF.add(f);q.push(f)},addG=s=>{if(uG.has(s))return;uG.add(s);if(s.t.k==='func'){if(s.fn)addF(s.fn);else if(!need(s.lab,s.lab.toLowerCase()))miss.set(s,1)}else if(s.lab==='_errno'){}else if(!s.def&&!adef.has(s.lab.toLowerCase()))miss.set(s,1);else if(s.init)for(const r of s.init.r){const g=[...(c.grefs||[])].find(x=>x.lab===r[1]);if(g)addG(g)}};
const refLines=(L,f)=>{for(const l of L){let m;if(typeof l==='string'){m=/^\S*\s+(?:l?b\w\w|leax|leay|jsr|jmp|ld\w|st\w)\s+[<>\[#]*(z?_\w+)/i.exec(l);if(m){const g=glab.get(m[1].toLowerCase());if(g)addG(g);else need(m[1])}}else if(/^(l?b|jsr)/.test(l[1])&&/^z?_/.test(l[2])){const g=glab.get(l[2].toLowerCase());if(g)addG(g);else need(l[2])}}};
for(const f of c.fns)if(f.asm&&f.keep)addF(f);const byn=n=>{for(const m of[c.G,...c.sts]){const g=m.get(n);if(g&&g.lab)return g}return null};if(opt.m2!=='lib'){addG(c.G.get('main'));if(c.G.get('exit'))addG(c.G.get('exit'))}for(const n of opt.roots||[]){const g=byn(n);if(g)addG(g)}if(opt.m2)addG(c.G.get('_m2e'));if(opt.basic)addG(c.G.get('subrun'));need('z_stkov');need('__exit');while(q.length){const f=q.shift();for(const s of f.refs||[])addG(s);for(const s of f.strs||[])uS.add(s);refLines(f.c,f)}for(const g of uG)if(g.init)for(const r of g.init.r)for(const s of c.strs.values())if(s.lab===r[1])uS.add(s);
if(miss.size)return{errors:[...miss.keys()].map(s=>({line:s.k0?s.k0.line:0,file:s.k0?s.k0.file:'',msg:(s.t.k==='func'?'関数がありません: ':'変数の中身がありません: ')+s.n}))};
// データの配置: 作業用、小さい変数 (DP で届く所)、残り
const WORK='_errno rmb 2\nz_stklim rmb 2\nz_memend rmb 2\nz_icfn rmb 2\nz_sg rmb 1\nz_sg2 rmb 1\nz_ct rmb 1\nz_dv rmb 2\nz_la rmb 4\nz_lb rmb 4\nz_lr rmb 4\nz_fe rmb 1\nz_fm rmb 4\nz_fs rmb 1\nz_fg rmb 1\nz_ae rmb 1\nz_am rmb 4\nz_as rmb 1\nz_ag rmb 1\nz_ex rmb 2\nz_pr rmb 8\nz_mb rmb 1\nz_lsp rmb 2\nz_lse rmb 2\nz_ldv rmb 4';
const WN=new Set(WORK.split('\n').map(l=>l.split(' ')[0]));const ds=[...uG].filter(g=>g.t.k!=='func'&&!WN.has(g.lab)&&!adef.has(g.lab.toLowerCase()));ds.sort((a,b)=>(a.t.z>8)-(b.t.z>8)||(b.init?1:0)-(a.init?1:0));let off=68;const dp=new Set(WN);const lib=opt.m2==='lib';if(lib)off=9999;const D=[];for(const g of ds){if(!g.t.z)return{errors:[{line:0,file:'',msg:'大きさがわかりません: '+g.n}]};if(off+g.t.z<=250&&g.t.z<=8)dp.add(g.lab);off+=g.t.z;D.push(`${g.lab} rmb ${g.t.z}`)}
const op=s=>s.replace(/\u0001([^\u0002]*)\u0002(-?\d+)\u0003/g,(_,l,k)=>{const z=+k?(+k>0?'+'+k:k):'';return dp.has(l)&&+k>=0&&+k<9?'<'+l+z:l+z+',y'}).replace(/\u0004([^\u0002]*)\u0002(-?\d+)\u0003/g,(_,l,k)=>l+(+k?(+k>0?'+'+k:k):'')+',y');
let ST=opt.stack||(opt.m2?4096:2048+(c.uf?512:0));const name=opt.name||'a.out';if(opt.m2==='main'&&!opt.stack){const e=off-68+68,t=Math.floor((e+4096+1200)/4096)*4096-1200-e;if(t>=2600&&t<4096)ST=t}let wo=0;const WE=()=>WORK.split('\n').map(l=>{const[a,,z]=l.split(' '),q=`${a} equ ${wo}`;wo+=+z;return q}).join('\n');const lbl=t=>t.replace(/\u0001(\w+)\u0002/g,(_,n)=>{const g=byn(n);return g?g.lab:'_'+n});
const DSC=opt.m2?[' fcc "M2"',` fdb ${opt.key||0}`,' fdb m2ci',` fdb ${byn('_m2body').lab}`,' fdb m2imp',' fdb m2exp']:[];
const O=[' use os9defs',` mod eom,modnam,${lib?'$21,$81,m2ci':'$11,$81,cstart'},dsize`,lib?WE():WORK,...D,'_dend equ .',...(lib?[]:[` rmb ${ST}`]),'dsize equ .',`modnam fcs "${name}"`,' fcb 1',...(opt.basic?[' fcc "B9"',' fdb subent']:[]),...DSC];
{O.push(...(lib?CINIT:START).replace('@NAME@',name).split('\n'),...(opt.m2?['m2ci pshs u',' lbsr cinit',' puls u,pc']:[]),...(opt.basic?SUBENT.split('\n'):[]));const code=[];
if([...uP].some(p=>p.def.includes('z_fld5')))need('z_fl5p');for(const f of c.fns)if(uF.has(f))for(const l of f.c)code.push(typeof l==='string'?l:[l[0],l[1],op(l[2])]);peep(code);
const S=[];for(const s of uS)S.push(s.raw||!s.b.length?`${s.lab} fcb ${(s.raw?s.b:[0]).join(',')}`:`${s.lab} fcb ${s.b.concat(0).join(',')}`);
const I=['initab equ *'],R1=[],R2=[];for(const g of ds)if(g.init&&g.init.b.some(v=>v)){I.push(` fdb ${g.init.b.length},${g.lab}`);for(let i=0;i<g.init.b.length;i+=16)I.push(' fcb '+g.init.b.slice(i,i+16).join(','))}for(const g of ds)if(g.init)for(const[o,l,k,tx]of g.init.r)(tx?R1:R2).push(` fdb ${g.lab}+${o}+1,${l}+${k}`);I.push(' fdb 0',...R1,' fdb 0',...R2,' fdb 0');
const build=()=>[...O,...code.map((l,i)=>typeof l==='string'?l:(l[0]||'')+' '+l[1]+' '+l[2]+(/^lb/.test(l[1])?' *'+i:'')),...[...uP].map(p=>p.t),...S,...I,...(opt.tail||[]).map(lbl),' emod','eom equ *'].join('\n');
// 届く所の分岐を短くする
let r=G.Asm6809.assemble(build(),{use:opt.use||(()=>opt.defs||'')});if(r.errors.length)return{errors:r.errors.slice(0,20).map(e=>({line:0,file:'(asm)',msg:e.msg+' | '+e.raw})),asm:build()};
for(let ps=0;ps<4;ps++){let ch=0;for(const x of r.list){const m=/^\s*lb(ra|sr|[a-z][a-z]) (\w+) \*(\d+)$/.exec(x.raw);if(!m)continue;const v=r.sym.get(m[2].toUpperCase());if(v!==undefined&&Math.abs(v-x.a)<118){code[+m[3]][1]=code[+m[3]][1].slice(1);ch++}}if(!ch)break;r=G.Asm6809.assemble(build(),{use:opt.use||(()=>opt.defs||'')});if(r.errors.length)return{errors:r.errors.map(e=>({line:0,file:'(asm)',msg:e.msg+' | '+e.raw})),asm:build()}}
return{errors:[],mod:r.mods[0],asm:build(),data:r.sym.get('_DEND'),code:r.mods[0].length,r}}
}
// BASIC09 の RUN から呼ばれる入口: 呼び出し元のスタックの下に自分のデータの場所を作る (256 の境に合わせる)
const SUBENT=`subent pshs y,u,dp
 ldd <z_stklim
 ldu <z_memend
 tfr s,x
 pshs d
 pshs u
 tfr s,d
 subd #_dend
 clrb
 pshs d
 subd 4,s
 blo subov
 cmpd #600
 blo subov
 ldy ,s
 ldd 4,s
 leas ,y
 pshs x,u,d
 tfr y,d
 tfr a,dp
 lbsr cinit
 puls d
 std <z_stklim
 puls x,u
 stu <z_memend
 pshs x
 leax 7,x
 pshs x
 ldu #0
 lbsr _subrun
 ldx 2,s
 leas ,x
 puls y,u,dp
 tstb
 beq subok
suberr orcc #1
 rts
subok andcc #$FE
 rts
subov leas ,x
 puls y,u,dp
 ldb #57
 bra suberr`;
const START=`* U=データの始まり Y=上端 X=引数 D=長さ
cstart pshs y,x,d
 tfr u,y
 tfr u,d
 tfr a,dp
 lbsr cinit
 bra cst7
cinit leax ,y
cst1 clr ,x+
 tfr x,d
 pshs y
 subd ,s++
 cmpd #_dend
 blo cst1
 leax initab,pcr
cst2 ldd ,x++
 beq cst4
 pshs d
 ldd ,x++
 leau d,y
cst3 lda ,x+
 sta ,u+
 ldd ,s
 subd #1
 std ,s
 bne cst3
 leas 2,s
 bra cst2
cst4 ldd ,x++
 beq cst6
 leau d,y
 ldd ,x++
 pshs x
 leax cinit,pcr
 leax d,x
 tfr x,d
 subd #cinit
 std -1,u
 puls x
 bra cst4
cst6 ldd ,x++
 beq cst8
 leau d,y
 tfr y,d
 addd ,x++
 std -1,u
 bra cst6
cst8 rts
cst7 ldd 4,s
 std <z_memend
 leax _dend+64,y
 stx <z_stklim
* 引数を argv に分ける。" " の中は 1 つ
 ldx 2,s
 leas -44,s
 leau 2,s
 lda #1
 pshs a
cst10 lda ,x+
 cmpa #32
 beq cst10
 cmpa #13
 beq cst15
 cmpa #'"
 bne cst11
 stx ,u++
 inc ,s
cst12 lda ,x+
 cmpa #13
 beq cst14
 cmpa #'"
 bne cst12
 clr -1,x
 bra cst13
cst11 leax -1,x
 stx ,u++
 inc ,s
cst16 lda ,x+
 cmpa #13
 beq cst14
 cmpa #32
 bne cst16
 clr -1,x
cst13 lda ,s
 cmpa #20
 blo cst10
 bra cst15
cst14 clr -1,x
cst15 clra
 clrb
 std ,u
 puls b
 clra
 std <z_dv
 leax ,s
 leau modnmz,pcr
 stu ,x
 pshs x
 ldd <z_dv
 pshs d
 ldu #0
 lbsr _main
 pshs d
 lbsr _exit
modnmz fcn "@NAME@"`;
const CINIT=START.slice(START.indexOf('cinit leax'),START.indexOf('cst8 rts')+8);
// 小さな無駄を取る
function peep(c){const A=l=>Array.isArray(l);for(let i=0;i+1<c.length;i++){const a=c[i],b=c[i+1];if(A(a)&&A(b)&&!b[0]&&a[1]==='lbsr'&&a[2]==='z_fld5'&&b[1]==='lbsr'&&b[2]==='z_fpsh'){a[2]='z_fl5p';c.splice(i+1,1)}}for(let i=0;i+1<c.length;i++){const a=c[i],b=c[i+1];if(!A(a)||!A(b))continue;if(a[1]==='std'&&b[1]==='ldd'&&a[2]===b[2]&&!b[0]&&a[2][0]!=='>'&&!/[+\[]/.test(a[2].replace(/<\w+\+\d/,'')) ){c.splice(i+1,1);i--;continue}if(a[1]==='tfr'&&a[2]==='x,d'&&b[1]==='tfr'&&b[2]==='d,x'&&!b[0]){c.splice(i+1,1);i--;continue}if(a[1]==='lbra'&&b[0]&&b[0]===a[2]&&!a[0]){c.splice(i,1);i-=2;if(i<-1)i=-1;continue}if(a[1]==='lbra'&&b[1]&&!b[0]){c.splice(i+1,1);i--;continue}}}
G.CC={compile,fbytes,CErr};G.CLIB=G.CLIB||{h:{},c:{},rt:''};
})(typeof window!=='undefined'?window:globalThis);
