# Trace the supplied logo into smooth curves: sub-pixel edge, true corners, one cubic per side (two where it needs it).
import numpy as np, sys
from PIL import Image
from scipy import ndimage
sys.path.insert(0,".claude/logo"); from render import mask
a=np.asarray(Image.open(".claude/logo/source.png").convert("RGBA")).astype(float); A=a[...,3]/255
print(a.shape); lab,n=ndimage.label(A>.12); big=1+np.argmax(ndimage.sum(A,lab,range(1,n+1))); A=np.where(ndimage.binary_dilation(lab==big,iterations=2),A,0); A/=A.max()
try:
    from skimage import measure
    C=max(measure.find_contours(np.pad(A,2),.5),key=len)-2
except ImportError:
    import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
    cs=plt.contour(A,[.5]); C=max([p for q in cs.allsegs for p in q],key=len)[:,::-1]
P=C[:-1,::-1]  # x,y
N=len(P); print(N,P.min(0),P.max(0))
guess=np.array([[226,229],[341,314],[161,439],[655,439],[862,229],[517,245]])/4-.5
idx=[]
for g in guess:
    d=np.hypot(*(P-g).T); near=np.where(d<5)[0]
    def ang(i,k=5): u=P[(i+k)%N]-P[i]; v=P[(i-k)%N]-P[i]; return np.arccos(np.clip(u@v/np.linalg.norm(u)/np.linalg.norm(v),-1,1))
    idx.append(min(near,key=ang))
idx=sorted(idx); print([tuple(P[i].round(1)) for i in idx])
def bez(p,t): t=t[:,None]; return (1-t)**3*p[0]+3*(1-t)**2*t*p[1]+3*(1-t)*t*t*p[2]+t**3*p[3]
def fit(Q,t0=None,t1=None):
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(Q,axis=0).T))]; t=d/d[-1]
    for _ in range(60):
        B1=3*(1-t)**2*t; B2=3*(1-t)*t*t; R=Q-np.outer((1-t)**3,Q[0])-np.outer(t**3,Q[-1])
        X=np.linalg.lstsq(np.c_[B1,B2],R,rcond=None)[0]; p=np.array([Q[0],X[0],X[1],Q[-1]])
        D=3*((1-t)**2)[:,None]*(p[1]-p[0])+6*((1-t)*t)[:,None]*(p[2]-p[1])+3*(t**2)[:,None]*(p[3]-p[2])
        t=np.clip(t-((bez(p,t)-Q)*D).sum(1)/np.maximum((D*D).sum(1),1e-9),0,1)
    return p,np.hypot(*(bez(p,t)-Q).T).max()
# sharpen corners: pixel edges round them off, so extend each side to where neighbours meet
segs=[]
for k,i in enumerate(idx):
    j=idx[(k+1)%6]; r=np.arange(i,j+1 if j>i else j+N+1)%N; segs.append(P[r])
def line_end(Q,end):  # tangent line near an end, skipping the 3 rounded points
    q=Q[3:11] if end==0 else Q[-11:-3]; c=q.mean(0); u=np.linalg.svd(q-c)[2][0]; return c,u
cor=[]
for k in range(6):
    c1,u1=line_end(segs[k-1],1); c2,u2=line_end(segs[k],0); s=np.linalg.solve(np.c_[u1,-u2],c2-c1); X=c1+u1*s[0]
    if np.hypot(*(X-segs[k][0]))>3.5: X=segs[k][0]+(X-segs[k][0])*3.5/np.hypot(*(X-segs[k][0]))
    cor.append(X)
curves=[]
for k in range(6):
    Q=np.vstack([cor[k],segs[k][3:-3],cor[(k+1)%6]]); p,e=fit(Q)
    if e>.3:
        best=None
        for m in range(8,len(Q)-8,2):
            # smooth join: same tangent both sides
            p1,e1=fit(Q[:m+1]); p2,e2=fit(Q[m:]); 
            if best is None or max(e1,e2)<best[0]: best=(max(e1,e2),p1,p2)
        e,p1,p2=best; T=(p1[3]-p1[2])/np.linalg.norm(p1[3]-p1[2])+(p2[1]-p2[0])/np.linalg.norm(p2[1]-p2[0]); T/=np.linalg.norm(T)
        p1[2]=p1[3]-T*np.linalg.norm(p1[3]-p1[2]); p2[1]=p2[0]+T*np.linalg.norm(p2[1]-p2[0]); curves+=[p1,p2]
    else: curves.append(p)
    print(k,len(Q),round(e,3))
allp=np.vstack(curves); x0,y0=P.min(0)-.6; w=P.max(0)[0]-x0+.6; S=268/w
f=lambda q:"%.2f %.2f"%((q[0]-x0)*S+1.2,(q[1]-y0)*S+1.2)
d="M"+f(curves[0][0])+"".join("C"+" ".join(f(q) for q in p[1:]) for p in curves)+"Z"
H=(P.max(0)[1]-y0+.6)*S+2.4; print("size 270.4 x %.1f"%H); print(d); open(".claude/logo/path.txt","w").write(d+"\n%.1f"%H)
M=mask(d,8,(271,int(H)+1)); M.save(".claude/logo/m.png")
src=Image.open(".claude/logo/source.png").convert("RGBA").getchannel("A"); bx=[x0-1.2/S,y0-1.2/S]; big=src.transform((1084,M.height//2),Image.AFFINE,(1/(4*S),0,bx[0]+.0+.5,0,1/(4*S),bx[1]+.5),Image.BICUBIC)
W=Image.new("RGB",(1104,M.height//2*3+40),(4,18,34)); m=M.resize((1084,M.height//2),Image.LANCZOS)
W.paste((255,255,255),(10,10),big); W.paste((255,255,255),(10,20+M.height//2),m)
o=Image.merge("RGB",(big,m,m)); W.paste(o,(10,30+M.height//2*2)); W.save("C:/Users/tejas/AppData/Local/Temp/claude/s/452028564125/scratchpad/t.png")
