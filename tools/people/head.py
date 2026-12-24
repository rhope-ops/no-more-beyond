"""The head and the hands of one person: a fine mesh with painted skin, brows and stubble, and the hair as strands. Space of the page (body.py)."""
import bpy,numpy as np,source as mh,body,view,cloth
from body import B,WT
from cloth import sm,relax,normals
def mask(*names,p=1.):
    d=sum(np.linalg.norm(mh.T(n),axis=1) for n in names);return np.clip(d/(d.max()*p),0,1)
both=lambda t,n:[f'{t}/{s}-{n}' for s in 'lr']
EAR=np.clip(mask(*both('ears','ear-wing-incr'))*3,0,1);BODY=np.unique([i for f in mh.G['body'] for i in f])
def noise3(P,f,seed=0):
    """value noise, -1..1"""
    q=np.asarray(P)*f+seed*17.13;i=np.floor(q).astype(np.int64);u=q-i;u=u*u*(3-2*u);r=0
    for a in(0,1):
        for b in(0,1):
            for c in(0,1):
                h=(i[:,0]+a)*374761393+(i[:,1]+b)*668265263+(i[:,2]+c)*2147483647;h=(h^(h>>13))*1274126177&0xffffffff;h=((h^(h>>16))&0xffff)/65535
                r=r+h*np.where(a,u[:,0],1-u[:,0])*np.where(b,u[:,1],1-u[:,1])*np.where(c,u[:,2],1-u[:,2])
    return r*2-1
