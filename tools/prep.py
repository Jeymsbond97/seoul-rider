"""Clip the open map data to the commute corridor and write corridor.json. Units: metres, +x east, +z south, origin = O."""
import json,math,numpy as np,base64
from shapely.geometry import LineString,Polygon,Point,MultiPolygon,box
from shapely.ops import unary_union
from shapely.strtree import STRtree
from shapely import affinity
import sys
D=(sys.argv[1] if len(sys.argv)>1 else 'seoul-3d-atlas/dist/data').rstrip('/')+'/'
d=json.load(open(D+'seoul.json')); B=np.fromfile(D+'buildings.bin','<f4').reshape(-1,6).astype(float)
O=np.array([-5.6,6.1]); m=lambda p:[(round((a-O[0])*1000,1),round((b-O[1])*1000,1)) for a,b in p]
ST={k:tuple(m([((a-126.97)*88.24508,(37.56-b)*111.32)])[0]) for k,(a,b) in dict(sillim=(126.9297,37.4842),sindaebang=(126.9131,37.4875),guro=(126.9015,37.4852),daerim=(126.8949,37.4925),sindorim=(126.8911,37.5088),dorimcheon=(126.8826,37.5144),yangpyeong=(126.8862,37.5256)).items()}
W=[]
for w in d['water']:
    p=Polygon(m(w[0]),[m(r) for r in w[1:] if len(r)>3]).buffer(0)
    if p.intersects(box(-3000,-3200,2700,3400)): W.append(p)
W=unary_union(W)
def dens(l,s):
    l=LineString(l); n=max(2,int(l.length/s)); return np.array([l.interpolate(i/n,True).coords[0] for i in range(n+1)])
def smooth(p,k):
    for _ in range(k): q=p.copy(); q[1:-1]=(p[:-2]+2*p[1:-1]+p[2:])/4; p=q
    return p
def centre(way,reach):
    p=smooth(dens(m(way),20),6)
    for _ in range(3):
        t=np.gradient(p,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]; n=np.c_[-t[:,1],t[:,0]]; w=np.full(len(p),np.nan); q=p.copy()
        for i in range(len(p)):
            c=LineString([p[i]-n[i]*reach,p[i]+n[i]*reach]).intersection(W)
            gs=[g for g in getattr(c,'geoms',[c]) if g.length>2]
            if gs:
                g=min(gs,key=lambda g:g.distance(Point(p[i]))); q[i]=np.mean(np.array(g.coords),axis=0); w[i]=g.length
        p=smooth(dens(q,20),8)
    return p,w
