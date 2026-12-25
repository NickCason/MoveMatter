// The picture. Metres; x along the track, y up, z towards whoever is looking. The stone's top is y = 0.
//
// Behind everything stands a wall of light with words printed on it. Surfaces of the machine, the stone and the water all look things up in the
// same small world (the wall, the stone, a lamp overhead), so what is bent, mirrored or lit always fits together.

export const WORLD = `
uniform sampler2D uWall;
uniform vec4 uWallBox;      // left end and foot of the printed part, its width and height
uniform vec3 uEye;
uniform float uLod;         // sharpness of the print at one pixel
uniform float uGlow;        // where along the track the light is centred
uniform vec2 uScroll;       // how far wall and stone have run past
const float ZW=-.30;        // the wall
const float FOOT=.012;
const float PRINT=10.51;    // log2 of its pixels to a metre
vec3 lamp(vec2 p){          // the light itself: a big soft field, fading towards its edges
  vec2 q=vec2((p.x-uGlow)*.62,(p.y-.30)*.95);
  float f=1./(1.+dot(q,q)*1.15);
  return mix(vec3(.60,.70,.74),vec3(1.,1.,.985),f)*(.40+.66*f);
}
vec3 wall(vec2 p,float lod){
  vec2 uv=vec2((p.x+uScroll.x-uWallBox.x)/uWallBox.z,(p.y-uWallBox.y)/uWallBox.w);
  float ink=uv.y>1.||uv.y<0.?0.:1.-textureLod(uWall,uv,lod).r;
  vec3 c=lamp(p)*(1.-.992*ink);
  // the ruler along its foot
  float mm=(p.x+uScroll.x)*1000.,w=exp2(lod)*uWallBox.z*1000./4096.*.8+.12;
  if(p.y<.052&&lod<4.){
    float a=abs(fract(mm*.1+.5)-.5)*10.,b=abs(fract(mm*.02+.5)-.5)*50.,d=abs(fract(mm*.01+.5)-.5)*100.;
    float t=(1.-smoothstep(.25,.25+w,a))*step(p.y,.024);
    t=max(t,(1.-smoothstep(.35,.35+w,b))*step(p.y,.030));
    t=max(t,(1.-smoothstep(.55,.55+w,d))*step(p.y,.036));
    c*=1.-.9*t*(1.-smoothstep(2.,5.,w));
  }
  return c;
}
vec3 room(vec3 d){          // the dark side: a long soft lamp overhead, a little air, and the sides of the room, which get some light from the wall
  float up=smoothstep(.25,.95,d.y),a=smoothstep(.45,.75,d.y)*(1.-smoothstep(.86,.97,d.y))*(1.-smoothstep(.35,.8,abs(d.x)));
  float side=(1.-smoothstep(.0,.65,d.z))*smoothstep(.25,.75,abs(d.x));
  return vec3(.020,.024,.028)+vec3(.05,.055,.06)*up+vec3(.95,.97,1.)*a*.55+vec3(.21,.24,.25)*side;
}
vec3 stoneLit(vec3 p){return vec3(.012,.0135,.015);}
vec3 world(vec3 o,vec3 d,float lod){
  vec3 far=room(d);
  if(d.y<-1e-4){                                   // down onto the stone, which mirrors the wall
    float t=-o.y/d.y;vec3 p=o+d*t;
    if(p.z>ZW){
      vec3 r=vec3(d.x,-d.y,d.z);
      float f=1.-r.y;f=f*f;f=.05+.95*f*f*f;
      vec3 m=room(r);
      if(r.z<-1e-4){float s=(ZW-p.z)/r.z;m=wall((p+r*s).xy,lod+1.5);}
      return stoneLit(p)+m*f;
    }
  }
  if(d.z<-1e-4){float t=(ZW-o.z)/d.z;vec3 p=o+d*t;if(p.y>FOOT)return wall(p.xy,lod);return vec3(.02);}
  return far;
}
vec3 mirror(vec3 o,vec3 d,float lod){                // what is seen by way of the tank: the same world, and tall soft windows behind whoever is looking
  vec3 c=world(o,d,lod);
  if(d.z<.02)return c;
  vec3 p=o+d*((2.4-o.z)/d.z);
  float up=smoothstep(-.44,.06,p.y)*(1.-smoothstep(1.4,2.6,p.y)),pane=smoothstep(.10,.80,.5+.5*cos((p.x+.18)*4.2));
  return c+smoothstep(.02,.4,d.z)*(vec3(.060,.068,.076)+vec3(.62,.66,.70)*up*(.42+.58*pane));
}
vec2 onWall(vec3 o,vec3 d){return o.xy+d.xy*((ZW-o.z)/min(d.z,-.02));}
float wide(vec2 p,float lod){                       // a wave squeezes the print together: a pixel looks it up as coarsely as the piece of wall it covers
  vec2 a=dFdx(p),b=dFdy(p);return clamp(.5*log2(max(max(dot(a,a),dot(b,b)),1e-12))+PRINT,lod,lod+3.5);
}
vec3 tone(vec3 c){          // to the screen: a soft shoulder, sRGB, and half a step of noise so that the light has no rings
  c=max(c,0.);c=c*(1.+c*.10)/(1.+c*.12);
  c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(.4166667))-.055,step(.0031308,c));
  return c+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*.0078;
}
`

