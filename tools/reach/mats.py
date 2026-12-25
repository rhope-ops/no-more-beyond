"""Materials, planet, air, stars, blood and organs of the Reach studies. All procedural, in metres. develop() writes the last jpg."""
from geo import *; from look import *
class G:
    def __init__(s,name): s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.pos=s.n('NewGeometry').outputs['Position']
    def n(s,k,out=None,p={},**i):
        x=s.t.nodes.new('ShaderNode'+k)
        for a,v in p.items(): setattr(x,a,v)
        for a,v in i.items(): s.put(x.inputs[int(a[1:])] if a[0]=='_' and a[1:].isdigit() else x.inputs[a.replace('_',' ')],v)
        return x if out is None else x.outputs[out]
    def put(s,sk,v):
        if isinstance(v,bpy.types.NodeSocket): s.t.links.new(v,sk)
        else: sk.default_value=(*v,1) if sk.type=='RGBA' and len(v)==3 else v
    def math(s,op,a,b=0.,c=0.): return s.n('Math',0,dict(operation=op),_0=a,_1=b,_2=c)
    def mul(s,a,b): return s.math('MULTIPLY',a,b)
    def add(s,a,b): return s.math('ADD',a,b)
    def rng(s,x,a,b,c=0.,d=1.): return s.n('MapRange',0,dict(interpolation_type='SMOOTHSTEP'),_0=x,_1=a,_2=b,_3=c,_4=d)
    def scale(s,v): return s.n('Mapping',0,Vector=s.pos,Scale=v)
    def noise(s,f,o=4.,r=.55,v=None,dist=0.): return s.n('TexNoise',0,Vector=v or s.pos,Scale=f,Detail=o,Roughness=r,Distortion=dist)
    def cell(s,f,v=None,k='DISTANCE_TO_EDGE',o=0): return s.n('TexVoronoi',o,dict(feature=k),Vector=v or s.pos,Scale=f)
    def ridge(s,f,w,v=None,o=6.,r=.55,d=0.): return s.rng(s.math('ABSOLUTE',s.add(s.noise(f,o,r,v,d),-.5)),0.,w,1,0) # thin lines that branch and end, as cracks and vessels do
    def mix(s,f,a,b,mode='MIX'):
        x=s.t.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type=mode
        for k,v in ((0,f),(6,a),(7,b)): s.put(x.inputs[k],v)
        return x.outputs[2]
    def ao(s,d): return s.n('AmbientOcclusion',1,dict(samples=6),Distance=d)
    def edge(s): return s.n('NewGeometry').outputs['Pointiness']
    def attr(s): x=s.n('Attribute',None,dict(attribute_name='a')); y=s.n('SeparateXYZ',None,_0=x.outputs['Vector']); return x.outputs['Color'],y.outputs[0],y.outputs[1]
    def bump(s,h,d,st=1.,n=None): x=s.n('Bump',None,Strength=st,Distance=d,Height=h); n and s.put(x.inputs['Normal'],n); return x.outputs[0]
    def out(s,sh): o=s.n('OutputMaterial'); s.put(o.inputs[0],sh); return s.m
    def pbr(s,c,r=.5,nrm=None,metal=0.,sss=0.,rad=(1.,.22,.1),sc=1.,coat=0.,cr=.1,em=None,es=0.,**k):
        b=s.n('BsdfPrincipled',None); s.put(b.inputs['Base Color'],c); s.put(b.inputs['Roughness'],r); s.put(b.inputs['Metallic'],metal); s.put(b.inputs['Subsurface Weight'],sss); b.inputs['Subsurface Radius'].default_value=rad; b.inputs['Subsurface Scale'].default_value=sc
        s.put(b.inputs['Coat Weight'],coat); s.put(b.inputs['Coat Roughness'],cr)
        if nrm: s.put(b.inputs['Normal'],nrm); s.put(b.inputs['Coat Normal'],nrm)
        if em: s.put(b.inputs['Emission Color'],em); s.put(b.inputs['Emission Strength'],es)
        return b.outputs[0]
