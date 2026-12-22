// 最初のディスクを作る・システムのファイルを新しくする
const OSDISK=(()=>{const un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),tx=s=>new TextEncoder().encode(s.replace(/\r?\n/g,'\r'));
const install=(r,all)=>{for(const d of['CMDS','SYS','DEFS','ASM','C','B09','M2'])r.mkdir(d);r.boot(un(OS9DISK.boot));for(const f in OS9DISK.cmds)r.write(f,un(OS9DISK.cmds[f]),0x3f&~0x02|0x02);for(const f in OS9DISK.text)if(all||!r.find(f)||/^(SYS|DEFS|M2)\//.test(f))r.write(f,tx(OS9DISK.text[f]))};
const ver=(()=>{let h=5381;for(const c of JSON.stringify(OS9DISK))h=(h*33^c.charCodeAt(0))>>>0;return h})();
return{ver,H0:16384,FD:2560,install,tx,un,system(){const r=RBF.format(this.H0,'RETRO-6809');install(r,true);return r.b},blank(n=2560,name='BLANK DISK'){return RBF.format(n,name).b}}})();
