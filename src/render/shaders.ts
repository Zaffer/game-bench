/** All GLSL lives here. Deferred at low resolution: solid things write a g-buffer, one pass lights it. */
export const PPM = 24;
/** 0 is the pixel look. Above that the picture is smooth, and this is how many rendered pixels make one art pixel. */
export const HD = { value: 0 };

const HEAD = /* glsl */ `precision highp float; precision highp int; precision highp sampler2D; uniform float uHD;`;
const WORLD = /* glsl */ `
uniform sampler2D uHeat; uniform sampler2D uTrail; uniform float uSize; uniform float uTime; uniform float uIndoor;
float h21(vec2 p){ uvec2 q=uvec2(ivec2(floor(p*8.+.5)))*uvec2(1597334673u,3812015801u); uint n=(q.x^q.y)*1597334673u; n^=n>>15; n*=2246822519u; n^=n>>13; return float(n)*(1./4294967295.); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15; }
vec4 heatAt(vec2 xz){ return texture(uHeat, xz/uSize); }
vec2 warp(vec2 q){ mat2 r=mat2(.8,.6,-.6,.8); return q+(vec2(fb(r*q*.75+3.),fb(r*q*.75+17.))-.5)*2.4; }
vec2 pix(vec2 xz){ return uHD>.5?xz:floor(xz*vec2(${PPM}.,${PPM}.*.66))/vec2(${PPM}.,${PPM}.*.66); }
`;
const GOUT = /* glsl */ `layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;`;