dor,wd=centre([(-3.3,9.12),(-3.4,9.02),(-3.55,8.87),(-3.75,8.62),(-3.87,8.48),(-4.0,8.33),(-4.1,8.22),(-4.2,8.02),(-4.27,7.94),(-4.4,7.87),(-4.55,7.82),(-4.7,7.85),(-4.85,7.97),(-5.0,8.08),(-5.15,8.17),(-5.4,8.27),(-5.65,8.34),(-5.85,8.35),(-6.03,8.32),(-6.2,8.22),(-6.35,8.1),(-6.45,7.95),(-6.5,7.8),(-6.6,7.5),(-6.73,7.0),(-6.75,6.8),(-6.8,6.5),(-6.77,6.3),(-6.74,6.05),(-6.77,5.85),(-6.85,5.65),(-6.95,5.5),(-7.08,5.32),(-7.25,5.22),(-7.5,5.08),(-7.75,4.95),(-7.95,4.86)],45)
any_,wa=centre([(-8.25,5.4),(-8.1,5.15),(-8.02,5.0),(-7.97,4.85),(-7.95,4.5),(-7.95,4.2),(-7.95,3.95),(-7.93,3.8),(-7.8,3.68),(-7.6,3.55),(-7.3,3.35)],90)
print('dorim len',LineString(dor).length,'width',np.nanpercentile(wd,[10,50,90])); print('anyang width',np.nanpercentile(wa,[10,50,90]))
DL,AL=LineString(dor),LineString(any_)
R=[(c,b,LineString(m(p))) for c,b,p in d['roads'] if len(p)>1]
R=[r for r in R if r[2].length>1 and min(r[2].distance(DL),r[2].distance(AL),r[2].distance(Point(ST['yangpyeong'])),r[2].distance(Point(ST['sillim'])))<700]
R=[r for r in R if r[0]!='rail' or True]
HW=dict(motorway=8,trunk=7,primary=6.5,secondary=5.5,tertiary=4.5,rail=2.2)
h=np.array(d['terrain']['heights']).reshape(241,281)
from scipy.ndimage import gaussian_filter
h=gaussian_filter(h,1.2)
def right(p): t=np.gradient(p,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]; return np.c_[-t[:,1],t[:,0]]
def off(p,o): return p+right(p)*np.asarray(o)[:,None]
def cum(p): return np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
dor=smooth(dens(dor,12),10); any_=smooth(dens(any_,14),14); DL,AL=LineString(dor),LineString(any_)
# --- the commute ---
road=next(r[2] for r in R if False) if False else None
prim=unary_union([r[2] for r in R if r[0]=='primary' and r[2].distance(Point(ST['sillim']))<900])
x=[g for g in getattr(DL.intersection(prim),'geoms',[DL.intersection(prim)]) if g.geom_type=='Point' and abs(g.y-2370)<60 and abs(g.x-1740)<90]
print('crossings near Sillim',[(round(g.x),round(g.y)) for g in x]); X=max(x,key=lambda g:-g.y); s0=DL.project(X)
S=cum(dor); i0=np.searchsorted(S,s0)
sill=np.array(ST['sillim'])
lip=off(dor,np.full(len(dor),24.)); low=off(dor,np.full(len(dor),13.5))
mix=np.clip((S-s0-15)/75,0,1); ramp=lip*(1-mix)[:,None]+low*mix[:,None]
sel=(S>s0+12)
end=DL.project(AL.intersection(DL.buffer(1)).centroid) if AL.distance(DL)<1 else S[-1]
sel&=(S<min(end,S[-1])-16)
SA=cum(any_); sJ=AL.project(Point(dor[-1])); lowA=off(any_,np.full(len(any_),47.)); lipA=off(any_,np.full(len(any_),84.))
br=[r for r in R if r[0]=='secondary' and r[2].distance(Point(-2050,-2020))<20]; sE=AL.project(Point(-2360,-2085))
mixA=np.clip((SA-(sE-150))/120,0,1); rampA=lowA*(1-mixA)[:,None]+lipA*mixA[:,None]
selA=(SA>sJ+40)&(SA<sE-28)
e0=lipA[np.searchsorted(SA,sE-28)]; print('exit',e0)
last=np.array([[-2236,-2059],[-2180,-2047],[-1846+0,-1977],[-1836,-2040],[-1797,-2240]],float)
head=np.array([sill+[-6,8]+0*sill,[1960,2343],[1850,2362]],float)
head=np.vstack([head,ramp[np.argmax(sel)]+[4,14]])
raw=np.vstack([head,ramp[sel],rampA[selA],last])
path=smooth(dens(raw,6),5); PL=LineString(path); PS=cum(path); print('path km',PS[-1]/1000)
def lev(x,z):
    kx=x/1000+O[0]; kz=z/1000+O[1]; u=(kx+20.738)/41.476*280; v=(kz+17.811)/35.622*240; i,j=int(u),int(v); f,g=u-i,v-j
    return (h[j,i]*(1-f)+h[j,i+1]*f)*(1-g)+(h[j+1,i]*(1-f)+h[j+1,i+1]*f)*g
