// 機械を動かして画面の文字を読む共通部分
import fs from 'node:fs';import vm from 'node:vm';import '../cpu.js';import '../asm.js';
const D=new URL('../',import.meta.url);globalThis.performance=globalThis.performance||{now:()=>0};
export function boot(extra=[]){const src=['fonts.js','fonts-kana.js','screen.js','rom.js','coco3.js','devices.js','samples.js',...extra].map(f=>fs.readFileSync(new URL(f,D),'utf8')).join('\n;\n');vm.runInThisContext(src+'\n;globalThis.SAMPLES=SAMPLES;');
const M=new Machine(),c=new CPU6809(M);M.cpu=c;M.reset('mon');const run=(max=2e7)=>{let n=0;M.idle=0;while(n++<max){c.step();if(c.cycles>=M.next)M.event();if(M.idle>300&&!M.queued)break}if(n>=max)console.log('時間切れ PC='+c.pc.toString(16));return n<max},type=(t,max)=>{M.paste(t);return run(max)};return{M,c,run,type}}
export function tester(){let n=0,bad=0;return{ok(c,m){n++;if(!c){bad++;console.log('NG',m)}},end(t){console.log(t,n+' 件',bad?'失敗 '+bad:'すべて成功');process.exitCode=bad?1:0}}}
