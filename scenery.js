import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {stage,stageOutline,alongOutline,liftMax,cornerPlinth} from './stage-layout.js'
import {surface,texture,grain} from './finishes.js'
import {sculptures} from './sculptures.js'
import {seatGeometry,seatFinish} from './seating.js'
import {standScale} from './bowl.js'

const V=T.Vector3,tau=2*Math.PI
const steel=new T.MeshStandardMaterial({color:0x656c76,roughness:.37,metalness:.64})
const gold=new T.MeshStandardMaterial({color:0xf5c08a,metalness:.62,roughness:.32,emissive:0x593115})
const black=new T.MeshStandardMaterial({color:0x242830,roughness:.51,metalness:.36})

// Static ornament is combined by finish, not rendered as individual rods or rivets.
export function workshop(parent){
 const batches=new Map()
 function add(g,mat=steel){
  if(!batches.has(mat))batches.set(mat,[])
  if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
  batches.get(mat).push(g)
 }
 function tube(points,r,mat=steel,straight=false){
  const path=points.map(p=>new V(...p))
  if(straight){
   for(let i=1;i<path.length;i++)add(new T.TubeGeometry(new T.LineCurve3(path[i-1],path[i]),1,r,6),mat)
  }else add(new T.TubeGeometry(new T.CatmullRomCurve3(path),points.length*3,r,7),mat)
 }
 function block(x,y,z,w,h,d,mat=steel){add(new T.BoxGeometry(w,h,d).translate(x,y,z),mat)}
 function finish(){
  for(const [mat,parts] of batches){
   const group=new T.Mesh(mergeGeometries(parts),mat);parent.add(group)
   parts.forEach(p=>p.dispose())
  }
 }
 return {tube,block,add,finish}
}

function airship(rig,balloon){
 const group=new T.Group();rig.add(group)
 const {add,tube,block,finish}=workshop(group)
 const fabric=new T.MeshStandardMaterial({color:balloon?0xc5aa8c:0x776457,roughness:.53,metalness:.34})
 const rx=balloon?2.2:4.15,ry=balloon?2.62:1.72
 const point=(a,b)=>[rx*Math.sin(a)*Math.cos(b),ry*Math.cos(a),ry*Math.sin(a)*Math.sin(b)]
 const hull=new T.SphereGeometry(1,64,32),pos=hull.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
  const f=1+.018*Math.cos(16*Math.atan2(z,balloon?x:y))
  pos.setXYZ(i,x*rx*(balloon?f*(1+.16*y):1),y*ry*(balloon?1:f),z*ry*f*(balloon?.84*(1+.16*y):1))
 }
 hull.computeVertexNormals();add(hull,fabric)
 if(balloon){
  for(let j=0;j<12;j++)tube(Array.from({length:17},(_,i)=>{
   const [x,y,z]=point(.02+i*(Math.PI-.04)/16,j*tau/12);return [x*(1+.16*y/ry),y,z*.84*(1+.16*y/ry)]
  }),.046,gold)
 }else{
  for(let j=0;j<10;j++)tube(Array.from({length:17},(_,i)=>{
   const a=i*Math.PI/16,b=j*tau/10;return [rx*Math.cos(a),ry*Math.sin(a)*Math.cos(b),ry*Math.sin(a)*Math.sin(b)]
  }),.047,gold)
  for(const t of [-.65,-.44,.44,.65])add(new T.TorusGeometry(ry*Math.sqrt(1-t*t),.054,6,48).rotateY(Math.PI/2).translate(t*rx,0,0),gold)
  for(const s of [-1,1])add(new T.ConeGeometry(.18,1.12,12).rotateZ(-s*Math.PI/2).translate(s*4.52,0,0),gold)
  const c=surface(512,128);c.fillStyle='#ffdfaa';c.textAlign='center';c.font='italic bold 90px Georgia,serif';c.fillText('Joker Xue',256,94)
  const title=new T.MeshBasicMaterial({map:texture(c,true),transparent:true,alphaTest:.15})
  for(const s of [-1,1]){const m=new T.Mesh(new T.PlaneGeometry(3.6,.9),title);m.rotation.y=s<0?Math.PI:0;m.position.z=s*1.78;group.add(m)}
 }
 const w=balloon?.68:1.48
 for(const s of [-1,1])for(let i=-2;i<=2;i++)tube([[i*w*.77,-ry*.53,s*.88],[i*w*.48,-4.48,s*.46]],.019,steel,true)
 block(0,-4.58,0,w*2,.48,1,black)
 for(const y of [-4.28,-3.94])tube([[-w,y,-.5],[w,y,-.5],[w,y,.5],[-w,y,.5],[-w,y,-.5]],.044,gold,true)
 for(const z of [-.5,.5])for(let i=-4;i<=4;i++)block(w*i/4,-4.14,z,.04,.48,.04,gold)
 finish();return group
}