const CAMERA = `uniform mat4 uVP;\n`

// ---------------------------------------------------------------- the wall and the stone

export const BACK_V = `${CAMERA}out vec3 vP;uniform vec4 uPlane;
void main(){                                       // 0..3 the wall, 4..7 the stone
  vec2 q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);
  vP=gl_VertexID<4?vec3(mix(uPlane.x,uPlane.y,q.x),mix(.0,uPlane.z,q.y),-.30):vec3(mix(uPlane.x,uPlane.y,q.x),0.,mix(uPlane.w,-.42,q.y));
  gl_Position=uVP*vec4(vP,1.);
}`
export const WALL_F = `${WORLD}in vec3 vP;out vec4 o;
void main(){
  vec3 c=wall(vP.xy,uLod);
  c*=smoothstep(FOOT-.002,FOOT+.004,vP.y);         // it stands in a black shoe
  o=vec4(tone(c),1.);
}`

/** Polished black stone: speckled, a mirror at a glance, wet where water fell. */
export const STONE_F = `${WORLD}
uniform sampler2D uWet,uRow;
uniform vec4 uWetBox;       // x0, z0, 1/width, 1/depth
uniform vec4 uTankAt;       // middle of the tank in x, its half length, half depth, floor height
uniform vec3 uDye;
uniform float uLevel;
in vec3 vP;out vec4 o;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float soft(float d,float r){return smoothstep(-r,r,d);}
void main(){
  vec3 v=normalize(vP-uEye);
  vec2 g=(vP.xz+vec2(uScroll.x,0.))*vec2(1.,1.);
  vec2 w=(vP.xz-uWetBox.xy)*uWetBox.zw;
  float a=texture(uWet,w).r,e=1.5/1024.;
  vec2 dw=vec2(texture(uWet,w+vec2(e,0.)).r-texture(uWet,w-vec2(e,0.)).r,texture(uWet,w+vec2(0.,e*4.)).r-texture(uWet,w-vec2(0.,e*4.)).r);
  float wet=smoothstep(.10,.34,a);
  vec3 n=normalize(vec3(-dw.x*wet*1.6,1.,-dw.y*wet*1.6));
  vec3 r=reflect(v,n);r.y=abs(r.y);
  float f=1.-max(dot(-v,n),0.),f5=f*f*f*f*f;
  // what the mirror shows: the tank with its water, then the wall
  vec3 m=room(r);
  if(r.z<-1e-4){
    float s=(ZW-vP.z)/r.z;m=wall((vP+r*s).xy,uLod+mix(2.2,.6,wet));
    float t=-vP.z/r.z;vec3 p=vP+r*t;                              // in the middle plane of the tank
    float x=(p.x-uTankAt.x)/uTankAt.y,side=1.-soft(abs(p.x-uTankAt.x)-uTankAt.y,.004+.02*vP.z);
    float top=texture(uRow,vec2(x*.5+.5,.5)).r*uLevel;
    float in_=side*soft(uTankAt.w+top-p.y,.004)*soft(p.y-uTankAt.w,.003);
    m*=mix(vec3(1.),exp(-uDye*uTankAt.z*2.),in_);
    float body=(1.-soft(abs(p.x-uTankAt.x)-uTankAt.y-.03,.004))*(1.-soft(p.y-uTankAt.w,.003));
    m*=1.-.93*body;
  }
  // speckle: feldspar and mica
  vec2 c=floor(g*900.);float h=hash(c),h2=hash(c+17.);
  vec3 base=vec3(.010,.0112,.0125)+vec3(.030,.033,.036)*step(.93,h)*h2+vec3(.10)*step(.996,h);
  float under=1.-.75*(1.-soft(abs(vP.x-uTankAt.x)-uTankAt.y-.02,.05))*(1.-soft(abs(vP.z)-.09,.05));   // the carriage keeps the light off
  float F=mix(.045,.03,wet)+.955*f5;
  float far=smoothstep(.62,-.12,vP.z);                              // polished, not perfect: the mirror dies away towards us
  vec3 col=base*(.25+.9*lamp(vP.xy).g)*under*(1.-.35*wet)+m*F*mix(.16+.50*far*far,1.05,wet);
  o=vec4(tone(col*smoothstep(.60,.52,vP.z)),1.);
}`