/** Solid shader, for instanced props and boned actors. */
export const solidVS = (d: string) => /* glsl */ `#version 300 es
${d}
${HEAD}
${WORLD}
in vec3 position; in vec3 normal; in vec4 color; in vec4 aux;
#ifdef INST
in vec4 iPos; in vec4 iPar; // xyz scale ; rot seed fade tint
#endif
#ifdef BONES
uniform mat4 uBones[28]; uniform vec4 uId;
#endif
uniform mat4 projectionMatrix, viewMatrix;
out vec3 vN; out vec4 vC; out vec3 vW; out vec4 vA; flat out vec4 vI;
void main(){
  vec3 p=position, n=normal;
#ifdef INST
  float tk=floor((iPar.x+32.)/64.), yw=iPar.x-tk*64., c=cos(yw), s=sin(yw), tc=cos(tk*.02), ts=sin(tk*.02); mat3 R=mat3(c,0.,-s, 0.,1.,0., s,0.,c)*mat3(1.,0.,0., 0.,tc,ts, 0.,-ts,tc);
  p=R*p*iPos.w; n=R*n;
  float w=aux.y*(sin(uTime*1.3+iPos.x*.7+iPos.z*.4+p.y*1.2)+.45*sin(uTime*3.1+iPos.x*1.9+p.x*3.))*.06; p.x+=w; p.z+=w*.4;
  p+=iPos.xyz; vI=vec4(iPar.y,iPar.z,iPar.w,0.);
#endif
#ifdef BONES
  mat4 B=uBones[int(aux.x+.5)]; p=(B*vec4(p,1.)).xyz; n=mat3(B)*n; vI=uId;
#endif
  vN=n; vC=color; vW=p; vA=aux; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
export const solidFS = (d: string) => /* glsl */ `#version 300 es
${d}
${HEAD}
${WORLD}
${GOUT}
in vec3 vN; in vec4 vC; in vec3 vW; in vec4 vA; flat in vec4 vI;
#ifdef BONES
uniform vec4 uTintAdd; uniform vec4 uFrost; // frost amount, burn, flash, dissolve
#endif
#ifdef INST
uniform vec4 uPeep[8];
#endif
/** Which bits of a crown are leaf: square chips in the pixel look, round ones in the smooth. */
float leaf(float k,float s){ return uHD>.5?clamp((vn(vec2(vW.x+vW.z*.6,vW.y-vW.z*.5)*k+s*9.)-.5)*1.7+.5,0.,1.):h21(floor(vW.xy*k)+floor(vW.z*k)); }
void main(){
  vec3 N=normalize(vN); vec3 c=vC.rgb; float e=vC.a; vec4 H=heatAt(vW.xz);
  float dn=uHD>.5?vn(vec2(vW.x+vW.z*.7,vW.y+vW.z*.4)*11.):h21(floor(vW.xy*${PPM}.)+floor(vW.z*${PPM}.));
#ifdef INST
  if(vI.y<1.){ float m=-99.; for(int i=0;i<8;i++){ if(uPeep[i].z<1.) continue; vec2 dv=(gl_FragCoord.xy-uPeep[i].xy)*vec2(1.,.82); float d=length(dv); m=max(m,uPeep[i].z*(1.-vI.y)*(vI.z>.5?.8:1.12)-d); } ivec2 q=ivec2(gl_FragCoord.xy)&1; if(vI.z>.5){ /* a tree goes thin all over, and is never sawn in half */ float th=float((q.x*2)^(q.y*3))*.25; if((1.-vI.y)*.49>th) discard; } if(m>9.*max(1.,uHD)||(m>0.&&((q.x+q.y)&1)==0)) discard; } // a hole in whatever hides someone
  bool glass=false; if(vA.w>0.){ float g=smoothstep(.25,.95,H.a); if(leaf(9.,1.)>g*1.05){ if(vA.w<1.5) discard; float gl=uHD>.5?leaf(9.,1.7):h21(floor(vW.xy*9.)*1.7+floor(vW.z*7.)); if(gl<.66) discard; glass=true; float tw=h21(floor(vW.xy*12.)+floor(vW.z*12.)*3.1); c=mix(vec3(.42,.72,.86),vec3(.86,.97,1.),step(.5,gl*3.-1.9)*.6+.4*tw); e=max(e,step(.8,tw)*(.25+.75*step(.75,sin(uTime*1.7+tw*60.+vW.x)))); N=normalize(vec3(tw-.5,.6,gl-.6)); } }
  if(vA.w>0.&&!glass){ vec3 lq=floor(vW*vec3(8.,8.,8.)); float lf=uHD>.5?leaf(8.,3.7):h21(lq.xy+lq.z*3.7), l2=uHD>.5?leaf(14.,5.):h21(floor(vW.xy*14.)+floor(vW.z*14.)*5.); N=normalize(N+vec3(lf-.5,l2*.6-.2,l2-.5)*1.15); c*=.74+.5*lf*l2+.14*lf; if(l2>.93) c*=1.25; }
  c*=.94+.12*dn; c=mix(c,c*vec3(1.08,.98,.9),fract(vI.x*7.3)-.3);
  float live=smoothstep(.2,.8,H.a);
  if(vA.y>0. && vA.w<=0.) c=mix(c*vec3(.86,.95,1.02),c*vec3(1.12,1.12,.8),live);
  float sn=vA.z*H.g*(1.-uIndoor); float up=N.y+.35*(vn(vW.xz*3.+vW.y*2.)-.5);
  float cap=step(1.-sn*.62,up*.98+.02)*step(.06,sn);
  vec3 capc=vec3(.86,.91,.97)-.05*dn; if(uSize>200.){ float sm=smoothstep(33.,20.,length(vW.xz-vec2(46.,110.))); capc=mix(capc,vec3(.36,.355,.41)-.12*step(.6,dn),sm*(.45+.4*step(.42,vn(vW.xz*1.7+vW.y)))); }
  c=mix(c,capc,cap); e*=1.-cap*.0;
#endif
#ifdef BONES
  c=mix(c,vec3(.66,.82,.93)*(.75+.35*dn),uFrost.x*step(.45,uFrost.x*.6+N.y*.3+dn*.35));
  c=mix(c,uTintAdd.rgb,uTintAdd.a); if(uFrost.z>0.){ c=mix(c,vec3(1.),uFrost.z); e=max(e,uFrost.z*.8); }
  if(uFrost.w>0. && dn<uFrost.w) discard; e=max(e,uFrost.y*.25*dn);
#endif
  #ifdef BONES
  o0=vec4(c,e); o1=vec4(N*.5+.5,vI.y>3.5?.988+fract(vI.x*.6180339)*.012:vI.y>2.5?.972+fract(vI.x*.6180339)*.01:(vI.y>1.5?.765:.52)+fract(vI.x*.6180339)*.2);
#else
  o0=vec4(c,e); o1=vec4(N*.5+.5,vI.y<.98||glass?.028:.045+fract(vI.x*.6180339)*.45); // a faded thing has no outline
#endif
}`;

export const terrainVS = /* glsl */ `#version 300 es
${HEAD}
in vec3 position; in vec3 normal; in vec4 splat; uniform mat4 projectionMatrix, viewMatrix; out vec3 vN; out vec3 vW; out vec4 vS;
void main(){ vN=normal; vW=position; vS=splat; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
export const terrainFS = /* glsl */ `#version 300 es
${HEAD}
${WORLD}
${GOUT}
in vec3 vN; in vec3 vW; in vec4 vS; uniform float uSlick;
vec2 h22(vec2 p){ return vec2(h21(p),h21(p+31.7)); }
vec2 voro(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); float d=length(g+h22(i+g)-f); if(d<a){b=a;a=d;}else if(d<b)b=d; } return vec2(a,b-a); }
float rg(vec2 q,vec2 c,float r,float w){ return smoothstep(r,r*.62,length(q-c)+w); }
void main(){
  vec3 N=normalize(vN); vec2 q=pix(vW.xz); vec2 wq=warp(q); vec4 H=heatAt(wq); vec2 tq2=mat2(.62,.78,-.78,.62)*(wq+(wq.yx-q.yx)*vec2(1.6,-1.6)+vec2(sin(q.y*.61),sin(q.x*.53))*.8); float d=h21(floor(vW.xz*vec2(${PPM}.,${PPM}.*.66))); float n1=fb(q*.9), n2=vn(q*3.7), n3=vn(q*7.);
  float life=H.a, snow=H.g, temp=H.r, wet=H.b;
  // ground
  vec3 dead=mix(vec3(.36,.31,.22),vec3(.46,.41,.27),n2), lush=mix(vec3(.17,.31,.13),vec3(.36,.5,.17),smoothstep(.25,.75,n1*.6+n2*.4));
  vec3 soil=mix(vec3(.29,.215,.155),vec3(.38,.29,.2),n2); float gd=smoothstep(.2,.55,vS.a*1.1+n1*.35-.15);
  vec3 c=mix(soil,mix(dead,lush,smoothstep(.15,.7,life+ (n1-.5)*.5)),gd);
  c=mix(c,c*vec3(1.25,1.2,.9),step(.86,n3)*life);
  c=mix(c,mix(vec3(.2,.18,.15),vec3(.29,.26,.19),n2),smoothstep(.35,.7,vS.b+n1*.3-.1));
  float path=smoothstep(.3,.55,vS.r+(n2-.5)*.3), rut=smoothstep(.09,.03,abs(vS.r-.74+(n2-.5)*.05))*step(.12,n3); vec2 pv=voro(q*vec2(1.7,1.9)+n1*.6); float stn=step(.09,pv.y)*step(.47,vn(q*.42)+n1*.4-.12); vec3 cob=mix(vec3(.31,.245,.18),vec3(.38,.3,.22),step(.55,n2)); cob=mix(cob,mix(vec3(.43,.4,.38),vec3(.52,.48,.44),step(.2,pv.y))*(.9+.16*n3),stn); c=mix(c,cob,path);
  // rock faces, layered like slate
  float steep=smoothstep(.8,.62,N.y); float st=floor(vW.y*5.+n1*2.5); vec3 rk=mix(vec3(.27,.27,.32),vec3(.44,.42,.44),h21(vec2(st,3.))); rk=mix(rk,rk*.72,step(.8,fract(vW.y*5.+n1*2.5))); rk*=.88+.24*vn(vec2(vW.x+vW.z,vW.y*2.)*5.);
  // where it stands up it is broken into blocks, each with a lit shoulder, and snow lies wherever there is a ledge for it
  float led=0.; if(steep>.05){ float u=vW.x*.86+vW.z*(N.x*N.z>0.?-.52:.52); vec2 rp=vec2(u*.8+n2*.3,vW.y*1.35+n1*.9+u*.16); vec2 rv=voro(rp), r2=voro(rp+vec2(-.13,.17)); float big=h21(floor(vec2(rp.x*.42+rp.y*.2,rp.y*.6))); vec3 bk=mix(vec3(.31,.31,.38),vec3(.45,.435,.47),big)*(.9+.2*n3); bk=mix(bk*.84,bk*1.2+.03,step(r2.x,rv.x)); bk*=1.-.42*step(rv.y,.085); rk=mix(rk,bk,steep); led=steep*step(r2.x,rv.x)*step(.5,n2*.55+vn(vec2(u*1.3,vW.y*2.2))*.55)*step(.16,rv.y); }
  float rock=max(steep,smoothstep(.45,.75,vS.g*.9+(n1-.5)*.4)*.9); c=mix(c,rk,rock);
  // snow with trodden trails
  float tr=texture(uTrail,vW.xz/uSize).r; float thr=.26+(n1-.5)*.34+(n2-.5)*.16+path*.16+path*(.3*step(.09,pv.y)*smoothstep(.56,.66,n1+.2*(n2-.5))); float cover=smoothstep(thr-.03,thr+.03,snow*(1.-steep*1.05)); cover=max(cover,led*step(thr+.12,snow));
  vec2 e=vec2(1./${PPM}.,0.); float tx=texture(uTrail,(vW.xz+e.xy)/uSize).r-texture(uTrail,(vW.xz-e.xy)/uSize).r, tz=texture(uTrail,(vW.xz+e.yx*1.5)/uSize).r-texture(uTrail,(vW.xz-e.yx*1.5)/uSize).r;
  float packed=smoothstep(.15,.6,tr); float rip=sin((q.x*.55+q.y*1.25+n1*3.4)*3.6); vec3 sc=mix(vec3(.72,.79,.9),vec3(.83,.88,.95),smoothstep(.3,.62,n1)); sc=mix(sc,vec3(.9,.93,.97),step(.72,rip*.5+.5)*step(.48,n1)*.55); sc=mix(sc,vec3(.66,.74,.87),step(.965,n3)*.5); sc=mix(sc,vec3(.62,.7,.83),packed*.75); sc=mix(sc,vec3(.6,.69,.84),smoothstep(.3,.8,wet)*.45); sc=mix(sc,mix(vec3(.66,.7,.8),vec3(.74,.77,.84),smoothstep(.3,.7,n1+.3*(n2-.5))),path*.62); sc=mix(sc,vec3(.47,.52,.66),rut*.75); sc=mix(sc,vec3(.93,.95,.98),smoothstep(.1,.2,vS.r)*smoothstep(.36,.24,vS.r)*.6);
  if(uSlick>.5){ vec2 iv=voro(q*vec2(.34,.42)+n1*.8); float gl=smoothstep(.35,.62,vn(q*vec2(.22,.5)+3.)*.7+n1*.3); vec3 bi=mix(vec3(.3,.42,.58),vec3(.5,.64,.78),gl); float st=smoothstep(.78,.86,vn(vec2(q.x*.7+q.y*1.6,q.y*.35-q.x*.2)*2.3)); bi=mix(bi,vec3(.78,.88,.96),st*.55); bi=mix(bi,vec3(.86,.94,.99),step(iv.y,.03)*.42); sc=mix(sc,bi,smoothstep(.36,.56,n1*.75+n2*.25+.08)*.92*(1.-packed*.5)); }
  float spark=step(.9965,h21(floor(vW.xz*${PPM}.)+floor(uTime*.7+d*6.)*0.13)); if(uHD>.5) spark*=smoothstep(.55,.2,length(fract(vW.xz*${PPM}.)-.5)); float edge=cover*(1.-smoothstep(thr+.02,thr+.12,snow)); float slush=cover*(1.-smoothstep(thr+.06,thr+.5,snow+(n3-.5)*.3+(n2-.5)*.2)); sc=mix(sc,mix(vec3(.5,.53,.62),vec3(.62,.67,.77),step(.5,n3)),slush*.62);
  c=mix(c*(1.-.35*smoothstep(.2,.9,wet)*(1.-cover)),sc,cover*(1.-packed*.18*step(.5,n3))); c=mix(c,vec3(.68,.77,.9),edge*.35);
  float dx=fb((q+vec2(.25,0.))*.35)-fb((q-vec2(.25,0.))*.35), dz=fb((q+vec2(0.,.25))*.35)-fb((q-vec2(0.,.25))*.35);
  N=normalize(N-cover*vec3(dx,0.,dz)*2.2+cover*vec3(tx,0.,tz)*1.3+vec3(n2-.5,0.,n3-.5)*.1*(1.-cover));
  // every place has its own dirt
  if(uIndoor<.5&&uSize>200.){ float w=(n1-.5)*16.+(n2-.5)*3., oc=1.-rock*.7; float sm=rg(q,vec2(46.,110.),33.,w), orc=rg(q,vec2(207.,114.),34.,w), pn=rg(q,vec2(200.,200.),44.,w), ms=rg(q,vec2(66.,214.),38.,w), bt=rg(q,vec2(38.,42.),25.,w), wt=rg(q,vec2(216.,45.),25.,w);
    if(sm>0.){ float soot=smoothstep(.36,.62,fb(tq2*.24+3.)*.78+n1*.22)*sm; c=mix(c,mix(vec3(.23,.22,.26),vec3(.4,.4,.45),n2*.7+cover*.35),soot*.7*oc); c=mix(c,vec3(.09,.085,.11),step(.88,n3)*step(.66,n2)*soot*.6); }
    if(orc>0.){ c=mix(c,c*vec3(1.01,.94,1.05),orc*cover*.7); vec2 gv=voro(q*2.3); float sh=step(gv.x,.24+.1*n2)*step(.5,vn(q*.42+7.)+(n1-.5)*.35)*step(.45,n2); float tw=.5+.5*sin(uTime*1.6+h21(floor(q*2.3))*40.); c=mix(c,mix(vec3(.55,.78,.92),vec3(.98,.86,.96),n3),sh*orc*.95); spark=max(spark,sh*orc*step(.93,tw)); }
    if(pn>0.){ float nd=step(.79,vn(vec2(q.x*9.+q.y*3.,q.y*4.)))*smoothstep(.56,.7,vn(q*.31+2.)); c=mix(c,c*vec3(.84,.9,.95),pn*cover*.8); c=mix(c,vec3(.25,.24,.19),nd*pn*.6); float ms2=smoothstep(.6,.7,vn(tq2*.6+4.)+(n2-.5)*.12)*pn; c=mix(c,mix(vec3(.16,.25,.17),vec3(.27,.37,.2),n2),ms2*.55*(1.-cover*.45)); }
    if(ms>0.){ c=mix(c,c*vec3(.95,.98,.94),ms*cover*.8); float straw=step(.74,vn(vec2(q.x*2.2+q.y*.6,q.y*11.)))*smoothstep(.42,.6,vn(q*.7+2.)); c=mix(c,mix(vec3(.55,.47,.28),vec3(.7,.62,.4),n3),straw*ms*.75); float pd=smoothstep(.66,.71,vn(tq2*.33+11.))*cover; vec2 pc=voro(q*.8+3.); c=mix(c,mix(vec3(.4,.58,.63),vec3(.78,.88,.9),step(pc.y,.05)),pd*ms*.8); }
    if(bt>0.){ float r=length((q-vec2(36.,38.))*vec2(1.,1.25)); vec2 tq=fract(q*.95+vec2(.0,.5*mod(floor(q.x*.95),2.))); float gr=step(min(min(tq.x,1.-tq.x),min(tq.y,1.-tq.y)),.05), tl=smoothstep(.5,.62,n1*.7+vn(q*.8)*.5)+smoothstep(9.,6.,r); vec3 tc=mix(vec3(.5,.56,.56),vec3(.66,.67,.62),h21(floor(q*.95)+3.)); tc=mix(tc,vec3(.25,.45,.47),step(.8,h21(floor(q*.95)+9.))); tc=mix(tc,vec3(.3,.31,.34),gr); c=mix(c,tc,clamp(tl,0.,1.)*bt*(1.-cover*.35)*oc);
      float pool=smoothstep(4.75,4.55,r+(n2-.5)*.35), rim=smoothstep(5.7,5.3,r+(n2-.5)*.5); c=mix(c,mix(vec3(.62,.47,.32),vec3(.8,.7,.52),n3),rim*.9); float wv=sin(r*5.-uTime*1.7+n1*7.); vec3 hw=mix(vec3(.12,.5,.53),vec3(.38,.8,.74),smoothstep(4.6,1.,r)*.7+.18*wv); hw=mix(hw,vec3(.86,.98,.95),step(.94,wv*.5+.5*vn(q*3.+uTime*.4))); c=mix(c,hw,pool); if(pool>.5) N=vec3(0.,1.,0.); }
    if(wt>0.){ float ridge=sin((q.x*.9-q.y*.55+n1*2.2)*4.2); c=mix(c,vec3(.93,.95,.99),step(.55,ridge)*wt*cover*.6); float bare=smoothstep(.5,.62,n1*.6+vn(q*1.1+8.)*.5)*wt; c=mix(c,rk*vec3(.92,.96,1.08),bare*.75); } }
  // scorched, glowing ground
  float hot=smoothstep(.72,1.,temp); c=mix(c,vec3(.12,.09,.08),hot*.7*step(.4,n3));
  o0=vec4(c,cover*spark*.8+hot*step(.72,n3)*.35); o1=vec4(N*.5+.5,0.);
}`;

export const waterVS = /* glsl */ `#version 300 es
${HEAD}
in vec3 position; uniform mat4 projectionMatrix, viewMatrix; out vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
export const waterFS = /* glsl */ `#version 300 es
${HEAD}
${WORLD}
${GOUT}
in vec3 vW; uniform vec4 uBeast[14]; uniform float uBeastOn, uSummer, uWake; float vid;
vec2 h22(vec2 p){ return vec2(h21(p),h21(p+31.7)); }
vec2 voro(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); float d=length(g+h22(i+g)-f); if(d<a){b=a;a=d;vid=h21(i+g+5.3);}else if(d<b)b=d; } return vec2(a,b-a); }
void main(){
  vec2 q=pix(vW.xz); vec4 H=heatAt(warp(q)); float n1=fb(q*.5), n2=vn(q*3.), ice=H.b;
  vec3 N=vec3(0.,1.,0.); float e=0.;
  // ice: deep teal with cracks, bubbles, blown snow
  vec2 v1=voro(q*.23+n1*.5), v2=voro(q*.9+n1*.7+3.); float fl=(vid-.5)*.34-.3*smoothstep(.12,.0,v2.y)+(n2-.5)*.05, m=smoothstep(.3,.34,ice+fl); vec3 c=mix(vec3(.16,.32,.42),vec3(.33,.53,.62),smoothstep(.3,.75,n1)); c=mix(c,vec3(.2,.38,.49),step(.5,vn(q*vec2(.35,1.4)))*.5);
  float weak=smoothstep(.85,.4,ice); float cr=max(step(v1.y,.028),step(v2.y,.04)*max(.35*step(.55,n1),weak)); c=mix(c,vec3(.72,.86,.92),cr*.8); c=mix(c,vec3(.1,.22,.32),weak*.5*(1.-cr));
  c=mix(c,vec3(.6,.76,.84),step(.93,vn(q*5.))*step(.5,n1)*.5);
  vec2 wd=mat2(.88,.47,-.47,.88)*q; float bf=fb(wd*vec2(.1,.24)+fb(q*.33)*.8+9.)+(fb(wd*vec2(.8,2.3)+4.)-.5)*.13, tr=1.-smoothstep(.15,.6,texture(uTrail,vW.xz/uSize).r)*.7;
  float bs=smoothstep(.55,.565,bf)*H.g, dust=smoothstep(.45,.555,bf)*H.g; c=mix(c,vec3(.6,.72,.84),dust*(1.-bs)*.42*tr); c=mix(c,mix(vec3(.7,.78,.91),vec3(.86,.9,.96),smoothstep(.55,.62,bf+(n2-.5)*.03)),bs*.94*tr);
  if(uBeastOn>0.){ float s=1e3; float eg=0.; for(int i=0;i<14;i++){ float d=length((q-uBeast[i].xy)*vec2(1.,1.))-uBeast[i].z; s=min(s,d); eg=max(eg,uBeast[i].w*smoothstep(1.4,0.,length(q-uBeast[i].xy)-uBeast[i].z*.2)); }
    float sm=1e3; for(int i=0;i<10;i++){ vec2 A=uBeast[i].xy,B=uBeast[i+1].xy-A; float t=clamp(dot(q-A,B)/max(dot(B,B),1e-4),0.,1.); vec2 r=q-A-B*t; float z=mix(uBeast[i].z,uBeast[i+1].z,t); float cut=step(.36,abs(fract(t*1.)-.5))*9.; sm=min(sm,.02+length(r)*1.15+cut); vec2 nn=normalize(B+1e-4); nn=vec2(-nn.y,nn.x); sm=min(sm,min(length(q-A-nn*uBeast[i].z*.6),length(q-A+nn*uBeast[i].z*.6))*1.1); }
    float sh=smoothstep(.5,-.5,s+(n2-.5)*.5)*uBeastOn; c=mix(c,vec3(.03,.07,.12),sh*.85*(1.-bs*.7)); c=mix(c,vec3(.62,.2,.08),eg*sh*.42); float pl=.65+.35*sin(uTime*2.2+q.x*.6-q.y*.5), line=(1.-smoothstep(.1,.24,sm+(n2-.5)*.14))*sh; c=mix(c,vec3(.55,.74,.82),(1.-smoothstep(.05,.13,abs(s+.02)))*.55*uBeastOn*(1.-bs*.6)); c=mix(c,vec3(1.,.55,.16),line*pl); e=max(eg*sh*.1,line*pl*.5); }
  // open water
  vec2 wp=q+vec2(fb(q*.17+uTime*.03),fb(q*.17+7.-uTime*.025))*3.4; float swell=fb(wp*vec2(.2,.62)+vec2(uTime*.05,-uTime*.09)), deep=fb(q*.045+2.);
  float lv=floor(clamp(swell*.95+deep*.55-.26,0.,1.)*6.+(h21(floor(q*24.))-.5)*.35)/6.; if(uHD>.5) lv=clamp(swell*.95+deep*.55-.26,0.,1.); vec3 wc=mix(vec3(.03,.085,.145),vec3(.075,.18,.25),lv); wc=mix(wc,mix(vec3(.055,.235,.33),vec3(.2,.5,.55),lv),uSummer);
  { vec2 vv=voro(wp*vec2(.42,.95)+vec2(uTime*.1,uTime*.06)); float mk=smoothstep(.46,.62,fb(q*.13+vec2(-uTime*.025,4.))); float ln=(1.-step(.035+.04*mk,vv.y))*mk; wc=mix(wc,mix(vec3(.2,.33,.42),vec3(.42,.7,.68),uSummer),ln*.55);
    float gl=step(.94,vn(vec2(q.x*1.3+uTime*.45,q.y*5.5)+n1*2.))*smoothstep(.42,.6,swell); wc=mix(wc,mix(vec3(.5,.66,.74),vec3(.93,1.,.93),uSummer),gl*(.35+.5*mk)); }
  if(uWake>0.){ float s=1e3; for(int i=0;i<10;i++){ vec2 A=uBeast[i].xy,B=uBeast[i+1].xy-A; float t=clamp(dot(q-A,B)/max(dot(B,B),1e-4),0.,1.); s=min(s,length(q-A-B*t)-mix(uBeast[i].z,uBeast[i+1].z,t)); } s+=(n2-.5)*.3; wc=mix(wc,wc*.55,smoothstep(.5,-.1,s)*uWake); float r1=abs(s-.12), r2=abs(s-.75-.22*sin(uTime*1.3)), r3=abs(s-1.7-.3*sin(uTime*1.1+1.)); wc=mix(wc,mix(vec3(.6,.75,.82),vec3(.86,.98,.93),uSummer),max(step(r1,.13)*.9,max(step(r2,.06)*step(.42,n1)*.55,step(r3,.05)*step(.5,n1)*.35))*uWake); }
  float rim=m*(1.-smoothstep(.34,.42,ice+fl)); c=mix(wc,c,m); c=mix(c,vec3(.85,.94,.98),rim*.85); N=normalize(vec3((n2-.5)*.12*(1.-m),1.,(vn(q*2.+uTime*.3)-.5)*.2*(1.-m)));
  o0=vec4(c,e); o1=vec4(N*.5+.5,m>.5?.012:.02);
}`;

/** Grass and flower tufts: instanced crossed cards, revealed by life in the soil. */
export const grassVS = /* glsl */ `#version 300 es
${HEAD}
${WORLD}
in vec3 position; in vec4 iG; in float iK; uniform mat4 projectionMatrix, viewMatrix; uniform vec4 uPush[8]; out vec2 vU; flat out vec4 vK; out vec3 vW;
void main(){
  vec4 H=textureLod(uHeat,iG.xz/uSize,0.); float life=H.a, bury=H.g*.62; float r=fract(iK*13.7); float k=mix(.5,1.1,life)*mix(.75,1.25,r)*step(fract(iK*3.1),.3+life*.75);
  float tr=textureLod(uTrail,iG.xz/uSize,0.).r; k*=1.-.65*tr;
  vec3 p=vec3(position.x*.34*(.6+.4*k),position.y*.62*k-bury*.36,0.); float sw=(sin(uTime*1.7+iG.x*.8+iG.z*.5)*.09+sin(uTime*4.1+iG.x*2.)*.03)*position.y; vec2 push=vec2(0.); for(int i=0;i<8;i++){ vec2 d=iG.xz-uPush[i].xy; float l=length(d); push+=uPush[i].z*d/(l+.05)*smoothstep(uPush[i].w,0.,l); }
  p.x+=sw+push.x*position.y*.4; p.z+=push.y*position.y*.35; p.y*=1.-min(.5,length(push)*.4);
  vU=vec2(position.x+.5,position.y); vK=vec4(iK,life,H.g,r); vW=iG.xyz; gl_Position=projectionMatrix*viewMatrix*vec4(iG.xyz+p,1.);
}`;
export const grassFS = /* glsl */ `#version 300 es
${HEAD}
${GOUT}
in vec2 vU; flat in vec4 vK; in vec3 vW; float h1(float n){ return fract(sin(n*91.7)*4375.5); }
void main(){
  float b=floor(vU.x*8.), id=h1(b+vK.x*57.), ht=.35+.65*id; float x=abs(fract(vU.x*8.)-.5); if(vU.y>ht || x>.5*(1.-vU.y/ht*.6)+.02 || id<.22) discard;
  float t=vU.y/ht; vec3 dry=mix(vec3(.33,.27,.17),vec3(.62,.54,.34),t), g=mix(vec3(.13,.26,.11),mix(vec3(.4,.56,.18),vec3(.5,.62,.24),vK.w),t); vec3 c=mix(dry,g,smoothstep(.25,.65,vK.y)); float e=0.;
  if(vK.y>.6 && fract(vK.x*29.)<.13 && id>.72 && t>.66){ float f=fract(vK.x*101.); c=f<.35?vec3(.93,.9,.96):f<.6?vec3(.95,.75,.25):f<.8?vec3(.72,.45,.85):vec3(.9,.42,.4); }
  o0=vec4(c,e); o1=vec4(vec3(0.,.94,.33)*.5+.5,0.);
}`;

export const fsq = /* glsl */ `#version 300 es
${HEAD}
in vec3 position; out vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;

