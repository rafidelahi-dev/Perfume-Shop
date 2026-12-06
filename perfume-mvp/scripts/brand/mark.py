# Vector logo mark: layered gold swirl + sparkles. Single source of truth for all brand assets.
import math
def ribbon(cx,cy,r0,r1,a0,a1,w,n=160):
    L=[];R=[]
    for i in range(n+1):
        t=i/n
        a=a0+(a1-a0)*t
        r=r0+(r1-r0)*t
        # fast swell, long taper at the tail
        wd=w*(math.sin(math.pi*min(1,t**0.7))**1.0)
        L.append((cx+(r+wd/2)*math.cos(a),cy+(r+wd/2)*math.sin(a)))
        R.append((cx+(r-wd/2)*math.cos(a),cy+(r-wd/2)*math.sin(a)))
    pts=L+R[::-1]
    return pts
def d(pts):
    return "M"+" L".join(f"{x:.2f},{y:.2f}" for x,y in pts)+"Z"
def sparkle(x,y,s):
    k=s*0.16
    return f"M{x},{y-s} Q{x+k},{y-k} {x+s},{y} Q{x+k},{y+k} {x},{y+s} Q{x-k},{y+k} {x},{y+s}".replace(f" Q{x-k},{y+k} {x},{y+s}",f" Q{x-k},{y+k} {x-s},{y} Q{x-k},{y-k} {x},{y-s}Z")
def swirl():
    cx,cy=100,100
    rad=math.radians
    # (start r, end r, start deg, end deg, width) — each ribbon winds inward, ends converge
    specs=[(84,26,-215,95,13),(68,22,-205,110,12),(52,18,-195,125,10.5),(36,14,-185,140,8.5),(20,10,-170,150,6)]
    return [ribbon(cx,cy,r0,r1,rad(a0),rad(a1),w) for r0,r1,a0,a1,w in specs]
def bbox(ps):
    xs=[x for p in ps for x,_ in p]; ys=[y for p in ps for _,y in p]
    return min(xs),min(ys),max(xs),max(ys)