// ---------------------------------------------------------------- the machine: boxes with bevelled edges, and round bars

export const PART_V = `${CAMERA}
layout(location=0) in vec3 aP;      // corner sign, pulled in by the bevel in the direction given by aN
layout(location=1) in vec3 aN;
layout(location=2) in vec4 iC;      // middle, bevel
layout(location=3) in vec4 iH;      // half size, material
layout(location=4) in vec4 iM;      // moves with the tank; round about x; spare
uniform float uTankX;
out vec3 vP,vN;flat out vec4 vM;out vec3 vL;
void main(){
  vec3 p;
  if(iM.y>.5){p=vec3(aP.x*iH.x,aP.yz*iH.yz);}
  else p=sign(aP)*(iH.xyz-iC.w)+aN*iC.w*(length(aN)>0.?1.:0.);
  vL=p;p+=iC.xyz;p.x+=uTankX*iM.x;
  vP=p;vN=normalize(aN);vM=vec4(iH.w,iM.xyz);
  gl_Position=uVP*vec4(p,1.);
}`
export const PART_F = `${WORLD}
in vec3 vP,vN,vL;flat in vec4 vM;out vec4 o;
uniform vec3 uDye;
uniform float uGrab;
void main(){
  vec3 n=normalize(vN),v=normalize(vP-uEye),r=reflect(v,n);
  int m=int(vM.x+.5);
  // 0 black anodised, 1 ground steel, 2 brushed plate, 3 yellow: to be taken hold of, 4 glass edge, 5 rubber, 6 white
  vec3 base=vec3(.012);float gloss=3.6,F0=.045,metal=0.;
  if(m==1){base=vec3(.46,.48,.50);gloss=1.6;metal=1.;}
  else if(m==2){base=vec3(.30,.31,.33);gloss=4.2;metal=1.;}
  else if(m==3){base=vec3(1.75,1.02,.0);gloss=4.;F0=.04;}
  else if(m==5){base=vec3(.02);gloss=6.;F0=.03;}
  else if(m==6){base=vec3(.78);gloss=5.;}
  float f=1.-max(dot(-v,n),0.),f5=f*f*f*f*f;
  vec3 t=normalize(mix(v,refract(v,n,.66),.8));float lod=wide(onWall(vP,t),uLod+1.);
  if(m==4){                                                                   // the edge of a pane: light runs along inside it
    vec3 c=world(vP,t,lod)*vec3(.80,.95,.91)*.92+world(vP,r,uLod+2.)*(.05+.95*f5)*.7;
    o=vec4(tone(c),1.);return;
  }
  vec3 s=world(vP+n*.002,r,uLod+gloss);
  // light on it: from the wall behind, from the lamp overhead, a little from everywhere
  float back=max(-n.z*.8+.2,0.),top=max(n.y,0.),near=1./(1.+(vP.z-ZW)*3.);
  vec3 L=lamp(vP.xy)*(back*.8*near+.10*near)+vec3(.95,.98,1.)*(top*.50+max(n.z,0.)*.30+.05);
  L*=smoothstep(-.02,.05,vP.y)*.5+.5;
  vec3 c=metal>0.?s*base*(1.25+.8*f5)+base*L*.22:base*L+s*(F0+(1.-F0)*f5*.75);
  if(m==3)c*=1.+.5*uGrab;
  o=vec4(tone(c),1.);
}`

