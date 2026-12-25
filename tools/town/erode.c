// Rain running down the hills: carves gullies and lays the dirt in the valleys. gcc -O3 -march=native -shared -fPIC -o erode.so erode.c -lm
#include <math.h>
#include <stdlib.h>
static unsigned s=12345; static float rnd(void){ s^=s<<13; s^=s>>17; s^=s<<5; return (s>>8)/16777216.f; }
void erode(float*h,const float*soft,int n,int drops){
  for(int d=0;d<drops;d++){ float x=rnd()*(n-3)+1,y=rnd()*(n-3)+1,dx=0,dy=0,v=1,w=1,sed=0;
    for(int k=0;k<64;k++){ int i=(int)x,j=(int)y; if(i<2||j<2||i>n-4||j>n-4)break; float u=x-i,t=y-j; float*p=h+j*n+i; float a=p[0],b=p[1],c=p[n],e=p[n+1];
      float gx=(b-a)*(1-t)+(e-c)*t,gy=(c-a)*(1-u)+(e-b)*u,H=a*(1-u)*(1-t)+b*u*(1-t)+c*(1-u)*t+e*u*t; if(H<0.5f)break;
      dx=dx*.08f-gx*.92f; dy=dy*.08f-gy*.92f; float l=sqrtf(dx*dx+dy*dy); if(l<1e-5f)break; dx/=l;dy/=l; float nx=x+dx,ny=y+dy; int I=(int)nx,J=(int)ny; if(I<1||J<1||I>n-3||J>n-3)break; float U=nx-I,V=ny-J; float*q=h+J*n+I;
      float N=q[0]*(1-U)*(1-V)+q[1]*U*(1-V)+q[n]*(1-U)*V+q[n+1]*U*V, dh=N-H, sf=soft[j*n+i]; float cap=fmaxf(-dh,.01f)*v*w*4.f;
      if(sed>cap||dh>0){ float dep=dh>0?fminf(dh,sed):(sed-cap)*.3f; sed-=dep; p[0]+=dep*(1-u)*(1-t);p[1]+=dep*u*(1-t);p[n]+=dep*(1-u)*t;p[n+1]+=dep*u*t; }
      else { float er=fminf((cap-sed)*.3f*sf,-dh); for(int b2=-2;b2<=2;b2++)for(int a2=-2;a2<=2;a2++){ float r=2.6f-sqrtf(a2*a2+b2*b2); if(r>0)h[(j+b2)*n+i+a2]-=er*r/26.f; } sed+=er; }
      v=sqrtf(fmaxf(v*v-dh*4.f,.01f)); if(v>4)v=4; w*=.985f; x=nx;y=ny; } } }
