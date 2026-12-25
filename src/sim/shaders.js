// The water, as shaders. Lengths are in cells, velocities in metres per second, time in seconds.
//
// The tank is a box of Nx * Ny * Nz cells; its walls end at the rim, uRim cells up, and above that the box is open.
// A box of numbers lives in a flat picture as slices along z, one tile per slice with an empty border of one pixel.
// The grid is staggered: at index (i,j,k) stand the flow through the left, lower and front face of cell (i,j,k).

export const GRID = `
uniform ivec4 uG;      // Nx, Ny, Nz, tiles per row
uniform ivec2 uT;      // tile pitch
uniform int uRim;
ivec2 tile(int k){return ivec2(k%uG.w,k/uG.w)*uT+1;}
ivec2 at(ivec3 c){return tile(c.z)+c.xy;}
bool wallX(int i,int j){return (i==0||i==uG.x)&&j<uRim;}
bool wallZ(int k,int j){return (k==0||k==uG.z)&&j<uRim;}
`

/** One quad per slice. */
export const SLICES = `${GRID}
uniform vec2 uAtlas;
uniform ivec2 uSpan;
uniform int uFrom;             // 1: the tile's border too
flat out ivec2 o0,oU,oD;
flat out int vk;
void main(){
  int k=gl_InstanceID;vk=k;
  o0=tile(k);oU=tile(k+1);oD=k==0?tile(uG.z+1):tile(k-1);
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);
  gl_Position=vec4((vec2(o0-uFrom)+q*vec2(uSpan+uFrom))/uAtlas*2.-1.,0.,1.);
}`

const CELL = `${GRID}
flat in ivec2 o0,oU,oD;
flat in int vk;
`

// ---------------------------------------------------------------- particles to grid

/**
 * Every particle belongs to the eight cell centres around it: four in the slice below it, four in the slice above. Strokes are what costs here, so it gets one,
 * a square of 2 x 2 pixels on four sheets at once: sheets 0 and 1 take the lower slice, 2 and 3 the upper. There is one tile for every lower slice; MERGE adds up.
 */
const STROKE = `
uniform sampler2D uP;
uniform vec2 uAtlas;
flat out ivec4 vPx;
flat out vec4 vF;
vec2 stroke(int n,vec2 corner){
  int w=textureSize(uP,0).x;
  ivec2 t=ivec2(n%w,n/w);
  vec4 p=texelFetch(uP,t,0);
  vec3 c=floor(p.xyz-.5);                      // the lower of the two centres on each axis
  vPx=ivec4(tile(clamp(int(c.z)+1,0,uG.z))+ivec2(c.xy),t);
  vF=vec4(p.xyz-.5-c,p.w);
  return p.w>=1.?vec2(9.):(vec2(vPx.xy)+corner)/uAtlas*2.-1.;
}`
export const SPLAT_V = `${GRID}${STROKE}
void main(){gl_PointSize=2.;gl_Position=vec4(stroke(gl_VertexID,vec2(1.)),0.,1.);}`
/** The same as squares of two triangles. Direct3D is quicker with these: it has no points larger than a pixel. */
export const TILES_V = `${GRID}${STROKE}
void main(){gl_Position=vec4(stroke(gl_InstanceID,vec2(gl_VertexID&1,gl_VertexID>>1)*2.),0.,1.);}`

