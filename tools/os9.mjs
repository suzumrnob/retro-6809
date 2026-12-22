// OS の本体 (os9/kernel.asm) とコマンド (os9/cmds.asm) を組み立て、最初の円盤の中身 os9disk.js を作る
import fs from 'node:fs';import '../asm.js';import '../clib.js';import '../cc.js';
const D=new URL('../os9/',import.meta.url),rd=f=>{try{return fs.readFileSync(new URL(f,D),'utf8')}catch(e){return null}};let bad=0;
const show=(n,r)=>{for(const e of r.errors.slice(0,40))console.log(n,e.line,e.msg,'|',e.raw);bad+=r.errors.length};
export function kernel(){const r=Asm6809.assemble(rd('kernel.asm'),{use:rd}),g=n=>r.sym.get(n);show('kernel',r);if(g('DATAE')>0xfd00){console.log('大きすぎます');bad++}
console.log('本体の終わり',g('CODEND').toString(16),'データの終わり',g('DATAE').toString(16));const b=Buffer.alloc(0x4000);for(const[a,v]of r.bytes)if(a>=0xc000)b[a-0xc000]=v;return{bin:b,sym:r.sym}}
// lib.asm から、使っている部品だけを足す
const parts=[];for(const p of rd('lib.asm').split(/^\*= .*\n/m).slice(1))parts.push({t:p,def:[...p.matchAll(/^([A-Z][A-Z0-9]*)\s/gm)].map(m=>m[1])});
const refs=t=>new Set([...t.matchAll(/^\S*[ \t]+l?b[a-z]{2}[ \t]+([A-Z][A-Z0-9]*)/gm)].map(m=>m[1]));
export function command(name,extra,src){const m=/^MAIN/m.exec(src);let vars=src.slice(0,m.index),code=src.slice(m.index);const use=new Set();for(let go=true;go;){go=false;const all=code+[...use].map(p=>p.t).join('');const R=refs(all);for(const p of parts)if(!use.has(p)&&p.def.some(d=>R.has(d)&&!new RegExp('^'+d+'\\s','m').test(code))){use.add(p);go=true}}
vars=vars.split('\n').filter(l=>!/^\*/.test(l)).join('\n');
const t=` use defs.asm\n mod eom,modnam,$11,$81,START,dsize\nlptr rmb 2\n${vars}\nline rmb 256\n${+extra?'buf rmb '+extra+'\n':''} rmb 300\ndsize equ .\nmodnam fcs "${name}"\n fcb 1\nSTART leay line,u\n sty lptr\n${code}\n${[...use].map(p=>p.t).join('')}\n emod\neom equ *\n`;
const r=Asm6809.assemble(t,{use:rd});show(name,r);return r.mods[0]}
export function build(){const k=kernel(),files={};for(const p of rd('cmds.asm').split(/^\*@ /m).slice(1)){const[h,...b]=p.split('\n'),[name,ex]=h.trim().split(/\s+/);const m=command(name,ex,b.join('\n'));if(m)files['CMDS/'+name]=m}
for(const n of['edit','basic09']){const r=CC.compile([{n:n+'.c',src:rd(n+'.c')}],{name:n,defs:rd('defs.asm')});for(const e of r.errors){console.log(n+'.c',e.line,e.msg);bad++}if(r.mod)files['CMDS/'+n]=r.mod}{const r=Asm6809.assemble(rd('subs.asm'),{use:()=>rd('defs.asm')});show('subs',r);r.mods.forEach((m,i)=>files['CMDS/'+['inkey','syscall'][i]]=m)}return{k,files}}
if(process.argv[1].endsWith('os9.mjs')){const{k,files}=build();if(bad){console.log('エラー',bad);process.exit(1)}
const b64=x=>Buffer.from(x).toString('base64'),o={boot:b64(k.bin),cmds:{},text:{}};for(const f in files)o.cmds[f]=b64(files[f]);for(const f of['startup','help','motd'])if(rd(f)!==null)o.text[f==='startup'?'startup':'SYS/'+f]=rd(f);
o.text['DEFS/os9defs']=rd('defs.asm');for(const h in CLIB.h)o.text['DEFS/'+h]=CLIB.h[h];o.text['SYS/edit.c']=rd('edit.c').replace(/\/\*[^*]*[^\x00-\x7e][^*]*\*\//g,'');
fs.writeFileSync(new URL('../os9disk.js',D),'// 最初の円盤 (/h0) の中身（tools/os9.mjs の生成物。直接は直さない）\nconst OS9DISK='+JSON.stringify(o)+';\n');console.log('コマンド',Object.keys(files).length,'本',Object.values(files).reduce((a,b)=>a+b.length,0),'バイト')}
