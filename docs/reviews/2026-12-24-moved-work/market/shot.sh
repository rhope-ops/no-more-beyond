#!/bin/bash
# shot.sh v W H spp "cam" "target" fov out [exposure]
cd /tmp/claude-0/s/709436638306/scratchpad/mk; nice ./pt $1 $2 $3 $4 $5 $6 $7 $8.f32 && python3 - $2 $3 $8 ${9:-1} <<'P'
import numpy as np,sys
from PIL import Image
from scipy.ndimage import gaussian_filter
W,H=int(sys.argv[1]),int(sys.argv[2]);c=np.fromfile(sys.argv[3]+'.f32',np.float32).reshape(H,W)*float(sys.argv[4]);from scipy.ndimage import median_filter
m=median_filter(c,3);c=np.where(c>m*1.7+.01,m,c)
c=c+.06*gaussian_filter(np.minimum(c,8),W/160)+.03*gaussian_filter(np.minimum(c,8),W/40);x=c*.9;y=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);Image.fromarray((np.clip(y,0,1)**(1/2.2)*255).astype(np.uint8)).save(sys.argv[3]+'.png')
P
