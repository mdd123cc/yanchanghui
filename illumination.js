import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import spillData from './screen-spill.bin?url&inline'
import {stage,portrait} from './stage-layout.js'

// Only emissive objects enter the reflected view. Never sample the render
// target from a receiver during this pass, and never redraw the full bowl.
export function stageMirror(scene,rig,wall){
 const mirror=new Reflector(new T.PlaneGeometry(),{textureWidth:512,textureHeight:288,multisample:0,clipBias:.0002})
 mirror.rotation.x=-Math.PI/2;mirror.position.y=stage.deck;mirror.updateMatrixWorld()
 mirror.camera.layers.set(2)
 const target=mirror.getRenderTarget(),map=target.texture
 map.type=T.UnsignedByteType;map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
 const active={value:0}
 Object.assign(wall.reflection,{mirrorMap:{value:map},mirrorMatrix:mirror.material.uniforms.textureMatrix,mirrorActive:active})
 rig.traverse(obj=>{
  const m=obj.material
  if(m===wall.face||m===wall.portraitFace||m?.blending===T.AdditiveBlending&&(obj.isPoints||m.uniforms?.optics))obj.layers.enable(2)
 })
 const black=new T.Color(0)
 return (renderer,camera,enabled)=>{
  active.value=enabled?T.MathUtils.smoothstep(camera.position.y-stage.deck,.08,.85)*(1-T.MathUtils.smoothstep(camera.position.length(),76,90)):0
  if(!active.value)return
  camera.updateMatrixWorld()
  const sky=scene.background
  scene.background=black
  try{mirror.onBeforeRender(renderer,scene,camera)}finally{scene.background=sky}
 }
}

// Intersect the reflected view ray with the nearest face of the moving LED wall.
const deckReflection=`
 uniform sampler2D mirrorMap;
 uniform mat4 mirrorMatrix;
 uniform float mirrorActive;
 vec3 reflectedScene(vec3 pos,vec3 N,vec3 V,float rough){
  vec4 tc=mirrorMatrix*vec4(pos.x,-pos.z,0.,1.);
  vec2 uv=tc.xy/max(.001,tc.w)+N.xz*.012;
  vec2 limit=min(uv,1.-uv);
  float edge=smoothstep(.0,.045,min(limit.x,limit.y));
  float grazing=1.-clamp(dot(N,V),0.,1.);
  float lod=.65+rough*3.6+.6*grazing;
  vec3 reflection=textureLod(mirrorMap,uv,lod).rgb*.54;
  vec2 stride=vec2(0.,.006+.019*rough);
  reflection+=.23*(textureLod(mirrorMap,uv+stride,lod+.6).rgb+textureLod(mirrorMap,uv-stride,lod+.6).rgb);
  float fresnel=.04+.96*pow(grazing,5.);
  return reflection*edge*fresnel/(1.+rough*(.6+2.4*grazing));
 }
 uniform sampler2D ledMap;
 uniform vec2 ledLift;
 uniform int ledLayout;
 vec3 reflectedWall(vec3 pos,float rough){
  vec3 ray=pos-cameraPosition;
  if(ray.y>=0.)return vec3(0.);
  vec2 size=vec2(${(stage.screenWidth/2).toFixed(2)},${(stage.screenDepth/2).toFixed(2)});
  vec2 entry=(abs(pos.xz)-size)/max(vec2(.0001),-sign(pos.xz)*ray.xz);
  float t=max(entry.x,entry.y);
  if(t<=0.)return vec3(0.);
  vec2 hit=pos.xz+t*ray.xz;
  if(any(greaterThan(abs(hit),size+.001)))return vec3(0.);
  float h=-ray.y*t-.16;
  bool top=h>=3.3+ledLift.y;
  float v=top?(h-3.3-ledLift.y)/6.6:(h-ledLift.x)/3.3;
  if(v<0.||v>1.)return vec3(0.);
  float u=entry.x>entry.y?.5-.2*sign(hit.x)*hit.y/size.y:.5+.5*sign(hit.y)*hit.x/size.x;
  vec2 uvLed=vec2(u,(top?1.+2.*v:v)/3.);
  if(ledLayout==1)uvLed=vec2((.5+383.*u)/576.,(top?28.5+95.*v:.5+27.*v)/124.);
  if(ledLayout==2)uvLed=vec2((.5+479.*u)/614.,(.5+191.*uvLed.y)/192.);
  vec2 blur=vec2(.006,.032)*rough*(1.+h*.24);
  if(optics>.5){
   blur*=vec2(2.1,2.6);
   // Stay inside the main panel of the packed video, including at the seam.
   vec2 hi=ledLayout==1?vec2(.664,.995):ledLayout==2?vec2(.78,.995):vec2(.998);
   vec3 reflection=vec3(0.);
   for(int j=0;j<12;j++){
    float a=float(j)*2.39996;
    vec2 offset=vec2(cos(a),sin(a))*sqrt((float(j)+.5)/12.);
    vec3 sampleColor=texture2D(ledMap,clamp(uvLed+blur*offset,vec2(.002),hi)).rgb;
    reflection+=ledLayout>0?sRGBTransferEOTF(vec4(sampleColor,1.)).rgb:sampleColor;
   }
   float fresnel=.045+.37*pow(1.-abs(normalize(ray).y),4.);
   float edgeFade=smoothstep(0.,.09,min(v,1.-v));
   return reflection*(fresnel/12.)*exp(-.11*h)*(1.-.65*rough)*edgeFade;
  }
  vec3 c=texture2D(ledMap,uvLed).rgb*.36;
  c+=.16*(texture2D(ledMap,uvLed+blur).rgb+texture2D(ledMap,uvLed-blur).rgb);
  blur.x=-blur.x;
  c+=.16*(texture2D(ledMap,uvLed+blur).rgb+texture2D(ledMap,uvLed-blur).rgb);
  if(ledLayout>0)c=sRGBTransferEOTF(vec4(c,1.)).rgb;
  float grazing=1.-abs(normalize(ray).y);
  return c*(.22+.52*grazing*grazing)*(1.-rough*.64)*exp(-.075*h);
 }
`