export const SPLAT_F = `
uniform sampler2D uA,uB,uC;
flat in ivec4 vPx;
flat in vec4 vF;
layout(location=0) out vec4 a0;
layout(location=1) out vec4 a1;
layout(location=2) out vec4 b0;
layout(location=3) out vec4 b1;
void main(){
  vec2 e=vF.xy-vec2(ivec2(gl_FragCoord.xy)-vPx.xy),h=max(1.-abs(e),0.);    // from the centre to the particle
  float w=h.x*h.y,z=vF.z,wa=w*(1.-z),wb=w*z;
  vec4 A=texelFetch(uA,vPx.zw,0),B=texelFetch(uB,vPx.zw,0),C=texelFetch(uC,vPx.zw,0);
  vec3 low=vec3(A.x-dot(A.yzw,vec3(e,z)),B.x-dot(B.yzw,vec3(e,z)),C.x-dot(C.yzw,vec3(e,z))),up=low+vec3(A.w,B.w,C.w);
  a0=vec4(low*wa,wa);a1=vec4(vec3(e,z)*wa,vF.w*wa);
  b0=vec4(up*wb,wb);b1=vec4(vec3(e,z-1.)*wb,vF.w*wb);
}`
export const MERGE = `${CELL}
uniform sampler2D uA0,uA1,uB0,uB1;
layout(location=0) out vec4 s0;
layout(location=1) out vec4 s1;
void main(){
  ivec2 P=ivec2(gl_FragCoord.xy),U=P-o0+oU;
  s0=texelFetch(uA0,U,0)+texelFetch(uB0,P,0);
  s1=texelFetch(uA1,U,0)+texelFetch(uB1,P,0);
}`

// ---------------------------------------------------------------- on the grid

/** Velocity through each face, from the water in the two cells it parts. Where one of them is empty the other speaks alone, so the surface knows what lies just above it. */
export const NORMALISE = `${CELL}
uniform sampler2D uS0,uS1;
out vec4 o;
void main(){
  ivec2 P=ivec2(gl_FragCoord.xy),q=P-o0;
  vec4 a=texelFetch(uS0,P,0),x=texelFetch(uS0,P-ivec2(1,0),0),y=texelFetch(uS0,P-ivec2(0,1),0),z=texelFetch(uS0,q+oD,0);
  vec3 m=a.www+vec3(x.w,y.w,z.w);
  o=vec4((a.xyz+vec3(x.x,y.y,z.z))/max(m,1e-4),a.w>1e-3?texelFetch(uS1,P,0).w/a.w:0.);
}`

/** Thick stuff drags its neighbours along, and the glass holds on to it. One sweep of many towards the answer. */
export const THICK = `${CELL}
uniform sampler2D uU,uV,uPhi;    // as gathered; as far as we are
uniform float uK;                // how far motion spreads in one step, in cells squared
out vec4 o;
void main(){
  ivec2 P=ivec2(gl_FragCoord.xy),q=P-o0;
  ivec3 c=ivec3(q,vk);
  vec4 u=texelFetch(uU,P,0);
  ivec2 N[6]=ivec2[6](P+ivec2(1,0),P-ivec2(1,0),P+ivec2(0,1),P-ivec2(0,1),q+oU,q+oD);
  ivec3 D[6]=ivec3[6](ivec3(1,0,0),ivec3(-1,0,0),ivec3(0,1,0),ivec3(0,-1,0),ivec3(0,0,1),ivec3(0,0,-1));
  vec3 s=vec3(0.);float n=0.;
  for(int i=0;i<6;i++){
    ivec3 e=c+D[i];
    bool out_=e.x<0||e.x>=uG.x||e.y<0||e.z<0||e.z>=uG.z;
    if(out_){if(c.y<uRim)n+=1.6;continue;}                          // the glass stands still
    if(e.y<uG.y&&texelFetch(uPhi,N[i],0).r<.6){s+=texelFetch(uV,N[i],0).xyz;n+=1.;}
  }
  o=vec4((u.xyz+s*uK)/(1.+n*uK),u.w);
}`

/** Distance to the surface, from the mean place of the particles near a cell (after Zhu and Bridson), the means gathered over the cell and its six neighbours. Negative in the water.
 *  How far the mean lies from the middle of the cell says how far the surface is: worked out for a flat surface and turned round (half a cell: right at it). */