BLOOD=(.034,.0022,.0018); OLD=(.022,.0065,.0045)
def bone(K=1.,gore=.35,thick=False): # K: size of the marks. Old bone: stained, cracked, blood that dried in the joints
    g=G('bone'); big=g.noise(.05/K,5.,.6); str_=g.noise(1.,6.,.62,g.scale((.05/K,.6/K,.6/K))); fine=g.noise(1.3/K,8.,.68); cr=g.ridge(1.,.0045,g.scale((.030/K,.13/K,.13/K)),7.,.62); cr2=g.ridge(1.,.007,g.scale((.11/K,.42/K,.42/K)),6.,.6)
    crack=g.math('MAXIMUM',g.mul(cr,g.rng(g.noise(.09/K,3.),.45,.56)),g.mul(cr2,g.rng(big,.52,.64,0,.4)))
    c=g.mix(g.rng(big,.32,.68),(.31,.262,.195),(.125,.098,.070)); c=g.mix(g.rng(str_,.44,.70),c,(.105,.062,.034)); c=g.mix(g.rng(g.edge(),.51,.58),c,(.56,.47,.34)); c=g.mix(g.mul(g.rng(fine,.55,.72),.5),c,(.09,.06,.04)); c=g.mix(g.mul(crack,.85),c,(.03,.012,.008))
    a=g.ao(2.2*K); stain=g.math('MINIMUM',1.,g.add(g.rng(g.add(a,g.mul(g.noise(.4/K,4.),.5)),.62,1.0,1,0),g.rng(g.noise(1.,7.,.66,g.scale((.16/K,.045/K,.05/K)),.8),.68-gore*.22,.73-gore*.22))); wet=g.mul(stain,g.rng(g.noise(.22/K,3.),.42,.6)); c=g.mix(stain,c,OLD); c=g.mix(g.mul(wet,.75),c,BLOOD)
    h=g.add(g.add(g.add(g.mul(fine,.5),g.mul(str_,1.1)),g.mul(crack,-.9)),g.mul(g.noise(.17/K,5.,.6),2.2)); r=g.n('Mix',0,_0=wet,_2=g.rng(fine,.3,.7,.50,.80),_3=.16)
    return g.out(g.pbr(c,r,g.bump(h,.42*K),sss=.0,coat=g.mul(wet,.8)))
def flesh(K=1.,dark=(.036,.0045,.0045),mid=(.150,.020,.016),pale=(.25,.105,.080),fib=(.16,1.,1.),name='flesh',rough=.34):
    g=G(name); fi=g.noise(1.,5.,.6,g.scale(tuple(x*.9/K for x in fib))); big=g.noise(.13/K,4.); v=g.n('VectorMath',0,dict(operation='ADD'),_0=g.pos,_1=g.n('TexNoise',1,Vector=g.pos,Scale=.3/K,Detail=5.)); ve=g.ridge(.16/K,.022,None,4.,.5,.6); ve2=g.ridge(.55/K,.024,None,4.,.5,.8)
    c=g.mix(g.rng(fi,.36,.66),dark,mid); c=g.mix(g.mul(g.rng(big,.55,.72),.6),c,pale); c=g.mix(g.mul(g.mul(ve,g.rng(big,.45,.6)),.6),c,(.030,.005,.016)); c=g.mix(g.mul(ve2,.35),c,(.11,.004,.006)); c=g.mix(g.rng(g.ao(3*K),.35,.9,.9,0),c,(.018,.002,.002))
    h=g.add(g.add(g.mul(fi,1.),g.mul(ve,.7)),g.add(g.mul(ve2,.25),g.mul(g.noise(3.2/K,4.),.18)))
    return g.out(g.pbr(c,g.rng(g.noise(.5/K),.35,.65,rough-.1,rough+.2),g.bump(h,.34*K),sss=.22,sc=.5*K,coat=.85,cr=.13))