export const MAXL = 40;
export const lightFS = /* glsl */ `#version 300 es
${HEAD}
in vec2 vU; layout(location=0) out vec4 o; layout(location=1) out vec4 ob;
uniform sampler2D g0,g1,gD,uSh; uniform mat4 uInv,uShM; uniform vec2 uPx; uniform vec3 uSun,uSunC,uSky,uGnd,uFog; uniform vec4 uL[${MAXL}]; uniform vec4 uLC[${MAXL}]; uniform int uLN; uniform float uTime,uShOn,uFogK,uNight; uniform vec4 uFocus;
float bay(vec2 p){ ivec2 i=ivec2(p)&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[i.y*4+i.x])+.5)/16.; }
vec3 wpos(vec2 u,float d){ vec4 p=uInv*vec4(vec3(u,d)*2.-1.,1.); return p.xyz/p.w; }
float shadow(vec3 w,vec3 N){ if(uHD>.5){ vec4 q=uShM*vec4(w+N*.05,1.); vec3 p=q.xyz*.5+.5; if(p.x<0.||p.y<0.||p.x>1.||p.y>1.) return 1.; vec2 t=1./vec2(textureSize(uSh,0)), g=p.xy/t-.5, f=fract(g); g=(floor(g)+.5)*t; float a=0.; for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ vec2 k=vec2(x,y), m=vec2(x==-1?1.-f.x:x==2?f.x:1.,y==-1?1.-f.y:y==2?f.y:1.); a+=m.x*m.y*step(p.z-.0012,texture(uSh,g+k*t).r); } return a/9.; }  vec4 s=uShM*vec4(w+N*.05,1.); vec3 p=s.xyz*.5+.5; if(p.x<0.||p.y<0.||p.x>1.||p.y>1.) return 1.; return step(p.z-.0012,texture(uSh,p.xy).r); }
void main(){
  ivec2 I=ivec2(gl_FragCoord.xy); vec4 A=texelFetch(g0,I,0),B=texelFetch(g1,I,0); float d=texelFetch(gD,I,0).r; vec3 w=wpos(vU,d); vec3 N=normalize(B.xyz*2.-1.); float by=uHD>.5?.5:bay(gl_FragCoord.xy); int wd=uHD>.5?max(1,int(uHD*.5+.5)):1;
  // outlines from ids, depth and creases
  float ln=0.,hi=0.,ow=B.a>.968?B.a:0.; bool rim=false; ivec2 O[4]=ivec2[4](ivec2(1,0),ivec2(-1,0),ivec2(0,1),ivec2(0,-1)); ivec2 mx=textureSize(g0,0)-1;
  for(int i=0;i<4;i++){ ivec2 J=clamp(I+O[i]*wd,ivec2(0),mx); float dd=texelFetch(gD,J,0).r; vec4 b=texelFetch(g1,J,0); float dz=(dd-d); if(b.a>.968&&B.a<=.968&&dz<-.00002){ ow=max(ow,b.a); rim=true; }
    if(B.a>.03 && abs(b.a-B.a)>.003 && dz>.00004) ln=1.; else if(B.a>.03 && dz>.0011) ln=max(ln,.8);
    vec3 n=b.xyz*2.-1.; if(abs(b.a-B.a)<.003 && B.a>.03 && dot(n,N)<.75 && dz>-.0004 && n.y<N.y) hi=max(hi,.6); }
  vec3 alb=A.rgb*A.rgb; if(B.a>.76){ float al=dot(alb,vec3(.3,.55,.15)); alb+=vec3(.75,.95,1.15)*max(0.,.1-al)*.75; } // to linear-ish; nothing hostile is ever quite black
  float ndl=dot(N,uSun); float sh=uShOn>.5?shadow(w,N):1.; float s=ndl*.85+.15; s=clamp(s,0.,1.); if(uHD<.5) s=floor(s*5.+.3+by*.4)/5.; s*=sh;
  vec3 amb=mix(uGnd,uSky,N.y*.5+.5); vec3 L=amb+uSunC*s; vec3 P=vec3(0.);
  for(int i=0;i<uLN;i++){ vec3 v=uL[i].xyz-w; float r=uL[i].w; float l=length(v*vec3(1.,.8,1.)); if(l>r) continue; float a=1.-l/r; a*=a; float nl=clamp(dot(N,v/max(length(v),.01))*.7+.42,0.,1.); P+=uLC[i].rgb*(a*nl*(1.+a*1.6)); }
  float pl=max(P.r,max(P.g,P.b)); bool act=B.a>.51, foe=B.a>.76; if(act&&pl>.6){ P*=(.6+(pl-.6)*.22)/pl; pl=.6+(pl-.6)*.22; } if(pl>.001&&uHD<.5){ float qn=6.; float ql=floor(sqrt(pl)*qn+by*.8)/qn; P*=ql*ql/pl; } L+=P; if(act){ float lm=max(L.r,max(L.g,L.b)); if(lm>1.5) L*=(1.5+(lm-1.5)*.2)/lm; L=max(L,foe?mix(vec3(.4,.46,.58),vec3(.6,.73,.93),uNight):vec3(.42,.42,.46)); } else { float lm=max(L.r,max(L.g,L.b)); if(lm>1.15) L*=(1.15+(lm-1.15)*.32)/lm; }
  vec3 c=alb*L; c+=alb*hi*.35*(L+.2); float dark=act?uNight*(1.-smoothstep(.12,.45,pl)):0.; c=mix(c,mix(min(c*vec3(.2,.18,.28),vec3(.075,.055,.11)),foe?vec3(.7,.95,1.):vec3(.95,.62,.3),dark*.85),ln*.88*(1.-A.a)); c=mix(c,alb*2.1+vec3(.12,.06,.0)*A.a,A.a);
  if(act && ln<.5){ ivec2 J=clamp(I+ivec2(0,2*wd),ivec2(0),mx); float ub=texelFetch(g1,J,0).a; if(abs(ub-B.a)>.003 && texelFetch(gD,J,0).r-d>.00004) c=mix(c,foe?mix(vec3(.62,.8,.95),vec3(.3,.72,1.),uNight):mix(vec3(1.,.93,.8),vec3(1.,.66,.3),uNight),foe?.62:.45)*1.; }
  if(ow>0.&&(rim||ln>.5)){ c=ow>.985?vec3(1.6,.05,.16):vec3(1.5,.3,.95); A.a=.9; }
  float fog=uFogK*smoothstep(0.,1.,length((w.xz-uFocus.xz)*vec2(.8,1.))/uFocus.w-.35); c=mix(c,uFog,clamp(fog,0.,.85));
  o=vec4(c,1.); vec3 br=max(c-.75,0.)*(act?.25:.9)+c*A.a*.35; ob=vec4(br,1.);
}`;