export const SURFACE = `${CELL}
uniform sampler2D uS0,uS1;
uniform float uRho;
out float o;
vec4 near(ivec2 P){return vec4(texelFetch(uS1,P,0).xyz,texelFetch(uS0,P,0).w);}
void main(){
  ivec2 P=ivec2(gl_FragCoord.xy),q=P-o0;
  ivec3 c=ivec3(q,vk);
  vec4 m=near(P)*2.;
  vec4 a=near(P+ivec2(1,0)),b=near(P-ivec2(1,0));m+=vec4(a.xyz+vec3(a.w,0.,0.),a.w)+vec4(b.xyz-vec3(b.w,0.,0.),b.w);
  a=near(P+ivec2(0,1));b=near(P-ivec2(0,1));m+=vec4(a.xyz+vec3(0.,a.w,0.),a.w)+vec4(b.xyz-vec3(0.,b.w,0.),b.w);
  a=near(q+oU);b=near(q+oD);m+=vec4(a.xyz+vec3(0.,0.,a.w),a.w)+vec4(b.xyz-vec3(0.,0.,b.w),b.w);
  if(m.w<2e-2){o=1.;return;}
  vec3 d=m.xyz/m.w;
  if((c.x==0||c.x==uG.x-1)&&c.y<uRim)d.x=0.;      // a wall cuts off half of a cell's neighbours: that is not a slope
  if((c.z==0||c.z==uG.z-1)&&c.y<uRim)d.z=0.;
  if(c.y==0)d.y=max(d.y,0.);
  float l=length(d),f=l<.5?log(max(l+l,1e-3))*.62:min(l*1.2-.6,1.);
  // A tight clump on the corner of a cell is far from every middle and would pass for air. Where it is crowded it is water, wherever the middle lies.
  float rho=texelFetch(uS0,P,0).w*uRho;
  o=clamp(min(f,.8-rho),-1.,1.);
}`

/** What each cell of water has to satisfy: how much runs into it, and how many ways out it has. Air counts by how near its surface is. */
export const EQUATIONS = `${CELL}
uniform sampler2D uU,uPhi,uS0;
uniform vec3 uF;       // force * dt
uniform float uRho;
uniform vec3 uPush;    // how much of it in one step; what is let pass; how much of a thinning
out vec4 o;
float air=0.;
float open(float a,float b){if(b<0.)return 1.;air+=1.;return 1./clamp(a/(a-b),.12,1.);}
void main(){
  ivec2 P=ivec2(gl_FragCoord.xy),q=P-o0;
  ivec3 c=ivec3(q,vk);
  float f=texelFetch(uPhi,P,0).r;
  if(f>=0.){o=vec4(0.);return;}
  vec3 u=texelFetch(uU,P,0).xyz+uF;
  float r=texelFetch(uU,P+ivec2(1,0),0).x+uF.x,t=texelFetch(uU,P+ivec2(0,1),0).y+uF.y,b=texelFetch(uU,q+oU,0).z+uF.z;
  float d=0.;
  bool l=wallX(c.x,c.y),R=wallX(c.x+1,c.y),g=c.y==0,F=wallZ(c.z,c.y),B=wallZ(c.z+1,c.y);
  if(l)u.x=0.;else d+=c.x==0?open(f,1.):open(f,texelFetch(uPhi,P-ivec2(1,0),0).r);
  if(R)r=0.;else d+=c.x==uG.x-1?open(f,1.):open(f,texelFetch(uPhi,P+ivec2(1,0),0).r);
  if(g)u.y=0.;else d+=open(f,texelFetch(uPhi,P-ivec2(0,1),0).r);
  d+=c.y==uG.y-1?open(f,1.):open(f,texelFetch(uPhi,P+ivec2(0,1),0).r);
  if(F)u.z=0.;else d+=c.z==0?open(f,1.):open(f,texelFetch(uPhi,q+oD,0).r);
  if(B)b=0.;else d+=c.z==uG.z-1?open(f,1.):open(f,texelFetch(uPhi,q+oU,0).r);
  // Water that is packed too densely has to spread, and water that is too thin inside to close up: nothing may vanish. That is a second
  // equation of the same kind, for a small shift of the particles; it never touches their speed, so it cannot feed the waves.
  float rho=texelFetch(uS0,P,0).w*uRho;
  if(l)rho*=1.142857;if(R)rho*=1.142857;if(g)rho*=1.142857;if(F)rho*=1.142857;if(B)rho*=1.142857;
  float e=rho-1.;
  e=e>0.?min(max(e-uPush.y,0.),6.):air<.5?max(min(e+uPush.y,0.),-.5)*uPush.z:0.;     // thin only counts where there is water all round
  o=vec4(-(r-u.x+t-u.y+b-u.z),1./d,e*uPush.x,0.);
}`

