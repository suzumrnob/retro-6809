# MC6809 (PyPI) を基準に、でたらめな命令の結果を書き出す
# pip install MC6809 のあと: python3 tools/cpuref.py 乱数の種 件数 > 結果.json
import random,json,sys
from MC6809.components.cpu6809 import CPU
from MC6809.components.memory import Memory
from MC6809.core.configs import BaseConfig
class Cfg(BaseConfig):
    RAM_START=0;RAM_END=0x7FFF;ROM_START=0x8000;ROM_END=0xFFFF
    def __init__(s,d):
        super().__init__(d);s.default_rom=None
M=[0]*65536;log=[]
def rb(a):return M[a&0xffff]
def wb(a,v):M[a&0xffff]=v&255;log.append((a&0xffff,v&255))
seen={}
def rr(a):
    a&=0xffff;seen.setdefault(a,M[a]);return M[a]
Memory.read_byte=lambda s,a:rr(a);Memory.read_word=lambda s,a:rr(a)<<8|rr(a+1);Memory.write_byte=lambda s,a,v:wb(a,v);Memory.write_word=lambda s,a,v:(wb(a,v>>8),wb(a+1,v))
cfg=Cfg({'verbosity':None,'trace':None});mem=Memory(cfg);cpu=CPU(mem,cfg)
random.seed(int(sys.argv[1]));ops=[]
for o in range(256):
    if o in(0x10,0x11,0x13,0x3c,0x01,0x02,0x05,0x0b,0x14,0x15,0x18,0x1b,0x38,0x3e,0x87,0x8f,0xc7,0xcd,0xcf):continue
    if o>>4 in(4,5) and o&15 in(1,2,5,0xb,0xe):continue
    if o>>4 in(6,7) and o&15 in(1,2,5,0xb):continue
    ops.append([o])
for o in list(range(0x21,0x30))+[0x3f,0x83,0x93,0xa3,0xb3,0x8c,0x9c,0xac,0xbc,0x8e,0x9e,0xae,0xbe,0x9f,0xaf,0xbf,0xce,0xde,0xee,0xfe,0xdf,0xef,0xff]:ops.append([0x10,o])
for o in[0x3f,0x83,0x93,0xa3,0xb3,0x8c,0x9c,0xac,0xbc]:ops.append([0x11,o])
out=[];errs=0
IDX=[p for p in range(256) if p<128 or p&15 not in(7,10,14) and not(p&15 in(0,2) and p&16) and not(p&15==15 and p!=0x9f)]
for n in range(int(sys.argv[2])):
    o=random.choice(ops);b=o+[random.randrange(256) for _ in range(4)];l=o[-1]
    if (l>>4 in(6,0xa,0xe) or 0x30<=l<0x34 and len(o)==1):b[len(o)]=random.choice(IDX)
    if o in([0x1e],[0x1f]):
        s=random.choice([[0,1,2,3,4,5],[8,9,10,11]]);b[1]=random.choice(s)<<4|random.choice(s)
    log.clear();init={};pc=random.randrange(0x1000,0xf000)
    for i in range(65536) if n==0 else ():M[i]=random.randrange(256)
    for i,v in enumerate(b):M[pc+i]=v
    r=dict(a=random.randrange(256),b=random.randrange(256),dp=random.randrange(256),cc=random.randrange(256),x=random.randrange(65536),y=random.randrange(65536),u=random.randrange(65536),s=random.randrange(65536),pc=pc)
    if random.random()<.3:
        r[random.choice('ab')]=random.choice([0,1,127,128,255])
    seen.clear()
    cpu.accu_a.set(r['a']);cpu.accu_b.set(r['b']);cpu.direct_page.set(r['dp']);cpu.set_cc(r['cc']);cpu.index_x.set(r['x']);cpu.index_y.set(r['y']);cpu.user_stack_pointer.set(r['u']);cpu.system_stack_pointer.set(r['s']);cpu.program_counter.set(pc)
    c0=cpu.cycles
    try:cpu.get_and_call_next_op()
    except Exception as e:
        errs+=1
        if errs<5:print(o,e,file=sys.stderr)
        continue
    f=dict(a=cpu.accu_a.value,b=cpu.accu_b.value,dp=cpu.direct_page.value,cc=cpu.get_cc_value(),x=cpu.index_x.value,y=cpu.index_y.value,u=cpu.user_stack_pointer.value,s=cpu.system_stack_pointer.value,pc=cpu.program_counter.value)
    w={}
    for a,v in log:w[a]=v
    out.append([o,r,f,list(seen.items()),list(w.items()),cpu.cycles-c0])
print(json.dumps(out));print(len(out),errs,file=sys.stderr)