// Four samples per second, eight columns of main LED and two of portrait LED.
const frames=atob(spillData.split(',')[1])
export function screenLight(materials,people,reflection,optics,field){
 const bands=Array.from({length:10},()=>new T.Vector3())
 const average=new T.Vector3(),idle=new T.Vector3(.29,.16,.08)
 const wash={value:[new T.Vector3(),new T.Vector3()]},cue={value:new T.Vector3()}
 const audienceSpill={value:new T.Vector3()}
 for(const [index,material] of materials.entries()){
  const finish=material.userData.finish
  material.customProgramCacheKey=()=>`venue-${finish??index}`
  material.onBeforeCompile=shader=>{
  const deck=index===0
  shader.uniforms.optics=optics;shader.uniforms.venueLightMap={value:field.map}
  shader.uniforms.ceilingMap={value:field.ceiling}
  shader.uniforms.incidentDirection={value:field.directions[finish&&finish!=='support'?1:0]}
  shader.uniforms.audienceSpill=audienceSpill
  if(deck)Object.assign(shader.uniforms,reflection)
  shader.uniforms.bands={value:bands}
  shader.uniforms.wash=wash;shader.uniforms.showCue=cue
  shader.vertexShader='varying vec3 venue;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   venue=(modelMatrix*vec4(transformed,1.)).xyz;
   #ifdef USE_INSTANCING
    venue=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
   #endif
   #include <project_vertex>`)
  shader.fragmentShader='varying vec3 venue;uniform float optics;uniform sampler2D venueLightMap,ceilingMap,incidentDirection;uniform vec3 bands[10],wash[2],showCue,audienceSpill;\n'+(deck?deckReflection:'')+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 p=abs(venue.xz);
   vec2 gap=max(p-vec2(16.,6.),vec2(0.));
   float u=clamp(3.5+venue.x*.18,0.,6.999);
   int i=int(u);
   vec3 wall=mix(bands[i],bands[i+1],fract(u));
   vec3 side=mix(bands[8],bands[9],smoothstep(23.,31.,p.x));
   float glow=exp(-length(gap)*.145);
   float edge=exp(-length(p-vec2(${portrait.x},${portrait.z}))*.15);
   if(optics>.5){
    vec3 N=inverseTransformDirection(normal,viewMatrix);
    vec3 V=normalize(cameraPosition-venue);
    vec2 atlas=.5+venue.xz/vec2(134.4,89.6);
    vec3 incident=${finish&&finish!=='support'?'texture2D(ceilingMap,atlas).rgb*smoothstep(9.,13.,venue.y)':'texture2D(venueLightMap,atlas).rgb'};
    vec3 L=vec3(clamp(venue.x,-20.,20.),${finish&&finish!=='support'?'8.':'16.'},clamp(venue.z,-13.,13.))-venue;
    L*=inversesqrt(max(.0001,dot(L,L)));
    if(dot(incident,vec3(1.))>.002){
     vec4 dir=texture2D(incidentDirection,atlas);
     vec3 weighted=dir.rgb*2.-dir.a;
     L=weighted+L*(1.-min(.97,length(weighted)));
     L*=inversesqrt(max(.001,dot(L,L)));
    }
    float facing=max(0.,dot(N,L));
    vec3 H=normalize(L+V);
    float NoH=clamp(dot(N,H),0.,1.),NoV=clamp(dot(N,V),0.,1.);
    // GGX distribution with correlated Smith masking for the local spill source.
    float a2=pow(max(.32,roughnessFactor),4.);
    float denom=1.+NoH*NoH*(a2-1.);
    float distribution=a2/(3.14159*denom*denom);
    float visibility=.5/max(.02,facing*sqrt(a2+(1.-a2)*NoV*NoV)+NoV*sqrt(a2+(1.-a2)*facing*facing));
    vec3 f0=mix(vec3(.04),diffuseColor.rgb,metalnessFactor);
    vec3 specularResponse=f0+(1.-f0)*pow(1.-clamp(dot(H,V),0.,1.),5.);
    vec3 albedo=.035+sqrt(diffuseColor.rgb)*.57;
    vec3 bounceLight=wall*wall*glow*.61+side*side*edge*.35;
    ${[3,4,5].includes(index)?`float arc=atan(venue.z,venue.x*.66);
    float crowdWave=pow(.5+.5*cos(arc*3.-showCue.x*.4148+venue.y*.38),4.);
    bounceLight+=audienceSpill*(.11+.12*crowdWave);`:''}
    if(showCue.z>0.)bounceLight+=mix(wash[0],wash[1],smoothstep(-26.,26.,venue.x))*.16;
    vec3 diffuseBounce=albedo*(.2+.8*facing)*(bounceLight+incident*2.6);
    float grazing=pow(1.-NoV,4.);
    vec3 highlight=(incident+.55*bounceLight)*specularResponse*distribution*visibility*facing;
    ${deck?'if(mirrorActive>0.)outgoingLight+=mirrorActive*reflectedScene(venue,N,V,roughnessFactor);':''}
    ${finish==='support'?'outgoingLight*=.48+.52*smoothstep(.03,.9,venue.y);':''}
    ${finish==='bronze'?`float oxide=smoothstep(.32,.87,sin(venue.y*5.+sin(venue.x*8.))*cos(venue.z*6.));
    outgoingLight*=mix(vec3(1.),vec3(.48,.73,.68),oxide*.52);
    highlight+=vec3(.13,.075,.033)*grazing*(.35+.65*facing);`:''}
    ${finish==='steel'?`highlight+=(wall*wall*.18+bounceLight)*(.09+.52*grazing)*facing;`:''}
    ${finish==='liner'?`outgoingLight*=.62;`:''}
    vec3 reflected=diffuseBounce+highlight;
    outgoingLight+=reflected/(1.+1.7*length(reflected));
   }else if(${index<5}){
   outgoingLight+=wall*wall*glow*${deck?'.14':'.39'}+side*side*edge*.29;
   if(showCue.z>0.){
    vec3 lightField=mix(wash[0],wash[1],smoothstep(-20.,20.,venue.x));
    float sweep=.5+.5*cos(venue.x*.33+venue.z*.17-showCue.x*.72);
    float bank=smoothstep(22.,29.,length(venue.xz*vec2(.654,1.)));
    outgoingLight+=lightField*(.023+.055*bank+.105*pow(sweep,6.)*(.55+showCue.y));
    // Project a virtual strip behind the floor. A rough surface broadens the reflection.
    vec3 eyeRay=cameraPosition-venue;
    vec2 mirror=venue.xz-eyeRay.xz*min(3.,7./max(.2,eyeRay.y));
    float strip=exp(-abs(abs(mirror.y)-9.)*.26)*(1.-smoothstep(19.,27.,abs(mirror.x)));
    float streak=.18+.82*pow(.5+.5*cos(mirror.x*2.56),4.);
    outgoingLight+=(lightField+wall*.27)*strip*streak*(1.-bank)*(.45+.32*showCue.y);
   }
   }
   ${deck?'if(mirrorActive<1.)outgoingLight+=(1.-mirrorActive)*reflectedWall(venue,roughnessFactor);':''}
   #include <opaque_fragment>`)
  }
 }
 const canvas=document.createElement('canvas');canvas.width=10;canvas.height=1
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 let last=-1,pixels=null
 return (show,video,zones,sticks)=>{
  audienceSpill.value.copy(sticks).multiply(sticks)
  const time=show?.time
  const f=Math.min((time??0)*4,frames.length/30-1),at=Math.floor(f)*30,next=Math.min(at+30,frames.length-30)
  if(!video){last=-1;pixels=null}
  else if(video.readyState>=2&&last!==Math.floor(time*4)){
   ctx.drawImage(video,0,0,480,192,0,0,8,1)
   ctx.drawImage(video,480,0,134,192,8,0,2,1)
   pixels=ctx.getImageData(0,0,10,1).data;last=Math.floor(time*4)
  }
  average.setScalar(0)
  for(let i=0;i<10;i++){
   const v=bands[i]
   if(pixels)for(let c=0;c<3;c++)v.setComponent(c,Math.max(0,pixels[i*4+c]-6)/195)
   else if(time==null||video)v.copy(idle)
   else for(let c=0;c<3;c++){
    const j=i*3+c
    const value=T.MathUtils.lerp(frames.charCodeAt(at+j),frames.charCodeAt(next+j),f%1)
    v.setComponent(c,Math.max(0,value-6)/195)
   }
   average.addScaledVector(v,.1)
  }
  people.userData.fabric.emissive.setRGB(average.x,average.y,average.z).multiplyScalar(.036)
  cue.value.set(show?.phase??0,show?.beat??0,show?1:0)
  if(show)wash.value.forEach((v,i)=>{
   v.copy(zones[2+i]).multiplyScalar(.46).addScaledVector(zones[4+i],.34)
    .addScaledVector(zones[0],.2).addScaledVector(average,.19).addScaledVector(show.accent,.13*show.master)
   v.multiply(v).multiplyScalar(show.wash)
  })
  return average
 }
}