// ---------------------------------------------------------------- the surface of the water, twice as fine as the grid, as a solid picture
// A cubic blend of the coarse distances: smooth water, no trace of the cells. First within each slice, then from slice to slice, which takes a fifth of the looks.

export const PLANE_V = `
uniform ivec4 uG;uniform ivec3 uPl;uniform vec2 uSize;
out vec2 vP;flat out int vk;
void main(){
  int k=gl_InstanceID;vk=k;vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);
  vP=q*vec2(uG.xy);
  gl_Position=vec4((vec2(ivec2(k%uPl.z,k/uPl.z)*uPl.xy)+q*vec2(uPl.xy))/uSize*2.-1.,0.,1.);
}`
export const PLANE_F = `
uniform sampler2D uPhi,uU;
uniform ivec4 uG;uniform ivec2 uT;uniform vec2 uAtlas;
in vec2 vP;flat in int vk;out vec2 o;
void main(){
  vec2 O=vec2(ivec2(vk%uG.w,vk/uG.w)*uT+1),hi=vec2(uG.xy)-.5;
  vec2 p=vP,i=floor(p-.5),f=p-.5-i,f2=f*f,f3=f2*f,e=1.-f;
  vec2 w0=e*e*e*.1666667,w1=(4.-6.*f2+3.*f3)*.1666667,w3=f3*.1666667,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3;
  vec2 a=(O+clamp(i-.5+w1/g0,vec2(.5),hi))/uAtlas,b=(O+clamp(i+1.5+w3/g1,vec2(.5),hi))/uAtlas;
  o=vec2((texture(uPhi,a).r*g0.x+texture(uPhi,vec2(b.x,a.y)).r*g1.x)*g0.y+(texture(uPhi,vec2(a.x,b.y)).r*g0.x+texture(uPhi,b).r*g1.x)*g1.y,texture(uU,(O+clamp(p,vec2(.5),hi))/uAtlas).w);
}`
export const FINE_V = `void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.,0.,1.);}`
/** Four layers at a time; between them they need six slices. */
export const FINE_F = `
uniform sampler2D uPlane;uniform ivec3 uPl;uniform ivec4 uG;uniform int uLayer;
layout(location=0) out vec2 a;layout(location=1) out vec2 b;layout(location=2) out vec2 c;layout(location=3) out vec2 d;
vec2 s(int k){k=clamp(k,0,uG.z-1);return texelFetch(uPlane,ivec2(gl_FragCoord.xy)+ivec2(k%uPl.z,k/uPl.z)*uPl.xy,0).rg;}
void main(){
  int k=uLayer/2;
  vec2 A=s(k-2),B=s(k-1),C=s(k),D=s(k+1),E=s(k+2),F=s(k+3);
  const vec4 w=vec4(.0026042,.3151042,.6119792,.0703125);
  a=A*w.x+B*w.y+C*w.z+D*w.w;
  b=B*w.w+C*w.z+D*w.y+E*w.x;
  c=B*w.x+C*w.y+D*w.z+E*w.w;
  d=C*w.w+D*w.z+E*w.y+F*w.x;
}`

// ---------------------------------------------------------------- the tank: light through glass and water

export const TANK_V = `${CAMERA}
uniform vec3 uLo,uHi;
uniform vec2 uAside;        // a part of a pixel: each look from a slightly different place
out vec3 vP;
void main(){                                          // the box, its six faces
  int i=gl_VertexID,f=i/6,k=i%6;
  vec2 q=k==0?vec2(0.,0.):k==1||k==3?vec2(1.,0.):k==2||k==5?vec2(0.,1.):vec2(1.,1.);
  vec3 c=f==0?vec3(q,1.):f==1?vec3(1.-q.x,q.y,0.):f==2?vec3(1.,q.y,1.-q.x):f==3?vec3(0.,q.y,q.x):f==4?vec3(q.x,1.,1.-q.y):vec3(q.x,0.,q.y);
  vP=mix(uLo,uHi,c);
  gl_Position=uVP*vec4(vP,1.);gl_Position.xy+=uAside*gl_Position.w;
}`