# depth of the path below the street: 0 on streets, 5 beside the stream
dp=[]
for p in path:
    q=Point(p); sd=DL.project(q); a=AL.distance(q); dd=DL.distance(q); sa=AL.project(q)
    if a<95 and p[1]<-1000: dp.append(5*(1-np.clip((sa-(sE-140))/105,0,1)) if p[1]>-2050 or a<70 else 0)
    else: dp.append(5*np.clip((sd-s0-22)/70,0,1) if dd<30 or a<130 and p[1]<-1000 else 0)
dp=np.array(dp); dp[PS<60]=0
i=np.where(dp>0)[0]; dp[i[-1]+1:]=0; dp=np.convolve(np.pad(dp,4,'edge'),np.ones(9)/9,'valid')
# --- buildings ---
ch=unary_union([DL.buffer(23),AL.buffer(88)]); near=PL.buffer(330)
rb=[r[2].buffer(HW[r[0]]+2.5) for r in R if r[2].distance(PL)<420]; block=rb+[PL.buffer(6)]
T=STRtree(block)
def rect(x,z,w,l,a): c,s=math.cos(a),math.sin(a); return Polygon([(x+u*c-v*s,z+u*s+v*c) for u,v in((-w/2,-l/2),(w/2,-l/2),(w/2,l/2),(-w/2,l/2))])
def clear(p): return not p.intersects(ch) and not any(block[k].intersects(p) for k in T.query(p))
out=[];polys=[]; drop=0
for b in B[(B[:,0]>-8.6)&(B[:,0]<-2.6)&(B[:,1]>2.8)&(B[:,1]<9.9)]:
    x,z=(b[0]-O[0])*1000,(b[1]-O[1])*1000; far=PL.distance(Point(x,z))
    if far>(900 if b[5]>30 else 480): continue
    p=rect(x,z,b[2]*1000,b[3]*1000,b[4])
    if far<420 and not clear(p):
        p=rect(x,z,b[2]*700,b[3]*700,b[4]); b=b.copy(); b[2:4]*=.7
        if not clear(p): drop+=1; continue
    out.append([x,z,b[2]*1000,b[3]*1000,b[4],b[5],3 if b[5]>28 and max(b[2:4])>.03 else 0,1]); polys.append(p)
real=len(out); print('real kept',real,'dropped',drop)
RT=STRtree(polys); rng=np.random.default_rng(7); lines=[r[2] for r in R if r[0]!='rail']; LT=STRtree(lines); made=[]
minx,minz,maxx,maxz=near.bounds; K=130
for bx in np.arange(minx,maxx,K):
  for bz in np.arange(minz,maxz,K):
    c=Point(bx+K/2,bz+K/2)
    if near.distance(c)>90: continue
    l=lines[LT.nearest(c)]; s=l.project(c); a,b_=l.interpolate(max(0,s-5)),l.interpolate(min(l.length,s+5)); an=math.atan2(b_.y-a.y,b_.x-a.x)
    nw=bx<-1000 and bz<200; k=rng.choice(['villa','apt','work','park'],p=[.35,.2,.4,.05] if nw else [.78,.14,.03,.05])
    if k=='park': continue
    W_,L_,gx,gz=dict(villa=(12.5,11,15.2,14.2),apt=(56,12.5,72,44),work=(19,16,22,21))[k]; ca,sa=math.cos(an),math.sin(an)
    for i in range(-7,8):
      for j in range(-7,8):
        u=i*gx+(5 if k!='apt' else 0)*math.floor(i/2)*.6; v=j*gz+4.2*math.floor(j/2)*.9
        x=c.x+u*ca-v*sa; z=c.y+u*sa+v*ca
        if not(bx<=x<bx+K and bz<=z<bz+K): continue
        q=Point(x,z); dr=PL.distance(q)
        if dr>330 or AL.distance(q)<170 and q.y>-2060: continue
        w,l_=W_*rng.uniform(.82,1),L_*rng.uniform(.82,1); p=rect(x,z,w,l_,an)
        if not clear(p) or any(polys[n].distance(p)<1.5 for n in RT.query(p.buffer(1.5))): continue
        big=lines[LT.nearest(q)].distance(q)<24
        if k=='villa': H,st=(rng.integers(5,11)*3.2,2) if big and rng.random()<.55 else (rng.integers(2,6)*3,0 if rng.random()<.62 else 1)
        elif k=='apt': H,st=rng.integers(12,25)*2.8,3
        else: H,st=(rng.integers(5,13)*3.6,2) if big or rng.random()<.25 else (rng.integers(1,4)*3.6,4)
        made.append([x,z,w,l_,an,float(H),st,0])
