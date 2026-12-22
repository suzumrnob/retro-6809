import vm from 'node:vm';import '../rbf.js';import{boot,tester}from'./harness.mjs';
const{M,c}=boot(['os9disk.js','osdisk.js','samples-os9.js']),T=tester(),OS=vm.runInThisContext('OSDISK');let out='';const put=M.t.put.bind(M.t);M.t.put=v=>{if(v)out+=String.fromCharCode(v);put(v)};
M.disks=[{data:OS.blank()},{data:OS.blank()},{data:OS.system()}];
const step=()=>{c.step();if(c.cycles>=M.next)M.event()},run=n=>{const e=c.cycles+n;while(c.cycles<e)step()},prompt=(n=6e7)=>{const e=c.cycles+n;while(c.cycles<e){step();if((c.wait===2||c.cycles>e-n+1e7)&&!M.queued&&/OS9:$/.test(out))return true}return false};
const cmd=(l,n)=>{out='';M.paste(l+'\r');const r=prompt(n);if(!r)console.log('戻らない:',l,'PC',c.pc.toString(16),JSON.stringify(out.slice(-200)));return out.slice(l.length).replace(/^\r?\n/,'').replace(/OS9:$/,'').replace(/\r/g,'')};
const has=(l,re,n)=>{const o=cmd(l,n);T.ok(re.test(o),l+' → '+JSON.stringify(o));return o},is=(l,s,n)=>{const o=cmd(l,n);T.ok(o===s,l+' → '+JSON.stringify(o));return o};
const H=()=>new RBF(M.disks[2].data);
// ディスクの点検: 空きの表と、使っている所が合うか
const check=(d,t)=>{const r=new RBF(d),u=new Uint8Array(r.total);let bad=0;const use=(a,n)=>{for(let i=0;i<n;i++){if(u[a+i])bad++;u[a+i]=1}};use(0,1+Math.ceil(r.total/2048));const w=f=>{use(f,1);for(const s of r.segs(f))use(s.at,s.n);if(r.b[f*256]&128)for(const e of r.dirFD(f))if(e.name!=='.'&&e.name!=='..')w(e.fd)};w(r.root);let q=0;for(let i=0;i<r.total;i++)if(!!r.bit(i)!==!!u[i])q++;T.ok(!bad&&!q,`${t}: ディスクの点検 二重 ${bad} 食い違い ${q}`)};
check(M.disks[2].data,'最初');check(M.disks[0].data,'空');
M.reset('os9');T.ok(prompt(),'起動');T.ok(/Welcome/.test(out),'startup が動く');
const mf=cmd('mfree');T.ok(/^\d+K bytes/.test(mf),'mfree '+mf);
has('dir',/CMDS +SYS +DEFS +ASM +\nC +B09 +M2 +OS9Boot *\nstartup *\n/);has('dir cmds',/shell/);has('dir e cmds',/--ewrewr +[0-9A-F]{6} +[0-9A-F]{8} +shell/);has('dir x',/echo/);
is('echo hello  world','hello  world\n');is('echo a;echo b','a\nb\n');is('* comment','');is('','');
has('nosuch','' && /x/ || /ERROR #216/);has('list nosuch',/ERROR #216/);has('dir startup',/ERROR #214/);has('list cmds',/ERROR #214/);
has('procs',/2 +1 128 .*shell\n +3 +2 128 .*procs\n$/);has('mdir',/shell +mdir/);has('mdir e',/11 1 80 +1  shell/);
// ファイル
is('echo line one >f1','');is('list f1','line one\n');has('echo x >f1',/ERROR #218/);is('copy f1 f2','');is('cmp f1 f2','9 bytes compared, 0 bytes different\n');is('merge f1 f2 >f3','');is('list f3','line one\nline one\n');is('list <f3 f1','line one\n');
is('rename f3 third','');is('list third f1','line one\nline one\nline one\n');has('rename third f1',/ERROR #218/);has('rename zz yy',/ERROR #216/);
is('del f1 f2','');has('dir',/(?!.*f1)(?=[^]*third)/);has('list f1',/216/);
is('makdir D1','');is('makdir D1/SUB','');is('copy third d1/sub/deep','');is('list d1/sub/deep','line one\nline one\n');is('chd d1/sub','');is('list deep','line one\nline one\n');is('pwd','/h0/D1/SUB\n');is('list ../../third','line one\nline one\n');is('list .../third','line one\nline one\n');is('chd /h0','');is('pwd','/h0\n');has('del d1',/214/);has('makdir d1',/218/);
is('deldir d1','');has('dir',/^(?![^]*D1)/);check(M.disks[2].data,'deldir のあと');
has('attr third -w',/^-----\w*r\n|^---wr-r\n|^------*r\n/);has('attr third',/r\n$/);is('attr third w','------wr\n');has('attr third pr',/^----r-wr\n/);
// 大きなファイル・別のディスク
{const b=new Uint8Array(70001);for(let i=0;i<b.length;i++)b[i]=i*7+(i>>8);H().write('big',b);is('copy big /d0/big','',2e8);const g=new RBF(M.disks[0].data).read('big');T.ok(g&&g.length===b.length&&g.every((v,i)=>v===b[i]),'70001 バイトの copy');is('cmp big /d0/big','4465 bytes compared, 0 bytes different\n',9e8);check(M.disks[0].data,'/d0');is('del /d0/big big','',4e8);check(M.disks[0].data,'/d0 削除後');check(M.disks[2].data,'/h0 削除後');T.ok(new RBF(M.disks[0].data).free===2560-11,'/d0 の空き '+new RBF(M.disks[0].data).free)}
has('free /d0',/BLANK DISK: capacity 2560 sectors \(256 bytes\)\n2549 free sectors, 637K bytes\n/);is('chd /d0','');is('pwd','/d0\n');is('echo on d0 >a','');is('list a','on d0\n');is('chd /h0','');is('del /d0/a','');
// パイプ
is('echo piped ! dump','0000  70 69 70 65 64 0D                                 piped.\n');is('list sys/help ! merge ! tee t1 ! cmp /nil /nil','0 bytes compared, 0 bytes different\n');is('del t1','');
cmd('list sys/help ! tee t1 t2 ! list');is('del t1 t2','');
{const a=cmd('list sys/help'),r=cmd('merge sys/help ! tee t1');T.ok(a===r,'パイプで全文が通る '+r.length+'/'+a.length);is('cmp t1 sys/help',a.length+' bytes compared, 0 bytes different\n');is('del t1','')}
has('(echo a; echo b) ! dump',/61 0D 62 0D/);is('echo "a;b !c"','"a;b !c"\n');
// うしろで・止める
has('sleep 6000 &',/^&3\n$/);has('procs',/slp .* sleep/);is('kill 3','');cmd('');cmd('echo');has('procs',/^(?![^]*sleep)/);has('kill 9',/224/);is('sleep 60','');
{out='';M.paste('sleep 9000\r');run(3e6);M.key(3);T.ok(prompt(),'Ctrl+C で戻る');T.ok(/ERROR #00[23]/.test(out),'Ctrl+C '+JSON.stringify(out))}
{out='';M.paste('list\r');prompt();out='';M.paste('dump\r');run(3e6);M.paste('abc\r');run(1e6);M.key(27);T.ok(prompt(),'ESC で終わり');T.ok(/61 62 63 0D/.test(out),'標準入力 '+JSON.stringify(out))}
has('sleep 30 & sleep 60; procs',/shell/);is('w','');
// モジュール
has('ident cmds/dir',/Header for: dir\nModule size: \$[0-9A-F]{4}[^]*good/);is('load dump','');const dm=H().read('CMDS/dump');has('mdir e',/ 1  dump/);is('del cmds/dump','');has('echo z ! dump',/7A 0D/);is('unlink dump','');has('mdir',/^(?![^]*dump)/);has('dump startup',/ERROR #216/);has('unlink dump',/ERROR #221/);H().write('CMDS/dump',dm,0x3f);
{H().write('bad',H().read('CMDS/echo').map((v,i)=>i===40?v^1:v),0x37);has('load /h0/bad',/ERROR #232/);is('del bad','')}
// 命令を書いたファイル
cmd('build s1\recho in script\rsleep 1\recho end\r');is('list s1','echo in script\nsleep 1\necho end\n');is('s1','in script\nend\n');has('s1 ! dump',/74 0D 65 6E 64 0D +in script.end.\n/);is('del s1','');
is('display 41 42 d a','AB\n');has('date t',/^20\d\d\/\d\d\/\d\d \d\d:\d\d:\d\d\n$/);has('tmode',/^echo lf -pause/);has('help',/COMMANDS/);is('chx /h0/sys','');has('dir',/216/);is('chx /h0/cmds','');has('setpr 2 100',/^$/);has('procs',/2 +1 100/);
is('echo toprinter >/p','');T.ok(/toprinter\r\n/.test(M.lpt),'プリンタ');has('ex echo bye',/bye/);
// 行の直し
{out='';M.paste('echx\bo ok\r');prompt();T.ok(/\nok\r\n/.test(out),'BS '+JSON.stringify(out));out='';M.key(1);M.paste('\r');prompt();T.ok(/ok\r\n/.test(out),'Ctrl+A '+JSON.stringify(out))}
for(let i=0;i<20;i++)cmd('echo '+i+' ! merge >/nil');is('mfree',mf);has('procs',/^(?![^]*dead)/);check(M.disks[2].data,'最後');
// サンプルと、動的リンク
{const S=vm.runInThisContext('SAMPLES_OS9'),df=vm.runInThisContext('OS9DISK').text['DEFS/os9defs'];cmd('chd /h0');const put=(s)=>{const r=Asm6809.assemble(s,{use:()=>df});T.ok(!r.errors.length,JSON.stringify(r.errors));for(const m of r.mods){let p=m[4]<<8|m[5],n='';do n+=String.fromCharCode(m[p]&127);while(!(m[p++]&128));H().write('CMDS/'+n,m,0x3f)}};for(const s of S)put(s.src);
is(S[0].run,'HELLO, OS-9\n');is(S[1].run,'Good morning from the module ENGLISH.\nOHAYOU GOZAIMASU from the module JAPANESE.\nThat module is not found.\n');has('mdir',/^(?![^]*english)/);is('load english; talk english; unlink english','Good morning from the module ENGLISH.\n');has(S[2].run,/54 48 49 53 20 49 53/);
out='';M.paste('ticker\r');run(4e6);run(1e6);M.key(3);T.ok(prompt(),'ticker');T.ok(/1\r\n2\r\nstopped by a signal/.test(out),out);is('mfree',mf);
// F$Mem・F$Chain・スタックの下・親のいない子
const mod=(n,b,d='')=>` use os9defs\n mod eom,name,$11,$81,start,size\n${d} rmb 200\nsize equ .\nname fcs "${n}"\n${b}\n emod\neom equ *\n`;
put(mod('memt',`start ldd #$8000\n os9 F$Mem\n bcs e1\n lda #$55\n sta $7ffe\n cmpa $7ffe\n bne e2\n ldd #0\n os9 F$Mem\n cmpd #$8000\n bne e2\n ldd #$F000\n os9 F$Mem\n bcc e2\n ldd #0\n os9 F$Mem\n cmpd #$8000\n bne e2\n ldd #$2000\n os9 F$Mem\n bcs e1\n leax m,pcr\n ldy #9\n lda #1\n os9 I$WritLn\n clrb\ne1 os9 F$Exit\ne2 ldb #99\n os9 F$Exit\nm fcc /ok/\n fcb 13`));is('memt','ok\n');
put(mod('chn',`start leax n,pcr\n leau p,pcr\n ldy #6\n lda #$11\n clrb\n os9 F$Chain\n os9 F$Exit\nn fcs /echo/\np fcc /chain/\n fcb 13`));is('chn','chain\n');is('chn ! dump','0000  63 68 61 69 6E 0D                                 chain.\n');
put(mod('forker',`start leax n,pcr\n leau p,pcr\n ldy #3\n lda #$11\n clrb\n os9 F$Fork\n bcs e\n clrb\ne os9 F$Exit\nn fcs /sleep/\np fcc /90/\n fcb 13`));is('forker','');has('procs',/0 128 .* sleep/);is('sleep 150','');has('procs',/^(?![^]*sleep)/);
put(mod('loop','start bra start'));out='';M.paste('loop\r');run(1e6);M.key(3);T.ok(prompt(),'無限ループを Ctrl+C で止める');has('loop &',/&3/);is('echo still','still\n');has('procs',/run .*loop/);is('kill 3','');cmd('echo');is('mfree',mf)}
// でたらめな出し入れを、ページ側の読み書きと比べる
{let sd=7;const R=n=>(sd=(sd*1103515245+12345)&0x7fffffff)%n,m=new Map();cmd('makdir /d1/w');cmd('chd /d1/w');const D=()=>new RBF(M.disks[1].data);for(let i=0;i<150;i++){const n='f'+R(12),k=R(5);if(k<2){const b=new Uint8Array(R(6000)).map(()=>R(256));D().write('w/'+n,b);m.set(n,b)}else if(k===2&&m.has(n)){if(cmd('del '+n))T.ok(0,'del '+n);m.delete(n)}else if(m.has(n)){const t='f'+R(12);if(!m.has(t)){if(cmd('copy '+n+' '+t))T.ok(0,'copy');m.set(t,m.get(n))}else if(t!==n){const o=cmd('merge '+n+' '+t+' >mm');if(o)T.ok(0,'merge '+o);const b=D().read('w/mm'),a=[...m.get(n),...m.get(t)];T.ok(b.length===a.length&&a.every((v,j)=>v===b[j]),'merge '+n+t);cmd('del mm')}}}for(const[n,b]of m){const g=D().read('w/'+n);T.ok(g&&g.length===b.length&&b.every((v,j)=>v===g[j]),'中身 '+n)}T.ok(D().list('w').length===m.size,'数');check(M.disks[1].data,'/d1');cmd('chd /d1');is('deldir w','',3e8);check(M.disks[1].data,'/d1 deldir');T.ok(D().list('').length===0,'空')}
T.end('OS-9');