function emblem(rig){
 const group=new T.Group(),{tube,block,finish}=workshop(group)
 // Tall, narrow strokes match the suspended metal lettering on the long faces.
 const strokes=[[[0,0],[4,0]],[[1,0],[1,7.7],[.15,7.7]],[[1,2],[2.95,2],[3.23,2.35],[3.23,7.3],[2.87,7.65]],
 [[4.6,.12],[5.3,1]],[[7.9,0],[7.1,1]],[[4.75,1.24],[7.85,1.24],[7.85,3.75],[4.75,3.75],[4.75,1.24]],[[6.3,1.24],[6.3,3.75]],[[4.8,3.65],[7.8,1.3]],[[4.5,4.4],[8.1,4.4]],[[4.98,5.17],[7.64,5.17],[7.64,7.66],[4.98,7.66],[4.98,5.17]],
 [[9.3,0],[10.1,.82]],[[8.74,1.45],[11.55,1.45],[11.55,2.2],[8.97,4.8],[8.97,6.65],[9.85,7.5],[12.12,7.5]],
 [[12.3,0],[16.28,0]],[[14.29,0],[14.29,7.65]],[[12.6,3.55],[16,3.55]],[[12.2,7.65],[16.46,7.65]]]
 for(const path of strokes){
  const points=path.map(([x,y])=>[x-8.2,4.2-y,0]);tube(points,.145,gold,true)
  for(const [x,y] of points)block(x,y,0,.32,.32,.28,gold)
 }
 finish()
 const c=surface(1024,64);c.fillStyle='#ffcf93';c.font='bold 42px serif';c.textAlign='center';c.fillText('J O K E R   X U E    ·    K I N G   O F   B E A S T S',512,50)
 const text=new T.Mesh(new T.PlaneGeometry(13,.73),new T.MeshBasicMaterial({map:texture(c,true),transparent:true,alphaTest:.3}));text.position.y=-4.15;group.add(text)
 group.scale.set(.94,.9,1);group.position.set(0,9.93,stage.screenDepth/2+.25);rig.add(group)
 const rear=group.clone();rear.rotation.y=Math.PI;rear.position.z*=-1;rig.add(rear)
 return [group,rear]
}

export function scenery(rig,wall,review){
 const {block,tube,finish}=workshop(rig)
 const apron=stageOutline(-1.02),outer=stageOutline(-1.62)
 for(let i=0;i<apron.length-1;i++)for(const path of [apron,outer]){
  tube([i,i+1].map(k=>[path[k][0],.15,path[k][1]]),.083,steel,true)
 }
 for(let i=0;i<210;i++){
  const [x,z,nx,nz]=alongOutline(apron,i/210)
  tube([[x,.15,z],[x+.55*nx,.15,z+.55*nz]],.037,steel,true)
 }
 for(const s of [-1,1]){
  for(const x of [-17,-6,6,17])for(let i=0;i<10;i++)block(x,(i+1)*.108,s*(15.36-i*.22),1.28,(i+1)*.216,.23)
  for(let i=-22;i<=22;i++){
   block(i,1.25,s*13.24,.039,1.72,.052)
  }
  block(0,.18,s*21.1,8.4,.36,2.18,black)
  for(const x of [-4,0,4])for(const dz of [-.98,.98])block(x,1.2,s*21.1+dz,.072,2.25,.072)
  for(const dz of [-1,1]){
   const roof=new T.BoxGeometry(8.45,.085,1.36).rotateX(dz*.29).translate(0,2.4,s*21.1+dz*.63)
   rig.add(new T.Mesh(roof,steel))
  }
  block(0,.84,s*21.1,7.8,.8,.63,black)
 }
 finish()
 const ship=airship(rig,false),balloon=airship(rig,true)
 ship.rotation.y=-.17
 sculptures(rig,workshop)
 if(review){
  const tile=surface(1024,320);tile.fillStyle='#172636';tile.fillRect(0,0,1024,320)
  for(let i=0;i<1024;i+=16){tile.fillStyle='#0d141e';tile.fillRect(i,0,1,320)}
  for(let i=0;i<320;i+=16)tile.fillRect(0,i,1024,1)
  grain(tile,37,5);wall.face.map=wall.portraitFace.map=texture(tile,true)
  wall.panels.forEach((p,i)=>{wall.target[i]=liftMax-(i?0:.32);p.position.y=wall.target[i]})
  wall.emblems=emblem(rig)
 }
 return time=>{
  ship.position.set(-9+Math.sin(time*.085)*2,24.35+.36*Math.sin(time*.38),12.8)
  balloon.position.set(-28.4,20.25+.4*Math.cos(time*.35),-10.4)
 }
}

