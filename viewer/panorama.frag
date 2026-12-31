#version 300 es
precision highp float;
precision highp int;
uniform sampler2D horizon,route,pole,oak,garden,material,walker,fillPlate,field;
uniform int layer,detail;
uniform vec4 pane;
uniform vec2 size,lamp;
uniform float skyline,moon,reflection;
uniform vec3 soleL,soleR;
uniform vec2 res,foot,hand,pose;
uniform float time,wind,fog,rain,lum,cam,cut,scale;
out vec4 pixel;

const vec3 fire=vec3(1.,.465,.114);
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
vec4 at(sampler2D t,vec2 p){return texture(t,(floor(p)+.5)/size);}
float rnd(vec2 p){return texture(field,p/256.).r;}
float mist(vec2 q,float t){
 vec2 a=q/vec2(154.,31.)+vec2(-t*wind*.44,t*.048);
 float n=.54*rnd(a)+.32*rnd(a*2.52+t*.027)+.14*rnd(a*5.5);
 return smoothstep(.18,.86,n);
}
vec4 person(vec2 uv,vec2 frame){
 if(min(uv.x,uv.y)<0.||uv.x>=80.||uv.y>=88.)return vec4(0.);
 return texelFetch(walker,ivec2(floor(uv)+frame),0);
}
float drops(vec2 p,float t,float z){
 vec2 u=(p+vec2((p.y*.28+t*130.)*wind,-t*545.*z))/vec2(37.,64.)/z;
 vec2 id=floor(u);
 float a=hash(id),b=hash(id+23.);
 vec2 d=(fract(u)-vec2(.1+.8*b,.23+.54*a))*vec2(37.,64.);
 return step(a,rain*.64)*(1.-smoothstep(.15,.94,abs(d.x)))*(1.-smoothstep(1.,4.+b*9.,abs(d.y)))*(.23+.65*b);
}
float rings(vec2 p,float t){
 vec2 a=p/vec2(64.,24.);
 float h=hash(floor(a));
 float age=fract(t*1.52+h*8.);
 vec2 q=fract(a)-.5+vec2(h-.5,hash(floor(a)-1.)-.5)*.37;
 float r=length(q*vec2(1.,1.55));
 return step(h,rain)*(1.-smoothstep(.009,.058,abs(r-.31*age)))*(1.-age)*step(.1,age);
}
vec3 glow(vec3 art,vec2 d,vec3 n,float spec,float energy,float radius){
 float r=length(d)/radius;
 float nl=max(0.,dot(n,normalize(vec3(-d,radius*.37))));
 float shine=pow(max(.0,dot(n,normalize(vec3(-d,radius)))),14.);
 return fire*energy*((.105+.50*nl)*(art+.17)+spec*shine*.27)*sq(max(0.,1.-r));
}
void main(){
 vec2 uv=(gl_FragCoord.xy-pane.xy)/pane.zw;
 uv.y=1.-uv.y;
 float t=time;
 vec2 axis=vec2(cam,-.059*cam);
 vec2 feet=foot-floor(axis*clamp((foot.y-skyline)/(res.y*.5+4.),.055,1.)+.5);
 // Keep one native sprite pixel at the same magnification in every study.
 vec2 local=(uv-.5)*vec2(70.,110.)+vec2(-3.,-38.);
 // Odd-height planes place sample centres exactly on integer boundaries.
 // Stabilize floor across Metal, OpenGL and WebGL interpolation.
 vec2 p=floor((uv-.5)*res+size*.5+.001);
 if(detail>0){
   p=floor(feet+local*scale);
   uv=(p-size*.5)/res+.5;
 }
 if(detail==2){
   vec4 sprite=person(local+vec2(40.,81.),pose);
   vec3 bg=mix(vec3(.057,.085,.125),vec3(.17,.24,.31),exp(-dot(local+vec2(0.,38.),local+vec2(0.,38.))*.00055));
   pixel=vec4(mix(bg,sprite.rgb,sprite.a),1.);return;
 }
 float floorZ=clamp((p.y-skyline)/(res.y*.5+4.),.055,1.);
 vec2 skyP=p+floor(axis*.054+.5);
 vec2 roadP=p+floor(axis*floorZ+.5);
 vec2 lampP=p+floor(axis*.565+.5);
 vec2 treeP=p+floor(axis*.79+.5);
 vec2 leafP=p+floor(axis*1.18+.5);
 vec4 base=at(horizon,skyP);
 vec4 ground=at(route,roadP),post=at(pole,lampP),tree=at(oak,treeP),leaf=at(garden,leafP);
 float z=.054;
 vec2 tex=skyP;
 if(ground.a>.5){base=ground;z=floorZ;tex=roadP;}
 // The generated clean plate fills the area previously lit by the painted lamp.
 float oldLamp=1.-smoothstep(54.,141.,length((skyP-(lamp-vec2(0.,3.)))*vec2(1.05,.82)));
 if(oldLamp>.0 && abs(cam)>.0){
  vec3 clean=at(fillPlate,skyP).rgb;
  clean+=vec3(.46,.22,.07)*exp(-length(lampP-(lamp-vec2(0.,3.)))/74.);
  base.rgb=mix(base.rgb,clean,oldLamp*smoothstep(0.,13.,abs(cam)));
 }
 if(post.a>.5){base=post;z=.565;tex=lampP;}
 if(tree.a>.5){base=tree;z=.79;tex=treeP;}
 if(leaf.a>.5){base=leaf;z=1.18;tex=leafP;}
 float h=scale;
 vec2 rel=detail==1?local*h:p-feet;
 vec2 actorUV=rel/h+vec2(40.,81.);
 vec4 hero=person(actorUV,pose);
 if(layer!=0){
  vec4 part=layer==1?at(horizon,skyP):layer==2?ground:layer==3?post:layer==4?tree:layer==5?leaf:hero;
  vec3 checker=vec3(.085,.12,.145)+mod(floor(p.x/24.)+floor(p.y/24.),2.)*.037;
  if(layer==7)part=at(material,tex);
  pixel=vec4(mix(checker,part.rgb,part.a),1.);return;
 }
 vec3 rgb=base.rgb;
 float contact=length(rel*vec2(.69,2.1))/h;
 if(soleL.z<0.){
  rgb*=1.-.72*(1.-smoothstep(2.,21.,contact));
 }else{
  vec2 k=vec2(1.,2.15);
  float l=soleL.z*(1.-smoothstep(1.,6.,length((actorUV-soleL.xy)*k)));
  float r=soleR.z*(1.-smoothstep(1.,6.,length((actorUV-soleR.xy)*k)));
  rgb*=(1.-.48*(1.-smoothstep(2.,21.,contact)))*(1.-.60*max(l,r));
 }
 if(uv.x<cut){
  pixel=vec4(mix(rgb,hero.rgb,hero.a),1.);return;
 }
 vec2 fixedLight=lamp-floor(axis*.565+.5);
 vec2 moving=feet+(hand-vec2(40.,81.))*h;
 vec2 df=p-fixedLight,dm=p-moving;
 vec3 mat=at(material,tex).rgb;
 float spec=ground.a>.5&&z==floorZ?mat.b:0.;
 float water=reflection*spec*(.52+.48*rain);
 vec2 normal=(mat.xy-.5)*1.46;
 vec3 n=normalize(vec3(normal.x,normal.y-.29*spec,1.));
 float pulse=lum*(.99+.055*sin(t*7.7)+.031*sin(t*14.4)+.04*sin(t*3.1));
 float flick=lum*(.93+.055*cos(t*8.6)+.036*sin(t*11.7));
 vec3 amber=vec3(1.,.55,.18);
 float warm=smoothstep(.04,.31,rgb.r-rgb.b);
 float lampZone=1.-smoothstep(224.,505.,length(df*vec2(1.46,.77)));
 float moonPool=exp(-sq((tex.x-moon)/140.));
 float trail=exp(-sq((tex.x-(lamp.x+10.))/95.));
 rgb*=vec3(.81,.88,.95)+.099*(1.-min(1.,z));
 rgb*=1.-warm*lampZone*(1.-min(lum,1.))*.81;
 rgb+=glow(rgb,df,n,spec,pulse*1.83,386.);
 rgb+=glow(rgb,dm,n,spec,flick*2.4,81.*h);
 float d=length(df);
 rgb+=fire*pulse*(.23*exp(-d/82.)+.33*exp(-d/28.));
 if(water>.001){
  float cell=hash(floor(tex*vec2(.09,.5)));
  float wave=sin(tex.y*.57+t*2.7+sin(tex.x*.049+t))*3.+sin(tex.y*.2+t*3.3)*4.+(cell-.5)*12.;
  float rip=rings(tex,t);
  float lunar=moonPool*(.7+.3*sin(tex.y*.36+t*2.1+cell*3.));
  rgb+=water*(vec3(.27,.53,.76)*(.29*lunar+rip*.61)+fire*pulse*trail*cell*.60)*(.35+cell);
  if(rel.y>0.){
   vec2 ruv=vec2((rel.x+wave)/h+40.,81.-rel.y/(h*.78));
   vec4 mirror=person(ruv,pose);
   rgb=mix(rgb,mirror.rgb,mirror.a*min(.68,water+.22)*(1.-smoothstep(0.,63.*h,rel.y)));
  }
  float refY=feet.y+(feet.y-moving.y)*.78;
  float v=length(vec2(dm.x+wave,(p.y-refY)*.45))/h;
  rgb+=fire*flick*water*(.38+cell)*exp(-v/13.)*1.52;
  if(tex.x>lamp.x+123.&&tex.x<moon-150.&&tex.y<skyline+201.)rgb+=vec3(.19,.42,.59)*spec*.27*(.5+.5*sin(tex.y*.3-t*6.+wave));
 }
 float drift=mist(p+axis*.14,t);
 float bank=exp(-sq((p.y-(skyline+17.))/133.));
 float density=bank*(.23+drift*.88)*max(.0,1.-z*1.39);
 float mistNear=exp(-sq((p.y-(skyline+191.))/88.))*mist(p*1.31+66.,t)*.26;
 float ray=(p.x-(moon+13.))/(1.+p.y*.002)+p.y*.28;
 float rays=sq(sat(.48+.4*sin(ray*.042+t*.17)+.25*sin(ray*.083))) *exp(-sq((ray-26.)/160.));
 if(z<.42)rgb+=vec3(.41,.69,.88)*rays*.32*fog*smoothstep(65.,221.,p.y)*(1.-smoothstep(skyline+2.,skyline+247.,p.y));
 rgb=mix(rgb,vec3(.39,.73,.89),min(.68,(density*.64+mistNear*(1.-sat(z)))*fog));
 if(hero.a>.5){
   rgb=hero.rgb*vec3(.82,.89,.97);
   float edge=1.-person(actorUV+vec2(-1.,-1.),pose).a;
   rgb+=vec3(.48,.72,.95)*edge*.42;
   rgb+=fire*(.40*exp(-length(dm)/h/14.)+.23*smoothstep(39.,63.,actorUV.x))*flick;
   if(length(dm)/h<6.)rgb*=.4+.68*lum;
   rgb=mix(rgb,vec3(.37,.68,.79),.13*fog*(1.-sat(h/2.7)));
 }
 rgb+=fire*flick*(.47*exp(-length(dm)/(h*11.))+.18*exp(-length(dm)/(h*24.)));
 vec2 fp=p+axis*.6+vec2(-t*wind*14.,0.);
 vec2 id=floor(fp/vec2(118.,96.));
 float r=hash(id);
 vec2 flight=vec2(34.*sin(t*(.4+r*.54)+r*65.),29.*sin(t*.72+65.*r)+10.*sin(t*1.7+r*45.));
 float l=length((fract(fp/vec2(118.,96.))-.5)*vec2(118.,96.)-flight);
 float blink=sq(.5+.5*sin(r*117.+t*2.6));
 if(id.y>=3.&&id.y<=7.&&r>.42)rgb+=mix(vec3(.32,1.,.80),vec3(1.,.79,.21),step(.64,r))*(.45*exp(-l/6.)+step(l,1.8))*blink;
 float drizzle=.22*drops(p+axis*.46,t,.75)+.32*drops(p+axis,t,1.48);
 rgb+=drizzle*(vec3(.52,.78,1.)+fire*.67*lampZone*lum);
 rgb*=1.-.24*smoothstep(.38,.72,length(uv-.5));
 pixel=vec4(rgb,1.);
}
