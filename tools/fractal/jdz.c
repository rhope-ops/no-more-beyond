// Julia deep-zoom loop renderer for the NMB title fractal (assets/menu-fractal.mp4).
// Zooms forever into the repelling fixed point alpha of f(z)=z^2+c. Near alpha the Julia set is self-similar
// under the multiplier lambda=2*alpha, so zooming by L=lambda^n (scale |L|, turn arg L) over one loop lands on the
// same picture: a seamless spiral descent. Small R0 (0.003) keeps the seam below visible error.
// Build: gcc -O3 -march=native -fopenmp -o jdz tools/fractal/jdz.c -lm
// Usage: jdz MODE CRE CIM N SIZE FRAMES R0 MAXIT [FRAME0 FRAME1] > raw rgb24 frames on stdout
//   MODE 0 remaster (grey, takes a tint), 1 tactical neon (the shipped menu loop), 2 chaotic.
// Shipped menu loop (Nov 8): 2160 px master, then 1080 px for the game:
//   ./jdz 1 -0.190325 0.6908 28 2160 240 0.003 400 | ffmpeg -f rawvideo -pix_fmt rgb24 -s 2160x2160 -r 30 -i - \
//     -c:v libx264 -crf 18 -pix_fmt yuv420p master.mp4
//   ffmpeg -i master.mp4 -vf scale=1080:1080:flags=lanczos -c:v libx264 -crf 24 -pix_fmt yuv420p -movflags +faststart assets/menu-fractal.mp4
// Other variants: remaster 0 -0.254728 0.672134 35 (maxit 2000), chaotic 2 -0.227295 0.714197 18 (maxit 2000).
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <complex.h>
#include <string.h>

static double clamp01(double x){return x<0?0:(x>1?1:x);}
static double smooth(double a,double b,double x){x=clamp01((x-a)/(b-a));return x*x*(3-2*x);}

int main(int argc,char**argv){
  int mode=atoi(argv[1]);double cre=atof(argv[2]),cim=atof(argv[3]);int n=atoi(argv[4]);
  int S=atoi(argv[5]);int F=atoi(argv[6]);double R0=atof(argv[7]);int maxit=atoi(argv[8]);
  int f0=argc>9?atoi(argv[9]):0,f1=argc>10?atoi(argv[10]):F;
  double complex c=cre+cim*I;
  double complex a=(1-csqrt(1-4*c))/2;            // alpha fixed point
  double complex lam=2*a, L=cpow(lam,n);
  double lnL=log(cabs(L)), argL=carg(L);
  unsigned char*buf=malloc((size_t)S*S*3);
  for(int fr=f0;fr<f1;fr++){
    double t=(double)fr/F;
    // view: z = a + R0 * exp(-t*(lnL + i argL)) * w,  w in [-1,1]^2
    double complex k=R0*cexp(-t*(lnL+I*argL));
    double px=2.0*cabs(k)/S;                        // pixel size in z units
    #pragma omp parallel for schedule(dynamic,4)
    for(int y=0;y<S;y++){
      for(int x=0;x<S;x++){
        double complex w=((x+.5)/S*2-1)+((y+.5)/S*2-1)*I;
        double complex z=a+k*w, dz=1;
        int i;double r2=0;double trap=1e9;
        for(i=0;i<maxit;i++){
          dz=2*z*dz; z=z*z+c; r2=creal(z)*creal(z)+cimag(z)*cimag(z);
          double tr=fabs(creal(z)*cimag(z)); if(tr<trap)trap=tr;
          if(r2>1e8)break;
        }
        double R=0,G=0,B=0;
        double rr=sqrt((double)x/S*2-1)*0; (void)rr;
        double dw=hypot((x+.5)/S*2-1,(y+.5)/S*2-1); // radius in view units (0 centre .. 1.41 corner)
        if(i<maxit){
          double az=sqrt(r2);
          double de=az*log(az)/cabs(dz);              // distance to the set, z units
          double dp=de/px;                            // ... in pixels
          double nu=i+1-log(log(az)/log(2))/log(2);   // smooth escape count
          double ph=fmod(nu,(double)n)/n;             // band phase, period n keeps the loop seamless
          if(mode==0){                                // remaster: grey filaments, soft fill, white heart
            double edge=1-smooth(0,1.1,dp);              // thin bright outline
            double body=smooth(0,.6,dp)*(1-smooth(.6,3.5,dp))*.42; // grey fill just inside the outline band
            double halo=exp(-dp/5)*.16;
            double v=clamp01(edge*.95+body+halo);
            R=G=B=v;
          }else if(mode==1){                          // tactical neon: cyan filaments, white cores, contour bands
            double core=1-smooth(0,1.1,dp), line=1-smooth(0,2.8,dp), halo=exp(-dp/14);
            double band=fabs(ph-.5)*2; double contour=(1-smooth(0,.035,fabs(fmod(nu,1.0)-.5)*2-0.965+0.035))*0; (void)contour;
            double tick=1-smooth(0.0,0.06,fabs(ph-.5)); // one thin contour per band period
            double fill=.05+.06*band;
            R= .25*line*.25 + core*.95 + fill*.25 + tick*.05;
            G= line*.80 + core*.97 + halo*.18 + fill*.9 + tick*.22;
            B= line*.95 + core*1.0 + halo*.24 + fill*1.0 + tick*.26;
            // a faint NVN violet in the deep gaps
            double gap=smooth(8,40,dp); R+=gap*.05; B+=gap*.06;
          }else{                                       // chaotic: escape bands interfere with an orbit trap; cool palette only
            double line=1-smooth(0,1.4,dp), halo=exp(-dp/5);
            double tr=log(trap+1e-12);
            double s1=.5+.5*sin(6.2831853*ph*3 + tr*1.9);
            double s2=.5+.5*sin(6.2831853*ph*2 - tr*2.7 + 1.3);
            double e=clamp01(line+halo*.5);
            double bg=1-e;
            R= e*(.62+.38*s2) + bg*(.10*s2 + .06*s1*s2);
            G= e*(.88+.12*s1) + bg*(.05*s1);
            B= e*1.0          + bg*(.14+.16*s1*s2);
            double spark=smooth(.86,1,s1*s2)*(.4+.6*e); R+=spark*.5; G+=spark*.45; B+=spark*.4;
            double vein=1-smooth(0,.05,fabs(s1-.5)); R+=bg*vein*.10; G+=bg*vein*.22; B+=bg*vein*.28;
          }
        }else{                                         // inside: near-black
          R=G=B=0.0;
          if(mode==1){G=.01;B=.015;}
        }
        // heart of the spiral: soft light at the centre, as in the original
        double heart=exp(-dw*dw/0.012);
        if(mode==0){R+=heart*.5;G+=heart*.5;B+=heart*.5;}
        else if(mode==1){R+=heart*.55;G+=heart*.75;B+=heart*.8;}
        else {R+=heart*.6;G+=heart*.65;B+=heart*.75;}
        unsigned char*p=buf+((size_t)y*S+x)*3;
        p[0]=(unsigned char)(255*clamp01(R));p[1]=(unsigned char)(255*clamp01(G));p[2]=(unsigned char)(255*clamp01(B));
      }
    }
    fwrite(buf,1,(size_t)S*S*3,stdout);
  }
  return 0;
}
