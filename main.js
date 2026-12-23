import './style.css'
import {stadium,stageRoof,stageDeck,runningTrack,modularSeating} from './architecture.js'
import {stage,liftMax} from './stage-layout.js'
import {buildBowl,seatMap,seatingPlan} from './bowl.js'
import {stageLights} from './stage-lights.js'
import {lightingDesk} from './choreography.js'
import {shapeBeam} from './formations.js'
import {projectors} from './projectors.js'
import {lightField} from './bounce.js'
import {screenLight,laserFans,stageHaze,streamers,stageMirror} from './illumination.js'
import {sky,splitWall,aerial,audience,baseLighting,perimeterLights} from './visuals.js'
import {venueReflections} from './finishes.js'
import {floorFinish,emptySeats} from './seating.js'
import {scenery,reviewPanel,reviewSeats} from './scenery.js'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {createIcons,CircleHelp,Maximize,Plus,Minus,RotateCcw,ScanEye,Spotlight,Orbit,Camera,X,ArrowUpRight,ArrowLeft,PanelsTopLeft} from 'lucide'
import {ListVideo,Play,Pause,Square,Volume2,VolumeX} from 'lucide'
import cues from './opening-lights.bin?url&inline'
import diamondCues from './media/fenzhuan-lights.bin?url&inline'
import neonCues from './media/yiwai-lights.bin?url&inline'
import wanderCues from './media/peiniquliulang-lights.bin?url&inline'
createIcons({icons:{Volume2,VolumeX,ListVideo,Play,Pause,Square,CircleHelp,Maximize,Plus,Minus,RotateCcw,ScanEye,Spotlight,Orbit,Camera,X,ArrowUpRight,ArrowLeft,PanelsTopLeft}})
const $=id=>document.getElementById(id),canvas=document.querySelector('canvas')
const review=new URLSearchParams(location.search).has('review')
const preview=!review&&new URLSearchParams(location.search).has('lab')
const optics={value:Number(!review)}
const cutaway=new T.Plane()
const renderer=new T.WebGLRenderer({canvas,antialias:true}), scene=new T.Scene(),camera=new T.PerspectiveCamera(43,1,.12,400)
renderer.toneMapping=T.NeutralToneMapping
venueReflections(renderer,scene)
const backdrop=review?null:sky()
scene.background=backdrop
const idleKey=2.35,idleRim=1.4
const key=new T.DirectionalLight(0xffe7d4,idleKey);key.position.set(12,19,7)
const rim=new T.DirectionalLight(0xbbd3ff,idleRim);rim.position.set(-13,7,-5)
const ambient=new T.HemisphereLight(0xd7dfff,0x776968,1.45)
scene.add(ambient,key,rim)
const homeMix={value:1},overview=aerial(scene)
let home=true,flight=null,lastTime=0,front=false
const orbit=camera.clone(),controls=new OrbitControls(orbit,canvas)
let seated=false,touring=false
Object.assign(controls,{enablePan:false,enableDamping:true,maxPolarAngle:1.47,minDistance:23,maxDistance:230,autoRotateSpeed:1.1})
const tau=Math.PI*2,V=T.Vector3
const clock={value:0},tint={value:new T.Vector3(1,.055,.095)},resolution={value:0}
const neon={value:0}
const pulses=import.meta.glob('./media/*-pulse.bin',{query:'?url&inline',import:'default',eager:true})
const rhythm={value:new V()}
function resize(){
 camera.aspect=innerWidth/innerHeight
 if(backdrop){
  const ratio=camera.aspect/(backdrop.image.width/backdrop.image.height)
  backdrop.repeat.set(Math.min(1,ratio),Math.min(1,1/ratio))
  backdrop.offset.set((1-backdrop.repeat.x)/2,(1-backdrop.repeat.y)/2)
 }
 orbit.aspect=camera.aspect;updateLens()
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65,Math.sqrt(2400000/(innerWidth*innerHeight))));renderer.setSize(innerWidth,innerHeight,false)
}
function updateLens(){
 if(review){camera.fov=orbit.fov=2*Math.atan(Math.max(.37,.53/camera.aspect))*360/tau;camera.updateProjectionMatrix();orbit.updateProjectionMatrix();resolution.value=canvas.height/Math.tan(camera.fov*tau/720)/2;return}
 const lens=seated ? .075*controls.getDistance() : front ? .77 : touring ? Math.min(.94,1.54/camera.aspect) : .395
 const frame=seated ? .78 : 1.02+.23*T.MathUtils.smoothstep(controls.getDistance(),125,165)
 camera.fov=2*Math.atan(lens*Math.max(1,frame/camera.aspect))*360/tau
 camera.updateProjectionMatrix();orbit.fov=camera.fov
 resolution.value=canvas.height/Math.tan(camera.fov*tau/720)/2
}
window.onresize=resize;resize()
const mats=new Map()
for(const [color,roughness,metalness] of [[0x161325,.82,.08],[0x211f36,.75,.12],[0x282436,.78,.09],[0x060609,.66,.25]]){
 mats.set(color,new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide}))
}
function mesh(g,c,x=0,y=0,z=0,parent=scene){
 if(typeof c==='number'){
  if(!mats.has(c))mats.set(c,new T.MeshBasicMaterial({color:c,side:T.DoubleSide,toneMapped:false}))
  c=mats.get(c)
 }
 const m=new T.Mesh(g,c);m.position.set(x,y,z);parent.add(m);return m
}
const cube=new T.BoxGeometry(),red=new T.MeshBasicMaterial({color:0xff1024,toneMapped:false}),dim=red.clone(),hot=red.clone()
function box(x,y,z,w,h,d,c,p){const m=mesh(cube,c,x,y,z,p);m.scale.set(w,h,d);return m}
function disk(r,y,h,n,c,x=0,z=0,p){const m=mesh(new T.CylinderGeometry(r,r,h,n),c,x,y,z,p);m.rotation.y=Math.PI/n;return m}
const {people,meta:standMeta,vacant}=seatMap()
disk(43,-.15,.32,180,0x161325).scale.x=1.53
const trackSurface=runningTrack(scene)
const shell=new T.Group()
scene.add(shell);const washCanopy=stadium(shell)
const {aisleLight,finishes:bowlFinishes}=buildBowl(scene,mats,red,dim)
bowlFinishes.push(emptySeats(scene,vacant))
const labels=new T.Group(),rig=new T.Group(),floorSeats={},floorMeta={};scene.add(labels,rig)
let plan
function block(x,z,w,d,name){
 const eastWest=Math.abs(x)>24,cols=Math.floor((eastWest?d:w)/.56),rows=Math.floor((eastWest?w:d)/.69)
 floorSeats[name]=[x,1.5+.11*rows,z,0,7.6,0]
 floorMeta[name]={x,z,w,d,rows,cols,eastWest}
 const yaw=eastWest?-Math.sign(x)*Math.PI/2:z>0?Math.PI:0
 for(let row=0;row<rows;row++){
  const v=(row-(rows-1)/2)*.69,h=.34+.21*((eastWest?x:z)>0?row:rows-1-row)
  for(let col=0;col<cols;col++){
  const u=(col-(cols-1)/2)*.56
  const sx=x+(eastWest?v:u),sz=z+(eastWest?u:v)
  people.push([sx,h+.015,sz,yaw,-1])
  }
 }
 const tag=document.createElement('canvas');tag.width=160;tag.height=100
 const ctx=tag.getContext('2d');ctx.font='bold 72px Arial';ctx.textAlign='center';ctx.fillStyle='white';ctx.shadowColor='black';ctx.shadowBlur=10;ctx.fillText(name,80,76)
 const label=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(tag),depthTest:false}))
 label.name=name;label.position.set(x,1.5,z);label.scale.set(4,2.5,1);label.renderOrder=10;labels.add(label)
}
for(const side of [-1,1]){
 for(let i=0;i<4;i++)block((i-1.5)*8.04,side*17.58,7.24,4.2,side<0?'A'+(4-i):'C'+(1+i))
 for(const [i,x] of [27.91,33.14].entries())for(const z of [-4.8,4.8])block(side*x,z,4.86,8.86,(side<0?'B':'D')+(i*2+(side*z>0?1:2)))
}
const riser=modularSeating(scene,Object.values(floorMeta))
floorFinish(mats.get(0x161325),Object.values(floorMeta))
const silhouettes=review?reviewSeats(scene,people):audience(scene,people,resolution,homeMix,optics)
const deck=stageDeck(rig,box)
baseLighting(rig,clock,tint,neon)
const lightRings=perimeterLights(rig,clock,tint,neon,optics)
stageRoof(rig,box)
const wall=splitWall(rig,mesh,box,tint,clock,neon)
const decor=scenery(rig,wall,review)
const stageLamps=stageLights(rig,optics,clock)
const field=lightField(optics,Object.values(floorMeta),wall.reflection.ledLift.value)
const finishes=new Set()
scene.traverse(obj=>{if(obj.material?.userData?.finish)finishes.add(obj.material)})
const spill=screenLight([deck.material,trackSurface,...[0x161325,0x211f36,0x060609].map(c=>mats.get(c)),riser,...finishes],silhouettes,wall.reflection,optics,field)
const laserColor=new V(),stickColor={value:new V()},bounce=new V()
const ribbons=streamers(scene)
const haze=stageHaze(scene,clock),beamPalette=Array.from({length:12},(_,i)=>new T.Color().setHSL(i/12+.04,1,.63).convertLinearToSRGB().toArray())
// Each frame stores RGB for truss, canopy, left/right wings, left/right apron and floor.
const zones=Array.from({length:7},()=>new V())
const cueShow=lightingDesk(zones,tint.value,stickColor.value,rhythm.value,optics)
const rays=[]
const profile={white:new V(1,.95,.89)}
function beam(x,y,z,dx,dy,dz,width,power,white=0,motion=0,fan=false,bank){
 const zone=bank??(fan?6:y>18?1:y>16?0:y>10?(x<0?2:3):(x<0?4:5))
 rays.push({origin:new V(x,y,z),dir:new V(dx,dy,dz),width,motion,power:power*.38,zone,white,hue:new V(),angle:Math.atan2(z*2.1,x)})
}
for(const sign of [-1,1])for(let i=-8;i<=8;i++)beam(i*2.45,stage.deck+.18,sign*12.55,i*1.6,3,sign*26,.95,1.85,0,0,true)
for(let k=0;k<4;k++){
 const a=k*tau/4,s=Math.sin(a),c=Math.cos(a)
 const half=k%2?10:20
 for(let i=-10;i<=10;i++){
  const x=s*25.6+c*i*half/10,z=c*15.6-s*i*half/10
  if(i%2===0)beam(x,17.34,z,s*25+i*c*1.2,22,c*25-i*s*1.2,1.7,.63,0,4,false,1)
  else beam(x,17.29,z,s*16-i*c*1.5,-13,c*16+i*s*1.5,1.15,.88,.22,5,false,1)
  beam(x*.915,15.52,z*.86,s*22-i*c*1.5,-14,c*22+i*s*1.5,.95,.78,.38,3,false,0)
 }
 for(let i=-2;i<=2;i++)beam(20*Math.sign(s+c),2.3,(k===0||k===3?1:-1)*7+i*.22,Math.sign(s+c)*14+i*4,34,i*5,3.4,.46,i===0?1:0,5)
}
for(let j=0;!review&&j<36;j++){
 const a=j*tau/36,s=Math.sin(a),c=Math.cos(a)
 beam(64*s,13,42*c,-47*s+20*c,21,-33*c-20*s,5,.44,j%3===0?1:0,8)
}
const laserOrigins=Array.from({length:8},(_,k)=>new V((k%2?1:-1)*(k<4?20:18),k<4?2.66:17.35,(k%4<2?1:-1)*(k<4?8.6:10)))
const fixtures=projectors(rig,rays,laserOrigins,optics,field),lasers=laserFans(scene,laserOrigins,fixtures.laser,field)
const reflectStage=stageMirror(scene,rig,wall)
const side=new V(),eye=new V(),end=new V()
const lerp=T.MathUtils.lerp
let azimuth=-.48,tilt=.85,drag=null,resumeAt=0
const homePosition=()=>new V().setFromSphericalCoords(200,tilt,azimuth)
canvas.addEventListener('pointerdown',e=>{
 if(!home||flight||drag||!e.isPrimary)return
 canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,azimuth,tilt}
})
canvas.addEventListener('pointermove',e=>{
 if(drag?.id!==e.pointerId)return
 azimuth=drag.azimuth-(e.clientX-drag.x)*4/Math.min(innerWidth,innerHeight)
 tilt=T.MathUtils.clamp(drag.tilt+(drag.y-e.clientY)*.004,.045,1.36)
})
canvas.addEventListener('lostpointercapture',e=>{
 if(drag?.id===e.pointerId){drag=null;resumeAt=performance.now()+2600}
})
function overviewLens(){
 const landscape=camera.aspect>1.15
 return 2*Math.atan(Math.max(104,86/(landscape?.69:.94)/camera.aspect)/200)*360/tau
}
function fly(name,auto=false,seat=null,keep=false){
 if(flight&&!seat)return
 if(seat)flight=null
 const fromHome=home,from=camera.position.clone(),fov=camera.fov,rotation=camera.quaternion.clone()
 home=name===null;spin(false);if(!keep)hide()
 if(!home)view(name,seat)
 controls.enabled=false
 const to=home?homePosition():(seated?controls.target:orbit.position).clone()
 if(!home&&name==='场馆全景')bowlPosition(to)
 const toRotation=home?new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(to,new V(),camera.up)):orbit.quaternion.clone()
 flight={start:performance.now(),duration:seat?520:fromHome||home?2450:1250,from,to,fov,rotation,toRotation,fromHome,auto}
 document.body.classList.remove('home');document.body.classList.add('flying')
}
// Keep the orbit inside the elliptical seating bowl and below its overhang.
function bowlPosition(p){
 const scale=Math.hypot(p.x,p.z)/Math.max(.001,Math.hypot(p.x/1.43,p.z))
 p.x*=scale;p.z*=scale
 const radius=Math.hypot(p.x/1.53,p.z)
 p.y=T.MathUtils.clamp(p.y,Math.max(3.5,(radius-26)*.76+2),12.1)
}
function animateCamera(time,dt){
 if(!flight&&!home){
  controls.update(dt);camera.quaternion.copy(orbit.quaternion);camera.position.copy(seated?controls.target:orbit.position)
  if(selected==='场馆全景'){bowlPosition(camera.position);camera.lookAt(controls.target)}
 }
 updateLens()
 if(flight){
  const f=flight,t=T.MathUtils.clamp((time-f.start)/f.duration,0,1),u=t*t*t*(10+t*(6*t-15))
  homeMix.value=lerp(+f.fromHome,+home,u)
  camera.fov=lerp(f.fov,home?overviewLens():camera.fov,u)
  // Travel along a rising arc so the camera clears the stadium lip and rig.
  const a=new T.Spherical().setFromVector3(f.from),b=new T.Spherical().setFromVector3(f.to)
  const delta=Math.atan2(Math.sin(b.theta-a.theta),Math.cos(b.theta-a.theta))
  const arc=Math.sin(Math.PI*u)*Math.min(home||f.fromHome?24:15,f.from.distanceTo(f.to)*.26)
  camera.position.setFromSphericalCoords(lerp(a.radius,b.radius,u),lerp(a.phi,b.phi,u),a.theta+u*delta);camera.position.y+=arc
  camera.quaternion.slerpQuaternions(f.rotation,f.toRotation,u)
  // Pass the roof lip through its opening, then ease back towards the seats.
  const p=camera.position,r=Math.hypot(p.x/51,p.z/29)
  if(r>1&&p.y<40&&!(touring&&(f.fromHome||home))){
   const clearance=T.MathUtils.smoothstep(p.y,11.9,14)*(1-T.MathUtils.smoothstep(p.y,23,40))
   const scale=lerp(1,1/r,clearance);p.x*=scale;p.z*=scale
  }
  if((f.fromHome||home)&&touring){
   const h=homeMix.value
   const extent=lerp(.89,Math.hypot((home?f.to:f.from).x/51,(home?f.to:f.from).z/29),T.MathUtils.smoothstep(h,.14,1))
   const radius=Math.hypot(p.x/51,p.z/29)
   const lip=14+5*p.z**2/(p.x**2+p.z**2)
   const factor=lerp(1,extent/radius,T.MathUtils.smoothstep(p.y,12.1,lip))
   p.x*=factor;p.z*=factor;camera.lookAt(0,9*(1-h),0)
  }
  if(t===1){
   flight=null;controls.enabled=!home;document.body.classList.remove('flying');document.body.classList.toggle('home',home)
   if(f.auto)spin(true)
  }
 }else if(home){
  if(!drag)azimuth+=Math.min(dt,.35)*.032*T.MathUtils.smoothstep(time,resumeAt,resumeAt+900)
  camera.position.copy(homePosition());camera.lookAt(0,0,0);camera.fov=overviewLens()
 }
 const h=homeMix.value
 // Reserve close-up depth precision for the seats, not the distant stadium orbit.
 camera.near=lerp(.12,8,T.MathUtils.smoothstep(camera.position.length(),95,180))
 const alpha=T.MathUtils.smoothstep(h,.45,.94)
 overview.visible=h>.45
 overview.children.at(-1).material.opacity=alpha*(.69+.26*Math.sin(clock.value*2.3))
 camera.updateProjectionMatrix();resolution.value=canvas.height/Math.tan(camera.fov*tau/720)/2
}
function render(time){
 const dt=Math.min(.5,(time-lastTime)/1000);lastTime=time
 if(review){
  controls.update(dt);camera.position.copy(orbit.position);camera.quaternion.copy(orbit.quaternion)
  wall.update(dt);decor(time*.001)
  const p=camera.position,distance=Math.hypot(p.x,p.z)
  const top=T.MathUtils.smoothstep(p.y,95,144)
  camera.fov=2*Math.atan(Math.max(.37,.53/camera.aspect)*(1-.29*top))*360/tau
  // Keep the lower terraces around the plinths, cutting only the obstructing upper rows.
  cutaway.normal.set(-p.x,-distance*2.8,-p.z).normalize()
  cutaway.constant=lerp(18.7,90,Math.max(T.MathUtils.smoothstep(p.y,43,75),T.MathUtils.smoothstep(Math.abs(controls.target.x),25,34)))
  camera.updateProjectionMatrix()
 renderer.render(scene,camera);return
 }
 const show=showLighting()
 const reflection=spill(show,show&&track.layout==='wide'?video:null,zones,show?stickColor.value:tint.value)
 const room=show&&optics.value?show.room:1
 ambient.intensity=.075+1.375*room
 scene.environmentIntensity=.028+.332*room
 trackSurface.emissiveIntensity=.012+.268*room
 aisleLight.emissiveIntensity=.012+.468*room*room
 if(show){
  bounce.copy(zones[1]).multiplyScalar(.72).addScaledVector(reflection,.42).addScaledVector(stickColor.value,.2)
  washCanopy(optics.value?null:bounce,room)
  key.color.setRGB(zones[0].x,zones[0].y,zones[0].z).addScalar(.07)
  rim.color.setRGB(bounce.x,bounce.y,bounce.z);key.intensity=2.1*show.wash;rim.intensity=2.4*show.wash
  if(show.haze){
   laserColor.set(1,.016,.055).multiplyScalar(show.laser*(.9+.62*show.beat))
  }else{
   if(track.layout==='opening'&&show.phrase){
    laserColor.copy(show.accent).lerp(zones[1],.26).multiplyScalar(show.laser)
   }else{
    const gate=track.layout==='opening'?T.MathUtils.smoothstep(show.time,543,555)*show.master:show.laser
    laserColor.copy(zones[0]).lerp(tint.value,.56).multiplyScalar(gate*(.55+show.beat))
   }
  }
 }else{
  stickColor.value.copy(tint.value);laserColor.copy(tint.value).multiplyScalar(mode<4?.84:0)
 }
 clock.value=show?.time??time*.001;animateCamera(time,dt);wall.update(dt)
 decor(clock.value)
 silhouettes.userData.update(camera,clock.value,stickColor.value,show)
 stageLamps(clock.value,resolution.value,tint.value,zones,show,neon.value,mode)
 lightRings(show,zones,rhythm.value,resolution.value)
 deck.update(clock.value,show?.rise??0)
 labels.visible=!home&&!flight&&!seated&&selected!=='体育场外观'&&camera.position.y/camera.position.length()>.97;rig.visible=!labels.visible
 shell.visible=!labels.visible
 if(labels.visible&&!plan){plan=seatingPlan(standMeta);labels.add(plan)}
 haze(labels.visible?0:show?(show.haze||show.mist):(mode===5?.105:.038)*(1-homeMix.value),tint.value)
 ribbons(labels.visible?undefined:show?.time,track.burst,track.effect==='neon')
 fixtures.start(resolution.value,!labels.visible,clock.value)
 lasers(clock.value,laserColor,!labels.visible&&laserColor.lengthSq()>.04,!!show?.haze,show?.beat,show?.phrase)
 if(!labels.visible)for(let i=0;i<rays.length;i++){
  const {origin,dir,width,motion,power,zone,white,hue,angle}=rays[i]
  if(show?.phrase&&track.layout==='opening'&&show.master<.005){fixtures.clear(i);continue}
  if(zone===6&&!show&&mode!==7){fixtures.clear(i);continue}
  const h=homeMix.value,pulse=Math.sin(clock.value*1.9+origin.x*.19+origin.z*.16)
  let soft=show?.haze&&zone>1 ? .72 : 0
  let rgb=show?zones[zone]:tint.value,gain
  end.copy(dir)
  // Keep a pair of low red specials on the apron during the screen-led interlude.
  if(show?.special&&zone===0&&Math.abs(origin.z)>12&&Math.abs(origin.x)<.01){
   end.set(1.8*Math.sin(show.time*.34),stage.deck-origin.y,Math.sign(origin.z)*10.15-origin.z).multiplyScalar(1.48)
   side.crossVectors(end,eye.subVectors(camera.position,origin)).normalize()
   fixtures.set(i,hue.set(1,.18,.14),0,.22*show.special,1,origin,end,side,.12,5.2)
   continue
  }
  // Alternate truss heads rake the open apron, outside the moving wall.
  if(optics.value&&zone===0&&Math.abs(origin.z)>12&&i%4===1&&(!show?mode<4:!['black','solo','dawn'].includes(show.motion))){
   const phase=show?.phase??clock.value*1.3,bank=Math.sign(origin.z)
   const a=phase*.38+bank*.85+origin.x*.13
   const sweep=Math.sin(a+.38*Math.sin(a*2)),hit=.5+.5*Math.cos(phase-origin.x*.31)
   const x=origin.x*.76+4.5*sweep,z=bank*(10.65+1.04*Math.cos(a*1.45))
   end.set(x-origin.x,stage.deck+.04-origin.y,z-origin.z)
   const strength=show?(.22+.68*show.sky+.35*show.beat)*show.fade:.85
   gain=(.12+.32*hit)*strength
   rgb=hue.copy(rgb).lerp(show?.accent??tint.value,.48)
   if(!show)rgb.lerp(eye.set(1,.9,.75),.36)
   if(show?.rainbow)rgb.lerp(eye.fromArray(beamPalette[T.MathUtils.euclideanModulo(Math.round(origin.x*.5-clock.value*.65),12)]),show.rainbow*.78)
   end.multiplyScalar(1.55)
   side.crossVectors(end,eye.subVectors(camera.position,origin)).normalize()
   fixtures.set(i,rgb,0,gain,show?.haze?1:.25,origin,end,side,.09,show?.haze?3.9:2.25)
   continue
  }
  if(show?.motion){
   const {motion:look,time:t,phase,beat,banks,accent,fan,sky,rainbow}=show
   const floor=zone===6,roof=zone===1,front=Math.abs(origin.z)>12
   const u=front?origin.x/21:origin.z/12,seg=T.MathUtils.clamp(Math.round(2+2*u),0,4)
   const lamp=banks[seg+(floor?5:0)],sweep=Math.sin(phase*.36+angle*2),hit=(.5+.5*Math.cos(phase-4*angle))**4
   const sideSign=Math.sign(origin.z),level=floor?fan:roof?sky:zone===0?sky*.84:fan*.43
   let spread=1
   gain=power*level*(.23+lamp*1.32+beat*.42)*show.fade
   rgb=hue.copy(zones[zone]).lerp(accent,.48)
   if(rainbow>0){
    const f=T.MathUtils.euclideanModulo(origin.x*.65+origin.z*.3-t*.82,12),j=Math.floor(f)
    rgb.lerp(eye.fromArray(beamPalette[j]).lerp(side.fromArray(beamPalette[(j+1)%12]),f-j),rainbow)
   }
   if(look==='veil'){
    soft=1;spread=floor?5.8:4.6
    end.set(-origin.x*.44+9*sweep,roof?-14:floor?13:zone===0?-16:12,sideSign*(floor?14:8+6*sweep))
    gain*=.25+hit*.67
   }else if(look==='crown'||look==='cross'){
    const cross=look==='cross',direction=i%2?1:-1
    end.set(-origin.x*(cross?1.24:.42)+direction*(7+9*sweep),floor?7+12*hit:roof?13+13*sweep:-15,sideSign*(floor?23:16+9*sweep))
    gain*=(.35+hit*1.12+beat*.42)*(rainbow>.2?.58:.84);spread=cross?.96:.63
    if(i%5===0)rgb.lerp(eye.set(1,.94,1),.28+.6*hit)
   }else if(look==='prism'||look==='carpet'){
    const broad=look==='carpet'
    if(floor){
     // Apron fans stay above the crowd: tilted up, shorter reach, slimmer cones.
     end.set(origin.x*(broad?.3:.62)+5*sweep,13+6*sweep+(broad?0:4*hit),sideSign*(broad?15:13))
     spread=broad?4.2:2.6;soft=.85;gain*=.3+.15*hit
     rgb.lerp(eye.set(1,.14,.52),.42)
    }else{
     end.set(origin.x*.6+6*sweep,roof?12+10*sweep:-17,origin.z*.85)
     spread=2.2;gain*=.37
     rgb.lerp(eye.set(roof?.42:.16,roof?.3:.62,1),roof?.4:.34)
    }
   }else if(look==='white'){
    rgb.set(1,.86,.63);spread=4;soft=1;gain*=Math.abs(u)>.65?1.35:.16
    end.set(origin.x*.4,roof?-14:5,sideSign*16)
   }else if(look==='black')gain=0
   else{
    const swell=Math.sin(t*.37+angle*2),warm=look==='ember'||(look==='dawn'&&roof&&i%3!==0)
    if(warm)rgb.set(1,.59,.28);else rgb.set(.29,.57,1)
    end.set(-origin.x*.72+5*swell,floor?1.4+1.8*swell:-17,sideSign*(floor?18:3+4*swell))
    soft=.9;spread=floor?4.7:2.8;gain*=.34+.42*(.5+.5*swell)
    if(zone===0&&front&&Math.abs(origin.x)<18&&i%8===0){
     end.set(11*Math.sin(t*.24+angle)-origin.x,stage.deck+.04-origin.y,sideSign*10.6-origin.z)
     if(look==='solo'||look==='dawn')stageLamps.pool(origin,end,1.4)
     end.multiplyScalar(1.45);gain=look==='solo'?.36:.16+.27*lamp;rgb.lerp(eye.set(1,1,1),.59)
    }
   }
   if(show.phrase&&look!=='black'&&look!=='solo'){
    const bank=seg+(floor?5:0)
    rgb.lerp(show.pigments[bank],lamp*(rainbow>.4?.23:.46))
    if(roof||floor){
     profile.gain=gain;profile.width=spread;profile.soft=soft;profile.bank=lamp
     shapeBeam(show,rays[i],i,end,rgb,profile)
     gain=profile.gain;spread=profile.width;soft=profile.soft
    }
   }
   if(gain<.006){fixtures.clear(i);continue}
   side.crossVectors(end,eye.subVectors(camera.position,origin)).normalize()
   fixtures.set(i,rgb,0,gain,soft,origin,end,side,.105,width*spread)
   continue
  }else if(show){
   const strength=zone===1?show.sky:zone===6?show.fan:zone===0?1.25:1.75
   gain=power*strength
   if(zones[zone].lengthSq()<.001||strength<.02){fixtures.clear(i);continue}
   const swing=zone===6?show.balance*13:motion*show.balance*2
   end.x+=swing
   if(zone===6)end.y+=neon.value>0?0:show.fan*2
   if(zone===1)end.y=dir.y<0?-10-show.sky*3:10+show.sky*10
   if(zone===4||zone===5){end.y=8+show.rise*25;end.z+=Math.sign(origin.z)*16}
  }else{
   gain=power*lerp(1+.22*pulse,zone===1?2.6+1.35*pulse:.67,h)
   end.x+=motion*(1+2*h)*Math.sin(clock.value*.82+origin.z*.08);end.z+=motion*(1+2*h)*Math.cos(clock.value*.91+origin.x*.08)
  }
  const phase=rhythm.value.y,beat=show?.beat??0
  let spread=show?.spread??1
  if(!show&&mode>=4){
   const t=clock.value,a=angle,cycle=Math.sin(t*.67+2*a),front=Math.abs(origin.z)>12
   const chase=(.5+.5*Math.cos(6*a-t*2.1))**3
   if(mode===4||mode===6){
    // Match the projected pools on the service apron to the truss heads above.
    const pool=zone===0&&(front?Math.abs(origin.x)<20:Math.abs(origin.z)<11)&&i%3===0
    if(pool){
     const dx=front?8*Math.sin(t*.65)-origin.x*.65:Math.sign(origin.x)*20-origin.x
     const dz=front?Math.sign(origin.z)*10.92-origin.z:4*Math.cos(t*.72)-origin.z*.65
     end.set(dx,stage.deck+.04-origin.y,dz)
     stageLamps.pool(origin,end,mode===6?1.98:1.38)
     end.multiplyScalar(1.5);gain=.54;spread=mode===6?3.5:2.7;soft=.7
     rgb=hue.copy(tint.value).lerp(eye.set(1,1,1),mode===4?.83:.22)
    }else if(zone===1&&i%3===0){
     end.set(-origin.x*1.7+8*cycle,19+10*Math.cos(t*.6),-origin.z*1.7+10*Math.sin(t*.8))
     gain=.38+.37*chase;spread=.89
    }else gain*=.14
   }else if(mode===5){
    const wave=.5+.5*Math.sin(t*.62+a*3)
    rgb=hue.set(.12+.64*wave,.94-.72*wave,1)
    end.set(origin.x*.79-11*cycle,zone===0?-14:15+wave*16,origin.z+10*Math.cos(a*2+t*.51))
    soft=1;spread=zone===0?6:5;gain=power*(.15+.76*chase)
   }else if(zone===6){
    const fan=.52+.45*Math.sin(t*.8)
    end.set(origin.x*fan,25+7*cycle,Math.sign(origin.z)*(4+5*fan))
    rgb=hue.set(1,.28+.62*chase,.14+.74*chase);gain=.51+.35*chase;spread=1.4
   }else{
    gain*=zone===1?.34+.85*chase:.18
    end.y=16+14*cycle;spread=1.5
   }
  }else{
   const arc=(show?phase:clock.value*.74)+angle*2+.65*Math.sin(clock.value*.49+zone)
   const amplitude=zone===6?4:motion*1.35
   end.x+=amplitude*Math.sin(arc);end.z+=amplitude*Math.cos(arc*.81+zone)
   end.y+=amplitude*.63*Math.sin(arc*1.31+zone)
   if(show){
    const reveal=T.MathUtils.smoothstep(show.time,540,555)
    const chase=(.5+.5*Math.cos(phase-angle*4))**4
    if(zone===1){end.x-=origin.x*(.65+reveal);end.z-=origin.z*(.65+reveal)}
    if(zone===6){end.x+=reveal*origin.x*-1.6;end.y+=reveal*chase*13}
    gain*=(.53+chase*(.66+reveal))*(.68+.65*show.energy)
   }
   gain*=.86+.28*Math.cos(arc*1.65)+beat*.65
  }
  if(show?.phrase&&(zone===1||zone===6)){
   const u=Math.abs(origin.z)>12?origin.x/21:origin.z/12
   const bank=T.MathUtils.clamp(Math.round(2+2*u),0,4)+(zone===6?5:0)
   profile.gain=gain;profile.width=spread;profile.soft=soft;profile.bank=show.banks[bank]
   rgb=hue.copy(rgb).lerp(show.pigments[bank],.35+.33*profile.bank)
   shapeBeam(show,rays[i],i,end,rgb,profile)
   gain=profile.gain;spread=profile.width;soft=profile.soft
   if(gain<.006){fixtures.clear(i);continue}
  }
  side.crossVectors(end,eye.subVectors(camera.position,origin)).normalize()
  fixtures.set(i,rgb,show?0:white,gain,soft,origin,end,side,.105,width*spread)
 }
 if(!labels.visible)fixtures.end()
 stageLamps.finish()
 reflectStage(renderer,camera,optics.value&&rig.visible&&!home)
 renderer.render(scene,camera)
}
const presets={'场馆全景':[-9,12,36,9],'体育场外观':[40,92,175,8],'高空俯瞰':[0,161,.1,1],'正面视角':[0,7,36,10]}
const onStage={'朝向 A 区':[0,3.3,-10,0,5,-30],'朝向 B 区':[-18,3.3,0,-40,5,0],'朝向 C 区':[0,3.3,10,0,5,30],'朝向 D 区':[18,3.3,0,40,5,0]}
const stands={}
for(const [name,{seats}] of Object.entries(standMeta)){
 if(!seats.length)continue
 const row=seats[Math.floor(seats.length/2)]
 stands[name]=[...row[Math.floor(row.length/2)],0,8,0]
}
const groups={'场馆':presets,'内场':floorSeats,'看台':stands,'舞台':onStage}
let selected='场馆全景',group='场馆',mode=0
// Seat-level coordinates share the exact tread/aisle math used to build the bowl.
function seatCols(name,row){
 const f=floorMeta[name]
 if(f)return f.cols
 return standMeta[name]?.seats[row-1]?.length||0
}
function seatPosition(name,row,col){
 const f=floorMeta[name]
 if(f){
  const r=T.MathUtils.clamp(row,1,f.rows),c=T.MathUtils.clamp(col,1,f.cols)
  const v=(r-1-(f.rows-1)/2)*.69,u=(c-1-(f.cols-1)/2)*.56
  const h=.34+.21*((f.eastWest?f.x:f.z)>0?r-1:f.rows-r)
  return [f.x+(f.eastWest?v:u),h+1.02,f.z+(f.eastWest?u:v)]
 }
 return standMeta[name]?.seats[row-1]?.[col-1]
}
let seatSel=null
function view(name,seat){
 spin(false);selected=name;front=name==='正面视角';group=Object.keys(groups).find(k=>groups[k][name])
 let [x,y,z,a,b,c]=groups[group][name];seated=group!=='场馆'
 if(!seat&&standMeta[name]){
  const rows=standMeta[name].seats,r=Math.floor(rows.length/2)
  seat={row:r+1,col:Math.floor(rows[r].length/2)+1}
 }
 if(seat){const p=seatPosition(name,seat.row,seat.col);if(p){[x,y,z]=p;seatSel={name,...seat}}}else if(seatSel?.name!==name)seatSel=null
 controls.enableDamping=false;controls.update();controls.enableDamping=true
 touring=name==='场馆全景'
 controls.minDistance=seated?5:touring?26:23;controls.maxDistance=seated?17:touring?38:230;controls.maxPolarAngle=seated?2.8:touring?1.64:1.47
 controls.minPolarAngle=touring?1.45:0
 if(seated){
  controls.target.set(x,y,z);orbit.position.set(x-a,y-b,z-c).setLength(10).add(controls.target)
 }else{orbit.position.set(x,y,z);controls.target.set(0,a,0)}
 controls.update();updateLens()
 const seatTag=seatSel&&seatSel.name===name?` · ${floorMeta[name]?'第'+seatSel.row+'行':'第'+seatSel.row+'排'}${seatSel.col}列`:''
 $('location').textContent=seated?`${group} · ${name}${seatTag}`:name;$('location').hidden=name==='场馆全景'||name==='高空俯瞰'
 $('spin').lastChild.textContent=seated?'自动转头':'自动环绕'
}
const colors=['#ff1024','#428aff','#be4eff','#ffb45d','#b3d9ff','#30e4d0','#e58aff','#ff6937']
function light(i){mode=i;red.color.set(colors[i]);dim.color.copy(red.color).multiplyScalar(.23);hot.color.copy(red.color).lerp(new T.Color('white'),.17);tint.value.fromArray(red.color.clone().convertLinearToSRGB().toArray())}
// The three clips have local player clocks but share the original 30 fps show timeline.
const opening={id:'opening',rate:12,layout:'opening',lighting:atob(cues.split(',')[1]),pulse:atob(pulses['./media/opening-pulse.bin'].split(',')[1])}
const tracks=[
 {...opening,title:'《狐狸》',cover:'huli',src:new URL('./media/huli.mp4',import.meta.url).href,offset:0,duration:16106/30},
 {...opening,title:'《野心》',cover:'yexin',src:new URL('./media/yexin.mp4',import.meta.url).href,offset:16106/30,duration:8000/30},
 {...opening,title:'《金斧子银斧子》',cover:'jinfuziyinfuzi',src:new URL('./media/jinfuziyinfuzi.mp4',import.meta.url).href,offset:24106/30,duration:5186/30},
 {id:'fenzhuan',title:'《粉钻》',src:new URL('./media/fenzhuan-panels.mp4',import.meta.url).href,cues:diamondCues,effect:'haze',burst:150.35},
 {id:'yiwai',title:'《意外》',src:new URL('./media/yiwai-panels.mp4',import.meta.url).href,cues:neonCues,effect:'neon',burst:175.05},
 {id:'peiniquliulang',title:'《陪你去流浪》',src:new URL('./media/peiniquliulang-panels.mp4',import.meta.url).href,cues:wanderCues},
].map(({cues,...track})=>{
 if(!cues)return track
 const pulse=atob(pulses[`./media/${track.id}-pulse.bin`].split(',')[1])
 return {rate:15,layout:'wide',offset:0,cover:track.id,...track,lighting:atob(cues.split(',')[1]),pulse,duration:pulse.length/30}
})
let video,texture
const canWarm=()=>!navigator.connection?.saveData&&!['slow-2g','2g'].includes(navigator.connection?.effectiveType)
// Reuse the element that fetched the MP4 index and first frames, including on repeat plays.
function mediaFor(item){
 if(item.media)return item.media
 const media=document.createElement('video')
 media.playsInline=true;media.preload='metadata';media.crossOrigin='anonymous'
 item.media=media;media.src=item.src
 return media
}
function warmTrack(item){
 if(!canWarm()||(!video.paused&&video.readyState<4))return
 const media=mediaFor(item)
 if(media!==video&&media.readyState<2){
  media.onloadeddata=()=>{if(media!==video)media.preload='metadata'}
  media.preload='auto'
  if(media.networkState===HTMLMediaElement.NETWORK_EMPTY)media.load()
 }
}
let showState=null,track=tracks[0],request=0
function stamp(t){return [Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':')}
function progress(t){
 $('seek').value=t;$('elapsed').textContent=stamp(t)
}
const lockedHint='歌曲播放期间请勿点击'
const manualControls=[$('light'),$('screen')]
let hintTimer
function lockControls(locked){
 for(const button of manualControls){
  button.disabled=locked;button.title=locked?lockedHint:''
 }
 if(!locked)$('lockedHint').hidden=true
}
for(const button of manualControls)button.addEventListener('pointerdown',()=>{
 if(!button.disabled)return
 $('lockedHint').hidden=false;clearTimeout(hintTimer)
 hintTimer=setTimeout(()=>{$('lockedHint').hidden=true},1800)
})
function playback(playing){
 lockControls(playing)
 $('track').classList.toggle('playing',playing)
 $('play').classList.toggle('playing',playing);$('tracks').classList.toggle('running',playing)
 $('play').title=playing?'暂停预览':'播放预览'
}
function prepare(){
 if(showState)return
 showState={mode,lifts:[...wall.target]};wall.target.fill(track.layout==='opening'?0:liftMax)
 if(video.readyState>=2)wall.setScreen(texture,track.layout)
}
function stopShow(rewind=true){
 request++
 if(!showState)return
 video.pause();if(rewind&&video.readyState)video.currentTime=0
 wall.setScreen(null);neon.value=0
 washCanopy(null)
 key.intensity=idleKey;rim.intensity=idleRim;key.color.set(0xffe7d4);rim.color.set(0xbbd3ff)
 light(showState.mode);wall.target.splice(0,2,...showState.lifts)
 playback(false);progress(rewind?0:video.currentTime);showState=null;$('status').textContent=''
}
function showLighting(){
 if(!showState||video.readyState<2)return
 const show=cueShow(track,track.offset+video.currentTime)
 if(track.layout==='opening')wall.target[1]=liftMax*T.MathUtils.clamp((show.time-547)/56,0,1)
 else wall.target.fill(liftMax)
 neon.value=show.rainbow*show.master
 const {x,y,z}=tint.value
 red.color.setRGB(x,y,z,T.SRGBColorSpace);dim.color.copy(red.color).multiplyScalar(.23);hot.color.copy(red.color)
 return show
}
function fail(message){stopShow();$('status').textContent=message}
function play(){
 video.preload='auto'
 if(video.error)video.load()
 const attempt=++request
 $('status').textContent='加载中';prepare();lockControls(true);video.play().catch(e=>{
  if(attempt===request&&e.name!=='AbortError')fail(e.name==='NotAllowedError'?'请再次点击播放':'视频无法播放')
 })
}
function bindPlayer(){
 video.onloadedmetadata=()=>{
  $('duration').textContent=stamp(video.duration);$('seek').max=video.duration;$('seek').disabled=false
 }
 video.onloadeddata=video.onseeked=()=>{
  if(!showState)return
  wall.setScreen(texture,track.layout)
  if(video.paused&&!video.seeking&&video.readyState>=2)$('status').textContent=''
 }
 video.onplaying=()=>{$('status').textContent='';playback(true)}
 video.onwaiting=()=>{if(showState)$('status').textContent='缓冲中'}
 video.onpause=()=>{if(video.paused)playback(false)}
 video.ontimeupdate=()=>{if(showState)progress(video.currentTime)}
 video.onended=()=>{stopShow();progress(video.duration)}
 video.onerror=()=>fail('视频加载失败')
 if(video.readyState>=1)video.onloadedmetadata()
}
function selectTrack(index){
 Array.from($('track').children).forEach((row,i)=>row.setAttribute('aria-pressed',String(i===index)))
 const muted=video?.muted??false
 stopShow(false)
 if(video){
  for(const event of ['loadedmetadata','loadeddata','seeked','playing','waiting','pause','timeupdate','ended','error'])video['on'+event]=null
  video.preload='metadata'
 }
 track=tracks[index];progress(0);$('duration').textContent='--:--'
 $('seek').disabled=true;$('seek').max=0;$('status').textContent=''
 video=mediaFor(track);video.muted=muted
 if(video.currentTime>0)video.currentTime=0
 texture=track.texture??=new T.VideoTexture(video)
 texture.colorSpace=T.SRGBColorSpace
 bindPlayer()
}
const covers=import.meta.glob('./media/*-cover.jpg',{eager:true,import:'default'})
tracks.forEach(({title,cover:art,duration:seconds},i)=>{
 const row=document.createElement('button'),cover=new Image(),name=document.createElement('span'),duration=document.createElement('time')
 cover.alt='';cover.src=covers[`./media/${art}-cover.jpg`]
 name.textContent=title;duration.textContent=stamp(seconds)
 row.append(cover,name,duration);row.setAttribute('aria-label',title)
 row.onclick=()=>{if(track!==tracks[i])selectTrack(i);video.paused?play():video.pause()}
 row.onpointerenter=row.onfocus=()=>warmTrack(tracks[i])
 $('track').append(row)
})
$('closePlayer').onclick=()=>{hide();$('tracks').focus()}
selectTrack(0)
$('mute').onclick=()=>{
 video.muted=!video.muted
 $('mute').setAttribute('aria-pressed',String(video.muted))
 $('mute').title=video.muted?'取消静音':'静音'
}
$('play').onclick=()=>video.paused?play():video.pause()
$('restart').onclick=()=>{if(video.readyState)video.currentTime=0;play()}
$('stop').onclick=()=>{stopShow();if(video.readyState)video.currentTime=0;progress(0)}
$('seek').oninput=e=>{prepare();video.currentTime=e.target.valueAsNumber;progress(video.currentTime)}
$('tracks').onclick=()=>{
 const open=$('player').hidden;hide();$('player').hidden=!open;$('tracks').setAttribute('aria-expanded',open);$('tracks').classList.toggle('active',open)
 if(open&&canWarm()){
  video.preload='auto'
  if(video.paused)warmTrack(tracks[(tracks.indexOf(track)+1)%tracks.length])
 }
}
view('场馆全景');controls.enabled=false;light(3);renderer.setAnimationLoop(render)
if(review){
 home=false;homeMix.value=0;overview.visible=shell.visible=labels.visible=false
 haze(0,tint.value);ribbons(undefined);lasers(0,laserColor,false)
 mats.get(0x161325).color.set(0xffffff);mats.get(0x211f36).color.set(0x686a70)
 renderer.localClippingEnabled=true
 for(const mat of [mats.get(0x211f36),mats.get(0x060609),dim,red,...bowlFinishes,silhouettes.userData.fabric])mat.clippingPlanes=[cutaway]
 deck.material.color.setRGB(2.3,2.3,2.3);deck.material.emissive.setHex(0x191a1d)
 red.color.set(0x5c6370);dim.color.set(0x343942)
 reviewPanel({scene,rig,key,rim,orbit,controls,wall,renderer})
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>fly(b.dataset.view))
$('enter').onclick=()=>fly('场馆全景',true);$('back').onclick=()=>fly(null)
const picker=new T.Raycaster(),down=new T.Vector2()
canvas.addEventListener('pointerdown',e=>down.set(e.clientX,e.clientY))
canvas.addEventListener('pointerup',e=>{
 if(!labels.visible||Math.hypot(e.clientX-down.x,e.clientY-down.y)>5)return
 picker.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
 for(const hit of picker.intersectObjects(labels.children)){
  const name=hit.object===plan?plan.userData.pick(hit.uv):hit.object.name
  if(name){fly(name);break}
 }
})
const menu=$('menu')
function hide(){menu.hidden=true;$('player').hidden=true;$('tracks').setAttribute('aria-expanded',false);document.querySelectorAll('nav>button').forEach(b=>b.classList.remove('active'))}
const tierNames=['下层','中下层','中上层','上层']
function views(tab,zone,level=standMeta[selected]?.level??0){
 menu.replaceChildren();menu.className='views';menu.hidden=false
 function row(names,active,choose,cls){
  const line=document.createElement('div');line.className=cls;menu.append(line)
  for(const name of names){const b=document.createElement('button');b.textContent=name;b.classList.toggle('active',name===active);b.onclick=()=>choose(name);line.append(b)}
  return line
 }
 row(Object.keys(groups),tab,t=>views(t,'A'),'tabs')
 const stand=tab==='看台'
 if(stand){
  row([...'ABCE'],zone,z=>views(tab,z,level),'tabs')
  row(tierNames,tierNames[level],t=>views(tab,zone,tierNames.indexOf(t)),'tabs')
 }
 const names=stand?Object.keys(standMeta).filter(n=>n.startsWith(zone)&&standMeta[n].level===level):Object.keys(groups[tab])
 if(stand||tab==='内场')names.sort()
 const list=row(names,selected,name=>{
  const seats=standMeta[name]?.seats,r=Math.floor((seats?.length||0)/2)
  const seat=seats?{row:r+1,col:Math.floor(seats[r].length/2)+1}:null
  fly(name,false,seat,true);views(tab,zone,level)
 },stand?'stand':tab==='内场'?'floor':'wide')
 if(stand){
  for(const b of list.children)if(!stands[b.textContent]){b.disabled=true;b.title='遮挡区 · 不开放'}
  if(list.querySelector(':disabled')){
   const note=document.createElement('small');note.textContent='灰色区域不开放';menu.append(note)
  }
 }
 list.querySelector('.active')?.scrollIntoView({block:'nearest'})
 const meta=floorMeta[selected]||standMeta[selected]
 if((tab==='内场'||stand)&&meta&&names.includes(selected)){
  const f=floorMeta[selected],maxRow=f?f.rows:meta.seats.length
  const cur=seatSel?.name===selected?seatSel:{row:1,col:1}
  let seatRow=T.MathUtils.clamp(cur.row,1,maxRow),seatCol=cur.col
  const panel=document.createElement('div');panel.className='seat-panel'
  const head=document.createElement('div');head.className='seat-head'
  head.textContent=(f?'内场':'看台 · '+tierNames[meta.level])+' · '+selected+' 区'
  panel.append(head)
  function stepper(label,value,maxFn,change){
   const line=document.createElement('div');line.className='seat'
   const lab=document.createElement('label');lab.textContent=label
   const minus=document.createElement('button');minus.textContent='−';minus.title='减小'
   const out=document.createElement('output');out.textContent=value
   const plus=document.createElement('button');plus.textContent='+';plus.title='增大'
   const sync=()=>{const max=maxFn();minus.disabled=value<=1;plus.disabled=value>=max;out.textContent=value}
   minus.onclick=()=>{value=Math.max(1,value-1);change(value);sync()}
   plus.onclick=()=>{value=Math.min(maxFn(),value+1);change(value);sync()}
   line.append(lab,minus,out,plus);panel.append(line);sync()
   return {sync,set:v=>{value=v;sync()}}
  }
  const apply=()=>{seatCol=T.MathUtils.clamp(seatCol,1,seatCols(selected,seatRow));flight=null;controls.enabled=true;document.body.classList.remove('flying');view(selected,{row:seatRow,col:seatCol})}
  stepper(f?'行':'排',seatRow,()=>maxRow,v=>{seatRow=v;seatCol=Math.min(seatCol,seatCols(selected,seatRow));colCtl.set(seatCol);apply()})
  const colCtl=stepper('列',seatCol,()=>seatCols(selected,seatRow),v=>{seatCol=v;apply()})
  menu.append(panel)
  panel.scrollIntoView({block:'nearest'})
 }
}
function lift(){
 menu.className='lift'
 const row=document.createElement('div');menu.append(row)
 const sliders=[]
 function set(bottom,top){
  stopShow(false)
  wall.target.splice(0,2,bottom,top);sliders.forEach((s,i)=>s.value=wall.target[i])
 }
 for(const [title,a,b] of [['合拢落底',0,0],['上下分屏',0,liftMax],['整体升起',liftMax,liftMax]]){
  const button=document.createElement('button');button.textContent=title;button.onclick=()=>set(a,b);row.append(button)
 }
 for(const i of [1,0]){
  const label=document.createElement('label');label.textContent=i?'上屏 · 2/3':'下屏 · 1/3'
  const input=document.createElement('input');Object.assign(input,{type:'range',min:0,max:liftMax,step:.01,value:wall.target[i]})
  input.oninput=()=>{const h=Number(input.value);i?set(Math.min(h,wall.target[0]),h):set(h,Math.max(h,wall.target[1]))}
  sliders[i]=input;label.append(input);menu.append(label)
 }
}
function popup(id,labels,fn){
 const button=$(id)
 button.onclick=()=>{
  const close=button.classList.contains('active');hide();if(close)return
  menu.replaceChildren();menu.hidden=false;menu.className='';button.classList.add('active');menu.style.left=Math.max(0,button.offsetLeft+button.offsetWidth/2-75)+'px'
  if(id==='view'){views(group,group==='看台'?selected[0]:'A');return}
  if(id==='screen'){lift();return}
  labels.forEach((label,i)=>{const b=document.createElement('button');b.textContent=label
   if(id==='light'){const chip=document.createElement('span');chip.style.background=colors[i];b.prepend(chip)}
   if(i===(id==='light'?mode:selected))b.className='active';b.onclick=()=>{fn(i);hide()};menu.append(b)})
 }
}
popup('view');popup('screen');popup('light',['炽烈红','深海蓝','幻境紫','琥珀金','交叉追光','极光染色','旋转花纹','扇形光幕'],i=>{stopShow(false);light(i)})
document.onpointerdown=e=>{if(!e.target.closest('#view,#light,#screen,#menu,#tracks,#player'))hide()};document.onkeydown=e=>{if(e.key==='Escape')hide()}
function spin(value){controls.autoRotate=value;$('spin').setAttribute('aria-pressed',value)}
$('spin').onclick=()=>spin(!controls.autoRotate);$('reset').onclick=()=>fly('场馆全景')
for(const [id,f] of [['plus',.83],['minus',1.2]])$(id).onclick=()=>{orbit.position.sub(controls.target).multiplyScalar(f).add(controls.target);controls.update()}
$('help').onclick=()=>document.querySelector('dialog').showModal();$('close').onclick=()=>document.querySelector('dialog').close()
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
if(!document.fullscreenEnabled)$('full').remove()
$('shot').onclick=()=>{renderer.render(scene,camera);const a=document.createElement('a');a.download='万兽之王.png';a.href=canvas.toDataURL();a.click()}
if(preview){
 const panel=document.createElement('div');panel.id='compare'
 panel.setAttribute('role','group');panel.setAttribute('aria-label','灯光对比')
 for(const [i,label] of ['原版','实验版'].entries()){
  const button=document.createElement('button');button.textContent=label
  button.setAttribute('aria-pressed',i===optics.value)
  button.onclick=()=>{
   optics.value=i
   for(const b of panel.children)b.setAttribute('aria-pressed',b===button)
  }
  panel.append(button)
 }
 document.querySelector('aside').prepend(panel)
 // Start inside the bowl before the first animation frame initializes the home orbit.
 home=false;homeMix.value=0;controls.enabled=true
 document.body.classList.remove('home')
}
