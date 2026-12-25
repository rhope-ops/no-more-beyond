"""Pictures of the two studies for the new ships of Perdition's Reach (docs/reviews/2026-12-25-reach-studies/README.md).
Needs a venv outside the repository: `pip install bpy==5.3.1 scipy pillow`. All files go to --work, a folder outside the repository.
  reach.py models  --work W --three DIR   writes the game models that the scenes use (Node 24, three@0.187.0)
  reach.py picture a1 --work W            a full picture, W/a1.jpg (a1 a2 a3 b1 b2 b3; about 1 to 3 minutes on 4 processors)
  reach.py picture a1 --work W --clay     the form only, W/clay-a1.jpg; --weight N: with at most about N triangles
  reach.py sheet   --work W               the six clay pictures on one sheet, W/clay.jpg"""
import argparse, os, subprocess, sys
HERE=os.path.dirname(os.path.abspath(__file__)); PAGE=os.path.join(HERE,'..','..','previews','westerlund')
MODELS=(('exu','ship1'),('mma','ship1'),('mma','ship2')) # Common Watch (the victim), and the sterns of First Impression and Second Wind
def models(a):
    for f,k in MODELS: subprocess.run(['node',os.path.join(HERE,'export.mjs'),os.path.abspath(a.three),os.path.abspath(PAGE),f,k,os.path.join(os.path.abspath(a.work),f'{f}-{k}')],check=True)
def light_teeth(keep): # fewer teeth, each with three sides, for the weight test. The rings of the round mouth (k = 8) keep all
    import geo; full,r=geo.teeth,geo.rs(77)
    def few(b,m,p,d,bend,l,r0,flat=1.,k=7,n=6):
        np=geo.np; p=np.atleast_2d(p); s=r.rand(len(p))<(keep if len(p)>3 and k!=8 else 1); v=lambda q:np.broadcast_to(np.asarray(q,float),p.shape)[s]; w=lambda q:np.broadcast_to(q,(len(p),))[s]*1.
        if s.any(): full(b,m,p[s],v(d),v(bend),w(l)*1.08,w(r0)*1.25,flat,3,3)
    geo.teeth=few
def picture(a):
    os.environ['REACH_WORK']=a.work
    if a.weight: light_teeth(a.teeth)
    import scenes as s; s.OUT=a.work; s.CROP=a.crop; s.PLAIN=a.clay; s.GOAL=a.weight; s.ALONE=bool(a.weight); s.PANELS[a.panel](*a.size,a.samples); print('PICTURE',a.panel,s.DONE)
TEXT=(('Direction 1: the hand (about 180 m)',(('a1','At rest: the bow is eight closed arms. No tooth shows.'),('a2','Open: the arms and the mouth are one funnel. The outer teeth hold, one ring of chisels cuts.'),('a3','The hunt: it holds the ship above and below, eats the rim, and feels along the decks.'))),
 ('Direction 2: the belly (about 430 m)',(('b1','At rest: twelve ribs on each side close the belly. Below it, the Common Watch (209 m).'),('b2','Open: the belly bands are the jaw. Teeth on each rib, skin between them, a rasp for a tongue.'),('b3','The hunt: the ribs go through the hull of a whole ship and break its back.'))))
def sheet(a):
    from PIL import Image,ImageDraw,ImageFont
    font=lambda n:ImageFont.load_default(n); W,H,G=640,360,12; S=Image.new('RGB',(3*W+4*G,2*(H+96)+G),(14,16,19)); d=ImageDraw.Draw(S)
    for j,(title,row) in enumerate(TEXT):
        y=j*(H+96); d.text((G,y+10),title,(226,190,140),font(24))
        for i,(k,t) in enumerate(row):
            x=G+i*(W+G); S.paste(Image.open(os.path.join(a.work,f'clay-{k}.jpg')).resize((W,H)),(x,y+44)); L=['']
            for w in t.split(): q=(L[-1]+' '+w).strip(); L=L[:-1]+[q] if d.textlength(q,font(16))<W-8 else L+[w]
            for n,l in enumerate(L): d.text((x+4,y+H+48+n*20),l,(205,205,203),font(16))
    S.save(os.path.join(a.work,'clay.jpg'),quality=84)
def main():
    p=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter); s=p.add_subparsers(dest='do',required=True); c={k:s.add_parser(k) for k in('models','picture','sheet')}
    for q in c.values(): q.add_argument('--work',required=True,type=os.path.abspath,help='folder outside the repository')
    c['models'].add_argument('--three',default=os.environ.get('THREE_DIR'),help='the folder node_modules/three'); q=c['picture']; q.add_argument('panel',choices=('a1','a2','a3','b1','b2','b3')); q.add_argument('--size',type=int,nargs=2,default=(1600,900)); q.add_argument('--samples',type=int,default=48); q.add_argument('--clay',action='store_true')
    q.add_argument('--crop',type=float,nargs=4,metavar=('LEFT','RIGHT','BOTTOM','TOP')); q.add_argument('--weight',type=int,default=0); q.add_argument('--teeth',type=float,default=.5,help='share of the teeth that stay with --weight'); a=p.parse_args()
    if os.path.commonpath([a.work,os.path.realpath(os.path.join(HERE,'..','..'))])==os.path.realpath(os.path.join(HERE,'..','..')): sys.exit('--work must be outside the repository')
    if a.do=='models' and not a.three: sys.exit('give --three or THREE_DIR: the folder node_modules/three')
    os.makedirs(a.work,exist_ok=True); {'models':models,'picture':picture,'sheet':sheet}[a.do](a)
if __name__=='__main__': main()