export const TANK_F = `${WORLD}
uniform highp sampler3D uFine;
uniform sampler2D uCol;     // height of the water over each spot, for the light on the floor
uniform mat4 uVP;
uniform vec3 uLo,uHi,uN;    // the inside of the tank; cells
uniform float uCell,uRimY,uMilk,uMetal,uDim,uFroth;
uniform ivec2 uTurns;       // how many legs of a path, how many steps in each
uniform vec3 uDye,uBody;
in vec3 vP;out vec4 o;
vec3 over(vec3 d){return 1./vec3(d.x==0.?1e-6:d.x,d.y==0.?1e-6:d.y,d.z==0.?1e-6:d.z);}
float phi(vec3 q){return textureLod(uFine,q/uN,0.).r;}
vec2 both(vec3 q){return textureLod(uFine,q/uN,0.).rg;}
vec3 rise(vec3 q,float e){                             // which way it thins out: nothing deep inside, where every place is alike
  return vec3(phi(q+vec3(e,0.,0.))-phi(q-vec3(e,0.,0.)),phi(q+vec3(0.,e,0.))-phi(q-vec3(0.,e,0.)),phi(q+vec3(0.,0.,e))-phi(q-vec3(0.,0.,e)));
}
float fresnel(float c,float eta){                     // how much is mirrored, for light going from a stuff eta times as dense
  float g=eta*eta-1.+c*c;if(g<=0.)return 1.;g=sqrt(g);
  float a=(g-c)/(g+c),b=(c*(g+c)-1.)/(c*(g-c)+1.);return .5*a*a*(1.+b*b);
}
vec3 bend(vec3 d,vec3 n,float eta){                   // n against d; eta = from / to
  float c=-dot(d,n),k=1.-eta*eta*(1.-c*c);return k<0.?reflect(d,n):normalize(d*eta+n*(eta*c-sqrt(k)));
}
vec3 floor_(vec3 q){                                  // the white plate under the glass, with the light the surface gathers on it
  vec2 u=q.xz/uN.xz,e=2.5/uN.xz;
  float h=textureLod(uCol,u,0.).r,l=textureLod(uCol,u+vec2(e.x,0.),0.).r+textureLod(uCol,u-vec2(e.x,0.),0.).r+textureLod(uCol,u+vec2(0.,e.y),0.).r+textureLod(uCol,u-vec2(0.,e.y),0.).r-4.*h;
  vec3 p=uLo+q*uCell;
  return vec3(.80,.83,.84)*(lamp(p.xy)*.62+.10)*clamp(1.-l*.5,.6,2.);
}
// One path of light is followed to its end, and one branch of it is remembered; the world is looked up only after that. (A compiler that unrolls loops,
// as Microsoft's does, must not see how often they run, nor find the world copied into every corner of them.)
void main(){
  vec3 d=normalize(vP-uEye),inv=over(d);
  vec3 a=(uLo-uEye)*inv,b=(uHi-uEye)*inv,mn=min(a,b),mx=max(a,b);
  float t0=max(mn.x,max(mn.y,mn.z)),t1=min(mx.x,min(mx.y,mx.z));
  if(t1<=t0)discard;
  vec3 n0=mn.x>=t0?vec3(-sign(d.x),0.,0.):mn.y>=t0?vec3(0.,-sign(d.y),0.):vec3(0.,0.,-sign(d.z));
  vec3 q=(uEye+d*t0-uLo)/uCell;q=clamp(q,vec3(.001),uN-.001);
  vec3 sum=vec3(0.),T=vec3(1.),own=vec3(0.);
  bool glass=(uEye+d*t0).y<uRimY&&n0.y<.5;
  if(glass){float R=fresnel(abs(dot(d,n0)),1.5);sum=room(reflect(d,n0))*R*.9;T=(1.-R)*vec3(.975,.992,.985);}
  float f=phi(q),first=-1.,gone=0.,lod=uLod;
  bool wet=f<0.,metal=uMetal>.5,ended=false;
  vec3 at=vP,p2=vec3(0.),d2=vec3(0.,1.,0.),T2=vec3(0.);
  if(wet&&metal){                                                             // metal shows no inside, only its skin against the glass
    vec3 n=normalize(n0+rise(q,.9)*smoothstep(-.55,.0,f)*smoothstep(.5,2.,q.y)*.8);   // pressed flat; only its shoulder is round
    d=reflect(d,n);T*=uBody;lod=uLod+1.6;ended=true;first=0.;
  }else if(wet&&glass)d=bend(d,n0,.7502);
  int legs=ended?0:uTurns.x;
  for(int leg=0;leg<legs;leg++){
    vec3 iv=over(d),tm=max(-q*iv,(uN-q)*iv);
    float end=min(tm.x,min(tm.y,tm.z)),t=0.,was=f,fr=0.;bool hit=false;
    for(int i=0;i<uTurns.y;i++){                                              // on to the surface or to a wall
      float tn=min(t+clamp((wet?-was:was)*1.15,.34,1.05),end);vec2 g=both(q+d*tn);
      if(wet)fr+=(tn-t)*g.y*g.y;
      if((g.x<0.)!=wet){t+=(tn-t)*was/(was-g.x);hit=true;break;}
      was=g.x;t=tn;if(tn>=end)break;
    }
    if(first<0.&&(hit||wet))first=gone+(wet?0.:t);
    gone+=t;
    vec3 mid=uLo+(q+d*(t*.4))*uCell;
    if(wet){                                                                  // what the water takes, and what foam and cloud give back
      T*=exp(-uDye*(t*uCell));
      float s=1.-exp(-fr*uFroth),m=1.-exp(-uMilk*(t*uCell));vec3 L=lamp(mid.xy);
      sum+=T*s*mix(vec3(.93,.97,1.),uBody,.25)*(L*.80+.10);T*=1.-s;
      sum+=T*m*uBody*(L*.75+.08);T*=1.-m;
    }
    q+=d*t;at=uLo+q*uCell;
    if(hit){
      vec3 n=rise(q,metal?2.1:.9);n/=max(length(n),1e-5);if(dot(n,d)>0.)n=-n;
      float c=-dot(n,d),R=fresnel(c,wet?.7502:1.333);
      vec3 r=reflect(d,n),through=bend(d,n,wet?1.333:.7502);
      if(metal){d=r;T*=uBody*(1.-.08*c);lod=uLod+1.2;ended=true;break;}
      bool back=R>.55;vec3 other=back?through:r;float W=back?1.-R:R;
      if(back&&!wet)sum+=T*W*lamp(at.xy)*exp(uDye*-.11)*.8;                   // into the water at a graze: its colour is enough
      else if(!back&&wet)sum+=T*W*vec3(.10,.13,.15);
      else if(T2.x+T2.y+T2.z<.02){T2=T*W;p2=at;d2=other;}
      T*=1.-W;
      if(back)d=r;else{d=through;wet=!wet;}
      q+=d*.12;f=phi(q);if((f<0.)!=wet)f=wet?-.05:.05;
    }else{
      if(tm.y<=end&&d.y<0.){own=floor_(q);ended=true;break;}
      bool side=at.y<uRimY&&tm.y>end;
      vec3 n=tm.x<=end?vec3(-sign(d.x),0.,0.):vec3(0.,0.,-sign(d.z));
      float R=wet&&side?fresnel(-dot(n,d),.7502):0.;
      f=was;
      if(R>=.999){d=reflect(d,n);q=clamp(q,vec3(.01),uN-.01);}                // from inside, at a slant, the glass is a mirror
      else{
        if(side){
          if(wet)d=bend(d,n,1.333);
          float e=min(min(at.x-uLo.x,uHi.x-at.x),tm.z<=end?uRimY-at.y:1.);    // the far edges of the glass
          T*=(1.-R)*vec3(.975,.992,.985)*(.5+.5*smoothstep(.0012,.0034,e));
        }
        lod=uLod+(leg>1?.7:0.);ended=true;own=vec3(-1.);break;
      }
    }
    if(max(T.x,max(T.y,T.z))<.02)break;
  }
  lod=wide(onWall(at,d),lod);float lod2=wide(onWall(p2,d2),uLod+1.6);
  vec3 far=mirror(at,d,lod);
  sum+=T*(own.x>0.?own:ended?far:far*.6);
  if(T2.x+T2.y+T2.z>.003)sum+=T2*mirror(p2,d2,lod2);
  o=vec4(tone(sum*uDim),1.);
  vec4 z=uVP*vec4(uEye+normalize(vP-uEye)*(t0+max(first,0.)*uCell+(first<0.?1.:0.)),1.);   // spray inside the tank stands before or behind the water
  gl_FragDepth=clamp(z.z/z.w*.5+.5,0.,1.);
}`