print('generated',len(made)); al=out+made
# the office: twelve floors, position approximate
ox,oz,oa=-1858,-2215,math.atan2(-296,107); of=rect(ox,oz,62,44,oa); al=[b for b in al if not of.buffer(3).intersects(rect(*b[:5]))]
al.append([ox,oz,62,44,oa,46,5,0])
def b64(a,t): return base64.b64encode(np.asarray(a).round().astype(t).tobytes()).decode()
A=np.array(al); q=np.c_[A[:,0]*5,A[:,1]*5,A[:,2]*10,A[:,3]*10,((A[:,4]+math.pi)%(2*math.pi)-math.pi)*1000,A[:,5]*10,A[:,6],A[:,7]]
rl=[]
for c,b,l in R:
    if l.distance(PL)<520:
        l=l.simplify(.4); rl.append([c,b,[int(round(v)) for p in l.coords for v in p]])
g=np.array([[lev(x,z) for x in range(-3200,3201,100)] for z in range(-3300,3301,100)])
W2=W.intersection(unary_union([DL.buffer(300),AL.buffer(300)])).simplify(.8)
sm=[]
for p in getattr(W2,'geoms',[W2]):
    if p.area>150: sm.append([[int(round(v)) for c in p.exterior.coords[:-1] for v in c]])
js=dict(attribution='© OpenStreetMap contributors, via OpenFreeMap and synabreu/seoul-3d-atlas (ODbL 1.0). Elevation: Mapzen / AWS Terrain Tiles.',ground=dict(x0=-3200,z0=-3300,step=100,nx=65,nz=67,h=[round(float(v),1) for v in g.flat]),dorim=[round(float(v),1) for p in dor for v in p],anyang=[round(float(v),1) for p in any_ for v in p],path=[round(float(v),2) for p,q_ in zip(path,dp) for v in(p[0],p[1],q_)],roads=rl,water=sm,stations={k:[round(float(c)) for c in v] for k,v in ST.items()},office=[ox,oz],realCount=real,stride=8,buildings=b64(q,'<i2'))
import os; os.makedirs('site/data',exist_ok=True); os.makedirs('shots',exist_ok=True); json.dump(js,open('site/data/corridor.json','w'),separators=(',',':'),ensure_ascii=False)
print('bytes',os.path.getsize('site/data/corridor.json'),'total buildings',len(al))
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
fig,ax=plt.subplots(figsize=(17,17)); 
from matplotlib.collections import PolyCollection
ax.add_collection(PolyCollection([np.array(rect(*b[:5]).exterior.coords) for b in al],facecolors=['#d55' if b[7] else '#bbb' for b in al]))
for r in rl: p=np.array(r[2]).reshape(-1,2); ax.plot(p[:,0],p[:,1],'k' if r[0]=='rail' else '#383',lw=1)
for w in sm: p=np.array(w[0]).reshape(-1,2); ax.fill(p[:,0],p[:,1],'#48f')
sc=ax.scatter(path[:,0],path[:,1],c=dp,s=5,cmap='plasma'); ax.set_aspect('equal'); ax.invert_yaxis(); plt.tight_layout(); plt.savefig('shots/plan.png',dpi=70)
for n,(cx,cz) in dict(start=(1800,2300),exit=(-2050,-2050)).items(): ax.set_xlim(cx-330,cx+330); ax.set_ylim(cz+330,cz-330); plt.savefig('shots/'+n+'.png',dpi=40)