/** The nearest depth of each bearer, one channel each, whatever stands in front of them. */
export const veilFS = /* glsl */ `#version 300 es
${HEAD}
out vec4 o; uniform vec4 uCh; void main(){ o=mix(vec4(1.),vec4(gl_FragCoord.z),uCh); }`;
/** A bearer behind something still shows: a solid line round them in their own colour, and a scrim if it is not another bearer in the way. */
export const veilMixFS = /* glsl */ `#version 300 es
${HEAD}
layout(location=0) out vec4 o; layout(location=1) out vec4 ob; uniform sampler2D tV,gD,g1; uniform vec3 uCols[4];
void main(){ int k=uHD>.5?max(1,int(uHD*.5+.5)):1; ivec2 I=ivec2(gl_FragCoord.xy),mx=textureSize(tV,0)-1; vec4 v=texelFetch(tV,I,0); float d=texelFetch(gD,I,0).r,id=texelFetch(g1,I,0).a;
  vec4 a=texelFetch(tV,min(I+ivec2(k,0),mx),0),b=texelFetch(tV,max(I-ivec2(k,0),ivec2(0)),0),e=texelFetch(tV,min(I+ivec2(0,k),mx),0),f=texelFetch(tV,max(I-ivec2(0,k),ivec2(0)),0); bool bearer=id>.51&&id<.76;
  vec4 mn=min(min(a,b),min(e,f)); if(min(min(v.x,v.y),min(v.z,v.w))>.999){ /* a dark line outside the coloured one, so that it reads on snow as well as on coal */ if(!bearer) for(int i=0;i<4;i++) if(mn[i]<.999&&(mn[i]-d)*179.>=.16){ o=vec4(.012,.01,.03,.82); ob=vec4(0.); return; } discard; }
  for(int i=0;i<4;i++){ if(v[i]>.999||(v[i]-d)*179.<.16) continue; if(max(max(a[i],b[i]),max(e[i],f[i]))>.999){ o=vec4(uCols[i],1.); ob=vec4(uCols[i]*.12,0.); return; } if(!bearer){ o=uHD>.5?vec4(uCols[i]*.3,.8):((I.x+I.y)&1)==0?vec4(uCols[i]*.55,.8):vec4(uCols[i]*.05,.8); ob=vec4(0.); return; } }
  discard; }`;