// ---------------------------------------------------------------- spray: what has left the body of the water

/** First every flying drop adds its thickness to a picture; drops that touch melt into one. Those behind the water in the tank are left out. */
export const DROP_V = `${CAMERA}
uniform ivec4 uG;uniform ivec2 uT;
uniform sampler2D uP,uPhi,uA,uB;
uniform vec3 uLo,uEye;uniform float uCell,uPx,uBlur;
uniform vec4 uPart;         // the part of the screen this picture covers: its middle, and how many times it goes into the whole
flat out vec4 vD;flat out float vR;
float phi(vec3 q){ivec3 c=ivec3(q);if(q.x<0.||q.y<0.||q.z<0.||c.x>=uG.x||c.y>=uG.y||c.z>=uG.z)return 1.;return texelFetch(uPhi,ivec2(c.z%uG.w,c.z/uG.w)*uT+1+c.xy,0).r;}
void main(){
  int w=textureSize(uP,0).x;ivec2 t=ivec2(gl_VertexID%w,gl_VertexID/w);
  vec4 p=texelFetch(uP,t,0);
  gl_PointSize=1.;gl_Position=vec4(9.,9.,9.,1.);vR=0.;vD=vec4(0.);
  if(p.w>=2.||(p.w<1.&&phi(p.xyz)<.9))return;
  vec3 at=uLo+p.xyz*uCell,q=p.xyz,d=normalize(uEye-at)*3.;
  for(int i=0;i<7;i++){q+=d;if(phi(q)<-.1)return;}
  float k=fract(float(gl_VertexID)*.618034),r=uCell*mix(.26,.52,k*k);
  vec2 go=vec2(texelFetch(uA,t,0).x,texelFetch(uB,t,0).x)*uBlur;            // how far it flies while the shutter is open
  float l=min(length(go),r*4.);
  vR=r;vD=vec4(l>1e-6?normalize(go):vec2(1.,0.),l*.5/r,1.+l*.5/r);
  gl_Position=uVP*vec4(at,1.);gl_Position.xy=(gl_Position.xy-uPart.xy*gl_Position.w)*uPart.zw;
  gl_PointSize=clamp(2.*(r+l*.5)*uPx/gl_Position.w,1.,90.);
}`
export const DROP_F = `
flat in vec4 vD;flat in float vR;out vec4 o;
void main(){
  vec2 q=(gl_PointCoord*2.-1.)*vD.w;q.y=-q.y;
  float a=dot(q,vD.xy),b=dot(q,vec2(-vD.y,vD.x));a-=clamp(a,-vD.z,vD.z);
  float w=max(1.-a*a-b*b,0.);
  o=vec4(w*w*vR*1000.*1.6/(1.+vD.z),0.,0.,1.);
}`
/** Then the picture of thickness is read as glass: its slope bends the light of the wall, its depth colours it. */
export const SPRAY_F = `${WORLD}
uniform sampler2D uThick;uniform vec2 uPix;uniform mat4 uInv;
uniform vec3 uDye,uBody;uniform float uMetal,uMilk,uSpan;
uniform vec4 uPart;uniform float uFiner;                                    // how much finer than the screen it is, in halvings
in vec2 vUv;out vec4 o;
vec3 chrome(vec3 p,vec3 r){                          // what a drop mirrors, without the detail: windows in front, the wall behind, the stone below
  vec3 front=vec3(.07,.08,.09)+vec3(.60,.64,.68)*smoothstep(-.40,.45,r.y)*(1.-smoothstep(.55,1.,r.y));
  return mix(front,lamp(p.xy)*(.05+.90*smoothstep(-.55,.0,r.y)),smoothstep(.35,-.35,r.z));
}
void main(){
  float far=textureLod(uThick,vUv,3.+uFiner).r,melt=smoothstep(.8,5.,far)*1.9,l=uFiner+melt,t=textureLod(uThick,vUv,l).r;   // single drops stay sharp, a crowd of them is smoothed
  if(t<.2)discard;
  vec2 e=uPix*exp2(l);
  float x=(textureLod(uThick,vUv+vec2(e.x,0.),l).r-textureLod(uThick,vUv-vec2(e.x,0.),l).r)*exp2(-l),y=(textureLod(uThick,vUv+vec2(0.,e.y),l).r-textureLod(uThick,vUv-vec2(0.,e.y),l).r)*exp2(-l);
  vec4 f=uInv*vec4(uPart.xy+(vUv*2.-1.)/uPart.zw,1.,1.);vec3 d=normalize(f.xyz/f.w-uEye),p=uEye+d*(-uEye.z/d.z);
  vec2 g=vec2(x,y)*.001/uSpan;                                               // slope of the water, metres to a metre
  vec3 n=normalize(vec3(-g*.9,1.));
  float c=n.z,F=1.-c;F=F*F*F*F*F;F=.03+.97*F;
  vec3 r=reflect(d,n),b=normalize(d-vec3(n.xy,0.)*.62);
  // a drop by itself is too small to show the print; a crowd shows it, but not the hard line where the wall ends
  vec3 lit=mix(lamp(p.xy)*(.34+.66*smoothstep(-.75,.0,b.y)),world(p,b,uLod+1.2),(.15+.85*melt/1.9)*smoothstep(.0,.09,onWall(p,b).y));
  vec3 col=uMetal>.5?chrome(p,r)*uBody:lit*exp(-uDye*min(t*.0026,.2))*(1.-.42*(1.-c))*(1.-F)+chrome(p,r)*F*.8;
  if(uMetal<.5)col=mix(col,lamp(p.xy)*exp(-uDye*min(t*.0026,.2)),.3);          // light that has gone round inside
  col=mix(col,uBody*lamp(p.xy)*.85,min(uMilk*t*.004,1.));
  col+=vec3(.9)*pow(max(dot(r,normalize(vec3(-.25,.8,.55))),0.),60.)*.6;
  o=vec4(tone(col),smoothstep(.2,.2+max(.35*(1.+melt),length(vec2(x,y))*exp2(uFiner)*.8),t));                       // water has a skin: it begins all at once, within the width of a pixel
}`

