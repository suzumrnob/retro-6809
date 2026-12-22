// ROM を組み立てて rom.js を作る: node tools/build.mjs
import fs from 'node:fs';import '../asm.js';
const D=new URL('../',import.meta.url),r=Asm6809.assemble(fs.readFileSync(new URL('rom/monitor.asm',D),'utf8'));
if(r.errors.length){console.log(r.errors);process.exit(1)}const b=Buffer.alloc(4096,0xff);let hi=0;for(const[a,v]of r.bytes){b[a-0xf000]=v;if(a<0xfd00)hi=Math.max(hi,a)}if(hi>=0xfd00)throw Error('ROM が大きすぎます');
fs.writeFileSync(new URL('rom.js',D),`// モニターの ROM（tools/build.mjs の生成物。直接は直さない）\nconst ROM6809=${JSON.stringify({rom:b.toString('base64'),MONRET:r.sym.get('MONRET')})};\n`);console.log('ROM の終わり',hi.toString(16));