export const blurFS = /* glsl */ `#version 300 es
${HEAD}
in vec2 vU; out vec4 o; uniform sampler2D t; uniform vec2 uD; void main(){ vec3 c=texture(t,vU).rgb*.227; c+=(texture(t,vU+uD*1.38).rgb+texture(t,vU-uD*1.38).rgb)*.316; c+=(texture(t,vU+uD*3.23).rgb+texture(t,vU-uD*3.23).rgb)*.07; o=vec4(c,1.); }`;

export const gradeFS = /* glsl */ `#version 300 es
${HEAD}
in vec2 vU; out vec4 o; uniform sampler2D t,b,gi; uniform float uTime,uNight,uCold,uFade; uniform vec3 uHurt,uAir; uniform vec2 uPx;
float bay(vec2 p){ ivec2 i=ivec2(p)&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[i.y*4+i.x])+.5)/16.-.5; }
void main(){
  ivec2 I=ivec2(gl_FragCoord.xy); vec3 c0=texelFetch(t,I,0).rgb;
  // What is half gone is drawn as a 2x2 screen of holes. Any 2x2 window over that averages to an even see-through.
  if(uHD>.5){ ivec2 mx=textureSize(t,0)-1; vec3 a=vec3(0.); bool thin=false; for(int i=0;i<4;i++){ ivec2 J=min(I+ivec2(i&1,i>>1),mx); a+=texelFetch(t,J,0).rgb; thin=thin||abs(texelFetch(gi,J,0).a-.028)<.003; } if(thin) c0=a*.25; }
  vec3 c=c0+texture(b,vU).rgb*(texelFetch(gi,ivec2(gl_FragCoord.xy),0).a>.51?.3:.8); float mxx=max(max(c.r,c.g),c.b); float tm=mxx<.55?mxx:.55+.45*(1.-exp(-(mxx-.55)/.45)); c*=tm/max(mxx,1e-4); c=mix(c,vec3(tm),smoothstep(1.4,5.,mxx)*.6); c=pow(max(c,0.),vec3(.5));
  float l=dot(c,vec3(.3,.55,.15)); c=mix(vec3(l),c,1.12)*mix(uAir,vec3(1.),smoothstep(.55,1.,l)*.45); c=mix(c*vec3(.93,.97,1.1),c*vec3(1.06,1.,.92),smoothstep(.2,.8,l)); c=c*c*(3.-2.*c)*.35+c*.65;
  vec2 v=(vU-.5)*vec2(1.05,1.); float vg=dot(v,v); c*=1.-vg*.55; c=mix(c,c*vec3(.75,.88,1.12)+vec3(.02,.05,.09),clamp(uCold*vg*3.2,0.,.8)); c=mix(c,uHurt,clamp(max(uHurt.r,uHurt.b)*vg*1.6,0.,.7));
  if(uHD>.5) c+=bay(gl_FragCoord.xy)/255.; else c=floor(c*40.+bay(gl_FragCoord.xy)*.55+.5)/40.; o=vec4(c*uFade,1.);
}`;
export const blitFS = /* glsl */ `#version 300 es
${HEAD}
in vec2 vU; out vec4 o; uniform sampler2D t; uniform vec4 uR; void main(){ o=vec4(texture(t,uR.xy+vU*uR.zw).rgb,1.); }`;

