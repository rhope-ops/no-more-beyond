"""Reader of the CMU recordings (BVH). World turns and places of the joints in the space of the page: x ahead, y up, z right; metres"""
import numpy as np
S=np.array([[0,0,1],[0,1,0],[-1,0,0.]])
UNIT=.0254/.45 # one unit of the recordings is 1/0.45 inch
def euler(z,y,x):
    z,y,x=map(np.radians,(z,y,x));c,s=np.cos,np.sin;o=np.zeros_like(z);i=np.ones_like(z);m=lambda *r:np.stack([np.stack(q,-1) for q in r],-2);return m((c(z),-s(z),o),(s(z),c(z),o),(o,o,i))@m((c(y),o,s(y)),(o,i,o),(-s(y),o,c(y)))@m((i,o,o),(o,c(x),-s(x)),(o,s(x),c(x)))
class Clip:
    def __init__(s,path,step=4):
        L=open(path).read().split('MOTION');s.J=[];s.par=[];s.off=[];s.ch=[];st=[]
        for l in L[0].splitlines():
            a=l.split()
            if not a:continue
            if a[0] in('ROOT','JOINT','End'):st.append(len(s.J));s.J.append(a[1] if a[0]!='End' else s.J[-1]+'_end');s.par.append(st[-2] if len(st)>1 else -1);s.off.append([0,0,0]);s.ch.append(0)
            elif a[0]=='OFFSET':s.off[st[-1]]=[float(x) for x in a[1:]]
            elif a[0]=='CHANNELS':s.ch[st[-1]]=int(a[1])
            elif a[0]=='}':st.pop()
        M=np.array([[float(x) for x in l.split()] for l in L[1].splitlines()[3:] if l.strip()]);M=np.concatenate([M[:1],M[1::step]]);n=len(M);s.fps=120/step;c=0;s.R=np.zeros((n,len(s.J),3,3));s.P=np.zeros((n,len(s.J),3));i=dict()
        for j,p in enumerate(s.par):
            pos=np.array(s.off[j])[None].repeat(n,0);R=np.tile(np.eye(3),(n,1,1))
            if s.ch[j]==6:pos=M[:,c:c+3];c+=3
            if s.ch[j]:R=euler(M[:,c],M[:,c+1],M[:,c+2]);c+=3
            if p<0:s.R[:,j]=R;s.P[:,j]=pos
            else:s.R[:,j]=s.R[:,p]@R;s.P[:,j]=s.P[:,p]+np.einsum('nij,nj->ni',s.R[:,p],pos)
        s.P=(s.P@S.T)*UNIT;s.R=S@s.R@S.T;s.i={k:v for v,k in enumerate(s.J)};s.T0,s.P0=s.R[0],s.P[0];s.R,s.P=s.R[1:],s.P[1:]
    def __getitem__(s,k):return s.P[:,s.i[k]]