/** Drops that land leave a mark on the stone. */
export const WET_V = `
uniform sampler2D uP;uniform vec3 uLo;uniform float uCell,uNew;uniform vec4 uWetBox;
void main(){
  int w=textureSize(uP,0).x;vec4 p=texelFetch(uP,ivec2(gl_VertexID%w,gl_VertexID/w),0);
  gl_PointSize=1.;gl_Position=vec4(9.,9.,9.,1.);
  if(p.w<2.||p.w>uNew)return;             // landed since the last picture
  vec2 x=((uLo+p.xyz*uCell).xz-uWetBox.xy)*uWetBox.zw*2.-1.;
  gl_PointSize=11.;gl_Position=vec4(x,0.,1.);
}`
export const WET_F = `out vec4 o;void main(){vec2 q=(gl_PointCoord*2.-1.)*vec2(1.,1.);float a=max(1.-dot(q,q),0.);o=vec4(a*a*.10);}`
export const DRY_F = `uniform sampler2D uWet;uniform vec2 uStep;uniform float uKeep;in vec2 vUv;out vec4 o;
void main(){                                          // it spreads a little and dries slowly
  float c=texture(uWet,vUv).r,n=(texture(uWet,vUv+vec2(uStep.x,0.)).r+texture(uWet,vUv-vec2(uStep.x,0.)).r+texture(uWet,vUv+vec2(0.,uStep.y)).r+texture(uWet,vUv-vec2(0.,uStep.y)).r)*.25;
  o=vec4(min(mix(c,n,.10),1.5)*uKeep);
}`
