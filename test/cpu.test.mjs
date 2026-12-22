// CPU の検証。ほかの 6809 エミュレータ（PyPI の MC6809）で作った結果と比べる: node test/cpu.test.mjs 結果.json
import fs from 'node:fs';import '../cpu.js';
const H=x=>x.toString(16),D=JSON.parse(fs.readFileSync(process.argv[2])),by={};let n=0,bad=0;
for(const[o,i,e,rd,wr,cy]of D){const m=new Map(rd),w=new Map(),c=new CPU6809({rd:a=>w.has(a)?w.get(a):m.has(a)?m.get(a):0,wr:(a,v)=>w.set(a,v)});Object.assign(c,i);c.step();n++;const k=o.map(H).join(' '),d=[];
for(const r in e){const mask=r==='cc'?255:0xffff;if((c[r]^e[r])&mask)d.push(r+':'+H(c[r])+'/'+H(e[r]))}for(const[a,v]of wr)if(w.get(a)!==v)d.push('m'+H(a)+':'+H(w.get(a)??-1)+'/'+H(v));if(w.size!==wr.length)d.push('w'+w.size+'/'+wr.length);const y=c.cycles!==cy;
const b=by[k]=by[k]||{n:0,bad:0,cy:0};b.n++;if(d.length){b.bad++;b.ex=b.ex||d.join(' ')+' cc='+H(i.cc)+' '+rd.slice(0,4).map(x=>H(x[1]))}if(y){b.cy++;b.cx=b.cx||c.cycles+'/'+cy+' '+rd.slice(0,3).map(x=>H(x[1]))}}
for(const k in by){const b=by[k];if(b.bad){bad++;console.log(k,b.bad+'/'+b.n,b.ex)}}
const cx=Object.entries(by).filter(([,b])=>b.cy);console.log(n,'件 値の違う命令',bad,' サイクルの違う命令',cx.length);for(const[k,b]of cx.slice(0,+process.argv[3]||0))console.log('  ',k,b.cy+'/'+b.n,b.cx);process.exitCode=bad?1:0;
