import sys; sys.path.insert(0,'.'); from look import *
for n,(p,d) in {'exu-ship1':(0,230),'mma-ship1':(0,190)}.items():
    for v,dr in {'a':(.7,-.75,.35),'b':(.75,.3,-.6)}.items():
        reset(640,360,16); world((.5,.6,.7),.25); sun((-.3,.7,-.6),4); P,C,M=game('src/'+n); mesh('g',P,np.arange(len(P)).reshape(-1,3),clay('c',(.45,.45,.45)),False); q=np.array(dr); q=q/np.linalg.norm(q)*d*1.3; cam(q,(0,0,0),45); shoot(f'/tmp/claude-0/s/709436638306/scratchpad/reach/ref-{n}-{v}.jpg')
