import re,sys
from PIL import Image, ImageDraw, ImageChops
def mask(d,K=8,box=(271,157)):
    m0=Image.new("1",(box[0]*K,box[1]*K))
    for sub in re.findall(r"M[^M]+",d):
        t=re.findall(r"[MCLZ]|-?[\d.]+",sub); pts=[]; i=0; c=cur=None
        while i<len(t):
            if t[i] in"MCLZ": c=t[i]; i+=1; continue
            if c in"ML": cur=(float(t[i]),float(t[i+1])); pts.append(cur); i+=2
            else:
                a=[float(x) for x in t[i:i+6]]; i+=6; p0=cur
                for k in range(1,33):
                    u=k/32; v=1-u; pts.append(tuple(v**3*p0[n]+3*v*v*u*a[n]+3*v*u*u*a[2+n]+u**3*a[4+n] for n in(0,1)))
                cur=(a[4],a[5])
        m=Image.new("1",m0.size); ImageDraw.Draw(m).polygon([(x*K,y*K) for x,y in pts],fill=1); m0=ImageChops.logical_xor(m0,m)
    return m0.convert("L")
def sheet(paths,out):
    W=Image.new("RGB",(440*len(paths),560),(4,18,34)); W.paste((238,246,255),(0,400,W.width,560))
    for k,d in enumerate(paths):
        A=mask(d); x=20+440*k; n=A.resize((400,232),Image.LANCZOS); W.paste((255,255,255),(x,20),n)
        for w in(120,64,32,20):
            n=A.resize((w,round(w*.578)),Image.LANCZOS); W.paste((255,255,255),(x,290),n); W.paste((4,18,34),(x,440),n); x+=w+30
    W.save(out)