/** One sweep over both unknowns, pressure (rg) and shift (ba), with Chebyshev's acceleration: the newest value first, then the one before. */
export const PRESSURE = `${CELL}
uniform sampler2D uQ,uE;
uniform float uW;
uniform vec4 uKeep;
out vec4 o;
void main(){
  ivec2 P=ivec2(gl_FragCoord.xy),q=P-o0;
  vec4 e=texelFetch(uE,P,0),p=texelFetch(uQ,P,0)*uKeep;
  vec2 n=texelFetch(uQ,P+ivec2(1,0),0).rb+texelFetch(uQ,P-ivec2(1,0),0).rb+texelFetch(uQ,P+ivec2(0,1),0).rb+texelFetch(uQ,P-ivec2(0,1),0).rb
        +texelFetch(uQ,q+oU,0).rb+texelFetch(uQ,q+oD,0).rb;
  vec2 x=((n*uKeep.rb+e.xz)*e.y-p.ga)*uW+p.ga;
  o=e.y==0.?vec4(0.):vec4(x.x,p.r,x.y,p.b);
}`

export const PROJECT = `${CELL}
uniform sampler2D uU,uPhi,uQ,uS0;
uniform vec3 uF;
uniform float uRho;
layout(location=0) out vec4 o;
layout(location=1) out vec4 oD_;
layout(location=2) out vec4 oS;
float push(float fa,float fb,float pa,float pb){     // from cell a (before the face) to cell b (behind it)
  if(fa<0.)return fb<0.?pb-pa:-pa/clamp(fa/(fa-fb),.12,1.);
  return fb<0.?pb/clamp(fb/(fb-fa),.12,1.):0.;
}
void main(){
  ivec2 P=ivec2(gl_FragCoord.xy),q=P-o0;
  ivec3 c=ivec3(q,vk);
  vec4 u0=texelFetch(uU,P,0);
  bool in_=c.x<uG.x&&c.y<uG.y&&c.z<uG.z;
  float f=in_?texelFetch(uPhi,P,0).r:1.;
  vec2 p=texelFetch(uQ,P,0).rb,px=texelFetch(uQ,P-ivec2(1,0),0).rb,py=texelFetch(uQ,P-ivec2(0,1),0).rb,pz=texelFetch(uQ,q+oD,0).rb;
  float fx=c.x>0?texelFetch(uPhi,P-ivec2(1,0),0).r:1.,fy=c.y>0?texelFetch(uPhi,P-ivec2(0,1),0).r:1.,fz=c.z>0?texelFetch(uPhi,q+oD,0).r:1.;
  if(c.y>=uG.y||c.z>=uG.z)fx=1.;if(c.x>=uG.x||c.z>=uG.z)fy=1.;if(c.x>=uG.x||c.y>=uG.y)fz=1.;
  vec3 u=u0.xyz+uF-vec3(push(fx,f,px.x,p.x),push(fy,f,py.x,p.x),push(fz,f,pz.x,p.x));
  vec3 m=-vec3(push(fx,f,px.y,p.y),push(fy,f,py.y,p.y),push(fz,f,pz.y,p.y));
  vec3 near=vec3(fx<0.||f<0.,fy<0.||f<0.,fz<0.||f<0.);
  if(wallX(c.x,c.y)){u.x=0.;near.x=0.;m.x=0.;}
  if(c.y==0){u.y=0.;near.y=0.;m.y=0.;}
  if(wallZ(c.z,c.y)){u.z=0.;near.z=0.;m.z=0.;}
  o=vec4(u,near.x+near.y*2.+near.z*4.);          // which of the three faces touch water
  oD_=vec4(u-u0.xyz,0.);
  oS=vec4(clamp(m,-.5,.5),texelFetch(uS0,P,0).w*uRho);      // and how densely the cell is packed
}`