def fbm(P,f,n=4,seed=0):return sum(noise3(P,f*2**k,seed+k)*.5**k for k in range(n))/1.9
class Head:
    def __init__(s,Q,H,look):
        s.Q,s.H,s.look=Q,H,look;s.eye=(H[B['eyeL']]+H[B['eyeR']])/2;hb=Q[BODY][WT[BODY][:,B['head']]>.9];s.top=hb[:,1].max();s.c=np.array([(hb[:,0].max()+hb[:,0].min())/2-.008,s.eye[1]+.02,0])
        s.wide=np.abs(hb[:,2]).max();e=EAR>.6;s.ear=np.array([Q[e][:,0].mean(),Q[e][:,1].mean(),np.abs(Q[e][:,2]).mean()]);s.r=s.top-s.c[1]
        u=mask('mouth/mouth-upperlip-volume-incr','mouth/mouth-upperlip-volume-decr');l=mask('mouth/mouth-lowerlip-volume-incr','mouth/mouth-lowerlip-volume-decr');s.lips=np.clip((u+l)*1.6,0,1);m=s.lips>.7;s.mouth=Q[m].mean(0)
    def line(s,P):
        """height over the hairline in metres, positive = hair grows here"""
        L=s.look;a=np.degrees(np.arctan2(np.abs(P[:,2]),P[:,0]-s.c[0]));ey=s.eye[1];front=ey+.068+L.get('back',0)*.03
        kx=[0,18,34,48,62,74,86,96,112,135,180];ky=np.array([front,front+.001+L.get('back',0)*.010,front-.006+L.get('back',0)*.012,front-.026,ey+.004,ey-.012-L.get('burn',0)*.02,s.ear[1]+.012,s.ear[1]+.010,s.ear[1]-.012,s.ear[1]-.044,s.ear[1]-.054])
        return P[:,1]-np.interp(a,kx,ky)+.0025*noise3(P,90,3)
    def paint(s,P,N,at):
        """colour (linear) of the skin at the points P. at: arrays of masks at these points"""
        L=s.look;b=np.array(L['skin']);k=b.mean();C=np.tile(b,(len(P),1))*(1+.05*fbm(P,28,4)[:,None]+.035*fbm(P,220,2,5)[:,None]);fair=np.clip((k-.12)/.4,0,1)
        g=lambda c,r:np.exp(-(((P*[1,1,1]-c)/r)**2).sum(1));e=s.eye;mo=s.mouth;red=np.zeros(len(P))
        for z in(-1,1):
            red+=.75*g([e[0]-.005,e[1]-.042,z*.045],[.035,.022,.022]);red+=.5*at['ear']*(P[:,2]*z>0)
        tip=np.array([mo[0]+.014,e[1]-.040,0]);red+=.75*g(tip,[.02,.013,.018])+.3*g([mo[0],mo[1]-.035,0],[.02,.014,.02]);red+=at['knuckle']*.5+at['palm']*.35
        C*=1+red[:,None]*(np.array([.10,-.17,-.16])*(.35+.65*fair));C*=1+(.05*g([e[0],e[1]+.055,0],[.05,.025,.05]))[:,None]*np.array([.3,.1,-.6])
        for z in(-1,1):C*=1-(g([e[0]+.012,e[1]-.013,z*abs(s.H[B['eyeL']][2])*.92],[.02,.0085,.017])*(.16+.12*L.get('tired',0)))[:,None]*np.array([.75,1.1,.85])
        C*=1-(L.get('freckle',0)*sm(.34,.6,fbm(P,310,2,9))*(g([e[0],e[1]-.03,0],[.06,.035,.06])))[:,None]*np.array([.3,.45,.55])
        lip=at['lip'][:,None]*L.get('lip',.75);C=C*(1-lip)+C*lip*(np.array([.92,.60,.60])*fair+np.array([.80,.62,.66])*(1-fair))
        hc=np.array(L['hair']);st=L.get('stubble',0)
        if st:
            a=np.degrees(np.arctan2(np.abs(P[:,2]),P[:,0]-s.c[0]));cheek=np.interp(a,[0,20,35,55,75,95],[mo[1]+.026,mo[1]+.022,mo[1]+.004,mo[1]+.006,s.ear[1]-.015,s.ear[1]+.02]);z=sm(.006,-.012,P[:,1]-cheek)*sm(110,80,a)*sm(mo[1]-.085,mo[1]-.055,P[:,1])*(1-at['lip'])*(1-.55*g([mo[0]+.01,mo[1]-.014,.022],[.02,.007,.011])-.55*g([mo[0]+.01,mo[1]-.014,-.022],[.02,.007,.011]))
            z=np.clip(z,0,1)*st*(.62+.38*noise3(P,900,2));C=C*(1-z[:,None])+(hc*.6+C*.25)*z[:,None]
        if not L.get('bald'):
            z=(.55*sm(-.013,.002,s.line(P)+.004*noise3(P,420,4)+.003*noise3(P,1300,5))+.45*sm(-.004,.010,s.line(P)))*(P[:,1]>e[1]-.09)*(1-sm(.55,.9,at['ear']))*L.get('dense',.85)*at['head'];C=C*(1-z[:,None])+(hc*.55+C*.1)*z[:,None]
        elif L['bald']<1:
            z=sm(-.01,.02,s.line(P))*L.get('dense',.3)*at['head']*(1-at['ear'])*(.7+.3*noise3(P,700,4));C=C*(1-z[:,None])+(hc*.4+C*.35)*z[:,None]
        rim=at['lid'];C*=1-rim[:,None]*np.array([.55,.68,.68]);b=at['bag'][:,None];C=C*(1-b)+np.array([.020,.007,.006])*b;return np.clip(C,.002,.95)
    def masks(s):
        W=WT;hd=W[:,[B[b] for b in('head','neck','jaw','eyeL','eyeR','lidUL','lidUR','lidDL','lidDR')]].sum(1);hn=W[:,[i for i,b in enumerate(body.BONES) if b[:-1]=='hand' or b[0]=='f' and b[1].isdigit()]].sum(1)
        A={'ear':np.clip(EAR*1.5,0,1),'lip':sm(.25,.6,s.lips),'head':sm(.3,.7,hd),'lid':np.zeros(len(WT)),'knuckle':np.zeros(len(WT)),'palm':np.zeros(len(WT)),'nail':np.zeros(len(WT)),'bag':getattr(s,'bag',np.zeros(len(WT)))}
        for q in 'LR':
            j=B['eye'+q];d=np.linalg.norm(s.Q-s.H[j],axis=1);A['lid']+=sm(.0142,.0128,d)*(hd>.5)
            for a in range(2,6):
                for c in(1,2):A['knuckle']+=np.exp(-(np.linalg.norm(s.Q-s.H[B[f'f{a}{c}{q}']],axis=1)/.011)**2)
        s.A=A;return A
    def mesh(s,keep,div=2):
        """the fine skin where keep(points) is true"""
        A=s.masks();F=[(f,t) for f,t in zip(mh.G['body'],mh.GT['body']) if all(keep[i] for i in f)];ids=np.unique([i for f,_ in F for i in f]);m={int(i):k for k,i in enumerate(ids)};me=bpy.data.meshes.new('skin');me.from_pydata(view.tob(s.Q[ids]).tolist(),[],[[m[i] for i in f] for f,_ in F])
        uv=me.uv_layers.new(name='UVMap').data;c=0
        for f,t in F:
            for j in t:uv[c].uv=mh.VT[j];c+=1
        o=bpy.data.objects.new('skin',me);bpy.context.collection.objects.link(o)
        for n,w in [(b,WT[ids,i]) for i,b in enumerate(body.BONES)]+[('_'+k,a[ids]) for k,a in A.items()]:
            if w.max()>1e-3:
                g=o.vertex_groups.new(name=n)
                for v in np.nonzero(w>1e-3)[0]:g.add([int(v)],float(min(1,w[v])),'REPLACE')
        cloth.sel(o);md=o.modifiers.new('s','SUBSURF');md.levels=div;md.render_levels=div;bpy.ops.object.modifier_apply(modifier='s');me=o.data;P=cloth.pos(o);at={k:group(o,'_'+k) for k in A}
        N=np.empty(len(P)*3,np.float32);me.vertices.foreach_get('normal',N);N=view.fromb(N.reshape(-1,3));C=s.paint(P,N,at);por=.00022*noise3(P,520,1)+.00012*noise3(P,1100,2);cloth.put(o,P+N*(por*(1-at['lid']))[:,None]);color(o,C);me.shade_smooth();s.P,s.N,s.A_head,s.A_ear=cloth.pos(o),N,at['head'],at['ear'];return o
def group(o,n):
    r=np.zeros(len(o.data.vertices));g=o.vertex_groups.get(n)
    if g is None:return r
    i=g.index
    for v in o.data.vertices:
        for e in v.groups:
            if e.group==i:r[v.index]=e.weight
    return r
def color(o,C,name='Col'):
    a=o.data.color_attributes.get(name) or o.data.color_attributes.new(name,'FLOAT_COLOR','POINT');a.data.foreach_set('color',np.c_[C,np.ones(len(C))].astype(np.float32).ravel());material(o,name)
def material(o,name='Col',rough=.6):
    m=bpy.data.materials.new(o.name);m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];n=t.nodes.new('ShaderNodeVertexColor');n.layer_name=name;t.links.new(n.outputs[0],b.inputs[0]);b.inputs['Roughness'].default_value=rough;o.data.materials.clear();o.data.materials.append(m)