def web(K=1.):
    g=G('web'); v=g.n('VectorMath',0,dict(operation='ADD'),_0=g.pos,_1=g.n('TexNoise',1,Vector=g.pos,Scale=.25/K,Detail=5.)); ve=g.ridge(.11/K,.020,None,4.,.5,.6); ve2=g.ridge(.40/K,.022,None,4.,.5,.8); big=g.noise(.12/K,5.)
    c=g.mix(g.rng(big,.35,.68),(.075,.010,.009),(.21,.075,.050)); c=g.mix(g.mul(ve,.9),c,(.035,.004,.012)); c=g.mix(g.mul(ve2,.5),c,(.07,.006,.008)); n=g.bump(g.add(g.add(ve,g.mul(ve2,.4)),g.noise(.9/K,5.)),.3*K)
    p=g.pbr(c,.3,n,coat=.8,cr=.12); t=g.n('BsdfTranslucent',0,Color=g.mix(ve,(.42,.055,.025),(.04,.003,.004))); return g.out(g.n('MixShader',0,_0=.38,_1=p,_2=t))
def tooth(K=1.,blood=.5):
    g=G('tooth'); _,t,r=g.attr(); f=g.noise(1.6/K,6.,.65); st=g.noise(.5/K,5.); t2=g.add(t,g.mul(g.add(f,-.5),.5)); c=g.mix(g.rng(t2,.05,.55),(.12,.062,.026),(.50,.40,.235)); c=g.mix(g.rng(t2,.7,1.),c,(.60,.54,.41)); c=g.mix(g.mul(r,.55),c,(.16,.095,.045)); c=g.mix(g.rng(g.cell(.9/K),.0,.03,.7,0),c,(.05,.025,.012))
    gum=g.rng(t2,.02,.24,1,0); bl=g.math('MAXIMUM',gum,g.rng(g.add(st,g.mul(r,.22)),.80-blood*.35,.88-blood*.35)); c=g.mix(bl,c,BLOOD); return g.out(g.pbr(c,g.rng(bl,0,1,.36,.12),g.bump(g.add(f,g.mul(bl,.25)),.12*K),sss=.08,sc=.2*K,coat=.6,cr=.1))
def cutter(K=1.): g=G('cut'); f=g.noise(2./K,8.,.7); b=g.rng(g.noise(.35/K,5.),.5,.62); return g.out(g.pbr(g.mix(b,g.mix(g.rng(f,.4,.65),(.42,.41,.39),(.10,.075,.055)),BLOOD),g.rng(b,0,1,.33,.13),g.bump(f,.1*K),metal=g.rng(b,0,1,.95,.1)))
def steel(K=1.): g=G('steel'); f=g.noise(.7/K,8.,.7); e=g.rng(g.edge(),.51,.56); return g.out(g.pbr(g.mix(e,g.mix(g.rng(f,.45,.62),(.075,.080,.085),(.085,.036,.016)),(.3,.29,.27)),g.rng(f,.35,.65,.35,.75),g.bump(f,.15*K),metal=.75))
def paint(name,gain=1.5,K=1.,burn=None,lamp=6.): # plates of a game hull: its own paint, seams, wear, soot
    g=G(name); col,x,_=g.attr(); lit=g.math('LESS_THAN',x,-.5); u=g.n('SeparateXYZ',None,_0=g.pos)
    def seams(sz,off,w): b=g.n('TexBrick',None,Vector=g.n('Mapping',0,Vector=g.pos,Location=(off,off*.7,0),Rotation=(0,0,.0)),Scale=1.,Mortar_Size=w,Brick_Width=sz*2.2,Row_Height=sz,Color1=(.30,.30,.30),Color2=(1,1,1),Mortar=(0,0,0)); return b.outputs[0],b.outputs[1]
    c1,m1=seams(9.*K,1.3,.10*K); c2,m2=seams(3.1*K,.4,.05*K); f=g.noise(.9/K,8.,.68); str_=g.noise(1.,5.,.6,g.scale((.035/K,.5/K,.5/K))); big=g.noise(.045/K,5.); part=g.rng(big,.5,.56)
    c=g.mix(1.,g.mix(1.,col,(gain,)*3,'MULTIPLY'),g.mix(.72,c1,(1,1,1)),'MULTIPLY'); c=g.mix(g.mul(part,.38),c,g.mix(1.,c,c2,'MULTIPLY')); c=g.mix(g.rng(str_,.52,.75,0,.55),c,(.030,.024,.018)); c=g.mix(g.rng(f,.60,.72,0,.8),c,(.14,.13,.12)); c=g.mix(g.mul(m1,.85),c,(.008,.008,.009)); c=g.mix(g.mul(g.mul(m2,part),.6),c,(.012,.012,.013)); c=g.mix(g.rng(g.ao(1.8*K),.45,.95,.85,0),c,(.012,.010,.009))
    if burn is not None: # list of (centre, radius): soot and blood near a bite
        s=0.
        for p,r in burn: s=g.math('MAXIMUM',s,g.rng(g.add(g.n('VectorMath',1,dict(operation='DISTANCE'),_0=g.pos,_1=tuple(p)),g.mul(g.add(g.noise(.12/K,6.,.65),-.5),r*1.6)),r*.55,r*1.25,1,0))
        c=g.mix(g.mul(s,.80),c,(.010,.008,.007)); bl=g.mul(s,g.rng(g.noise(.11/K,6.,.6,dist=1.2),.52,.60)); c=g.mix(bl,c,BLOOD)
    else: bl=0.
    h=g.add(g.add(g.mul(f,.15),g.mul(m1,-1.)),g.mul(g.mul(m2,part),-.5)); rr=g.n('Mix',0,_0=bl,_2=g.rng(f,.3,.7,.38,.68),_3=.12)
    return g.out(g.pbr(c,rr,g.bump(h,.16*K),metal=.35,em=(.75,.86,1.),es=g.mul(lit,lamp)))
