import * as T from 'three'
import {stage,stageOutline,alongOutline} from './stage-layout.js'
import {ledShafts} from './shafts.js'

function tourSurfaces(rig){
 const time={value:0},strength={value:0},tint={value:new T.Vector3()},warm={value:0},water={value:0}
 const shared={uniforms:{time,strength,tint,warm,water},transparent:true,depthWrite:false,blending:T.AdditiveBlending}
 // Thin rippling slices on the two long faces, anchored between apron and roof.
 const gauze=new T.InstancedMesh(new T.PlaneGeometry(1,1,18,48),new T.ShaderMaterial({...shared,side:T.DoubleSide,
  vertexShader:`uniform float time;varying vec2 v;varying float seed;
   void main(){
    seed=float(gl_InstanceID);v=vec2(uv.x*2.-1.,uv.y);
    float h=v.y,side=mod(seed,2.)*2.-1.,face=seed<2.?1.:-1.;
    float curl=sin(h*3.14159),wave=sin(h*5.+time*.54+seed*1.6);
    float x=side*(15.+5.*curl+wave*3.5)+v.x*(3.+4.*curl);
    vec3 p=vec3(x,2.35+15.4*h,face*(12.5+3.*h+curl*(1.8+wave)+v.x*.8));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,fragmentShader:`uniform float time,strength;uniform vec3 tint;varying vec2 v;varying float seed;
   void main(){
    float x=v.x,y=v.y*9.-time*.9+seed;
    float w=x+.15*sin(y+2.*x)+.06*sin(2.7*y+3.*x);
    float folds=.55+.24*sin(y*1.9+5.*x)+.19*cos(17.*w+y);
    float mask=(exp(-w*w*6.)*.54+exp(-w*w*76.)*.21)*(1.-smoothstep(.7,1.,abs(x)));
    gl_FragColor=vec4(tint,mask*folds*strength*(.72+.28*cos(seed+time*.73)));
   }`}),4)
 gauze.material.forceSinglePass=true
 const deck=new T.Mesh(new T.PlaneGeometry(46,26).rotateX(-Math.PI/2),new T.ShaderMaterial({...shared,
  vertexShader:`varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float water,time,warm;varying vec2 p;
   void main(){
    float t=time*.68,a=sin(.37*p.x+t)+cos(.46*p.y-t*.6);
    float k=.5+.5*sin(p.y*2.4+2.9*a+sin(p.x*.8+t));
    float glint=pow(k,6.)*(.5+.5*sin(p.x*.43+2.*a-t));
    vec3 rgb=mix(vec3(.13,.42,1.),vec3(1.,.38,.12),smoothstep(.46,1.4,a+warm));
    float edge=1.-smoothstep(2.,3.,length(max(abs(p)-vec2(20.,10.),0.)));
    gl_FragColor=vec4(rgb,edge*water*(.09+.59*glint));
   }`}))
 deck.position.y=stage.deck+.027;gauze.frustumCulled=false;gauze.visible=deck.visible=false;rig.add(gauze,deck)
 return show=>{
  time.value=show?.time??0
  gauze.visible=show?.motion==='veil'
  deck.visible=['tide','dawn','ember'].includes(show?.motion)
  if(gauze.visible){strength.value=.42+show.energy*.55+show.beat*.24;tint.value.copy(show.accent)}
  if(deck.visible){water.value=.35+.65*show.energy;warm.value=show.motion==='ember'?1.25:-.36}
 }
}

export function stageLights(rig,optics,airTime){
 const surfaces=tourSurfaces(rig)
 const rows=[[-2.35,17.74,240,1],[-2.35,15.62,216,0],[-.15,15.5,192,0],[.25,2.35,192,6]]
 const fixtures=rows.flatMap(([inset,y,count,zone],row)=>{
  const outline=stageOutline(inset)
  return Array.from({length:count},(_,i)=>{
   const [x,z,nx,nz]=alongOutline(outline,(i+.5)/count)
   return {x,z,y,nx,nz,zone,i,count}
  })
 })
 const profile=Array.from({length:4},(_,row)=>Array.from({length:30},(_,i)=>{
  const side=row%2===0?1:-1
  return {x:(i-14.5)*1.4,y:row<2?15.68:14.82,z:side*(row<2?8.9:7.4),nx:0,nz:side,zone:0,i,count:30}
 })).flat()
 const all=[...fixtures,...profile],dummy=new T.Object3D()
 const housing=new T.InstancedMesh(new T.BoxGeometry(.39,.19,.27),new T.MeshStandardMaterial({color:0x191a1f,metalness:.55,roughness:.59}),all.length)
 const positions=[],meta=[],normals=[],emitters=[]
 for(const [index,f] of all.entries()){
  const {x,y,z,nx,nz,i,count,zone}=f,heads=index<fixtures.length?5:1
  dummy.position.set(x,y,z);dummy.rotation.set(0,Math.atan2(nx,nz),0);dummy.updateMatrix();housing.setMatrixAt(index,dummy.matrix)
  for(let h=0;h<heads;h++){
   const u=(h-(heads-1)/2)*.067
   positions.push(x+nz*u+.15*nx,y-.042,z-nx*u+.15*nz)
   const segment=Math.round(2+2*T.MathUtils.clamp(Math.abs(nz)>.5?x/21:z/12,-1,1))
   meta.push(i/count,zone,h/heads,segment*2+(heads===1?1:0))
   normals.push(nx,0,nz)
   if(h===Math.floor(heads/2))emitters.push({source:positions.slice(-3),axis:[nx,0,nz],signalData:meta.slice(-4)})
  }
 }
 rig.add(housing)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('cue',new T.Float32BufferAttribute(meta,4))
 g.setAttribute('aim',new T.Float32BufferAttribute(normals,3))
 const clock={value:0},colors={value:Array.from({length:7},()=>new T.Vector3())},pixelScale={value:0},beat={value:0},neon={value:0},warm=new T.Vector3(1,.76,.50)
 const pigments={value:Array.from({length:10},()=>new T.Vector3())},sequence={value:0}
 const banks={value:new Float32Array(10).fill(1)},signals={clock,colors,beat,neon,banks,optics,airTime,pigments,sequence}
 const lampProgram=`uniform vec3 colors[7],pigments[10];uniform float clock,beat,neon,banks[10],sequence;
  vec3 lampColor(vec4 cue){
   float phase=6.283185*cue.x;
   float ripple=pow(.5+.5*cos(phase*(cue.y>5.?5.:3.)-clock*(cue.y>5.?1.25:2.1)+cue.z*2.4),5.);
   vec3 rgb=colors[int(cue.y)];
   vec3 rainbow=.54+.46*cos(phase*4.-clock*.67+vec3(0.,4.19,2.09)+cue.z);
   int segment=int(floor(cue.w*.5))+(cue.y>5.?5:0);
   if(sequence>0.){
    vec3 local=pigments[segment];
    rgb=mix(rgb,local*max(rgb.x,max(rgb.y,rgb.z)),.5*min(1.,length(local)));
    float stepID=floor(cue.x*48.);
    if(sequence==1.)ripple=.53+.31*cos(phase*2.+clock*.37)+.16*beat;
    else if(sequence==2.)ripple=1.6*pow(.5+.5*cos(stepID*1.571-clock*1.5),5.);
    else if(sequence==3.)ripple=pow(.5+.5*cos(abs(sin(phase*2.))*9.-clock+cue.y),2.);
    else ripple=.5+.5*sin(phase*3.+clock*.57+cue.y*1.7);
   }
   return mix(rgb,rainbow*min(1.,length(rgb)),neon)*(.34+.66*ripple+beat*.36)*banks[segment];
  }`
 const cueGLSL=`attribute vec4 cue;varying vec3 lamp;${lampProgram}`
 ledShafts(rig,emitters,signals,`${lampProgram}
  float tempo(){return clock;}
  vec3 emission(){return lampColor(signalData);}`)
 const material=new T.ShaderMaterial({uniforms:{...signals,pixelScale},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`${cueGLSL} uniform float pixelScale;attribute vec3 aim;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
    lamp=lampColor(cue)*smoothstep(-.06,.48,dot(normalMatrix*aim,normalize(-p.xyz)));
    gl_PointSize=clamp(pixelScale*(.18+.12*mod(cue.w,2.))/max(1.,-p.z),1.,10.);
   }`,
  fragmentShader:`varying vec3 lamp;void main(){float r=length(gl_PointCoord-.5);
   gl_FragColor=vec4(lamp,exp(-r*r*36.)+.9*exp(-r*r*155.));}`})
 rig.add(new T.Points(g,material))
 const lens=new T.CircleGeometry(1,6),lensMaterial=new T.ShaderMaterial({uniforms:signals,
  vertexShader:`${cueGLSL} void main(){lamp=lampColor(cue);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 lamp;void main(){gl_FragColor=vec4(vec3(.08,.08,.09)+lamp*1.35,1.);}`})
 lens.setAttribute('cue',new T.InstancedBufferAttribute(new Float32Array(meta),4))
 const diodes=new T.InstancedMesh(lens,lensMaterial,positions.length/3)
 for(let i=0;i<diodes.count;i++){
  const p=i*3,r=meta[i*4+3]%2?.085:.032
  dummy.position.fromArray(positions,p);dummy.rotation.y=Math.atan2(normals[p],normals[p+2]);dummy.scale.setScalar(r)
  dummy.updateMatrix();diodes.setMatrixAt(i,dummy.matrix)
 }
 rig.add(diodes)
 const pools=new T.ShaderMaterial({uniforms:{clock,colors,beat,neon},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`uniform float clock;varying vec2 uvPool;varying float cue;
   void main(){
    cue=float(gl_InstanceID);uvPool=uv*2.-1.;
    float a=cue*2.39996,step=clock*(.42+.035*mod(cue,5.));
    vec3 p=vec3(13.2*cos(a+step)+position.x*(2.2+mod(cue,3.)),position.z,6.4*sin(a-step*.73)-position.y*2.5);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`uniform float clock,beat,neon;uniform vec3 colors[7];varying vec2 uvPool;varying float cue;
   void main(){
    float r=length(uvPool),mark=.63+.37*cos(atan(uvPool.y,uvPool.x)*5.+clock*1.7+cue);
    float edge=1.-smoothstep(.16,.98,r);
    vec3 spectrum=.56+.44*cos(cue*2.4+clock*.52+vec3(0.,4.19,2.09));
    vec3 rgb=colors[int(mod(cue,4.))+2];
    gl_FragColor=vec4(mix(rgb,spectrum*min(1.,length(rgb)),neon),edge*edge*(.19+.14*beat)*mark);
   }`})
 const floorWash=new T.InstancedMesh(new T.PlaneGeometry(2,2),pools,18)
 floorWash.position.y=stage.deck+.008;floorWash.frustumCulled=false;rig.add(floorWash)
 const pattern={value:0}
 const gobos=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),new T.ShaderMaterial({
  uniforms:{clock,pattern},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 local;varying float seed;
   void main(){local=uv*2.-1.;seed=float(gl_InstanceID);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float clock,pattern;varying vec2 local;varying float seed;
   void main(){
    float r=length(local),a=atan(local.y,local.x)+clock*.86+seed;
    float petals=pow(.5+.5*cos(7.*a+2.4*r),3.);
    float motif=petals*smoothstep(.12,.34,r)*(1.-smoothstep(.47,.87,r));
    motif+=.75*exp(-420.*(r-.83)*(r-.83))+.85*exp(-45.*r*r);
    float mask=mix(1.-smoothstep(.52,.98,r),motif,pattern);
    vec3 color=mix(vec3(.73,.88,1.),vec3(1.,.54,.93),pattern);
    gl_FragColor=vec4(color,mask*mix(.54,.91,pattern));
   }`}),32)
 gobos.count=0;gobos.frustumCulled=false;rig.add(gobos)
 function update(time,resolution,tint,zones,show,rainbow,mode){
  floorWash.visible=!optics.value
  surfaces(show)
  // Scene gate: blackout cues must dim the diodes and scattering shafts too.
  const gate=show?.motion?Math.min(1,(show.sky+show.fan)*2.2):1
  sequence.value=show?.phrase?.pattern??0
  if(sequence.value)for(let i=0;i<10;i++){
   if(show.pigments)pigments.value[i].copy(show.pigments[i]).multiplyScalar(.45+.55*show.banks[i])
   else pigments.value[i].setScalar(0)
  }
  for(let i=0;i<10;i++)banks.value[i]=show?.motion ? (.13+show.banks[i]*1.12)*gate : show?.phrase?show.banks[i]*1.28:1
  gobos.count=0;pattern.value=!show&&mode===6?1:0
  clock.value=show?.phase??time;pixelScale.value=resolution;beat.value=show?.beat??0;neon.value=rainbow
  colors.value.forEach((c,i)=>{
   if(show?.motion){
    c.copy(zones[i])
    if(i===1&&show.phrase&&show.haze)c.lerp(zones[0],.68)
    c.multiplyScalar((i===1?.32+show.sky:i===6?.34+show.fan*.72:.68+show.sky*.48)*gate)
    if(i===1&&show.phrase?.top==='embers')c.set(1,.67,.35).multiplyScalar(Math.min(.9,c.length()))
   }
   else if(show)c.copy(zones[i]).addScaledVector(tint,i<2?.24:.12).multiplyScalar(1.32)
   else if(mode>=4)c.copy(tint).multiplyScalar(mode===5?.52:.28)
   else c.copy(tint).lerp(warm,i<2?.44:.16)
  })
 }
 update.pool=(origin,offset,radius)=>{
  dummy.position.copy(origin).add(offset);dummy.rotation.set(0,0,0);dummy.scale.setScalar(radius);dummy.updateMatrix()
  gobos.setMatrixAt(gobos.count++,dummy.matrix)
 }
 update.finish=()=>{
  if(gobos.count)gobos.instanceMatrix.needsUpdate=true
 }
 return update
}
