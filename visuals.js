import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {stage,stageOutline,alongOutline,portrait} from './stage-layout.js'
import {grain,surface,texture} from './finishes.js'
import {frame} from './architecture.js'
import {ledShafts} from './shafts.js'
import {seatGeometry,seatFinish} from './seating.js'
import {standScale} from './bowl.js'

export function baseLighting(scene,clock,tint,neon){
 // Sweep the LED face, upper lip and ground spill around the bottom step.
 const corners=stageOutline()
 const length=2*(stage.width+stage.depth-4*stage.corner)+2*Math.PI*stage.corner
 const strips=[[1.28,.038,0],[.04,.038,.46],[.04,.15,.08],[.04,.34,.52],[.04,.43,1.65],[.04,.54,1.65],[.04,.64,.63],[-.27,.64,.04]].map(([offset,y,gain])=>[stageOutline(-offset),y,gain])
 const positions=[],uv=[],indices=[]
 let distance=0
 for(const [i,[x,z]] of corners.entries()){
  if(i)distance+=Math.hypot(x-corners[i-1][0],z-corners[i-1][1])
  for(const [outline,y,brightness] of strips){
   positions.push(outline[i][0],y,outline[i][1])
   uv.push(distance/length,brightness)
  }
  if(i)for(let j=i*8;j<i*8+7;j++)indices.push(j-8,j,j+1,j-8,j+1,j-7)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices)
 const material=new T.ShaderMaterial({uniforms:{clock,tint,neon},side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 strip;void main(){strip=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 strip;uniform vec3 tint;uniform float clock,neon;
   void main(){
    float chase=pow(.5+.5*cos(12.56637*strip.x-clock*1.7),8.);
    float gain=strip.y*(.85+.5*chase);
    float arc=strip.x-clock/32.;
    vec3 spectrum=pow(.5+.5*cos(6.28318*(arc*3.+vec3(0.,.667,.333))),vec3(1.65));
    vec3 color=mix(tint,spectrum*(.76+.24*min(1.,length(tint))),neon);
    gain=mix(gain,strip.y*(.84+.26*cos(6.28318*arc)),neon);
    gl_FragColor=vec4(color*gain+vec3(mix(.16,.035,neon)*gain*gain*length(color)),1.);
   }`})
 material.forceSinglePass=true
 scene.add(new T.Mesh(geometry,material))
}

export function perimeterLights(rig,clock,tint,neon,optics){
 const roofOffset=stage.height-19.58
 const roof=stageOutline(-2.46)
 const banks=[[roof,17.58+roofOffset,18.49+roofOffset,132],[stageOutline(-.057),.77,1.99,148]]
 const positions=[],coords=[],indices=[],bulbs=[],meta=[],frames=[],emitters=[]
 for(const [bank,[path,bottom,top,count]] of banks.entries()){
  let total=0
  const lengths=path.map(([x,z],i)=>i?(total+=Math.hypot(x-path[i-1][0],z-path[i-1][1])):0)
  for(const y of [bottom,top])for(let i=1;i<path.length;i++){
   const q=positions.length/3
   for(const j of [i-1,i])for(const v of [-1,1]){
    positions.push(path[j][0],y+v*.036,path[j][1]);coords.push(lengths[j]/total,bank,0)
   }
   indices.push(q,q+1,q+2,q+1,q+3,q+2)
  }
  for(let i=0;i<count;i++){
   const t=(i+.5)/count,[x,z,nx,nz]=alongOutline(path,t),y=(top+bottom)/2
   frames.push([x,y,z,Math.atan2(nx,nz)])
   bulbs.push(x+.075*nx,y,z+.075*nz);meta.push(t,bank,1)
   emitters.push({source:bulbs.slice(-3),axis:[nx,0,nz],signalData:[t,bank,1,0]})
  }
 }
 const colors={value:[new T.Vector3(),new T.Vector3()]},beat={value:0},phase={value:0},pixel={value:1}
 const pattern=`uniform vec3 colors[2];uniform float neon,clock,beat,phase;varying vec3 cue;
  vec3 lightColor(){
   float chase=pow(.5+.5*cos(cue.x*37.699+cue.y*2.-phase),4.);
   vec3 spectrum=.51+.49*cos(6.283185*(cue.x*3.-clock*.085+vec3(0.,.67,.33)));
   vec3 rgb=colors[int(cue.y+.5)];
   return mix(rgb,spectrum*min(1.1,length(rgb)),neon)*(.56+.55*chase+.29*beat);
  }`
 const common={uniforms:{colors,clock,neon,beat,phase,pixel,optics}}
 ledShafts(rig,emitters,common.uniforms,`${pattern}
  float tempo(){return phase;}
  vec3 emission(){cue=signalData.xyz;return lightColor();}`)
 const tracks=new T.BufferGeometry();tracks.setIndex(indices)
 tracks.setAttribute('position',new T.Float32BufferAttribute(positions,3));tracks.setAttribute('signal',new T.Float32BufferAttribute(coords,3))
 const ribbon=new T.Mesh(tracks,new T.ShaderMaterial({...common,side:T.DoubleSide,
  vertexShader:`attribute vec3 signal;varying vec3 cue;void main(){cue=signal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`${pattern}void main(){vec3 rgb=lightColor();gl_FragColor=vec4(vec3(.022)+rgb*1.15,1.);}`}))
 const housing=new T.InstancedMesh(new T.BoxGeometry(.27,.23,.14),new T.MeshStandardMaterial({color:0x292a30,metalness:.52,roughness:.53}),frames.length)
 const glass=new T.CircleGeometry(.085,8)
 glass.setAttribute('signal',new T.InstancedBufferAttribute(new Float32Array(meta),3))
 const lenses=new T.InstancedMesh(glass,new T.ShaderMaterial({...common,
  vertexShader:`attribute vec3 signal;varying vec3 cue;void main(){cue=signal;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader:`${pattern}void main(){gl_FragColor=vec4(vec3(.035)+lightColor()*1.4,1.);}`}),frames.length)
 const dummy=new T.Object3D()
 frames.forEach(([x,y,z,a],i)=>{
  dummy.rotation.y=a;dummy.position.set(x,y,z);dummy.updateMatrix();housing.setMatrixAt(i,dummy.matrix)
  dummy.position.fromArray(bulbs,i*3);dummy.updateMatrix();lenses.setMatrixAt(i,dummy.matrix)
 })
 const glow=new T.BufferGeometry()
 glow.setAttribute('position',new T.Float32BufferAttribute(bulbs,3));glow.setAttribute('signal',new T.Float32BufferAttribute(meta,3))
 const halos=new T.Points(glow,new T.ShaderMaterial({...common,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`attribute vec3 signal;uniform float pixel;varying vec3 cue;void main(){cue=signal;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(pixel*.5/max(1.,-p.z),1.,15.);}`,
  fragmentShader:`${pattern}void main(){vec2 q=gl_PointCoord-.5;gl_FragColor=vec4(lightColor(),exp(-dot(q,q)*32.)*.52);}`}))
 rig.add(ribbon,housing,lenses,halos)
 return (show,zones,rhythm,resolution)=>{
  const [upper,lower]=colors.value
  upper.copy(show?zones[0]:tint.value)
  lower.copy(show?zones[6]:tint.value)
  if(show){upper.addScaledVector(zones[1],.3).addScaledVector(tint.value,.27);lower.multiplyScalar(.78).addScaledVector(tint.value,.48)}
  if(show?.motion){upper.multiplyScalar(.47+.45*show.sky);lower.multiplyScalar(.27+.48*show.fan)}
  beat.value=show?.beat??0;phase.value=show?rhythm.y:clock.value*1.85;pixel.value=resolution
 }
}

function gradient(ctx,h,colors){
 const g=ctx.createLinearGradient(0,0,0,h)
 colors.forEach(([stop,color])=>g.addColorStop(stop,color));ctx.fillStyle=g
}
export function sky(){
 const c=surface(1920,1200)
 gradient(c,1200,[[0,'#070512'],[.52,'#231b3e'],[1,'#050410']]);c.fillRect(0,0,1920,1200)
 for(let i=0;i<290;i++){
  const x=Math.random()*1920,y=Math.random()*1200,s=Math.random()**3*1.8+.55
  c.fillStyle=`rgba(222,221,255,${Math.random()*.5+.1})`;c.fillRect(x,y,s,s)
 }
 // Composite additive beams over opaque sky, not over a transparent canvas above CSS.
 const map=new T.CanvasTexture(c.canvas)
 map.colorSpace=T.SRGBColorSpace
 return map
}
export function splitWall(rig,mesh,box,tint,clock,neon){
 const art=surface(1080,362),map=new T.CanvasTexture(art.canvas)
 const image=new Image()
 image.onload=()=>{
  art.fillStyle='#0c0a0b';art.fillRect(0,0,1080,362)
  art.drawImage(image,140,-84,800,512);map.needsUpdate=true
 }
 image.src=new URL('./media/centenary.png',import.meta.url).href
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const panels=[new T.Group(),new T.Group()];rig.add(...panels)
 const face=new T.MeshBasicMaterial({map,toneMapped:false}),portraitFace=new T.MeshBasicMaterial({map,side:T.DoubleSide,toneMapped:false})
 const back=surface(128,256)
 back.fillStyle='#34363b';back.fillRect(0,0,128,256)
 for(let y=0;y<256;y+=64){
  back.fillStyle='#202127';back.fillRect(0,y,128,3)
  back.fillStyle='#494b51';back.fillRect(0,y+3,128,1)
  for(let x=24;x<112;x+=16){
   back.fillStyle='#18191d';back.fillRect(x,y+24,8,28)
   back.fillStyle='#48494f';back.fillRect(x+8,y+24,1,28)
  }
 }
 grain(back,52,7)
 const cabinet=new T.MeshStandardMaterial({map:texture(back,true),metalness:.36,roughness:.64})
 const bracket=new T.MeshStandardMaterial({color:0x3d3e45,metalness:.64,roughness:.48})
 // A single decoded frame carries the main wall and a shared portrait feed.
 const screens=[]
 function register(g,start,width,upper=null){
  const uv=g.attributes.uv,base=uv.array.slice()
  if(upper===null){
   const span=(g.parameters.width/g.parameters.height)/(1080/362)
   for(let j=0;j<uv.count;j++)uv.setX(j,.5+(uv.getX(j)-.5)*span)
  }
  const idle=uv.array.slice()
  screens.push(layout=>{
   uv.array.set(layout?base:idle)
   if(layout==='wide')for(let j=0;j<uv.count;j++){
    const x=uv.getX(j)
    uv.setX(j,upper===null?(480.5+x*133)/614:(.5+x*479)/614)
    uv.setY(j,(.5+uv.getY(j)*191)/192)
   }
   if(layout==='opening')for(let j=0;j<uv.count;j++){
    uv.setX(j,(start+.5+uv.getX(j)*(width-1))/576)
    if(upper!==null){
     const v=(3*uv.getY(j)-upper)/(upper+1)
     uv.setY(j,(28*upper+.5+v*(upper?95:27))/124)
    }
   }
   uv.needsUpdate=true
  })
 }
 for(let k=0;k<4;k++){
  const angle=k*Math.PI/2,width=k%2?stage.screenDepth:stage.screenWidth,depth=(k%2?stage.screenWidth:stage.screenDepth)/2
  for(let i=0;i<2;i++){
   const group=new T.Group();group.rotation.y=angle;panels[i].add(group)
   const height=i?6.6:3.3,y=stage.deck+.16+(i?3.3:0)+height/2
   const g=new T.PlaneGeometry(width-.014,height-.018),uv=g.attributes.uv
   for(let j=0;j<uv.count;j++){
    const u=uv.getX(j),v=uv.getY(j)
    uv.setXY(j,k%2?.3+u*.4:u,(i+v*(i+1))/3)
   }
   register(g,0,384,i)
   mesh(g,face,0,y,depth,group)
   box(0,y,depth-.13,width-.025,height-.024,.22,cabinet,group)
  }
 }
 // Four freestanding portrait displays outside the central stage footprint.
 const halo=new T.ShaderMaterial({uniforms:{tint,clock,neon},side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v;uniform vec3 tint;uniform float clock,neon;void main(){float d=abs(v.x-.5);
   vec3 hue=.53+.47*cos(6.28318*(floor(v.y*9.)/7.-clock*.16+vec3(.1,.76,.42)));
   float cell=1.-smoothstep(.19,.48,abs(fract(v.y*56.)-.5));
   float core=exp(-d*d*920.);vec3 rgb=mix(tint,hue*length(tint),neon);
   gl_FragColor=vec4(rgb+vec3(length(rgb)*core*.42),exp(-d*d*27.)*.18+core*(.5+cell*.76));}`})
 halo.forceSinglePass=true
 const stripGlow=new T.PlaneGeometry(.77,10.42),supports=new T.Group();rig.add(supports)
 const {bar,finish}=frame(supports),v=new T.Vector3()
 for(const x of [-portrait.x,portrait.x])for(const z of [-portrait.z,portrait.z]){
  const p=new T.Group();p.position.set(x,0,z);p.rotation.y=Math.atan2(-x*.59,z);rig.add(p)
  p.scale.set(.81,1.13,1.25)
  p.updateMatrix()
  const tube=(a,b,r,color)=>bar(new T.Vector3(...a).applyMatrix4(p.matrix),v.set(...b).applyMatrix4(p.matrix),r,color)
  // Two braced towers hold the bezel without obstructing either side of the display.
  for(const y of [.18,1.95,12.68])for(const d of [-.38,.38])tube([-4.42,y,d],[4.42,y,d],.075,0x777981)
  for(let i=0;i<8;i++)for(const d of [-.38,.38]){
   const x=-4.42+i*1.105
   tube([x,i%2?.18:1.95,d],[x+1.105,i%2?1.95:.18,d],.069,0x858996)
   tube([x,1.95,d],[x,.18,d],.034,0x555965)
   tube([x,12.68,d],[x+1.105,12.68,-d],.05,0x858996)
  }
  for(const s of [-1,1]){
   box(0,7.35+s*5.2675,0,7.4,.115,.24,bracket,p)
   box(s*3.68,7.35,0,.075,10.42,.19,bracket,p)
   for(const side of [-1,1])mesh(stripGlow,halo,s*3.66,7.35,side*.102,p)
   box(s*4.13,.10,0,1.12,.20,1.38,bracket,p)
   for(const side of [-1,1]){
    const d=side*.36,lo=s*3.87,hi=s*4.42
    for(const u of [lo,hi])tube([u,.2,d],[u,12.63,d],.058,0x777981)
    for(let y=.22;y<12;y+=.92){
     tube([lo,y,d],[hi,y,d],.036,0x72747b)
     tube([lo,y,d],[hi,Math.min(12.63,y+.92),d],.039,0x646870)
     if(side===1)tube([hi,y,-d],[hi,Math.min(12.63,y+.92),d],.042,0x646870)
    }
    for(const y of [2.16,7.35,12.56])tube([s*3.69,y,0],[hi,y,d],.059,0x777981)
   }
  }
  const g=new T.PlaneGeometry(7.28,10.42);register(g,384,96)
  mesh(g,portraitFace,0,7.35,0,p)
 }
 finish()
 const target=[0,0]
 const reflection={ledMap:{value:map},ledLift:{value:new T.Vector2()},ledLayout:{value:0}}
 return {target,reflection,panels,face,portraitFace,setScreen(texture,layout='opening'){
  screens.forEach(setUV=>setUV(texture?layout:null))
  face.map=texture??map;portraitFace.map=texture??map
  reflection.ledMap.value=face.map;reflection.ledLayout.value=texture?(layout==='opening'?1:2):0
  face.needsUpdate=true;portraitFace.needsUpdate=true
 },update(dt){
  panels.forEach((p,i)=>{p.position.y=T.MathUtils.damp(p.position.y,target[i],4.5,dt)})
  reflection.ledLift.value.set(panels[0].position.y,panels[1].position.y)
 }}
}

export function aerial(scene){
 const group=new T.Group();scene.add(group)
 const c=surface(1024,640);c.scale(16,16)
 for(const [blur,color,size] of [[70,'#ff1f36',1],[30,'#ff3434',.9],[12,'#ff7562',.5],[3,'#ffd0ad',.18]]){
  c.shadowBlur=blur;c.shadowColor=color;c.strokeStyle=color;c.lineWidth=size
  c.beginPath();c.roundRect(10,10,44,20,2);c.stroke()
 }
 const tex=new T.CanvasTexture(c.canvas);tex.colorSpace=T.SRGBColorSpace
 const halo=new T.Mesh(new T.PlaneGeometry(64,40),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 halo.rotation.x=-Math.PI/2;halo.position.y=18.9;group.add(halo)
 return group
}

export function audience(scene,people,resolution,homeMix,optics){
 const fabric=new T.MeshStandardMaterial({color:0x28212b,roughness:.93})
 const parts=[new T.IcosahedronGeometry(.104),new T.CylinderGeometry(.125,.147,.36,5).translate(0,-.235,0).toNonIndexed()]
 const person=mergeGeometries(parts),cells=new Map()
 const tube=new T.CylinderGeometry(.024,.024,.29,7),arm=new T.CylinderGeometry(.032,.044,1,5,2)
 for(const [i,part] of [tube,arm].entries())part.setAttribute('sleeve',new T.Float32BufferAttribute(new Float32Array(part.attributes.position.count).fill(i),1))
 const rod=mergeGeometries([tube,arm]);tube.dispose();arm.dispose()
 parts.forEach(g=>g.dispose())
 const chair=seatGeometry(),seatPaint=seatFinish()
 const sway={value:new T.Vector2()},light={value:new T.Vector3()},pulse={value:0},performing={value:0},detail={value:16}
 // Use the same seat-space seed for the body, the rod and its distant sprite.
 const seconds={value:0},house={value:1},drive={value:0}
 const motionUniforms={sway,seconds,optics,house,drive}
 const motion=`uniform vec2 sway;uniform float seconds,optics,house,drive;
  vec3 seedFor(vec3 seat){
   vec3 p=fract(floor(seat.xzx*8.+.5)*vec3(.1031,.11369,.13787));
   p+=dot(p,p.yzx+19.19);return fract((p.xxy+p.yzz)*p.zyx);
  }
  vec3 gesture(vec3 seat,vec3 seed){
   if(optics<.5)return vec3(sway.x*.049,sway.y*.045,.36+sway.x*.61);
   float phase=seconds*(1.3+1.54*seed.y)+seed.x*6.28318;
   float group=sin(seconds*2.15+seat.x*.21+seat.z*.16);
   float lean=.78*sin(phase)+.22*group;
   float arm=sin(phase+.65*sin(phase*.41)+seed.z*2.2);
   float lift=.2*(seed.y-.4)+.077*sin(phase*2.+seed.x)+drive*.064;
   return vec3(.079*lean,lift,(seed.z-.5)*.53+arm*(.32+.53*seed.x)+.13*group);
  }
  float hand(vec3 seed){return optics*((seed.x<.38?-.42:0.)+.085*(seed.z-.5));}`
 function detailShader(material,moving){
  const finish=material.onBeforeCompile
  material.customProgramCacheKey=()=>`audience-detail-${moving}`
  material.onBeforeCompile=shader=>{
   finish.call(material,shader)
   Object.assign(shader.uniforms,motionUniforms,{detail})
   shader.vertexShader=motion+'uniform float detail;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    ${moving?`vec3 seat=instanceMatrix[3].xyz;
     vec3 g=gesture(seat,seedFor(seat));
     transformed.xy+=vec2(g.x,g.y*.42)*mix(1.,smoothstep(-.42,.04,position.y),optics);`:''}
    #include <project_vertex>
    if(distance(cameraPosition,instanceMatrix[3].xyz)>detail)gl_Position=vec4(2.,2.,2.,1.);`)
  }
 }
 detailShader(fabric,true);detailShader(seatPaint,false)
 const wave={value:new T.Vector2()},accent={value:new T.Vector3()}
 const crowdLight=`${motion}uniform vec3 light,accent;uniform vec2 wave;uniform float pulse,performing,homeMix;
  vec3 audienceColor(vec3 p,vec3 seed){
   float sector=p.x*.13+p.z*.092+p.y*.4;
   float crest=pow(.5+.5*cos(sector-wave.x),3.);
   vec3 spectrum=.54+.46*cos(sector*1.6-wave.x+vec3(0.,4.19,2.09));
   vec3 reply=mix(accent,spectrum,wave.y);
   if(optics>.5){
    float arc=atan(p.z,p.x*.66);
    float surge=pow(.5+.5*cos(arc*3.-wave.x*.68+p.y*.38+seed.x*.61),4.);
    float ripple=sin(seconds*(.8+seed.y)+seed.z*29.);
    float glint=pow(max(0.,sin(seconds*(1.55+seed.x)+seed.y*61.)),14.);
    float power=max(light.x,max(light.y,light.z));
    vec3 shade=mix(light,reply*power,performing*(.08+.24*surge));
    shade=mix(shade,vec3(.57,.65,1.),homeMix*.69*(1.-performing));
    float gain=(.54+.71*seed.z+.13*ripple+.36*glint)*(.78+.43*surge+.23*drive);
    float raised=smoothstep(.055,.29,seed.y+.12*ripple);
    float phone=step(.966,seed.x)*(.23+.38*glint)*performing;
    float bright=1.-smoothstep(.3,.94,power)*.31;
    float ember=(1.-house)*smoothstep(.73,.97,seed.z)*(.93+.66*glint);
    return shade*gain*mix(.08,1.,raised)*(bright+ember)+vec3(.74,.85,1.)*phone;
   }
   return mix(light,reply,performing*(.09+.48*crest))*(.83+.37*crest+.39*pulse);
  }`
 const stick=new T.ShaderMaterial({uniforms:{...motionUniforms,light,pulse,detail,performing,wave,accent,homeMix},
  vertexShader:`${crowdLight} attribute float sleeve;uniform float detail;varying float height;varying vec3 rgb;
   void main(){vec3 p=position;
   vec3 seat=instanceMatrix[3].xyz-.21*instanceMatrix[0].xyz-.16*instanceMatrix[2].xyz;
   vec3 seed=seedFor(seat),g=gesture(seat,seed);float a=g.z;mat2 roll=mat2(cos(a),sin(a),-sin(a),cos(a));
   rgb=audienceColor(instanceMatrix[3].xyz,seed);
   height=p.y;p.xy=roll*vec2(p.x,p.y+.125)+vec2(g.x*optics+hand(seed),-.125+g.y);
   if(sleeve>.5){
    if(optics<.5){gl_Position=vec4(2.,2.,2.,1.);return;}
    float f=position.y+.5,signX=seed.x<.38?-1.:1.;
    vec3 shoulder=vec3(signX*.09-.21+g.x*.7,-.22+g.y*.28,-.16);
    vec3 grip=vec3(g.x+hand(seed),-.125+g.y,0.);
    vec3 elbow=mix(shoulder,grip,.5)+vec3(.046*signX,-.096,.042);
    vec3 axis=normalize(mix(elbow-shoulder,grip-elbow,f));
    vec3 tangent=normalize(cross(axis,vec3(1.,0.,0.)));
    p=mix(mix(shoulder,elbow,f),mix(elbow,grip,f),f)+position.x*tangent+position.z*cross(axis,tangent);
    rgb=vec3(.13,.112,.136)*house+rgb*(.044+.14*f*f);height=-1.;
   }
   gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
   if(distance(cameraPosition,instanceMatrix[3].xyz)>detail)gl_Position=vec4(2.,2.,2.,1.);}`,
  fragmentShader:`varying vec3 rgb;varying float height;uniform float house,optics;
   void main(){if(height<-.5){gl_FragColor=vec4(rgb,1.);return;}float lit=smoothstep(-.095,-.078,height);
   float core=mix(.14,.07+.13*smoothstep(.25,1.,length(rgb)),optics);
   gl_FragColor=vec4(mix(vec3(.12,.12,.145)*house,rgb+vec3(core*length(rgb)),lit),1.);}`})
 const dummy=new T.Object3D(),group=new T.Group(),shade=new T.Color(),seats=[],lights=[],values=[];scene.add(group)
 const palettes=[[0x733c3a,0x573237],[0x48445d,0x544653],[0x414c59,0x4a4d5d],[0x465754,0x486063],[0x394e65,0x49627a]]
 for(const p of people){
  const [x,y,z,angle,tier]=p,s=Math.sin(angle),c=Math.cos(angle)
  const scale=tier<0?1:standScale
  seats.push(x,y+.45*scale,z);lights.push(x+(.21*c+.16*s)*scale,y+.87*scale,z+(-.21*s+.16*c)*scale)
  values.push(c,s,.42+Math.random()**2*.8,tier<0?1:0)
  const u=Math.floor(x/7),v=Math.floor(z/7),key=`${u}:${v}:${tier}`
  if(!cells.has(key))cells.set(key,{x:(u+.5)*7,z:(v+.5)*7,min:y,max:y,people:[]})
  const cell=cells.get(key);cell.min=Math.min(cell.min,y);cell.max=Math.max(cell.max,y)
  cells.get(key).people.push(p)
 }
 const spriteGeometry=new T.BufferGeometry()
 spriteGeometry.setAttribute('position',new T.Float32BufferAttribute(lights,3))
 spriteGeometry.setAttribute('seat',new T.Float32BufferAttribute(seats,3))
 spriteGeometry.setAttribute('info',new T.Float32BufferAttribute(values,4))
 const shared={...motionUniforms,light,pulse,detail,resolution,performing,homeMix,wave,accent}
 const distant=new T.Points(spriteGeometry,new T.ShaderMaterial({uniforms:shared,transparent:true,depthWrite:false,
  vertexShader:`${motion}attribute vec3 seat;attribute vec4 info;uniform float resolution,detail;varying float floorSeat,fade,lean;
   void main(){vec4 p=modelViewMatrix*vec4(seat,1.);gl_Position=projectionMatrix*p;
   lean=gesture(seat,seedFor(seat)).x*optics*dot(vec3(info.x,0.,-info.y),vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x));
   float scale=mix(${standScale},1.,info.w);
   float d=distance(cameraPosition,seat);float size=resolution*.92*scale/max(1.,-p.z);gl_PointSize=clamp(size,1.,37.);
   fade=smoothstep(detail-.4,detail+.55,d)*smoothstep(.65,1.8,size);floorSeat=info.w;
   if(fade<.01)gl_Position=vec4(2.,2.,2.,1.);}`,
  fragmentShader:`varying float floorSeat,fade,lean;uniform vec3 light;uniform float performing,house;void main(){vec2 uv=vec2(gl_PointCoord.x,1.-gl_PointCoord.y);
   uv.x-=lean*smoothstep(.27,.78,uv.y);
   float head=1.-smoothstep(.095,.16,length(uv-vec2(.5,.78)));
   float torso=(1.-smoothstep(.13,.24,abs(uv.x-.5)))*smoothstep(.22,.34,uv.y)*(1.-smoothstep(.60,.72,uv.y));
   float chair=(1.-smoothstep(.22,.30,abs(uv.x-.5)))*smoothstep(.06,.17,uv.y)*(1.-smoothstep(.45,.55,uv.y));
   vec3 shell=mix(vec3(.13,.16,.21),vec3(.27,.12,.12),floorSeat);
   shell*=.48+.57*smoothstep(.12,.45,uv.y)+.35*exp(-pow(abs(uv.y-.45)*37.,2.));
   gl_FragColor=vec4(mix(shell,vec3(.16,.138,.16),max(head,torso))*house+light*performing*(.058+.095*head),max(chair,max(head,torso))*fade);}`}))
 const specks=new T.Points(spriteGeometry,new T.ShaderMaterial({uniforms:shared,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`${crowdLight} attribute vec4 info;attribute vec3 seat;uniform float detail,resolution;
   varying vec3 rgb;varying float nearRod,slant;varying vec2 tip;
   void main(){vec3 center=position,seed=seedFor(seat),g=gesture(seat,seed);float a=g.z;
   vec3 right=vec3(info.x,0.,-info.y),axis=vec3(0.,cos(a),0.)-right*sin(a);
   float scale=mix(${standScale},1.,info.w);
   center+=scale*(axis*(.125+.03*optics)+right*(g.x*optics+hand(seed)));center.y+=scale*(g.y-.125);
   vec4 p=modelViewMatrix*vec4(center,1.);gl_Position=projectionMatrix*p;
   nearRod=1.-smoothstep(detail-.45,detail+.5,distance(cameraPosition,position));
   gl_PointSize=clamp(resolution*scale*mix(.73,.48,homeMix)/max(1.,-p.z),mix(2.1,1.9,homeMix)+.65*performing,24.);
   slant=a;vec3 idle=mix(light,vec3(.57,.65,1.),homeMix*.79);
   rgb=audienceColor(position,seed);
   if(optics<.5)rgb=mix(idle*(.69+pulse*.66),rgb,performing)*info.z;
   else{
    gl_PointSize=clamp(resolution*scale*.86/max(1.,-p.z),mix(2.35,3.2,info.w),42.);
    rgb*=(1.-.19*smoothstep(22.,66.,-p.z))*mix(.81,1.,info.w);
   }
   vec3 dir=mat3(viewMatrix)*axis;
   tip=vec2(dir.x,-dir.y)*min(.18,.112*scale*resolution/max(1.,-p.z)/gl_PointSize);}`,
  fragmentShader:`varying vec3 rgb;varying float nearRod,slant;varying vec2 tip;uniform float optics;
   void main(){vec2 q=gl_PointCoord-.5;float r=dot(q,q);float halo=exp(-r*23.)*mix(.34,.25,nearRod);
   if(optics>.5){
    vec2 delta=q-tip*clamp(dot(q,tip)/max(.0001,dot(tip,tip)),-1.,1.);
    float d=dot(delta,delta),width=.032+.32*fwidth(q.x);
    float core=exp(-d/(width*width))*(1.-nearRod);
    float glow=(.31*exp(-d*82.)+.095*exp(-r*18.))*(1.-smoothstep(.37,.5,length(q)));
    vec3 color=rgb+vec3(.22*core*pow(min(length(rgb),1.),2.));
    gl_FragColor=vec4(color,core*.93+glow*(1.-nearRod*.31));return;
   }
   vec2 bar=mat2(cos(slant),sin(slant),-sin(slant),cos(slant))*q;
   bar.y-=clamp(bar.y,-.12,.12);float line=exp(-dot(bar,bar)*142.);
   float core=line*(1.-nearRod);gl_FragColor=vec4(rgb+vec3(length(rgb)*core*.20),halo+core*.87);}`}))
 distant.renderOrder=1;specks.renderOrder=2;group.add(distant,specks)
 for(const cell of cells.values()){
  const model=new T.InstancedMesh(person,fabric,cell.people.length),glow=new T.InstancedMesh(rod,stick,cell.people.length),chairs=new T.InstancedMesh(chair,seatPaint,cell.people.length)
  cell.group=new T.Group();cell.group.add(chairs,model,glow);group.add(cell.group)
  cell.people.forEach(([x,y,z,angle,tier],i)=>{
   const s=Math.sin(angle),c=Math.cos(angle),colors=palettes[tier+1]
   const scale=tier<0?1:standScale
   dummy.scale.setScalar(scale);dummy.rotation.set(0,angle,0);dummy.position.set(x,y,z);dummy.updateMatrix();chairs.setMatrixAt(i,dummy.matrix)
   chairs.setColorAt(i,shade.set(colors[i%7===0?1:0]))
   dummy.position.set(x,y+(.79+(i%4)*.017)*scale,z);dummy.updateMatrix();model.setMatrixAt(i,dummy.matrix)
   model.setColorAt(i,shade.setScalar(.66+(i%6)*.115))
   dummy.position.set(x+(.21*c+.16*s)*scale,y+.87*scale,z+(-.21*s+.16*c)*scale);dummy.updateMatrix();glow.setMatrixAt(i,dummy.matrix)
  })
  cell.radius=Math.hypot(4.95,(cell.max-cell.min)/2)+1
  cell.y=(cell.min+cell.max)/2+.43
 }
 group.userData.update=(camera,time,color,show)=>{
  const position=camera.position
  const limit=detail.value=camera.aspect<1?8.5:11
  sway.value.set(Math.sin(time*(show?2.85:1.95)),Math.cos(time*(show?5.7:3.9)))
  seconds.value=time
  house.value=show&&optics.value?.2+.68*Math.sqrt(show.room):1
  drive.value=show?show.beat*(.25+.75*show.room):.16
  light.value.copy(color);performing.value=Number(!!show)
  wave.value.set((show?.phase??time)*.61,show?.rainbow??0)
  accent.value.copy(show?.accent??color)
  pulse.value=show?show.beat:.25+.21*sway.value.y
  for(const cell of cells.values()){
   cell.group.visible=(cell.x-position.x)**2+(cell.z-position.z)**2+(cell.y-position.y)**2<(limit+cell.radius)**2
  }
 }
 group.userData.fabric=fabric
 return group
}