/** The glow is gathered at half art size; when the picture is finer than that, every pixel of it has to count or sparks flicker. */
export const downFS = /* glsl */ `#version 300 es
${HEAD}
in vec2 vU; out vec4 o; uniform sampler2D t; uniform vec2 uD; void main(){ vec3 c=vec3(0.); for(int y=0;y<4;y++) for(int x=0;x<4;x++) c+=texture(t,vU+(vec2(x,y)-1.5)*.25*uD).rgb; o=vec4(c/16.,1.); }`;
/** Smooth look only: finds edges by brightness and walks along them to blend the steps away (after FXAA 3.11). */
export const smoothFS = /* glsl */ `#version 300 es
${HEAD}
in vec2 vU; out vec4 o; uniform sampler2D t;
float lu(vec2 p){ return dot(texture(t,p).rgb,vec3(.299,.587,.114)); }
void main(){
  vec2 r=1./vec2(textureSize(t,0)); vec3 c=texture(t,vU).rgb; float M=dot(c,vec3(.299,.587,.114)), D=lu(vU-vec2(0.,r.y)), U=lu(vU+vec2(0.,r.y)), L=lu(vU-vec2(r.x,0.)), R=lu(vU+vec2(r.x,0.));
  float hi=max(M,max(max(D,U),max(L,R))), lo=min(M,min(min(D,U),min(L,R))), rg=hi-lo; if(rg<max(.025,hi*.1)){ o=vec4(c,1.); return; }
  float DL=lu(vU-r), UR=lu(vU+r), UL=lu(vU+vec2(-r.x,r.y)), DR=lu(vU+vec2(r.x,-r.y));
  bool hz=abs(UL+DL-2.*L)+2.*abs(U+D-2.*M)+abs(UR+DR-2.*R)>=abs(UL+UR-2.*U)+2.*abs(L+R-2.*M)+abs(DL+DR-2.*D);
  float l1=hz?D:L, l2=hz?U:R, g1=abs(l1-M), g2=abs(l2-M), g=.25*max(g1,g2), st=hz?r.y:r.x, av; if(g1>=g2){ st=-st; av=.5*(l1+M); } else av=.5*(l2+M);
  vec2 q=vU, e=hz?vec2(r.x,0.):vec2(0.,r.y); if(hz) q.y+=st*.5; else q.x+=st*.5;
  vec2 a=q,b=q; float ea=0.,eb=0.; bool fa=false,fb=false; float S[10]=float[10](1.,1.,1.,1.,1.5,2.,2.,2.,4.,8.);
  for(int i=0;i<10;i++){ if(!fa){ a-=e*S[i]; ea=lu(a)-av; fa=abs(ea)>=g; } if(!fb){ b+=e*S[i]; eb=lu(b)-av; fb=abs(eb)>=g; } if(fa&&fb) break; }
  float da=hz?vU.x-a.x:vU.y-a.y, db=hz?b.x-vU.x:b.y-vU.y, k=((da<db?ea:eb)<0.)!=(M<av)?.5-min(da,db)/(da+db):0.;
  float sb=clamp(abs((2.*(D+U+L+R)+DL+UR+UL+DR)/12.-M)/rg,0.,1.); sb=sb*sb*(3.-2.*sb); k=max(k,sb*sb*.6); vec2 f=vU; if(hz) f.y+=k*st; else f.x+=k*st; o=vec4(texture(t,f).rgb,1.);
}`;