def deck(): g=G('deck'); f=g.noise(1.1,7.,.68); b=g.rng(g.noise(.13,5.,.6),.60,.68); c=g.mix(g.rng(f,.45,.68),(.21,.20,.185),(.075,.066,.056)); return g.out(g.pbr(g.mix(g.mul(b,.75),c,BLOOD),g.rng(b,0,1,.6,.16),g.bump(f,.08),metal=.2))
def wet(name,c,c2,r=.12,sss=.25,K=1.): g=G(name); f=g.noise(.6/K,5.); v=g.rng(g.cell(.7/K),.0,.06,1,0); return g.out(g.pbr(g.mix(g.mul(v,.7),g.mix(g.rng(f,.35,.65),c,c2),(.05,.004,.014)),r,g.bump(g.add(f,g.mul(v,.6)),.12*K),sss=sss,sc=.4*K,coat=1.,cr=.07))
def lampm(name,c,e): g=G(name); return g.out(g.n('Emission',0,Color=c,Strength=e))
def suit(): g=G('man'); return g.out(g.pbr(g.mix(g.rng(g.noise(4.),.45,.6),(.52,.47,.40),(.40,.12,.03)),.6))
def all_mats(K=1.,gore=.35,blood=.5,burn=None,glow=9.,gain=1.6):
    return dict(bone=bone(K,gore),thick=bone(K*1.3,gore*.8),flesh=flesh(K),web=web(K),gum=flesh(K*.9,(.030,.003,.004),(.115,.011,.012),(.22,.070,.058),(.6,.6,.6),'gum',.22),tooth=tooth(K,blood),cut=cutter(K),steel=steel(K),stern=paint('stern',1.25,K,lamp=0.),shell=paint('shell',gain,1.,burn),hull=paint('hull',gain,1.),deck=deck(),glow=lampm('glow',(1,.60,.26),glow),glow2=lampm('glow2',(.62,.82,1),glow),man=suit(),blood=wet('blood',(.040,.0018,.0015),(.020,.001,.001),.10,0.),organ=wet('organ',(.30,.035,.045),(.13,.014,.030),.16,.3,K),sac=wet('sac',(.46,.22,.12),(.25,.07,.05),.14,.4,K),cord=wet('cord',(.36,.13,.10),(.16,.02,.02),.16,.3,K))
