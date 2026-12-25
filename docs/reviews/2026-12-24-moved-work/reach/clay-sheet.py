# makes clay.jpg from the six pictures c-*.jpg
from PIL import Image, ImageDraw, ImageFont
import glob
f=lambda n,b=False: ImageFont.truetype(glob.glob('/usr/share/fonts/**/DejaVuSans%s.ttf'%('-Bold' if b else ''),recursive=True)[0],n)
W,H=960,540; G=14; HD=96; LB=74; S=Image.new('RGB',(3*W+4*G,HD+2*(H+LB+54)+G),(14,16,19)); d=ImageDraw.Draw(S)
d.text((G+6,14),"Perdition's Reach, step 1: grey clay forms",(236,232,222),f(34,1)); d.text((G+6,58),"Form only. No color, skin, blood or final light yet. The grey ship is the Union patrol ship Common Watch, 209 m long, from the game.",(165,168,172),f(21))
R=[("Direction 1: the hand (about 180 m)",[('a1',"At rest: the bow is eight closed arms. No tooth shows."),('a2',"Open: the arms and the mouth are one funnel. The outer teeth hold, one ring of chisels cuts."),('a3',"The hunt: it holds the ship above and below, eats the rim, and feels along the decks.")]),
("Direction 2: the belly (about 430 m)",[('b1',"At rest: twelve ribs on each side close the belly. The same Common Watch lies below."),('b2',"Open: the belly bands are the jaw. Teeth on each rib, skin between them, a rasp for a tongue."),('b3',"The hunt: it closes over a whole ship and breaks its back.")])]
y=HD
for t,P in R:
    d.text((G+6,y+8),t,(226,190,140),f(27,1)); y+=54
    for i,(k,c) in enumerate(P):
        x=G+i*(W+G); S.paste(Image.open(f'c-{k}.jpg').resize((W,H)),(x,y)); L=['']
        for w in c.split(): q=(L[-1]+' '+w).strip(); L=L[:-1]+[q] if d.textlength(q,f(21))<W-16 else L+[w]
        for j,l in enumerate(L): d.text((x+6,y+H+8+j*27),l,(205,205,203),f(21))
    y+=H+LB
S.save('clay.jpg',quality=88); print(S.size)