/** Carries the motion of the water one face further into the air, so that what lies on the surface moves with it and does not rain into it. */
export const EXTEND = `${CELL}
uniform sampler2D uU,uD,uS;
layout(location=0) out vec4 o;
layout(location=1) out vec4 oE;
layout(location=2) out vec4 oS;
void main(){
  ivec2 P=ivec2(gl_FragCoord.xy),q=P-o0;
  ivec3 c=ivec3(q,vk);
  vec4 u=texelFetch(uU,P,0),d=texelFetch(uD,P,0),s=texelFetch(uS,P,0);
  int m=int(u.w+.5);
  if(m!=7){
    ivec2 N[6]=ivec2[6](P+ivec2(1,0),P-ivec2(1,0),P+ivec2(0,1),P-ivec2(0,1),q+oU,q+oD);
    vec3 a=vec3(0.),b=vec3(0.),e=vec3(0.),n=vec3(0.);
    for(int i=0;i<6;i++){
      vec4 v=texelFetch(uU,N[i],0);int k=int(v.w+.5);
      vec3 w=vec3(k&1,(k>>1)&1,(k>>2)&1);
      a+=v.xyz*w;b+=texelFetch(uD,N[i],0).xyz*w;e+=texelFetch(uS,N[i],0).xyz*w;n+=w;
    }
    bvec3 go=bvec3((m&1)==0&&n.x>0.&&!wallX(c.x,c.y),(m&2)==0&&n.y>0.&&c.y>0,(m&4)==0&&n.z>0.&&!wallZ(c.z,c.y));
    if(go.x){u.x=a.x/n.x;d.x=b.x/n.x;s.x=e.x/n.x;m|=1;}
    if(go.y){u.y=a.y/n.y;d.y=b.y/n.y;s.y=e.y/n.y;m|=2;}
    if(go.z){u.z=a.z/n.z;d.z=b.z/n.z;s.z=e.z/n.z;m|=4;}
  }
  o=vec4(u.xyz,float(m));oE=d;oS=s;
}`

// ---------------------------------------------------------------- grid to particles