export function stageHaze(scene,clock){
 const strength={value:0},color={value:new T.Vector3()}
 const pixels=Uint8Array.from({length:128*128},()=>Math.random()*256)
 const noise=new T.DataTexture(pixels,128,128,T.RedFormat)
 noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.minFilter=noise.magFilter=T.LinearFilter;noise.needsUpdate=true
 // Camera-facing wisps along the apron and two moving shafts of roof light.
 const material=new T.ShaderMaterial({uniforms:{clock,strength,color,noiseMap:{value:noise}},transparent:true,depthWrite:false,
  vertexShader:`uniform float clock;varying vec2 v;varying float phase,density;
   void main(){
    float i=float(gl_InstanceID),t=clock*.28;
    phase=i*2.39996;v=uv*2.-1.;
    float h=mod(i,18.)/17.,a=i<48.?i*.1309:t+floor((i-48.)/18.)*3.14159+.52*sin(h*3.8+t);
    float y=i<48.?2.6+sin(phase+t)*.75:2.3+15.8*h;
    vec3 center=vec3(21.*cos(a),y,10.8*sin(a));
    center.xz+=vec2(sin(t+phase),cos(t*.7+phase))*.85;
    vec4 p=viewMatrix*vec4(center,1.);
    p.xy+=v*(i<48.?vec2(6.,2.9):vec2(3.8,3.4))*(1.+.16*sin(phase+t));
    density=(i<48.?.32+.56*pow(abs(cos(a-t)),8.):.66)*smoothstep(1.,6.,-p.z);
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying vec2 v;varying float phase,density;uniform float clock,strength;uniform vec3 color;uniform sampler2D noiseMap;
   void main(){
    vec2 q=v*vec2(.016,.024)+phase+vec2(-.002,.0015)*clock;
    float cloud=.56*texture2D(noiseMap,q).r+.29*texture2D(noiseMap,2.13*q+.002*clock).r+.15*texture2D(noiseMap,4.43*q).r;
    float falloff=pow(max(0.,1.-dot(v,v)),2.6);
    gl_FragColor=vec4(color,strength*density*falloff*(.24+cloud*1.25));
   }`})
 const mist=new T.InstancedMesh(new T.PlaneGeometry(),material,84)
 mist.frustumCulled=false;scene.add(mist)
 return (amount,tint)=>{mist.visible=amount>0;strength.value=amount;color.value.copy(tint).multiplyScalar(.8).addScalar(.035)}
}

