# Reads just enough of the TFLite file format to list its operations and weights.

import struct, numpy as np, collections, sys
OPS={0:'ADD',1:'AVGPOOL',2:'CONCAT',3:'CONV',4:'DWCONV',5:'DEPTH2SPACE',6:'DEQUANT',9:'FC',14:'LOGISTIC',17:'MAXPOOL',18:'MUL',19:'RELU',21:'RELU6',22:'RESHAPE',23:'RESIZE_BILINEAR',25:'SOFTMAX',34:'PAD',39:'TRANSPOSE',40:'MEAN',45:'STRIDED_SLICE',54:'PRELU',67:'TCONV',114:'QUANTIZE',117:'HARDSWISH'}
class FB:
    def __init__(s,b): s.b=b
    def u32(s,o): return struct.unpack_from('<I',s.b,o)[0]
    def i32(s,o): return struct.unpack_from('<i',s.b,o)[0]
    def f(s,t,i):
        v=t-s.i32(t); n=struct.unpack_from('<H',s.b,v)[0]; k=4+2*i
        if k>=n: return 0
        o=struct.unpack_from('<H',s.b,v+k)[0]; return t+o if o else 0
    def num(s,t,i,fmt,d=0): o=s.f(t,i); return struct.unpack_from('<'+fmt,s.b,o)[0] if o else d
    def tab(s,t,i): o=s.f(t,i); return o+s.u32(o) if o else 0
    def vec(s,t,i):
        o=s.f(t,i)
        if not o: return (0,0)
        p=o+s.u32(o); return (p+4,s.u32(p))
    def ints(s,t,i): p,n=s.vec(t,i); return list(struct.unpack_from('<%di'%n,s.b,p)) if n else []
    def tabs(s,t,i): p,n=s.vec(t,i); return [p+4*k+s.u32(p+4*k) for k in range(n)]
def load(path):
    F=FB(open(path,'rb').read()); m=F.u32(0); codes=[max(F.num(c,0,'b'),F.num(c,3,'i')) for c in F.tabs(m,1)]
    bufs=F.tabs(m,4); g=F.tabs(m,2)[0]; T=[]
    for t in F.tabs(g,0):
        p,n=F.vec(bufs[F.num(t,2,'I')],0); ty=F.num(t,1,'b'); nm=F.vec(t,3); T.append(dict(shape=F.ints(t,0),type=ty,data=F.b[p:p+n] if n else None,name=F.b[nm[0]:nm[0]+nm[1]].decode()))
    O=[]
    for o in F.tabs(g,3):
        op=OPS.get(codes[F.num(o,0,'I')],codes[F.num(o,0,'I')]); q=F.tab(o,4); d=dict(op=op,i=F.ints(o,1),o=F.ints(o,2))
        if q and op=='CONV': d.update(pad=F.num(q,0,'b'),sw=F.num(q,1,'i'),sh=F.num(q,2,'i'),act=F.num(q,3,'b'),dw=F.num(q,4,'i',1))
        if q and op=='DWCONV': d.update(pad=F.num(q,0,'b'),sw=F.num(q,1,'i'),sh=F.num(q,2,'i'),mul=F.num(q,3,'i'),act=F.num(q,4,'b'),dw=F.num(q,5,'i',1))
        if q and op in('MAXPOOL','AVGPOOL'): d.update(pad=F.num(q,0,'b'),sw=F.num(q,1,'i'),sh=F.num(q,2,'i'),fw=F.num(q,3,'i'),fh=F.num(q,4,'i'),act=F.num(q,5,'b'))
        if q and op in('ADD','MUL'): d.update(act=F.num(q,0,'b'))
        if q and op=='CONCAT': d.update(axis=F.num(q,0,'i'),act=F.num(q,1,'b'))
        O.append(d)
    return T,O,F.ints(g,1),F.ints(g,2)
if __name__=='__main__':
    for f in sys.argv[1:]:
        T,O,I,U=load(f); print(f,'in',[(T[i]['name'],T[i]['shape'],T[i]['type']) for i in I],'out',[(T[i]['name'],T[i]['shape']) for i in U]); print(collections.Counter(o['op'] for o in O)); print(collections.Counter((T[i]['type']) for o in O for i in o['i'] if i>=0 and T[i]['data'])); mac=0
        for o in O:
            if o['op'] in('CONV','DWCONV'): w=T[o['i'][1]]['shape']; s=T[o['o'][0]]['shape']; mac+=s[1]*s[2]*(np.prod(w[:]) if o['op']=='CONV' else w[1]*w[2]*w[3])
        print('MMAC',mac/1e6); print([ (o['op'],T[o['o'][0]]['shape'],{k:v for k,v in o.items() if k not in('op','i','o')}) for o in O if o['op']!='DEQUANT'][:14]); print([(o['op'],T[o['o'][0]]['shape']) for o in O if o['op']!='DEQUANT'][-12:])
