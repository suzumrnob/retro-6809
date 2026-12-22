// OS-9 のディスクの形 (RBF) を読み書きする。ページ側のファイル出し入れと、最初のディスク作りに使う
// LSN0=見出し、LSN1～=空きの表、そのあとが根のディレクトリ。FD は属性・日付・大きさと、かたまりの並び (LSN 3 + 数 2)
(function(G){
class RBF{
constructor(data){this.b=data}
static format(sectors,name,d=new Date()){const b=new Uint8Array(sectors*256),o=new RBF(b),bm=Math.ceil(sectors/8),bs=Math.ceil(bm/256),root=1+bs;
b[0]=sectors>>16;b[1]=sectors>>8;b[2]=sectors;b[3]=16;b[4]=bm>>8;b[5]=bm;b[7]=1;b[8]=root>>16;b[9]=root>>8;b[10]=root;b[13]=0xff;b[14]=Math.random()*256;b[15]=Math.random()*256;b[16]=3;b[18]=16;o.date(b.subarray(26,31),d);[...name.slice(0,31)].forEach((c,i,a)=>b[31+i]=c.charCodeAt(0)|(i===a.length-1?128:0));
b.fill(255,256,256+bs*256);for(let i=root+8;i<sectors;i++)o.setBit(i,0);
o.newFD(root,0xbf,d);o.put(root*256+9,4,64);o.put(root*256+16,3,root+1);o.put(root*256+19,2,7);o.entry((root+1)*256,'..',root);o.entry((root+1)*256+32,'.',root);return o}
date(a,d){a[0]=d.getFullYear()-1900;a[1]=d.getMonth()+1;a[2]=d.getDate();if(a.length>3){a[3]=d.getHours();a[4]=d.getMinutes()}}
get(a,n){let v=0;for(let i=0;i<n;i++)v=v*256+this.b[a+i];return v}
put(a,n,v){for(let i=n-1;i>=0;i--){this.b[a+i]=v&255;v=Math.floor(v/256)}}
get ok(){const b=this.b;if(b.length<1024)return false;const t=this.get(0,3),r=this.get(8,3);return t>3&&t*256<=b.length+65536&&r>0&&r*256<b.length&&(b[r*256]&0x80)!==0}
get total(){return this.get(0,3)}get clus(){return this.get(6,2)||1}get root(){return this.get(8,3)}
get label(){let s='';for(let i=31;i<63;i++){s+=String.fromCharCode(this.b[i]&127);if(this.b[i]&128)break}return s.replace(/[^ -~]/g,'')}
bit(n){return this.b[256+(n>>3)]>>(7-(n&7))&1}setBit(n,v){const m=128>>(n&7);if(v)this.b[256+(n>>3)]|=m;else this.b[256+(n>>3)]&=~m}
get free(){let n=0;const c=Math.floor(this.total/this.clus);for(let i=0;i<c;i++)if(!this.bit(i))n++;return n*this.clus}
newFD(s,at,d){const a=s*256;this.b.fill(0,a,a+256);this.b[a]=at;this.date(this.b.subarray(a+3,a+8),d);this.b[a+8]=1;this.date(this.b.subarray(a+13,a+16),d)}
entry(a,name,fd){this.b.fill(0,a,a+32);[...name].forEach((c,i,t)=>this.b[a+i]=c.charCodeAt(0)|(i===t.length-1?128:0));this.put(a+29,3,fd)}
segs(fd){const o=[];for(let i=0;i<48;i++){const a=fd*256+16+i*5,n=this.get(a+3,2);if(!n)break;o.push({at:this.get(a,3),n,a})}return o}
info(fd){const a=fd*256;return{fd,attr:this.b[a],size:this.get(a+9,4),date:[...this.b.subarray(a+3,a+8)],dir:!!(this.b[a]&128)}}
readFD(fd){const n=this.get(fd*256+9,4),o=new Uint8Array(Math.min(n,this.b.length));let p=0;for(const s of this.segs(fd)){const k=Math.min(s.n*256,o.length-p);if(k<=0)break;o.set(this.b.subarray(s.at*256,s.at*256+k),p);p+=k}return o}
dirFD(fd){const b=this.readFD(fd),o=[];for(let i=0;i+32<=b.length;i+=32)if(b[i]){let s='';for(let k=0;k<29;k++){s+=String.fromCharCode(b[i+k]&127);if(b[i+k]&128)break}o.push({name:s,fd:b[i+29]<<16|b[i+30]<<8|b[i+31],i})}return o}
find(path,from){let fd=from||this.root,par=null,e=null;for(let p of path.split('/').filter(Boolean)){if(/^\.+$/.test(p)){for(let i=1;i<p.length;i++){const u=this.dirFD(fd).find(x=>x.name==='..');if(u)fd=u.fd}par=null;e=null;continue}if(!(this.b[fd*256]&128))return null;e=this.dirFD(fd).find(x=>x.name.toLowerCase()===p.toLowerCase());par=fd;if(!e)return null;fd=e.fd}return{fd,par,e}}
list(path=''){const f=this.find(path);if(!f||!(this.b[f.fd*256]&128))return null;return this.dirFD(f.fd).filter(x=>x.name!=='.'&&x.name!=='..').map(x=>({name:x.name,...this.info(x.fd)}))}
read(path,from){const f=this.find(path,from);return f&&!(this.b[f.fd*256]&128)?this.readFD(f.fd):null}
alloc(h){const c=this.total;if(h>0&&h<c&&!this.bit(h)){this.setBit(h,1);return h}for(let i=0;i<c;i++)if(!this.bit(i)){this.setBit(i,1);return i}throw'ディスクがいっぱいです'}
trunc(fd){for(const s of this.segs(fd)){for(let i=0;i<s.n;i++)this.setBit(s.at+i,0);this.b.fill(0,s.a,s.a+5)}this.put(fd*256+9,4,0)}
writeFD(fd,data){const need=Math.ceil(data.length/256);if(this.free<need)throw'ディスクがいっぱいです';let sg=null,h=fd+1,k=0;for(let i=0;i<need;i++){const s=this.alloc(h);if(sg&&s===sg.at+sg.n)sg.n++;else{if(k===48)throw'ファイルが細切れになりすぎました';sg={at:s,n:1,a:fd*256+16+5*k++}}this.put(sg.a,3,sg.at);this.put(sg.a+3,2,sg.n);h=s+1;this.b.fill(0,s*256,s*256+256);this.b.set(data.subarray(i*256,i*256+256),s*256)}this.put(fd*256+9,4,data.length)}
add(dir,name,fd){const b=this.readFD(dir);let i=0;while(i<b.length&&b[i])i+=32;const put=()=>{let p=i;for(const s of this.segs(dir)){if(p<s.n*256){this.entry(s.at*256+p,name,fd);return true}p-=s.n*256}return false};if(!put()){const s=this.alloc(dir+1),g=this.segs(dir),l=g[g.length-1];this.b.fill(0,s*256,s*256+256);if(l&&l.at+l.n===s)this.put(l.a+3,2,l.n+1);else{const a=dir*256+16+5*g.length;this.put(a,3,s);this.put(a+3,2,1)}put()}if(i+32>b.length)this.put(dir*256+9,4,i+32)}
static okName(n){return/^[A-Za-z0-9._$]{1,28}$/.test(n)&&/[A-Za-z]/.test(n)}
write(path,data,attr=0x0b,from){if(this.clus!==1)throw'このディスクの形には書けません';const q=path.split('/').filter(Boolean),name=q.pop(),f=this.find(path,from);if(f){if(this.b[f.fd*256]&128)throw'同じ名前のディレクトリがあります';const old=this.get(f.fd*256+9,4);if(this.free+Math.ceil(old/256)<Math.ceil(data.length/256))throw'ディスクがいっぱいです';this.trunc(f.fd);this.b[f.fd*256]=attr;this.date(this.b.subarray(f.fd*256+3,f.fd*256+8),new Date());this.writeFD(f.fd,data);return}
if(!RBF.okName(name))throw'使えない名前です: '+name;const d=this.find(q.join('/'),from);if(!d)throw'ディレクトリがありません: '+q.join('/');if(this.free<Math.ceil(data.length/256)+2)throw'ディスクがいっぱいです';const fd=this.alloc(d.fd+8);this.newFD(fd,attr,new Date());this.writeFD(fd,data);this.add(d.fd,name,fd)}
mkdir(path){if(this.find(path))return;const q=path.split('/').filter(Boolean),name=q.pop(),d=this.find(q.join('/'));const fd=this.alloc(d.fd+8);this.newFD(fd,0xbf,new Date());const t=new RBF(new Uint8Array(64));t.entry(0,'..',d.fd);t.entry(32,'.',fd);this.writeFD(fd,t.b);this.add(d.fd,name,fd)}
del(path){const f=this.find(path);if(!f||!f.e)return;if(this.b[f.fd*256]&128){if(this.list(path).length)throw'空でないディレクトリは消せません'}this.trunc(f.fd);this.setBit(f.fd,0);let p=f.e.i;for(const s of this.segs(f.par)){if(p<s.n*256){this.b[s.at*256+p]=0;break}p-=s.n*256}}
// 起動用: OS9Boot は 1 つのかたまりに置き、LSN0 から指す
boot(data){this.write('OS9Boot',data);const s=this.segs(this.find('OS9Boot').fd);if(s.length!==1)throw'OS9Boot が続いた場所に置けません';this.put(21,3,s[0].at);this.put(24,2,data.length)}
}
G.RBF=RBF})(typeof window!=='undefined'?window:globalThis);