def blobs(b,m,P,r,ax=None,st=1.,k=8,n=6,lump=0.): # many wet drops: centre, radius, long axis
    P=np.asarray(P,float); N=len(P)
    if not N: return
    r=np.broadcast_to(np.asarray(r,float),(N,)); st=np.broadcast_to(np.asarray(st,float),(N,)); th=np.linspace(.02,np.pi-.02,n); a=np.linspace(0,TAU,k,endpoint=False); ax=unit(rs(5).normal(size=(N,3)) if ax is None else np.broadcast_to(np.asarray(ax,float),(N,3))); u=unit(np.cross(ax,[.13,.27,1.])); v=np.cross(ax,u)
    Q=ax[:,None,None]*(np.cos(th)[None,:,None]*(r*st)[:,None,None])[...,None]+(u[:,None,None]*np.cos(a)[None,None,:,None]+v[:,None,None]*np.sin(a)[None,None,:,None])*(np.sin(th)[None,:,None]*r[:,None,None])[...,None]; W=P[:,None,None]+Q
    if lump: W=W+Q*(lump*noise(W/np.maximum(r,.01)[:,None,None,None],.8,3))[...,None]
    I=np.arange(n*k).reshape(n,k); I=np.concatenate([I,I[:,:1]],1); F=np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:],I[:-1,1:]],-1).reshape(-1,4); b.add(m,W,(F[None]+np.arange(N)[:,None,None]*n*k).reshape(-1,4))
def spray(b,o,d,L,n,seed=0,w=.35,size=.5,m='blood'): # blood in free fall: clots near the wound, then finer drops, along curved sheets
    r=rs(seed); d=unit(np.array(d,float)); u=unit(np.cross(d,[.2,.1,1.])); v=np.cross(d,u); k=r.randint(0,7,n); ph=r.uniform(0,TAU,7); sp=r.uniform(.2,1.,7); t=r.rand(n)**1.4; q=w*t*L*sp[k]; a=ph[k]+t*1.6; P=np.asarray(o)+d*(t*L)[:,None]+(u*np.cos(a)[:,None]+v*np.sin(a)[:,None])*q[:,None]+r.normal(size=(n,3))*(.02+.05*t[:,None])*L; blobs(b,m,P,size*(.12+.9*r.rand(n)**5)*(1.1-.6*t),d+r.normal(size=(n,3))*.5,1+2.2*r.rand(n)**3)
def cords(b,A,B,rad,seed=0,m='cord',slack=.12,n=26): # wet strings that stretch from A to B, thin in the middle
    r=rs(seed); t=np.linspace(0,1,n)
    for p,q in zip(np.asarray(A,float),np.asarray(B,float)): L=np.linalg.norm(q-p); s=r.normal(size=3)*L*slack; C=p+(q-p)*t[:,None]+s*np.sin(np.pi*t)[:,None]+noise(np.stack([t*5,t*0+r.rand()*99,t*0],1)[:,None]*[1,1,1]+np.arange(3)[None,:,None]*31.,1.)*L*.02; tube(b,m,C,rad*r.uniform(.5,1.5)*(.35+.65*np.abs(2*t-1)**1.5)*(1+.35*np.abs(noise(np.stack([t*9,t*0,t*0+r.rand()*50],1),1.))),8)
