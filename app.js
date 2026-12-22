// RETRO-6809 エミュレータ 画面と実行の制御
(()=>{
const $=i=>document.getElementById(i),A=Asm6809,H=A.hex,esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const LS={get(k){try{return localStorage.getItem('r6809-'+k)}catch(e){return null}},set(k,v){try{localStorage.setItem('r6809-'+k,v)}catch(e){}}};
const M=new Machine(),cpu=new CPU6809(M);M.cpu=cpu;M.reset('mon');
const rd=a=>M.rdm(a);
// ===== 画面 =====
const cv=$('cv'),ctx=cv.getContext('2d'),img=ctx.createImageData(640,200),px=new Uint32Array(img.data.buffer);
const render=()=>{M.draw(px);ctx.putImageData(img,0,0)};
// ===== 実行制御 =====
let raf=0,running=false,speed='real',lastT=0,tempBp=-1,boot='mon',waiting=null;const bps=new Set();
const setStatus=s=>{$('st').textContent=s};
function start(){if(running)return;cancelAnimationFrame(raf);running=true;lastT=performance.now();setStatus('実行中');updButtons();raf=requestAnimationFrame(frame)}
function stop(msg){running=false;tempBp=-1;setStatus(msg||'停止');updButtons();refresh(true)}
function step1(){cpu.step();if(cpu.cycles>=M.next)M.event()}
function frame(t){if(!running)return;const dt=Math.min(100,t-lastT);lastT=t;const target=speed==='max'?1e9:Math.max(1,dt)*M.clock/1000,lim=performance.now()+(speed==='max'?14:10),c0=cpu.cycles;let first=true,n=0;M.idle=0;
while(cpu.cycles-c0<target){if(!first&&(bps.has(cpu.pc)||cpu.pc===tempBp)){stop(cpu.pc===tempBp?'ステップオーバー完了':'ブレークポイント '+H(cpu.pc,4)+' で停止');return}first=false;step1();if((++n&4095)===0&&performance.now()>lim)break}
playSound();if(waiting&&M.ready()){const f=waiting;waiting=null;f()}refresh(false);raf=requestAnimationFrame(frame)}
function stepOne(){if(running)return;step1();setStatus('1命令実行: PC='+H(cpu.pc,4));refresh(true)}
function stepOver(){if(running)return;const d=A.dis(rd,cpu.pc);if(d.call){tempBp=(cpu.pc+d.n)&0xffff;start()}else stepOne()}
function reset(then){running=false;cancelAnimationFrame(raf);M.reset(boot);waiting=then||null;refresh(true);start()}
function updButtons(){$('run').disabled=running;$('stop').disabled=!running;$('step').disabled=running;$('over').disabled=running;document.querySelectorAll('.reg input').forEach(e=>e.readOnly=running);$('led-run').classList.toggle('on',running)}
// ===== 表示 =====
const REGS=[['A',2],['B',2],['DP',2],['CC',2],['X',4],['Y',4],['U',4],['S',4],['PC',4]],FLAGS=[...'EFHINZVC'].map((c,i)=>[c,7-i]);
$('regs').innerHTML=REGS.map(([n,w])=>`<label class="reg"><span>${n}</span><input id="r_${n}" maxlength="${w}" spellcheck="false" autocomplete="off"></label>`).join('');
$('flags').innerHTML=FLAGS.map(([n])=>`<span class="flag" id="f_${n}"><i></i>${n}</span>`).join('');
REGS.forEach(([n,w])=>{const e=$('r_'+n),k=n.toLowerCase();e.addEventListener('change',()=>{const v=parseInt(e.value,16);if(!isNaN(v)&&!running)cpu[k]=v&(w===4?0xffff:255);refresh(true)});e.addEventListener('keydown',ev=>{if(ev.key==='Enter')e.blur()})});
$('leds').innerHTML='<div class="ledrow"><b>ADDRESS</b>'+Array.from({length:16},(_,i)=>`<i id="la${15-i}"></i>`).join('')+'</div><div class="ledrow"><b>DATA</b>'+Array.from({length:8},(_,i)=>`<i id="ld${7-i}"></i>`).join('')+'</div>';
let disStart=0xf000,memAddr=0x1000,fn=0;
function refresh(full){fn++;render();if(!full&&fn%3)return;REGS.forEach(([n,w])=>{const e=$('r_'+n);if(document.activeElement!==e||running)e.value=H(cpu[n.toLowerCase()],w)});FLAGS.forEach(([n,k])=>$('f_'+n).classList.toggle('on',!!(cpu.cc>>k&1)));
const pc=cpu.pc;for(let i=0;i<16;i++)$('la'+i).classList.toggle('on',!!(pc>>i&1));for(let i=0;i<8;i++)$('ld'+i).classList.toggle('on',!!(rd(pc)>>i&1));$('cyc').textContent=cpu.cycles.toLocaleString();if(full||fn%6===0){renderDis();renderMem()}}
function disLines(from,n){const o=[];let a=from;for(let i=0;i<n;i++){const d=A.dis(rd,a);o.push({a,d});a=(a+d.n)&0xffff}return o}
function renderDis(){const N=18,pc=cpu.pc;if($('follow').checked&&!disLines(disStart,N).slice(0,N-3).some(l=>l.a===pc))disStart=pc;
$('dis').innerHTML=disLines(disStart,N).map(({a,d})=>`<div class="dl${a===pc?' pc':''}${bps.has(a)?' bp':''}" data-a="${a}"><i></i><span class="ad">${H(a,4)}</span><span class="by">${Array.from({length:d.n},(_,i)=>H(rd((a+i)&0xffff),2)).join('')}</span><span class="mn">${esc(d.t)}</span></div>`).join('')}
function renderMem(){const o=[],pc=cpu.pc,sp=cpu.s;for(let r=0;r<12;r++){const b=(memAddr+r*16)&0xffff;let h='',s='';for(let c=0;c<16;c++){const a=(b+c)&0xffff,v=rd(a),k=a===pc?'mpc':a===sp?'msp':'';h+=(k?`<b class="${k}">`:'')+H(v,2)+(k?'</b>':'')+(c===7?'  ':' ');s+=v>=32&&v<127?esc(String.fromCharCode(v)):'.'}o.push(`<span class="ad">${H(b,4)}</span>  ${h} ${s}`)}$('mem').innerHTML=o.join('\n')}
$('dis').addEventListener('click',e=>{const l=e.target.closest('.dl');if(!l)return;const a=+l.dataset.a;bps.has(a)?bps.delete(a):bps.add(a);renderDis();bpList()});
const bpList=()=>{$('bplist').textContent=bps.size?[...bps].sort((x,y)=>x-y).map(a=>H(a,4)).join('  '):'なし'};
$('disgo').addEventListener('click',()=>{const v=parseInt($('disaddr').value,16);if(!isNaN(v)){$('follow').checked=false;disStart=v&0xffff;renderDis()}});$('disaddr').addEventListener('keydown',e=>{if(e.key==='Enter')$('disgo').click()});
$('bpclr').addEventListener('click',()=>{bps.clear();renderDis();bpList()});
$('memgo').addEventListener('click',()=>{const v=parseInt($('memaddr').value,16);if(!isNaN(v)){memAddr=v&0xfff0;renderMem()}});$('memaddr').addEventListener('keydown',e=>{if(e.key==='Enter')$('memgo').click()});
$('memup').addEventListener('click',()=>{memAddr=(memAddr-0xc0)&0xffff;renderMem()});$('memdn').addEventListener('click',()=>{memAddr=(memAddr+0xc0)&0xffff;renderMem()});
// ===== 音 =====
let ac=null,acT=0,sound=LS.get('snd')!=='off';$('snd').value=sound?'on':'off';$('snd').addEventListener('change',e=>{sound=e.target.value==='on';LS.set('snd',e.target.value)});
function wake(){if(!sound)return;try{ac=ac||new AudioContext();if(ac.state==='suspended')ac.resume()}catch(e){ac=null}}addEventListener('pointerdown',wake);addEventListener('keydown',wake);
function playSound(){const rate=ac?ac.sampleRate:44100,b=M.audio(rate);if(!ac||!sound||speed==='max'||ac.state!=='running'||!b.length)return;const now=ac.currentTime;if(acT<now+.01||acT>now+.3)acT=now+.06;const a=ac.createBuffer(1,b.length,rate);a.copyToChannel(b,0);const s=ac.createBufferSource();s.buffer=a;s.connect(ac.destination);s.start(acT);acT+=b.length/rate}
// ===== ボタンとキー =====
const crt=$('crt'),focus=()=>crt.focus({preventScroll:true});
$('run').addEventListener('click',()=>{start();focus()});$('stop').addEventListener('click',()=>stop('停止 (PC='+H(cpu.pc,4)+')'));$('step').addEventListener('click',stepOne);$('over').addEventListener('click',stepOver);$('reset').addEventListener('click',()=>{reset();focus()});
$('speed').addEventListener('change',e=>speed=e.target.value);$('cls').addEventListener('click',()=>{M.t.clear();M.t.gcmd('E');render()});
addEventListener('keydown',e=>{if(e.key==='F5'&&!e.ctrlKey){e.preventDefault();running?stop():$('run').click()}else if(e.key==='F10'){e.preventDefault();stepOver()}else if(e.key==='F11'){e.preventDefault();stepOne()}});
crt.addEventListener('keydown',e=>{if(e.isComposing||e.metaKey||e.altKey)return;if(e.ctrlKey){if(e.key.length===1&&/[a-z@\[\]\\^_]/i.test(e.key)&&e.key.toLowerCase()!=='v'){e.preventDefault();M.key(e.key.toUpperCase().charCodeAt(0)&31)}return}
const m={Enter:13,Backspace:8,Escape:27,Delete:127,Tab:9,ArrowUp:11,ArrowDown:10,ArrowLeft:8,ArrowRight:12}[e.key];if(m!==undefined){e.preventDefault();M.key(m)}else if(e.key.length===1&&e.key.charCodeAt(0)<128){e.preventDefault();M.key(e.key.charCodeAt(0))}});
crt.addEventListener('paste',e=>{e.preventDefault();M.paste((e.clipboardData||window.clipboardData).getData('text'))});crt.addEventListener('click',()=>{if(!String(getSelection()))focus()});
const sendLine=()=>{M.paste($('mline').value+'\r');$('mline').value=''};$('mline').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();sendLine()}});$('msend').addEventListener('click',sendLine);$('mesc').addEventListener('click',()=>M.key(27));$('mbrk').addEventListener('click',()=>M.key(3));
// ===== タブ =====
const showTab=p=>{document.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('on',x.dataset.p===p));document.querySelectorAll('.pane').forEach(x=>x.hidden=x.id!==p)};document.querySelectorAll('.tabs button').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.p)));
// ===== アセンブラ =====
const src=$('src'),save=()=>LS.set('src-asm',src.value);$('sample').innerHTML='<option value="">サンプルを選ぶ…</option>'+SAMPLES.map((s,i)=>`<option value="${i}">${esc(s.name)}</option>`).join('');src.value=LS.get('src-asm')||SAMPLES[0].src;
$('sample').addEventListener('change',e=>{if(e.target.value==='')return;src.value=SAMPLES[+e.target.value].src;save();$('asmerr').hidden=true;$('asmmsg').textContent='';$('lst').hidden=true;e.target.value=''});src.addEventListener('input',save);
src.addEventListener('keydown',e=>{if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();src.setRangeText('         ',src.selectionStart,src.selectionEnd,'end');save()}});
function showErrors(es,msg){$('asmerr').innerHTML=es.slice(0,50).map(e=>`<li data-l="${e.line}">${e.line} 行目: ${esc(e.msg)}</li>`).join('');$('asmerr').hidden=!es.length;$('asmmsg').textContent=msg}
$('asmerr').addEventListener('click',e=>{const li=e.target.closest('li');if(!li)return;const n=+li.dataset.l,ls=src.value.split('\n');let p=0;for(let i=0;i<n-1;i++)p+=ls[i].length+1;src.focus();src.setSelectionRange(p,p+(ls[n-1]||'').length)});
function doAsm(){const r=A.assemble(src.value);$('lst').textContent=A.listingText(r);$('lst').hidden=false;if(r.errors.length){showErrors(r.errors,`エラー ${r.errors.length} 件。メモリには書き込んでいません。`);return null}if(!r.bytes.size){showErrors([],'出力するコードがありません。');return null}
let lo=65536,hi=0,rom=0;for(const[a,v]of r.bytes){if(a>=0xf000||(a&0xff00)===0xfd00)rom++;else M.wrm(a,v);lo=Math.min(lo,a);hi=Math.max(hi,a)}r.entry=r.start!==null?r.start:lo;showErrors([],`${r.bytes.size} バイトを ${H(lo,4)}～${H(hi,4)} に書き込みました。モニターで「G ${H(r.entry,4)}」と打つと実行します。`+(rom?`（ROM と入出力の番地の ${rom} バイトは無視しました）`:''));refresh(true);return r}
$('asm').addEventListener('click',doAsm);$('asmrun').addEventListener('click',()=>{const r=doAsm();if(!r)return;reset(()=>M.paste('G '+H(r.entry,4)+'\r'));focus()});
$('tomon').addEventListener('click',()=>{const r=doAsm();if(!r)return;const a=[...r.bytes.keys()].sort((x,y)=>x-y);let o='',i=0;while(i<a.length){const s=a[i];let l=H(s,4)+':';for(let n=0;n<16&&i<a.length&&a[i]===s+n;n++,i++)l+=(n?' ':'')+H(r.bytes.get(a[i]),2);o+=l+'\n'}$('lst').textContent=o+'G '+H(r.entry,4)+'\n';$('asmmsg').textContent='下の文字をモニターに貼り付けると、同じプログラムを入力できます。'});
bpList();updButtons();refresh(true);reset();window.R6809={M,cpu};
})();
