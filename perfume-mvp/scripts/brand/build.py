# Builds all brand SVGs into ./out. Run: python build.py && node raster.mjs
import math, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from mark import ribbon, d, bbox
OUT="out"; os.makedirs(OUT,exist_ok=True)
GOLD=[("0","#f8eab0"),(".35","#e6c761"),(".7","#c79a26"),("1","#8a6512")]
INK="#14110c"; IVORY="#fbf6e9"
def grad(id,x1=20,y1=20,x2=180,y2=180):
    s="".join(f'<stop offset="{o}" stop-color="{c}"/>' for o,c in GOLD)
    return f'<linearGradient id="{id}" gradientUnits="userSpaceOnUse" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{s}</linearGradient>'
def spark(x,y,s):
    k=s*0.14
    return (f"M{x},{y-s} Q{x+k},{y-k} {x+s},{y} Q{x+k},{y+k} {x},{y+s} "
            f"Q{x-k},{y+k} {x-s},{y} Q{x-k},{y-k} {x},{y-s}Z")
R=math.radians
FULL=[(84,26,-215,95,13),(68,22,-205,110,12),(52,18,-195,125,10.5),(36,14,-185,140,8.5),(20,10,-170,150,6)]
SIMPLE=[(84,28,-215,95,22),(60,20,-200,115,19),(36,13,-185,140,14)]
def mark_shapes(simple=False):
    sp=SIMPLE if simple else FULL
    ps=[ribbon(100,100,a,b,R(c),R(e),w) for a,b,c,e,w in sp]
    shapes=[d(p) for p in ps]
    if not simple:
        shapes += [spark(150,152,10), spark(165,129,5)]
    xs=[];ys=[]
    for p in ps: xs+=[x for x,_ in p]; ys+=[y for _,y in p]
    if not simple: xs+=[140,175]; ys+=[119,162]
    return shapes,(min(xs),min(ys),max(xs),max(ys))
def mark_group(cx,cy,size,fill,simple=False):
    """mark centred at (cx,cy), bbox fitted to `size` (largest side)."""
    shapes,(x0,y0,x1,y1)=mark_shapes(simple)
    w,h=x1-x0,y1-y0; s=size/max(w,h)
    tx=cx-s*(x0+w/2); ty=cy-s*(y0+h/2)
    # swirl gradient is in mark space; use objectBoundingBox-free userSpace via the transform
    body="".join(f'<path d="{p}"/>' for p in shapes)
    return f'<g transform="translate({tx:.2f},{ty:.2f}) scale({s:.4f})" fill="{fill}">{body}</g>'
FONT=TTFont("C:/Windows/Fonts/constan.ttf"); GS=FONT.getGlyphSet(); CMAP=FONT.getBestCmap(); UPM=FONT["head"].unitsPerEm
def text_path(txt,size,track=0):
    """returns (svg path d at origin baseline, width)."""
    x=0;ds=[];sc=size/UPM
    for ch in txt:
        g=GS[CMAP[ord(ch)]]
        pen=SVGPathPen(GS); tp=TransformPen(pen,(sc,0,0,-sc,x,0)); g.draw(tp)
        ds.append(pen.getCommands()); x+=g.width*sc+track
    return " ".join(ds), x-track
def text(txt,cx,y,size,fill,track=0,anchor="middle"):
    p,w=text_path(txt,size,track)
    x=cx-w/2 if anchor=="middle" else cx
    return f'<path transform="translate({x:.2f},{y:.2f})" d="{p}" fill="{fill}"/>'
def svg(w,h,defs,body,extra=""):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}"{extra}><defs>{defs}</defs>{body}</svg>'
def W(name,s): open(f"{OUT}/{name}","w",encoding="utf-8").write(s)

# gradient bound to the 200-space of the mark group (applied inside group transform)
def gold_mark(cx,cy,size,simple=False,gid="g"):
    return mark_group(cx,cy,size,f"url(#{gid})",simple)
G=lambda id="g": grad(id,20,20,175,165)

# 1. mark only, transparent
W("mark.svg",svg(200,200,G(),gold_mark(100,100,176)))
# 2. tile icon (rounded) / full-bleed
def tile(size,rounded,simple,fill_size_ratio,bg=INK):
    r=size*0.22 if rounded else 0
    bgs=f'<rect width="{size}" height="{size}" rx="{r}" fill="{bg}"/>'
    # subtle inner hairline ring for polish
    return svg(size,size,grad("g",20,20,175,165),bgs+gold_mark(size/2,size/2,size*fill_size_ratio,simple))
W("icon-tile.svg",tile(512,True,False,0.60))
W("icon-tile-small.svg",tile(64,True,True,0.64))       # favicon sizes
W("icon-full.svg",tile(512,False,False,0.58))          # apple / maskable / FB profile source
W("icon-full-small.svg",tile(180,False,True,0.60))
# 3. nav logo: transparent mark (+ lockup)
W("lockup.svg",svg(760,200,G(),
   gold_mark(108,100,164)+text("CLOUD PERFUME",430,98,52,"#1b1710",track=7,anchor="middle")
   +'<rect x="226" y="122" width="408" height="1.5" fill="#c79a26" opacity=".7"/>'
   +text("BANGLADESH  ·  AUTHENTIC DECANTS",430,152,19,"#8a6512",track=5)))
W("lockup-dark.svg",svg(760,200,G(),
   gold_mark(108,100,164)+text("CLOUD PERFUME",430,98,52,IVORY,track=7)
   +'<rect x="226" y="122" width="408" height="1.5" fill="#c79a26" opacity=".7"/>'
   +text("BANGLADESH  ·  AUTHENTIC DECANTS",430,152,19,"#e6c761",track=5)))
# 4. social: cover 1640x624 (FB safe: centre ~ 820 wide on mobile), OG 1200x630
def banner(w,h,msz,tsz,sub):
    cx=w/2
    bg=(f'<rect width="{w}" height="{h}" fill="{INK}"/>'
        f'<radialGradient id="glow" cx=".5" cy=".42" r=".6"><stop offset="0" stop-color="#3a2f14" stop-opacity=".9"/><stop offset="1" stop-color="{INK}" stop-opacity="0"/></radialGradient>'
        f'<rect width="{w}" height="{h}" fill="url(#glow)"/>')
    g=grad("g",20,20,175,165)
    body=bg+gold_mark(cx,h*.34,msz)+text("CLOUD PERFUME",cx,h*.66,tsz,IVORY,track=tsz*.14)
    body+=f'<rect x="{cx-tsz*3.2}" y="{h*.72}" width="{tsz*6.4}" height="1.5" fill="#c79a26" opacity=".7"/>'
    body+=text(sub,cx,h*.72+tsz*.55,tsz*.34,"#e6c761",track=tsz*.09)
    return svg(w,h,g,body)
W("cover.svg",banner(1640,624,230,62,"DISCOVER  ·  DECANT  ·  DEAL"))
W("og.svg",banner(1200,630,230,58,"BANGLADESH'S COMMUNITY PERFUME MARKETPLACE"))
print("ok")