def guts(b,o,nrm,size,seed=0,n=26): # organs that push out of a wound: sacs, lobes, loops
    r=rs(seed); nrm=unit(np.array(nrm,float)); u=unit(np.cross(nrm,[.31,.2,1.])); v=np.cross(nrm,u); d=lambda s:np.asarray(o)+(u*r.normal(0,.45)+v*r.normal(0,.45))*size*s
    P=np.array([d(1.)+nrm*size*r.uniform(-.25,.12) for _ in range(n)]); R=size*r.uniform(.10,.30,n); j=r.rand(n)<.62; blobs(b,'organ',P[j],R[j],None,r.uniform(1,1.7,j.sum()),22,16,.22); blobs(b,'sac',P[~j],R[~j]*.8,None,1.2,22,16,.15)
    for _ in range(max(4,n//4)): C=curve([d(.9)-nrm*size*.25,d(1.)+nrm*size*r.uniform(.05,.3),d(1.1)+nrm*size*r.uniform(.1,.45),d(1.)+nrm*size*r.uniform(0,.2),d(.9)-nrm*size*.25],60); tube(b,r.choice(['cord','flesh','organ']),C,size*r.uniform(.03,.075)*(1+.25*np.sin(np.linspace(0,r.uniform(30,60),60))),12)
def smooth_obj(me): me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool))
def ball(name,c,R,mat,seg=256): 
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=seg//2,radius=R,location=c); o=bpy.context.object; o.name=name; smooth_obj(o.data); o.data.materials.append(mat); return o
def planet(c,R,key,land=((.30,.17,.085),(.12,.062,.034)),cloud=(.62,.50,.38),air=(1.,.62,.33),far=(.95,.25,.08),e=1.,cover=.5,air_e=1.): # near world: relief, clouds with height and shade, thin air that glows at its edge
    key=unit(np.array(key,float)); g=G('land'); q=g.n('VectorMath',0,dict(operation='SCALE'),Vector=g.n('VectorMath',0,dict(operation='SUBTRACT'),_0=g.pos,_1=tuple(c)),Scale=1/R)
    def nz(f,o,r=.6,dist=0.,sc=None): return g.noise(f,o,r,g.n('Mapping',0,Vector=q,Scale=sc) if sc else q,dist)
    rel=nz(16.,14.,.66,.6); dunes=nz(90.,8.,.6,1.5); cl=nz(20.,15.,.64,1.4,(1.,1.,2.2)); m=g.rng(cl,.62-cover*.22,.74-cover*.18); ld=g.mix(g.rng(rel,.36,.64),*land); ld=g.mix(g.rng(dunes,.4,.7,0,.5),ld,land[1]); col=g.mix(g.mul(m,.92),ld,cloud)
    n1=g.bump(g.add(g.mul(rel,.35),g.mul(dunes,.05)),R*.030); n2=g.bump(g.mul(cl,1.),R*.022,1.,n1); d=g.n('BsdfDiffuse',0,Color=col,Normal=n2); ball('land',c,R,g.out(d),384)
    a=G('air'); N=a.n('NewGeometry').outputs['Normal']; mu=a.math('ABSOLUTE',a.n('VectorMath',1,dict(operation='DOT_PRODUCT'),_0=N,_1=a.n('NewGeometry').outputs['Incoming'])); sl=a.n('VectorMath',1,dict(operation='DOT_PRODUCT'),_0=N,_1=tuple(-key)); H=.011; lim=(1-1/(1+H)**2)**.5 # mu at the ground edge
    outer=a.math('POWER',a.rng(mu,0.,lim,0,1),2.6); inner=a.math('POWER',a.rng(mu,lim,lim*2.6,1,0),1.7); inside=a.math('LESS_THAN',mu,lim); dens=a.math('MULTIPLY_ADD',inside,outer,a.mul(a.math('SUBTRACT',1.,inside),inner)); day=a.rng(sl,-.09,.22); colr=a.mix(a.rng(sl,-.05,.30),far,air); em=a.n('Emission',0,Color=colr,Strength=a.mul(a.mul(dens,day),e*air_e*1.0)); bf=a.n('NewGeometry').outputs['Backfacing']; tr=a.n('BsdfTransparent',0,Color=(1,1,1)); sh=a.n('AddShader',0,_0=tr,_1=em); o=ball('air',c,R*(1+H),a.out(a.n('MixShader',0,_0=bf,_1=sh,_2=tr)),384); o.visible_shadow=False; o.visible_diffuse=False; o.visible_glossy=False
def sky(col,e,seed=0,n=900,dist=4e6,cp=(0,0,0)): # one deep colour, few stars
    w=bpy.context.scene.world; nt=w.node_tree; b=nt.nodes['Background']; lp=nt.nodes.new('ShaderNodeLightPath'); mx=nt.nodes.new('ShaderNodeMapRange'); nt.links.new(lp.outputs[0],mx.inputs[0]); mx.inputs[3].default_value=.006; mx.inputs[4].default_value=e; nt.links.new(mx.outputs[0],b.inputs[1]); b.inputs[0].default_value=(*col,1); r=rs(seed); d=unit(r.normal(size=(n,3))); B=Bag(); mag=r.rand(n)**7; blobs(B,'s',np.array(cp)+d*dist,dist*(.00035+.0011*mag),None,1.,6,4); V,F,A=B.all('s'); A[:,0]=np.repeat(.35+mag*5,24); g=G('star'); _,x,_=g.attr(); o=mesh('star',V,F,g.out(g.n('Emission',0,Color=(.85,.9,1),Strength=x)),True,A); o.visible_diffuse=False; o.visible_glossy=False; o.visible_shadow=False