/** Particles: instanced camera-facing squares, tested against depth in the shader. */
export const partVS = /* glsl */ `#version 300 es
${HEAD}
in vec3 position; in vec4 iP; in vec4 iC; in vec4 iS; uniform mat4 projectionMatrix, viewMatrix; uniform vec2 uPx; out vec2 vU; flat out vec4 vC; flat out vec4 vS; out float vZ;
void main(){ vec4 c=projectionMatrix*viewMatrix*vec4(iP.xyz,1.); vec2 px=iP.w*vec2(iS.x,1.)*position.xy; float a=iS.y; px=vec2(px.x*cos(a)-px.y*sin(a),px.x*sin(a)+px.y*cos(a)); vec2 base=(c.xy*.5+.5)/uPx; if(uHD<.5) base=floor(base)+.5; c.xy=((base+px)*uPx)*2.-1.; vU=position.xy; vC=iC; vS=iS; vZ=c.z*.5+.5; gl_Position=c; }`;
export const partFS = /* glsl */ `#version 300 es
${HEAD}
in vec2 vU; flat in vec4 vC; flat in vec4 vS; in float vZ; layout(location=0) out vec4 o; layout(location=1) out vec4 ob; uniform sampler2D gD; uniform float uTime,uSq;
float h21(vec2 p){ uvec2 q=uvec2(ivec2(floor(p*8.+.5)))*uvec2(1597334673u,3812015801u); uint n=(q.x^q.y)*1597334673u; n^=n>>15; n*=2246822519u; n^=n>>13; return float(n)*(1./4294967295.); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
void main(){
  int k=int(vS.z+.5); if(k!=2 && texelFetch(gD,ivec2(gl_FragCoord.xy),0).r<vZ-.0004) discard; vec3 c=vC.rgb; float a=vC.a, glow=vS.w; vec2 u=vU*2.;
  if(k==0&&uHD>.5&&uSq<.5&&vS.x==1.){ float r=length(u); if(r>1.) discard; a*=1.-smoothstep(.7,1.,r); } // a speck, not a square
  else if(k==1){ if(dot(u,u)>1.) discard; }                                     // disc
  else if(k==2){ float r=length(u); if(r>1.||r<1.-.28*max(.2,a)) discard; }  // ring
  else if(k==3){ float n=vn(vec2(vU.x*4.+vS.y*9.,vU.y*3.-uTime*2.4)+iTime()); float y=vU.y+.5; float w=(1.-y)*.62+.06; float f=1.-abs(u.x)/max(w,.02)*.5-y*.75+(n-.5)*.9; if(f<.18) discard; c=f>.78?vec3(1.6,1.35,.75):f>.5?vec3(1.5,.75,.2):f>.3?vec3(1.15,.33,.08):vec3(.5,.1,.06); c*=mix(vec3(1.),vC.rgb,.0); a=1.; } // flame
  else if(k==4){ float r=length(u), n=vn(vU*5.+vS.y*7.+uTime*.3); if(r+n*.55>1.12) discard; if(uHD>.5) a*=(a<.55?.5:1.)*smoothstep(1.12,.8,r+n*.55); else if(mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.)>.5 && a<.55) discard; } // smoke, dithered
  else if(k==9){ float row=floor((vU.y+.5)*7.), n=vn(vec2(row*1.7+vS.y*31.,vS.w*40.)), m=vn(vec2(row*2.3+9.,vS.w*17.)); float x=u.x-(m-.5)*.5, e=.35+.6*n-abs(row-3.)*.09; float d=e-abs(x); if(d<=0.||mod(row,2.)>.5&&n<.55) discard; a*=d>.22?1.:.5; glow=0.; } // low mist, in lines
  else if(k==5){ float an=atan(u.x,-u.y), r=length(u); if(r>1.||r<.52+.38*abs(an)/2.2||abs(an)>1.9) discard; } // slash crescent
  o=vec4(c,a); ob=vec4(c*glow,a);
}`.replace("+iTime()", "");