export const MOVE = `${GRID}
uniform sampler2D uP,uA,uB,uC,uU,uD,uS;
uniform vec3 uF;          // force * dt
uniform float uDt,uH,uKeep,uShift;   // uKeep: how much of its own motion a particle keeps; uShift: how far the tank moved, in cells
uniform int uSeed;
uniform float uSlow;      // what is left of the motion in the tank after this step
uniform vec4 uFloor;      // how far below the inside of the tank are the carriage (x) and the stone (y); how far the carriage reaches out in x and z
layout(location=0) out vec4 oP;
layout(location=1) out vec4 oA;
layout(location=2) out vec4 oB;
layout(location=3) out vec4 oC;

vec4 read(vec3 q,ivec3 top,int n){                  // value in x, slope in yzw
  vec3 m=vec3(top);
  ivec3 b=clamp(ivec3(floor(q)),ivec3(0),top-1);
  vec3 g=q-vec3(b),f=clamp(g,0.,1.);
  ivec2 s=at(b),t=at(b+ivec3(0,0,1));
  vec4 lo=vec4(texelFetch(uU,s,0)[n],texelFetch(uU,s+ivec2(1,0),0)[n],texelFetch(uU,s+ivec2(0,1),0)[n],texelFetch(uU,s+ivec2(1,1),0)[n]);
  vec4 hi=vec4(texelFetch(uU,t,0)[n],texelFetch(uU,t+ivec2(1,0),0)[n],texelFetch(uU,t+ivec2(0,1),0)[n],texelFetch(uU,t+ivec2(1,1),0)[n]);
  vec4 z=mix(lo,hi,f.z);
  vec2 y=mix(z.xy,z.zw,f.y),dy=z.zw-z.xy;
  vec4 dz=hi-lo;vec2 dzy=mix(dz.xy,dz.zw,f.y);
  vec3 k=vec3(equal(g,f));
  return vec4(mix(y.x,y.y,f.x),vec3(y.y-y.x,mix(dy.x,dy.y,f.x),mix(dzy.x,dzy.y,f.x))*k);
}
vec4 quick(sampler2D s,vec3 q,vec3 top){
  q=clamp(q,vec3(0.),top);
  float k=min(floor(q.z),top.z-1.);
  vec2 z=vec2(textureSize(s,0));
  return mix(texture(s,(vec2(tile(int(k)))+q.xy+.5)/z),texture(s,(vec2(tile(int(k)+1))+q.xy+.5)/z),q.z-k);
}
vec3 flow(sampler2D s,vec3 x){
  vec3 N=vec3(uG.xyz),M=N-1.;
  return vec3(quick(s,x-vec3(0.,.5,.5),vec3(N.x,M.yz)).x,quick(s,x-vec3(.5,0.,.5),vec3(M.x,N.y,M.z)).y,quick(s,x-vec3(.5,.5,0.),vec3(M.xy,N.z)).z);
}
// A particle that hits a wall lands somewhere in the first half cell, not on the wall itself: there the flow is nothing, and it would stay for good.
vec3 dice(ivec2 t){
  uvec3 h=uvec3(t,uSeed);h=h*1664525u+1013904223u;h.x+=h.y*h.z;h.y+=h.z*h.x;h.z+=h.x*h.y;h^=h>>16u;h.x+=h.y*h.z;h.y+=h.z*h.x;h.z+=h.x*h.y;
  return vec3(h>>22u)/1023.;
}
void main(){
  ivec2 t=ivec2(gl_FragCoord.xy);
  vec4 p=texelFetch(uP,t,0),A=texelFetch(uA,t,0),B=texelFetch(uB,t,0),C=texelFetch(uC,t,0);
  vec3 x=p.xyz,N=vec3(uG.xyz);
  float rim=float(uRim);
  if(p.w>=2.){                                                              // lying on the stone, which does not move with the tank, or on the carriage, which does
    if(p.w<3.)x.x-=uShift;
    oP=vec4(x,p.w+(p.w<2.9||(p.w>=3.&&p.w<3.9)?uDt*.1:0.));oA=oB=oC=vec4(0.);return;
  }
  if(p.w<1.){                                                               // in the tank
    ivec3 T=uG.xyz,M=T-1;
    vec4 a=read(x-vec3(0.,.5,.5),ivec3(T.x,M.yz),0),b=read(x-vec3(.5,0.,.5),ivec3(M.x,T.y,M.z),1),c=read(x-vec3(.5,.5,0.),ivec3(M.xy,T.z),2);
    vec3 v=vec3(a.x,b.x,c.x);
    vec3 d=flow(uD,x),own=vec3(A.x,B.x,C.x)+d;
    vec3 go=flow(uU,x+v*(uDt*.5/uH));
    vec3 w=mix(v,own,uKeep)*uSlow;
    vec3 r=dice(t);
    // Several particles on one spot would move as one for good. Where the water is packed too densely each takes a small step of its own.
    float packed=texelFetch(uS,at(clamp(ivec3(x),ivec3(0),M)),0).w;
    x+=go*(uDt/uH)+flow(uS,x)+(r-.5)*clamp((packed-1.3)*.5,0.,1.);
    // foam: water that is hit hard near its surface turns white for a while
    float hit=length(d-uF);
    float foam=min(p.w*exp2(-uDt*2.2)+clamp(hit*.9-.35,0.,.5),.98);
    float e=.02;
    r=r*.45+.04;
    if(x.y<rim){
      if(x.x<e){x.x=r.x;w.x=max(w.x,0.);}
      if(x.x>N.x-e){x.x=N.x-r.x;w.x=min(w.x,0.);}
      if(x.z<e){x.z=r.z;w.z=max(w.z,0.);}
      if(x.z>N.z-e){x.z=N.z-r.z;w.z=min(w.z,0.);}
    }
    if(x.y<e){x.y=r.y;w.y=max(w.y,0.);}
    bool out_=x.x<0.||x.x>N.x||x.z<0.||x.z>N.z||x.y>=N.y;
    if(out_)w+=(dice(t+ivec2(7,3))-.5)*(.05+length(w)*.10);                    // torn off the water, no two drops fly alike
    oP=vec4(x,out_?1.+foam*.9:foam);
    oA=vec4(w.x,out_?vec3(0.):a.yzw);oB=vec4(w.y,out_?vec3(0.):b.yzw);oC=vec4(w.z,out_?vec3(0.):c.yzw);
    return;
  }
  // flying: only weight, and the tank running away underneath
  vec3 v=vec3(A.x,B.x,C.x)+uF,y=x+v*(uDt/uH);
  float wall=1.1;
  if(y.y<rim&&y.y>-1.){                                                     // it may not come in through the glass: it runs down outside
    bool inside=y.x>-wall&&y.x<N.x+wall&&y.z>-wall&&y.z<N.z+wall;
    if(inside&&x.y<rim){
      if(x.x<=-wall+.01){y.x=-wall;v.x=0.;v.yz*=.9;}else if(x.x>=N.x+wall-.01){y.x=N.x+wall;v.x=0.;v.yz*=.9;}
      else if(x.z<=-wall+.01){y.z=-wall;v.z=0.;v.xy*=.9;}else if(x.z>=N.z+wall-.01){y.z=N.z+wall;v.z=0.;v.xy*=.9;}
    }else if(inside&&!(y.x>0.&&y.x<N.x&&y.z>0.&&y.z<N.z)){v=vec3(y.x<0.?-.25:y.x>N.x?.25:0.,.1,y.z<0.?-.25:y.z>N.z?.25:0.);y=x+v*(uDt/uH);y.y=max(y.y,rim+.02);}
  }
  float s=p.w;
  if(y.y>0.&&y.y<N.y&&y.x>0.&&y.x<N.x&&y.z>0.&&y.z<N.z)s=(p.w-1.)*.9;                      // fell back in
  else{
    bool on=y.x>-uFloor.z&&y.x<N.x+uFloor.z&&y.z>-uFloor.w&&y.z<N.z+uFloor.w;
    if(on&&x.y>=-uFloor.x&&y.y<-uFloor.x){y.y=-uFloor.x;s=3.;v=vec3(0.);}
    else if(y.y<-uFloor.y){y.y=-uFloor.y;s=2.;v=vec3(0.);}
  }
  oP=vec4(y,s);oA=vec4(v.x,0.,0.,0.);oB=vec4(v.y,0.,0.,0.);oC=vec4(v.z,0.,0.,0.);
}`

