#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D paint, surface, shape, mirrorMap, actor;
uniform float time, night, wet, dusk, strength, reflections, cut;
uniform vec2 mobile, hero, offset, foot, frameSize, lamps[16];
uniform vec3 windows[32];
uniform int pass, lampCount, windowCount;
uniform uint front[8];
out vec4 outPixel;
bool ahead(int id){return (front[id/32] & (1u<<uint(id%32)))!=0u;}
const vec3 amber=vec3(1.,.47,.12);
const vec3 tint=vec3(1.,.52,.13);
vec4 at(sampler2D t,vec2 p){return texelFetch(t,clamp(ivec2(p),ivec2(0),textureSize(t,0)-1),0);}
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
vec4 person(vec2 uv){if(min(uv.x,uv.y)<0.||any(greaterThanEqual(uv,frameSize)))return vec4(0.);return texelFetch(actor,ivec2(uv+offset),0);}
float ripple(vec2 p){
 return sin(p.y*.38+time*2.9+sin(p.x*.08+time))*1.6+sin(p.y*.83-time*3.)+sin(p.x*.09+p.y*.145-time*.8)*1.5;
}
vec3 sky(vec3 base){
 vec3 day=base*vec3(1.02,1.015,1.01);
 vec3 evening=vec3(1.24,.77,.61)*base+vec3(.035,.005,.03);
 vec3 mid=base*vec3(.22,.32,.54)+vec3(.016,.039,.096);
 return mix(mix(day,mid,night),evening,.68*dusk);
}
float pulse(float n){return 1.+.037*sin(time*6.+n)+.022*cos(time*9.5+n);}
vec3 localLight(vec3 albedo, vec3 N, float gloss, vec2 delta,float z,vec3 tone,float power){
 vec3 ray=normalize(vec3(delta,z));
 float f=max(0.,dot(N,ray));
 vec3 halfVector=normalize(ray+vec3(0.,0.,1.));
 float peak=pow(max(0.,dot(halfVector,N)),mix(12.,44.,gloss));
 return power*tone*((albedo*.92+.075)*(.28+1.05*f)+gloss*(.07+1.12*peak));
}
void main(){
 vec2 p=vec2(floor(gl_FragCoord.x),float(textureSize(paint,0).y-1)-floor(gl_FragCoord.y));
 vec3 mat=at(surface,p).rgb;
 int type=int(mat.r*255.+.5),owner=int(mat.b*255.+.5);
 bool sea=type==0, ground=type==30||type==55;
 vec2 uv=p-hero;
 vec4 man=person(uv);
 bool onActor=man.a>.5&&!ahead(owner);
 vec3 art=at(paint,p).rgb,geo=at(shape,p).rgb;
 if(onActor){
  sea=false;ground=false;art=man.rgb;mat.g=0.;
  geo=vec3(.5+(uv.x/frameSize.x-.5)*.96,.49+(uv.y/frameSize.y-.42)*.58,.32);
 }
 if(pass==1){outPixel=vec4(geo,1.);return;}
 if(pass==2){outPixel=vec4(vec3(geo.b),1.);return;}
 if(pass==3){outPixel=vec4(onActor?vec3(1.,.45,.12):vec3(mat.r,mat.g,geo.b),1.);return;}
 if(pass==4){outPixel=vec4(vec3(at(mirrorMap,p).b),1.);return;}
 if(p.x<cut){outPixel=vec4(art,1.);return;}
 float wave=ripple(p),seed=hash(floor(p*vec2(.19,1.)));
 float sun=.055+.945*night+.07*dusk;
 vec3 N=vec3((geo.xy-.5)*2.,0.);
 N.z=sqrt(max(.05,1.-dot(N.xy,N.xy)));
 float gloss=geo.b*(.25+.75*wet);
 vec3 color=sky(art);
 if(onActor)color=mix(color,art,.30*night);
 if(sea){
  color=art*mix(vec3(.94,1.09,1.09),vec3(.11,.31,.52),night)+vec3(.009,.013,.046)*night;
  color+=vec3(.04,.12,.15)*(wave*.046+.05)*(.6+seed);
  color+=vec3(.16,.33,.32)*max(0.,wave-2.27)*step(.81,seed)*(.45+.28*(1.-night));
  N=normalize(vec3(wave*.09,-.78+seed*.09,.5));
  gloss=.34;
 }else{
  vec3 rim=normalize(vec3(-.75,-.53,.39));
  float facing=max(dot(N,rim),0.);
  color*=.81+facing*.31;
  color+=vec3(.22,.38,.55)*pow(facing,4.)*night*(.23+.46*gloss);
  color+=vec3(.08,.065,.05)*(1.-night)*max(0.,dot(N,normalize(vec3(-.5,-.35,.8)))-.35);
 }
 vec2 pivot=foot-hero;
 if(frameSize.x>0.&&ground&&!ahead(int(at(surface,foot).b*255.+.5))){
  float contact=length((p-foot)*vec2(.84,2.1));
  color*=1.-.52*(1.-smoothstep(3.,16.,contact));
  vec2 dir=normalize(vec2(.01,.01)+foot-mobile);
  vec2 d=p-foot;
  float k=dot(d,dir),w=dot(d,vec2(dir.y,-dir.x));
  if(k>0.&&k<34.&&abs(w)<18.){
    float shadow=person(pivot+vec2(w,-1.-k*1.52)).a;
    color*=1.-.54*shadow*strength*(1.-smoothstep(0.,34.,k))*(1.-smoothstep(45.,160.,distance(foot,mobile)));
  }
 }
 if(sea||ground){
  float amount=sea?1.:wet*.50;
  vec2 sampleAt=p+floor(vec2(wave*(sea?1.7:.34),seed*3.-1.));
  vec3 code=at(mirrorMap,sampleAt).rgb;
  vec2 src=vec2(sampleAt.x,round(code.r*255.)*256.+round(code.g*255.));
  vec3 reflected=sky(at(paint,src).rgb)+amber*at(surface,src).g*sun*1.5;
  float visibility=code.b*(.46+.33*seed);
  if(sea)reflected*=vec3(.65,.78,1.);
  color=mix(color,reflected,visibility*amount*reflections);
  vec4 ghost=person(pivot+vec2((p.x-foot.x)+wave*.62,-(p.y-foot.y)*1.28));
  if(p.y>foot.y&&ghost.a>.5&&ground&&!ahead(int(at(surface,foot).b*255.+.5)))
   color=mix(color,sky(ghost.rgb),.38*wet*reflections*seed);
 }
 for(int i=0;i<windowCount;i++){
  vec2 d=windows[i].xy-p;
  float r=length(d*vec2(1.,1.12));
  if(r<windows[i].z){
   float glow=sq(sat(1.-r/windows[i].z))*sun;
   color+=vec3(1.,.35,.064)*glow*(.21+art.r*.34);
   if(ground&&d.y<0.)color+=amber*glow*wet*(.21+.47*seed)*reflections;
  }
 }
 for(int i=0;i<lampCount;i++){
  vec2 d=lamps[i]-p;
  float r=length(d);
  // A post behind a roof or tree can still spill light on the paving.
  bool exposed=int(at(surface,lamps[i]).r*255.+.5)==230;
  float level=sun*pulse(float(i))*(exposed?1.15:(ground?.46:0.));
  if(r<106.){
    float fall=sq(sat(1.-r/106.));
    color+=localLight(art,N,gloss,d,30.,vec3(1.,.43,.105),level*fall*.96);
    color+=amber*level*(.155*fall+.48*sq(sat(1.-r/31.))+.55*sq(sat(1.-r/14.)));
  }
  if(sea&&d.y< -26.&&d.y> -174.&&abs(d.x)<52.){
    float yy=-d.y;
    float dx=abs(d.x+wave*2.2);
    float band=sq(sat(1.-dx/(13.+yy*.13)));
    color+=amber*reflections*band*level*sat(1.-abs(yy-74.)/100.)*(.14+.92*pow(seed,2.));
  }
 }
 color+=mat.g*sun*vec3(1.05,.59,.19);
 vec2 delta=mobile-p;
 float r=length(delta);
 if(strength>0.&&r<166.){
  float visible=1.;
  // The travelling light cannot cross opaque foreground silhouettes.
  for(int j=1;j<=9;j++){
   vec2 q=mix(p,mobile,float(j)*.1);
   vec3 s=at(surface,q).rgb;
   int id=int(s.b*255.+.5);
   if(id!=0&&id!=owner&&ahead(id)&&s.r>.45)visible*=.51;
  }
  float f=sq(sat(1.-r/166.))*strength*visible*(.085+.915*night);
  if(!onActor&&owner>0&&ahead(owner)&&type!=230)f*=.25;
  if(onActor)f*=.52;
  color+=localLight(art,N,gloss,delta,45.,tint,1.56*f);
  color+=tint*f*(.055+.33*sq(sat(1.-r/35.)));
  if(ground||sea)color+=tint*f*reflections*wet*(.12+seed*.32)*sq(sat(1.-abs(delta.x+wave*1.3)/26.))*step(4.,-delta.y);
 }
 // Compress only the shoulder of the highlights to retain their hue.
 vec3 shoulder=max(color-.76,vec3(0.));
 color=min(color,vec3(.76))+.25*(1.-exp(-4.*shoulder));
 outPixel=vec4(color,1.);
}
