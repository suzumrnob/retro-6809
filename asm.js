// 6809 アセンブラ／逆アセンブラ（Motorola 標準表記）。OS-9 のモジュール (mod emod os9) にも対応
(function(G){
const hex=(v,n)=>(v>>>0).toString(16).toUpperCase().padStart(n,'0');
// ===== 命令表 ===== 番地方式ごとの命令の番号。先頭の 1000H・1100H は前に付く 10H・11H
const T={};const def=(n,o)=>T[n]=Object.assign(T[n]||{},o);
'NEG,,,COM,LSR,,ROR,ASR,ASL,ROL,DEC,,INC,TST,,CLR'.split(',').forEach((n,i)=>{if(!n)return;def(n,{d:i,x:0x60|i,e:0x70|i});def(n+'A',{h:0x40|i});def(n+'B',{h:0x50|i})});T.LSL=T.ASL;T.LSLA=T.ASLA;T.LSLB=T.ASLB;def('JMP',{d:0x0e,x:0x6e,e:0x7e});
'SUB CMP SBC . AND BIT LD ST EOR ADC OR ADD'.split(' ').forEach((n,i)=>{if(n==='.')return;for(const[r,b]of[['A',0x80],['B',0xc0]]){const o={d:b+i+0x10,x:b+i+0x20,e:b+i+0x30};if(n!=='ST')o.i=b+i;def(n+r,o)}});
for(const[n,b,s]of[['SUBD',0x83],['ADDD',0xc3],['LDD',0xcc],['CMPX',0x8c],['LDX',0x8e],['LDU',0xce],['CMPD',0x1083],['CMPY',0x108c],['LDY',0x108e],['LDS',0x10ce],['CMPU',0x1183],['CMPS',0x118c]])def(n,{w:b,d:b+0x10,x:b+0x20,e:b+0x30});
for(const[n,b]of[['STD',0xcd],['STX',0x8f],['STU',0xcf],['STY',0x108f],['STS',0x10cf],['JSR',0x8d]])def(n,{d:b+0x10,x:b+0x20,e:b+0x30});
for(const[n,b]of Object.entries({NOP:0x12,SYNC:0x13,DAA:0x19,SEX:0x1d,RTS:0x39,ABX:0x3a,RTI:0x3b,MUL:0x3d,SWI:0x3f,SWI2:0x103f,SWI3:0x113f}))def(n,{h:b});
for(const[n,b]of Object.entries({ORCC:0x1a,ANDCC:0x1c,CWAI:0x3c}))def(n,{i:b});
for(const[n,b]of Object.entries({LEAX:0x30,LEAY:0x31,LEAS:0x32,LEAU:0x33}))def(n,{x:b});
for(const[n,b]of Object.entries({PSHS:0x34,PULS:0x35,PSHU:0x36,PULU:0x37}))def(n,{p:b});
def('EXG',{t:0x1e});def('TFR',{t:0x1f});
'RA RN HI LS CC CS NE EQ VC VS PL MI GE LT GT LE'.split(' ').forEach((n,i)=>{def('B'+n,{r:0x20+i});def('LB'+n,{l:i?0x1020+i:0x16})});T.BHS=T.BCC;T.LBHS=T.LBCC;T.BLO=T.BCS;T.LBLO=T.LBCS;def('BSR',{r:0x8d});def('LBSR',{l:0x17});
const PR={CC:1,A:2,B:4,D:6,DP:8,X:16,Y:32,U:64,S:64,PC:128},TR={D:0,X:1,Y:2,U:3,S:4,PC:5,A:8,B:9,CC:10,DP:11},IR=['X','Y','U','S'];
// ===== OS-9 のシステムコール =====
const SVC={};'Link Load UnLink Fork Wait Chain Exit Mem Send Icpt Sleep SSpd ID SPrior SSWI PErr PrsNam CmpNam SchBit AllBit DelBit Time STime CRC GPrDsc GBlkMp GModDr CpyMem SUser UnLoad'.split(' ').forEach((n,i)=>SVC['F$'+n.toUpperCase()]=i);
'SRqMem SRtMem IRQ IOQu AProc NProc VModul Find64 All64 Ret64 SSvc IODel SLink Boot BtMem GProcP Move AllRAM AllImg DelImg SetImg FreeLB FreeHB AllTsk DelTsk SetTsk ResTsk RelTsk DATLog DATTmp LDAXY LDAXYP LDDDXY LDABX STABX AllPrc DelPrc ELink FModul MapBlk ClrBlk DelRam'.split(' ').forEach((n,i)=>SVC['F$'+n.toUpperCase()]=0x28+i);
'Attach Detach Dup Create Open MakDir ChgDir Delete Seek Read Write ReadLn WritLn GetStt SetStt Close DeletX'.split(' ').forEach((n,i)=>SVC['I$'+n.toUpperCase()]=0x80+i);
const SVN={};for(const n of'Link Load UnLink Fork Wait Chain Exit Mem Send Icpt Sleep SSpd ID SPrior SSWI PErr PrsNam CmpNam SchBit AllBit DelBit Time STime CRC GPrDsc GBlkMp GModDr CpyMem SUser UnLoad SRqMem SRtMem IRQ IOQu AProc NProc VModul Find64 All64 Ret64 SSvc IODel SLink Boot BtMem GProcP Move AllRAM AllImg DelImg SetImg FreeLB FreeHB AllTsk DelTsk SetTsk ResTsk RelTsk DATLog DATTmp LDAXY LDAXYP LDDDXY LDABX STABX AllPrc DelPrc ELink FModul MapBlk ClrBlk DelRam'.split(' '))SVN[SVC['F$'+n.toUpperCase()]]='F$'+n;for(const n of'Attach Detach Dup Create Open MakDir ChgDir Delete Seek Read Write ReadLn WritLn GetStt SetStt Close DeletX'.split(' '))SVN[SVC['I$'+n.toUpperCase()]]='I$'+n;
// ===== 逆アセンブル ===== rd(番地)→値, 戻り値 {n:バイト数, t:文字列, call:呼び出し命令か}
const DT=new Map();for(const n in T)for(const m in T[n]){if(n.startsWith('LSL')||/^L?B(HS|LO)$/.test(n))continue;DT.set(T[n][m],[n,m])}
const h2=v=>'$'+hex(v&255,2),h4=v=>'$'+hex(v&0xffff,4),sg=v=>v<0?'-$'+hex(-v,2):'$'+hex(v,2);
function dis(rd,a){let p=a;const g=()=>{const v=rd(p&0xffff);p++;return v},w=()=>g()<<8|g();let o=g();if(o===0x10||o===0x11)o=o<<8|g();const e=DT.get(o);
if(!e)return{n:1,t:'FCB   '+h2(rd(a))};const[n,m]=e;let s='';const nm=x=>x.padEnd(6);
switch(m){case'i':s='#'+h2(g());break;case'w':s='#'+h4(w());break;case'd':s='<'+h2(g());break;case'e':{const v=w();s=(v<256?'>':'')+h4(v);break}
case'r':{const v=g()<<24>>24;s=h4(p+v);break}case'l':{const v=w();s=h4(p+v);break}
case'p':{const v=g(),U=n.endsWith('U');s=['CC','A','B','DP','X','Y',U?'S':'U','PC'].filter((_,i)=>v>>i&1).join(',');break}
case't':{const v=g(),q=k=>Object.keys(TR).find(x=>TR[x]===k)||'?';s=q(v>>4)+','+q(v&15);break}
case'x':{const b=g(),R=IR[b>>5&3];if(!(b&128)){const k=b&31;s=(k<16?k:k-32)+','+R;if(k===0)s='0,'+R;break}let t;const BAD={n:1,t:'FCB   '+h2(rd(a))};if((b&15)===15&&b!==0x9f||b&16&&((b&15)===0||(b&15)===2))return BAD;switch(b&15){case 0:t=`,${R}+`;break;case 1:t=`,${R}++`;break;case 2:t=`,-${R}`;break;case 3:t=`,--${R}`;break;case 4:t=`,${R}`;break;case 5:t=`B,${R}`;break;case 6:t=`A,${R}`;break;case 11:t=`D,${R}`;break;
case 8:t=sg(g()<<24>>24)+','+R;break;case 9:t=sg(w()<<16>>16)+','+R;break;case 12:{const v=g()<<24>>24;t=h4(p+v)+',PCR';break}case 13:{const v=w();t=h4(p+v)+',PCR';break}case 15:t=h4(w());break;default:return BAD}s=b&16?'['+t+']':t}}
if(n==='SWI2'){const c=g();return{n:p-a,t:'OS9   '+(SVN[c]||h2(c)),call:true}}
return{n:p-a,t:(nm(n)+s).trimEnd(),call:/^(L?BSR|JSR|SWI|CWAI|SYNC)/.test(n)}}
// ===== 式 ===== 演算子は左から順に。* / & が先、+ - | ^ ! があと
function evalExpr(s,cx){let i=0;const sp=()=>{while(s[i]===' ')i++};const bad=m=>{throw m||'式が読めません: '+s};
const prim=()=>{sp();const c=s[i];if(c===undefined)bad();let m;const r=s.slice(i);
if(c==='-'){i++;return-prim()}if(c==='+'){i++;return prim()}if(c==='~'||c==='^'){i++;return~prim()&0xffff}if(c==='('){i++;const v=sum();sp();if(s[i]!==')')bad('括弧が閉じていません');i++;return v}
if(c==='*'){i++;return cx.pc}if(c==='.'&&!/^\.[A-Za-z0-9_$@]/.test(r)){i++;return cx.data??cx.pc}
if(c==="'"){if(s[i+1]===undefined)bad();const v=s.charCodeAt(i+1);i+=2;if(s[i]==="'")i++;return v}if(c==='"'){const v=s.charCodeAt(i+1)<<8|s.charCodeAt(i+2);i+=3;if(s[i]==='"')i++;return v}
if(m=/^\$([0-9A-Fa-f]+)/.exec(r)){i+=m[0].length;return parseInt(m[1],16)}if(m=/^0x([0-9A-Fa-f]+)/.exec(r)){i+=m[0].length;return parseInt(m[1],16)}if(m=/^%([01]+)/.exec(r)){i+=m[0].length;return parseInt(m[1],2)}if(m=/^@([0-7]+)/.exec(r)){i+=m[0].length;return parseInt(m[1],8)}
if(m=/^[0-9]+(?![A-Za-z$_@.])/.exec(r)){i+=m[0].length;return parseInt(m[0],10)}
if(m=/^[A-Za-z_@.0-9][\w$@.?]*/.exec(r)){i+=m[0].length;return cx.get(m[0])}bad()};
const op=k=>{sp();const c=s[i];if(k===0&&'*/&'.includes(c)&&c){i++;return c}if(k===0&&c==='%'){i++;return c}if(k===0&&(s.startsWith('<<',i)||s.startsWith('>>',i))){i+=2;return c}if(k===1&&c&&'+-|!^'.includes(c)){i++;return c}return null};
const term=()=>{let v=prim(),o;while(o=op(0)){const w=prim();v=o==='*'?v*w:o==='&'?v&w:o==='<'?v<<w:o==='>'?v>>>w:(w===0?bad('0 で割っています'):o==='%'?v%w:Math.trunc(v/w))}return v};
const sum=()=>{let v=term(),o;while(o=op(1)){const w=term();v=o==='+'?v+w:o==='-'?v-w:o==='^'?v^w:v|w}return v};
const v=sum();sp();if(i<s.length)bad();return v}
// ===== 行の分解 ===== 1 桁目からがラベル、次が命令、次がオペランド。残りは注釈
function field(s){let i=0,q='';for(;i<s.length;i++){const c=s[i];if(q){if(c===q)q='';continue}if(c==="'"){i++;if(s[i+1]==="'")i++;continue}if(c==='"'){q=c;continue}if(c===' '||c==='\t')break}return s.slice(0,i)}
const STR=new Set(['FCC','FCS','FCN']);
function parse(raw){const l=raw.replace(/\s+$/,'');if(!l||/^\s*[*;#]/.test(l)&&!/^\s*#\d/.test(l))return{};let m=/^([A-Za-z_@.0-9][\w$@.?]*):?/.exec(l),label=null,r=l;if(m){label=m[1];r=l.slice(m[0].length);if(r&&!/^[\s=;]/.test(r))throw'ラベルが正しくありません: '+l.split(/\s/)[0]}else if(!/^\s/.test(l))throw'行が読めません: '+l.slice(0,20);
r=r.replace(/^\s+/,'');if(!r||r[0]===';')return{label};if(r[0]==='='){return{label,op:'EQU',arg:r.slice(1).trim().split(/\s+;|\t/)[0]}}
m=/^([A-Za-z_][\w$.]*)\s*(.*)$/.exec(r);if(!m)throw'命令が読めません: '+r;const op=m[1].toUpperCase();let a=m[2];if(STR.has(op)){const q=a[0],e=a.indexOf(q,1);if(q===undefined)throw op+' には文字列が要ります';if(e<0)throw'文字列が閉じていません';let t=a.slice(0,e+1);const n=/^\s*,\s*(\S+)/.exec(a.slice(e+1));return{label,op,arg:t,tail:n&&n[1]}}
if(op==='FCB'||op==='FDB'||op==='DB'||op==='DW'){a=a.replace(/\s*,\s*/g,',')}
return{label,op,arg:field(a),rest:a}}
const splitC=s=>{const o=[];let st=0,d=0;for(let i=0;i<s.length;i++){const c=s[i];if(c==="'"){i++;continue}if(c==='"'){const e=s.indexOf('"',i+1);if(e>0)i=e;continue}if(c==='('||c==='[')d++;else if(c===')'||c===']')d--;else if(c===','&&!d){o.push(s.slice(st,i));st=i+1}}o.push(s.slice(st));return o};
const crc=(b,c=0xffffff)=>{for(const x of b){let a=x^(c>>16&255);c=c<<8&0xffffff;c^=a<<1^a<<6;let p=a;p^=p>>4;p^=p>>2;p^=p>>1;if(p&1)c^=0x800021;c&=0xffffff}return c};
const COND={IFEQ:v=>v===0,IFNE:v=>v!==0,IFGT:v=>v>0,IFGE:v=>v>=0,IFLT:v=>v<0,IFLE:v=>v<=0,IF:v=>v!==0};
function assemble(src,opt={}){
// ----- use（ほかのファイル）とマクロを開く -----
const errors=[],seen=new Set(),err=(n,e,raw)=>{if(typeof e!=='string')throw e;if(!seen.has(n+"|"+raw)){seen.add(n+"|"+raw);errors.push({line:n,msg:e,raw})}};
let L=[];const mac=new Map();let mn=0;
const load=(text,ln,dep)=>{const ls=text.split(/\r?\n/);let cur=null;for(let i=0;i<ls.length;i++){const n=ln||i+1,raw=ls[i];let q;try{q=parse(raw)}catch(e){L.push({n,raw,bad:e});continue}
if(cur){if(q.op==='ENDM'){mac.set(cur.name,cur.b);cur=null}else cur.b.push(raw);continue}
if(q.op==='MACRO'){cur={name:(q.label||q.arg||'').toUpperCase(),b:[]};continue}
if(q.op==='USE'&&opt.use){const f=opt.use(q.arg);if(f===null||f===undefined){L.push({n,raw,bad:'ファイルがありません: '+q.arg});continue}if(dep>8){L.push({n,raw,bad:'use が深すぎます'});continue}load(f,n,dep+1);continue}
const mb=q.op&&!T[q.op]&&mac.get(q.op);if(mb){if(dep>20){L.push({n,raw,bad:'マクロが深すぎます'});continue}const a=q.arg?splitC(q.arg):[],id=++mn;if(q.label)L.push({n,raw:q.label,label:q.label});load(mb.map(x=>x.replace(/\\([1-9])/g,(_,k)=>a[k-1]||'').replace(/\\@/g,'_'+id)).join('\n'),n,dep+1);continue}
L.push({n,raw,...q})}};load(src,0,0);
const sym=new Map(),pre=opt.sym||{};for(const k in pre)sym.set(k.toUpperCase(),pre[k]);const own=new Map();let start=null,bytes=new Map(),list=[],mods=[];
for(const k in SVC)if(!sym.has(k))sym.set(k,SVC[k]);
for(let ps=1;ps<=2;ps++){let pc=0,data=0,dp=0,mod=null,scope=0,done=false;const cond=[],S=ps===2;
const key=n=>/@/.test(n)?scope+'/'+n.toUpperCase():n.toUpperCase();
for(const l of L){if(done)break;const at=pc;let und=false;
try{const cx={pc,data:mod||opt.os9?data:undefined,get:n=>{const v=sym.get(key(n));if(v===undefined){und=true;if(S)throw'未定義の名前です: '+n;return 0}return v}},ev=s=>evalExpr(s,cx),must=s=>{const v=ev(s);if(und)throw'ここには、先に決まっている値が要ります: '+s;return v};
if(l.op in COND){cond.push(cond.some(c=>!c)?false:COND[l.op](must(l.arg)));continue}if(l.op==='IFP1'||l.op==='IFP2'){cond.push(l.op==='IFP1');l.p1=true;if(l.op==='IFP2')cond[cond.length-1]=false;continue}if(l.op==='IFDEF'||l.op==='IFNDEF'){cond.push(cond.some(c=>!c)?false:(sym.has(l.arg.toUpperCase())&&(own.get(l.arg.toUpperCase())===undefined||own.get(l.arg.toUpperCase())<l.n))===(l.op==='IFDEF'));continue}
if(l.op==='ELSE'){if(!cond.length)throw'IF がありません';if(!cond.slice(0,-1).some(c=>!c))cond[cond.length-1]=!cond[cond.length-1];continue}if(l.op==='ENDC'||l.op==='ENDIF'){if(!cond.length)throw'IF がありません';cond.pop();continue}
if(cond.some(c=>!c))continue;if(l.bad)throw l.bad;
if(!l.op&&!l.label&&!l.raw.trim()&&S){scope++}else if(!l.op&&!l.label&&!l.raw.trim())scope++;
const set=(v,re)=>{const k=key(l.label);if(!S){if(sym.has(k)&&own.has(k)&&!re)throw'名前が二重に定義されています: '+l.label;own.set(k,l.n);sym.set(k,v)}else if(re)sym.set(k,v);else if(!und&&sym.get(k)!==v){if(/^(EQU)$/.test(l.op||'')||l.op==='RMB')sym.set(k,v);else throw'番地が 1 回目と 2 回目で違います: '+l.label}};
const O=l.op;if(O==='EQU'){if(!l.label)throw'EQU には名前が要ります';const v=ev(l.arg);if(!und)set(v&0xffffff);else if(!S)(l.late=true);if(S)list.push({n:l.n,eq:v,raw:l.raw});continue}if(O==='SET'){set(must(l.arg),true);continue}
if(l.label&&O!=='RMB'&&O!=='ORG'&&O!=='MOD')set(pc);
if(!O){if(S)list.push({n:l.n,a:l.label?pc:undefined,b:[],raw:l.raw});continue}
let out=null;const by=(v,s)=>{if(S&&(v<-256||v>255))throw'1 バイトに入りません: '+s;out.push(v&255)},wd=(v,s)=>{if(S&&(v<-65536||v>65535))throw'2 バイトに入りません: '+s;out.push(v>>8&255,v&255)};
const isOs9=mod||opt.os9;
switch(O){
case'ORG':{const v=must(l.arg);if(isOs9)data=v;else pc=v&0xffff;if(l.label)set(v);if(S)list.push({n:l.n,a:v,b:[],raw:l.raw});continue}
case'RMB':case'DS':{const v=must(l.arg);if(v<0||v>65536)throw'大きさが正しくありません';if(isOs9){if(l.label)set(data);if(S)list.push({n:l.n,a:data,b:[],raw:l.raw,dt:true});data+=v}else{if(l.label)set(pc);if(S)list.push({n:l.n,a:pc,b:[],raw:l.raw});pc=pc+v&0xffff}continue}
case'NAM':case'TTL':case'OPT':case'PAG':case'PAGE':case'SPC':case'TITLE':case'PRAGMA':continue;
case'SETDP':dp=must(l.arg)&255;continue;
case'END':if(l.arg&&S)start=ev(l.arg)&0xffff;done=true;continue;
case'ZMB':case'FZB':out=Array(must(l.arg)).fill(0);break;case'FILL':{const[a,b]=splitC(l.arg);out=Array(must(b)).fill(must(a)&255);break}
case'FCB':case'DB':out=[];for(const a of splitC(l.arg)){if(/^"[^"]*"$/.test(a)&&a.length!==4)for(const c of a.slice(1,-1))out.push(c.charCodeAt(0));else by(ev(a),a)}break;
case'FDB':case'DW':out=[];for(const a of splitC(l.arg))wd(ev(a),a);break;
case'FQB':out=[];for(const a of splitC(l.arg)){const v=ev(a);wd(v>>>16);wd(v&65535)}break;
case'FCC':case'FCS':case'FCN':{const t=l.arg.slice(1,-1);out=[...t].map(c=>{const v=c.charCodeAt(0);if(v>255)throw'全角文字は使えません: '+c;return v});if(O==='FCS'&&out.length)out[out.length-1]|=128;if(O==='FCN')out.push(0);if(l.tail)for(const a of splitC(l.tail))by(ev(a),a);break}
case'OS9':out=[0x10,0x3f];by(ev(l.arg),l.arg);break;
// ----- OS-9 のモジュール ----- mod 大きさ,名前,型,属性,開始,データ
case'MOD':{if(mod)throw'前の mod に emod がありません';const a=splitC(l.arg);pc=0;data=0;mod={at:0,n:l.n,b:[],base:opt.org||0};if(l.label)set(0);const v=a.map(ev);out=[0x87,0xcd];wd(v[0],a[0]);wd(v[1],a[1]);by(v[2],a[2]);by(v[3],a[3]);let p=0;for(let i=0;i<8;i++)p^=out[i];out.push(~p&255);for(let i=4;i<a.length;i++)wd(v[i],a[i]);break}
case'EMOD':{if(!mod)throw'mod がありません';if(S){const c=crc(mod.b)^0xffffff;out=[c>>16,c>>8&255,c&255]}else out=[0,0,0];break}
default:{const t=T[O];if(!t)throw'知らない命令です: '+O;const a=l.arg||'';out=[];const opc=c=>{if(c>255)out.push(c>>8);out.push(c&255)},no=()=>{throw`${O} ではこの書き方は使えません: ${a||'(オペランドなし)'}`};
if(t.h!==undefined){opc(t.h);break}
if(t.p!==undefined){let m=0;for(const r of a?splitC(a):[]){const u=r.trim().toUpperCase();if(!(u in PR)||(u==='U'&&/U$/.test(O))||(u==='S'&&/S$/.test(O)))throw'レジスタの並びが正しくありません: '+a;m|=PR[u]}opc(t.p);out.push(m);break}
if(t.t!==undefined){const[p,q]=splitC(a.toUpperCase());if(!(p in TR)||!(q in TR))throw'レジスタが正しくありません: '+a;if((TR[p]<8)!==(TR[q]<8))throw'大きさの違うレジスタです: '+a;opc(t.t);out.push(TR[p]<<4|TR[q]);break}
if(t.r!==undefined){if(!a)no();const v=ev(a);opc(t.r);const d=v-(pc+2);if(S&&(d<-128||d>127))throw`飛び先が遠すぎます（${d} バイト）。L${O} を使います`;out.push(d&255);break}
if(t.l!==undefined){if(!a)no();const v=ev(a);opc(t.l);wd(v-(pc+out.length+2)&0xffff);break}
if(a[0]==='#'){if(t.i!==undefined){opc(t.i);by(ev(a.slice(1)),a);break}if(t.w!==undefined){opc(t.w);wd(ev(a.slice(1)),a);break}no()}
if(!a)no();
// 番地の指定: インデックス、[間接]、<直接、>拡張
let ind=false,s=a;if(s[0]==='['&&s.endsWith(']')){ind=true;s=s.slice(1,-1)}const q=splitC(s),I=ind?16:0;
if(q.length===2){if(t.x===undefined)no();opc(t.x);const o=q[0].trim(),r=q[1].trim().toUpperCase();let m,k;
if(r==='PCR'||r==='PC'){let f=/^[<>]/.exec(o);const e=f?o.slice(1):o,v=ev(e),big=l.big??(l.big=f?f[0]==='>':und||(()=>{const d=r==='PC'?v:v-(pc+out.length+2);return d<-128||d>127})());const d=r==='PC'?v:v-(pc+out.length+(big?3:2));if(big){out.push(0x8d|I);wd(d&0xffff)}else{if(S&&(d<-128||d>127))throw'1 バイトの変位に入りません: '+a;out.push(0x8c|I,d&255)}break}
if(m=/^(-{0,2})([XYUS])(\+{0,2})$/.exec(r)){k=IR.indexOf(m[2])<<5;if(m[1]||m[3]){if(o||m[1]&&m[3])no();const n=m[1]?(m[1].length+1):m[3].length-1;if(ind&&(n===0||n===2))throw'[,R+] と [,-R] は使えません';out.push(0x80|k|I|n);break}
const u=o.toUpperCase();if(!o){out.push(0x84|k|I);break}if(u in{A:1,B:1,D:1}){out.push(0x80|k|I|{A:6,B:5,D:11}[u]);break}
const f=/^[<>]/.exec(o),e=f?o.slice(1):o,v=ev(e);let z=l.big;if(z===undefined){z=f?(f[0]==='<'?1:2):und?2:v===0&&!f?-1:v>=-16&&v<16&&!ind?0:v>=-128&&v<128?1:2;if(z===-1&&ind)z=-1;l.big=z}
if(z===-1)out.push(0x84|k|I);else if(z===0)out.push(k|v&31);else if(z===1){if(S&&(v<-128||v>255))throw'1 バイトの変位に入りません: '+a;out.push(0x88|k|I,v&255)}else{out.push(0x89|k|I);wd(v&0xffff)}break}no()}
if(q.length>2)no();if(ind){if(t.x===undefined)no();opc(t.x);out.push(0x9f);wd(ev(s),s);break}
const f=/^[<>]/.exec(s),e=f?s.slice(1):s,v=ev(e);if(l.big===undefined)l.big=f?f[0]==='>':und||(v>>8&255)!==dp||v>0xffff;if(t.d===undefined)no();if(l.big){opc(t.e);wd(v&0xffff)}else{opc(t.d);out.push(v&255)}}}
if(S){list.push({n:l.n,a:at,b:out,raw:l.raw});if(mod){for(const b of out)mod.b.push(b)}else for(let i=0;i<out.length;i++){const a=pc+i&0xffff;if(bytes.has(a)&&!errors.length)throw'番地 $'+hex(a,4)+' に二重に書いています';bytes.set(a,out[i])}}
if(!S)l.len=out.length;pc=pc+out.length&0xffff;if(O==='EMOD'){if(S)mods.push(Uint8Array.from(mod.b));mod=null}
}catch(e){if(S||!/未定義/.test(e))err(l.n,e,l.raw);if(S&&l.len)pc=at+l.len&0xffff}}
if(cond.length)err(src.split('\n').length,'ENDC がありません');if(mod)err(mod.n,'emod がありません')
// 前方参照の EQU を決める
if(!S)for(let k=0;k<6;k++){let ch=false;for(const l of L)if(l.late&&l.label){try{let u=false;const v=evalExpr(l.arg,{pc:0,get:n=>{const x=sym.get(n.toUpperCase());if(x===undefined)u=true;return x||0}});if(!u&&sym.get(l.label.toUpperCase())!==v){sym.set(l.label.toUpperCase(),v);own.set(l.label.toUpperCase(),l.n);ch=true}}catch(e){}}if(!ch)break}}
errors.sort((a,b)=>a.line-b.line);return{errors,bytes,start,sym,list,mods,lines:src.split(/\r?\n/)}}
function listingText(r){const em=new Map(r.errors.map(e=>[e.line,e.msg])),o=[];for(const e of r.list){if(em.has(e.n)){o.push('*** '+em.get(e.n));em.delete(e.n)}let h='';if(e.eq!==undefined)h='     ='+hex(e.eq&0xffff,4);else if(e.a!==undefined&&(e.b.length||e.raw.trim()))h=hex(e.a,4)+(e.dt?'d ':'  ')+e.b.slice(0,5).map(b=>hex(b,2)).join('')+(e.b.length>5?'+':'');o.push(h.padEnd(18)+e.raw)}for(const[n,m]of em)o.push(`*** ${n}: ${m}`);return o.join('\n')}
G.Asm6809={crc1:(c,x)=>{let a=x^(c>>16&255);c=c<<8&0xffffff;c^=a<<1^a<<6;let p=a;p^=p>>4;p^=p>>2;p^=p>>1;if(p&1)c^=0x800021;return c&0xffffff},assemble,dis,hex,listingText,evalExpr,crc,SVC,SVN,T};
})(typeof window!=='undefined'?window:globalThis);