export function streamers(scene){
 const elapsed={value:0},rainbow={value:0}
 const material=new T.ShaderMaterial({uniforms:{elapsed,rainbow},side:T.DoubleSide,transparent:true,depthWrite:false,
  vertexShader:`uniform float elapsed,rainbow;varying vec4 foil;
   float hash(float x){return fract(sin(x*57.17)*43758.54);}
   void main(){
    float i=float(gl_InstanceID),bank=mod(i,40.),a=bank*6.283185/mix(40.,20.,rainbow),seed=hash(i+42.);
    float t=max(0.,elapsed-hash(i)*1.35),v=uv.y-.5;
    float travel=1.-exp(-t*1.65),flutter=t*(3.+3.*seed)+i;
    float aloft=smoothstep(.3,2.2,t),life=15.+48.*pow(hash(i+7.),1.5);
    float y=1.+(10.+hash(i+3.)*13.)*(travel-t/life);
    float r=mix(0.,rainbow,step(20.,bank));
    vec2 origin=vec2(24.+r*19.,14.+r*14.)*vec2(cos(a),sin(a));
    vec2 drift=vec2(cos(a+seed*2.-1.),sin(a+seed*2.-1.))*(3.+hash(i+20.)*13.)*travel;
    // Shared gusts move groups together; each piece tumbles on its own axis.
    float gust=.39*t+origin.y*.12+origin.x*.053+seed*.55;
    drift+=aloft*(vec2(2.4*sin(gust),1.8*cos(gust*.73))+vec2(.19,.055)*t);
    drift+=aloft*vec2(.52*sin(flutter*.53),.44*cos(flutter*.67));
    y+=aloft*(.52*sin(gust*1.5)+.13*cos(flutter));
    vec4 p=viewMatrix*vec4(origin.x+drift.x,y,origin.y+drift.y,1.);
    float len=(.14+seed*.29)*min(1.,t*3.);
    float tilt=i+flutter*.32+.78*sin(gust)+.44*cos(flutter*.61),twist=flutter+v*1.7;
    vec2 strip=vec2(position.x*(.068+.071*hash(i+8.))*cos(twist)+sin(twist)*len*.09,v*len);
    p.xy+=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*strip;
    vec3 c=mix(vec3(.91,.035,.105),vec3(1.,.39,.46),seed*seed);
    c=mix(c,.54+.46*cos(bank*2.4+vec3(0.,2.,4.)),rainbow);
    c*=.68+.32*abs(cos(twist));
    foil=vec4(mix(c,vec3(1.),.47*pow(abs(sin(twist)),12.)),smoothstep(0.,.12,t)*smoothstep(1.,3.,y)*smoothstep(0.,4.,life-t));
    gl_Position=projectionMatrix*p;
   }`,fragmentShader:`varying vec4 foil;void main(){gl_FragColor=foil;}`})
 material.forceSinglePass=true
 const strips=new T.InstancedMesh(new T.PlaneGeometry(1,1,1,2),material,6800)
 strips.frustumCulled=false;scene.add(strips)
 return (time,burst,multi)=>{
  elapsed.value=time-burst;rainbow.value=Number(multi)
  strips.visible=elapsed.value>=0&&elapsed.value<64.4
 }
}