def point(p,e,c,r=.4): l=bpy.data.lights.new('p','POINT'); l.energy=e; l.color=c; l.shadow_soft_size=r; o=bpy.data.objects.new('p',l); bpy.context.collection.objects.link(o); o.location=p
def begin(w,h,spp): s=reset(w,h,spp,4); s.cycles.max_bounces=5; s.cycles.transparent_max_bounces=12; s.cycles.sample_clamp_indirect=4.; s.cycles.adaptive_threshold=.02; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_depth='16'; s.view_settings.look='AgX - Medium High Contrast'; s.view_settings.exposure=.12; return s
def develop(src,dst,bloom=.10,vig=.35,grain=.008): # the lens: light that bleeds a little, darker corners, fine grain
    from PIL import Image; from scipy.ndimage import gaussian_filter as gf
    I=np.asarray(Image.open(src).convert('RGB')).astype(float)/255; h,w=I.shape[:2]; hot=np.clip(I-.72,0,1)*3; B=sum(gf(hot,(s*w/1600,s*w/1600,0)) for s in (3,12,45))/3; I=1-(1-I)*(1-np.clip(B*bloom*4,0,1)); y,x=np.mgrid[-1:1:h*1j,-1:1:w*1j]; I*=(1-vig*np.clip((x*x*.8+y*y*.6)-.15,0,1))[...,None]; I+=rs(1).normal(size=(h,w,1))*grain; Image.fromarray((np.clip(I,0,1)*255).astype(np.uint8)).save(dst,quality=90,subsampling=0)

def basis(c,t): f=unit(np.array(t,float)-np.array(c,float)); x=unit(np.cross(f,[0,0,1.])); return x,np.cross(x,f),f
def camkey(c,t,k): x,y,f=basis(c,t); return unit(x*k[0]+y*k[1]+f*k[2]) # light that travels right, up, away from the lens
def world_at(c,t,key,phi,delta,R=60000.,alt=.12,**k): # the edge of a world stands delta degrees from the middle of the picture, on the side phi (degrees, 0 right, 90 up)
    x,y,f=basis(c,t); p=np.radians(phi); s=x*np.cos(p)+y*np.sin(p); ro=np.arcsin(1/(1+alt)); a=np.radians(delta)+ro; planet(np.array(c,float)+(f*np.cos(a)+s*np.sin(a))*R*(1+alt),R,key,**k)

def at(c,t,lens,u,v,d): x,y,f=basis(c,t); k=18/lens; return np.array(c,float)+(f+x*u*k+y*v*k*9/16)*d # the point at (u,v) of the picture, -1..1, d metres deep
def shards(b,o,d,n,sp,seed,size=(.2,2.5),m=('hull','hull','steel')): # torn plate: bent, uneven, no box
    r=rs(seed)
    for _ in range(n):
        t=r.rand()**1.5; p=np.array(o)+np.array(d)*t*r.uniform(.4,1.2)+r.normal(size=3)*sp*(.25+t); s=size[0]+(size[1]-size[0])*r.rand()**4; k=2*r.randint(2,4); a=np.sort(r.uniform(0,TAU,k)); q=np.stack([np.cos(a)*r.uniform(.4,1.2,k),np.sin(a)*r.uniform(.2,.8,k),r.normal(0,.16,k)],1)*s*.6; R=rnd_(r); T=np.concatenate([[[0,0,.1*s]],q]); V=np.concatenate([T,T-[0,0,.05*s+.03]]); i=np.arange(k); j=(i+1)%k; h=k+1; e=np.arange(0,k,2); F=np.concatenate([np.stack([0*e,e+1,e+2,(e+2)%k+1],1),np.stack([0*e+h,h+(e+2)%k+1,h+e+2,h+e+1],1),np.stack([i+1,h+i+1,h+j+1,j+1],1)]); b.add(r.choice(m),np.dot(V,R.T)+p,F,np.full((len(V),3),.055))
def rnd_(r): a=unit(r.normal(size=3)); u=unit(np.cross(a,[.1,.3,1])); return np.stack([a,u,np.cross(a,u)])