// ---------------------------------------------------------------- measuring

/** How much water stands over each spot of the floor, in cells: exact, because it is a count. */
export const COLUMNS = `${GRID}
uniform sampler2D uS0;
uniform float uRho;
out vec4 o;
void main(){
  ivec2 P=ivec2(gl_FragCoord.xy);
  float s=0.,y=0.;
  for(int j=0;j<uG.y;j++){float r=texelFetch(uS0,at(ivec3(P.x,j,P.y)),0).w;s+=j==0?r*1.142857:r;}
  s*=uRho;
  if(P.x==0||P.x==uG.x-1)s*=1.142857;
  if(P.y==0||P.y==uG.z-1)s*=1.142857;
  o=vec4(s,0.,0.,1.);
}`

/** The same along the tank only: mean, lowest and highest over its width. */
export const PROFILE = `
uniform sampler2D uCol;
uniform int uNz;
out vec4 o;
void main(){
  int i=int(gl_FragCoord.x);
  float s=0.,a=1e9,b=-1e9;
  for(int k=0;k<uNz;k++){float h=texelFetch(uCol,ivec2(i,k),0).r;s+=h;a=min(a,h);b=max(b,h);}
  o=vec4(s/float(uNz),a,b,1.);
}`

/** Counting states: one row of 256 pixels, each particle adds itself to one of them (a half float counts exactly to 2048). */
export const COUNT_V = `
uniform sampler2D uP;
flat out vec4 v;
void main(){
  int w=textureSize(uP,0).x;
  float s=texelFetch(uP,ivec2(gl_VertexID%w,gl_VertexID/w),0).w;
  v=vec4(s<1.?1.:0.,s>=1.&&s<2.?1.:0.,s>=2.&&s<8.?1.:0.,0.);
  gl_PointSize=1.;
  gl_Position=vec4((float(gl_VertexID&255)+.5)/128.-1.,0.,0.,1.);
}`
export const COUNT_F = `flat in vec4 v;out vec4 o;void main(){o=v;}`