// The apron and roof banks share two draw calls.
export function laserFans(scene,origins,emit,field){
 const count=8*19,geometry=new T.BufferGeometry(),spots=new T.BufferGeometry()
 function buffer(g,name,n){
  const a=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage)
  g.setAttribute(name,a);return a
 }
 const lines=buffer(geometry,'position',count*2),colors=buffer(geometry,'color',count*2)
 const dots=buffer(spots,'position',count),light=buffer(spots,'color',count)
 const blend={transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexColors:true}
 const rays=new T.LineSegments(geometry,new T.LineBasicMaterial({...blend,opacity:.32}))
 const hits=new T.Points(spots,new T.ShaderMaterial({...blend,
  vertexShader:`varying vec3 rgb;void main(){rgb=color;vec4 p=modelViewMatrix*vec4(position,1.);
   gl_Position=projectionMatrix*p;gl_PointSize=clamp(1120./max(1.,-p.z),6.,26.);}`,
  fragmentShader:`varying vec3 rgb;void main(){vec2 d=gl_PointCoord-.5;float r=dot(d,d);
   gl_FragColor=vec4(rgb,exp(-r*24.)*.55+exp(-r*165.));}`}))
 rays.frustumCulled=hits.frustumCulled=false;scene.add(rays,hits)
 const rgb=new T.Vector3(),path=new T.Vector3(),contact={}
 return (t,palette,visible,diamond=false,beat=0,phrase)=>{
  rays.visible=hits.visible=visible
  for(let k=0;k<origins.length;k++)emit(k,palette,visible&&(diamond||k<4)?(k<4?1.12:.6+beat*.64):0)
  if(!visible)return
  const cross=diamond&&t>=150
  const lift=cross?.5+.5*Math.sin(t*.79+Math.sin(t*.42)):0
  rays.material.opacity=diamond?.47+.22*beat:.32
  const banks=diamond?8:4
  geometry.setDrawRange(0,banks*38);spots.setDrawRange(0,banks*19)
  for(let k=0;k<banks;k++){
   const roof=k>=4
   const origin=origins[k]
   const sx=k%2?1:-1,sz=k%4<2?1:-1,phase=t*(diamond?1.16:.72)+k*.91
   const swing=.4*Math.sin(phase+.52*Math.sin(.47*t))+.15*Math.sin(t*1.21+k)
   const spread=diamond?.12+.54*(.5+.5*Math.sin(t*1.13+k*.6)):.25+.15*Math.cos(.84*t+k*.73)
   for(let j=0;j<19;j++){
    const id=k*19+j,u=j/9-1
    let a=roof?sx*(.34+.64*Math.sin(phase*.77)+u*(.12+.42*lift)):sx*((cross?-.58:.81)+swing+spread*u)
    const r=34.5+5*Math.sin(phase*1.24+u*1.8)
    let y=roof?8+4*Math.sin(phase+u*1.6):diamond?Math.max(2,5+lift*13+u*(cross?6:2)+3*Math.sin(phase)):9.5+(r-27)*.85
    if(phrase?.laser){
     const w=phrase.strength,roll=phase+u*Math.PI
     let az,alt
     if(phrase.laser==='horizon'){az=sx*(.47+swing*.5+.74*u);alt=(roof?12:7)+1.7*Math.sin(phase)+u*.28}
     else if(phrase.laser==='ribbon'){az=sx*(.45+.63*u);alt=11+4*Math.sin(roll)+3*beat}
     else if(phrase.laser==='lattice'){az=sx*(-.55+.52*u+.18*Math.sin(phase));alt=13+u*8*(roof?-1:1)+3*beat}
     else{az=sx*(.24+.41*Math.cos(roll));alt=14+7*Math.sin(roll)+3*beat}
     a+=(az-a)*w;y+=(alt-y)*w
    }
    const x=1.53*r*Math.sin(a),z=sz*r*Math.cos(a)
    const gain=(.45+.55*Math.cos(phase+j*.34)**2)*(.4+.6*Math.sin(t*.53+k)**2)
    rgb.copy(palette).multiplyScalar(gain)
    if(diamond){
     rgb.multiplyScalar(.95+.35*Math.sin(t*4+j*.61+k))
     if(cross&&j%5===0)rgb.z+=rgb.x*.62
     if(roof)rgb.multiplyScalar((.32+.44*beat)*(.58+.42*Math.sin(j*.54+phase*3)))
    }
    path.set(x,y,z).sub(origin)
    const stop=field.trace(origin,path,contact)
    path.multiplyScalar(Math.max(0,stop-.0004)).add(origin)
    lines.setXYZ(2*id,origin.x,origin.y,origin.z);lines.setXYZ(2*id+1,path.x,path.y,path.z)
    const hit=contact.kind?(contact.kind===3?1.3:2.5):0
    dots.setXYZ(id,path.x,path.y,path.z);light.setXYZ(id,rgb.x*hit,rgb.y*hit,rgb.z*hit)
    colors.setXYZ(id*2,rgb.x,rgb.y,rgb.z);colors.setXYZ(id*2+1,rgb.x*.32,rgb.y*.32,rgb.z*.32)
   }
  }
  for(const a of [lines,colors,dots,light])a.needsUpdate=true
 }
}