export function reviewSeats(scene,people){
 const fabric=seatFinish()
 const seat=seatGeometry()
 const dummy=new T.Object3D(),shade=new T.Color()
 for(const floor of [true,false]){
  dummy.scale.setScalar(floor?1:standScale)
  const rows=people.filter(p=>(p[4]<0)===floor)
  const seats=new T.InstancedMesh(seat,floor?seatFinish():fabric,rows.length)
  rows.forEach(([x,y,z,a],i)=>{
   dummy.position.set(x,y,z);dummy.rotation.y=a;dummy.updateMatrix();seats.setMatrixAt(i,dummy.matrix)
   seats.setColorAt(i,shade.set(floor?0x733c3a:0x455466).multiplyScalar(.76+(i%7)*.036))
  })
  scene.add(seats)
 }
 return {userData:{fabric}}
}

export function reviewPanel({scene,rig,key,rim,orbit,controls,renderer,wall}){
 document.body.className='review'
 scene.background=new T.Color(0x333840);scene.environmentIntensity=1.2
 scene.add(new T.HemisphereLight(0xfff9ed,0xc6c9dc,1.34))
 key.position.set(24,57,34);key.intensity=3.65;rim.intensity=2.32
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
 key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.048
 Object.assign(key.shadow.camera,{left:-48,right:48,top:40,bottom:-40,near:1,far:145});key.shadow.camera.updateProjectionMatrix()
 scene.traverse(m=>{if(m.isMesh&&m.material?.isMeshStandardMaterial)m.receiveShadow=true})
 rig.traverse(m=>{
  if(m.material?.blending===T.AdditiveBlending)m.visible=false
  if(m.isMesh&&!m.material?.transparent){m.castShadow=m.name!=='meadow';m.receiveShadow=true}
 })
 controls.enabled=true;controls.enablePan=true;controls.minDistance=7;controls.maxDistance=148;controls.minPolarAngle=.001;controls.maxPolarAngle=1.51
 const panel=document.createElement('div');panel.id='review';document.body.append(panel)
 const {x:px,z:pz,height:py}=cornerPlinth
 const details=[1,-1].flatMap(s=>[[px-11,py+8,s*(pz+5),py+5,px,s*pz],[13-px,py+9,s*(pz+8),py+6,-px,s*pz]])
 let detail=0
 const views=[['全景',55,42,82,5],['侧台',-48,28,65,6],['正面',-25,17,61,10],['俯视',0,144,.1,0],['灯架',24,26,31,15],['音响',25,12.2,19,13.8,19.5,10],['高台',17,3.4,25,1.15,12,18],['雕塑'],['草坪',9,2.7,18,1,2,14.35]]
 for(const [name,x,y,z,h,tx=0,tz=0] of views){
  const button=document.createElement('button');button.textContent=name;panel.append(button)
  if(name==='雕塑')button.title='依次查看四角的狮与鹰'
  button.onclick=()=>{
   for(const btn of panel.children)btn.classList.toggle('active',btn===button)
   const reveal=name==='侧台',lower=wall.panels[0]
   lower.children[0].scale.x=reveal?.56:1;lower.children[0].position.x=reveal?stage.screenWidth*.22:0
   lower.children[3].visible=!reveal
   wall.emblems[0].position.x=reveal?7.6:0
   wall.emblems[0].scale.x=reveal?.84:.94
   renderer.shadowMap.needsUpdate=true
   const [cx,cy,cz,height,ax,az]=name==='雕塑'?details[detail++%details.length]:[x,y,z,h,tx,tz]
   controls.target.set(ax,height,az);orbit.position.set(cx,cy,cz);controls.update()
  }
 }
 const link=document.createElement('a');link.href='./';link.textContent='演出预览';panel.append(link)
 panel.firstChild.click()
}
