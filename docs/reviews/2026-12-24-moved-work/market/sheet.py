import numpy as np
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter,median_filter
W,H=1280,720
def dev(n,e):
    c=np.fromfile(n+'.f32',np.float32).reshape(H,W); m=median_filter(c,3); c=np.where((c>m*1.7+.01)&(c<.9),m,c)*e; c=c+.06*gaussian_filter(np.minimum(c,8),8)+.03*gaussian_filter(np.minimum(c,8),30); x=c*.9; y=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return Image.fromarray((np.clip(y,0,1)**(1/2.2)*255).astype(np.uint8))
F=lambda s,b=0:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf'%('-Bold' if b else ''),s)
HI=["MARKET DEPTH: the history. Not drawn yet: the tanks (3). Hard to see here: the benches (5), the fins (7).",
"1  A crew comes for ice. It lies on the ground of the crack, 1.7 km down, where the star never shines.",
"2  The wall leans out over them. That stops radiation and falling stones. Under it they cut the first rooms by hand: small, rough, near the ice.",
"3  Their landing is a flat place cut beside the ice. The ice gives water, then air. The tanks stand in the holes that the ice left.",
"4  A pale band of ore goes up through the wall at a slope. The miners follow it with galleries, leave pillars, and stop at the fault, where the rock is bad.",
"5  Where the ore comes to the plain, they cut benches with saws, and a road for the machines. The waste falls down the wall and lies in heaps.",
"6  Empty galleries become homes. Each one gets a closed front: a thick frame, and small deep windows.",
"7  The town grows on level streets round the lift, only in the good rock. Heat goes out through fins in the shadow.",
"8  The lift is one straight cut from the ice to the plain. All ore, water and people go through it.",
"9  100 years later No More Beyond buys the mine. It wants a harbour in the rock for its largest ship (2 km), and pays for one cut that nobody else can pay for.",
"10 That cut goes through the old galleries. One end of it is not ready: the saws still work there."]
o=Image.new('RGB',(2*W+60,330+2*(H+64)),(10,11,13)); d=ImageDraw.Draw(o)
for i,t in enumerate(HI): d.text((24,14+i*28),t,font=F(24 if i==0 else 20,i==0),fill=(240,240,240) if i==0 else (205,207,212))
for r,(k,t) in enumerate((('A','STUDY A, The span: one level cut, 2.4 km long and 385 m high, with no pillar. The ship lies in it, and the whole wall hangs over it.'),('B','STUDY B, The sheath: one cut from the plain to the ice, 430 m wide. The ship stands in it, and its bow is over the plain.'))):
    y=330+r*(H+64); d.text((24,y+4),t,font=F(24,1),fill=(240,240,240))
    for j in (0,1): o.paste(dev(k+str(j),1.2 if j==0 else 1.35).convert('RGB'),(20+j*(W+20),y+44))
o.save('/tmp/claude-0/s/709436638306/scratchpad/film-pics/market-studies.jpg',quality=88); o.resize((o.width//2+0,o.height//2)).save('q.png')
