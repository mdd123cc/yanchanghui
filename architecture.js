import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {stage,stageOutline,alongOutline} from './stage-layout.js'
import {canopyFabric,deckFinish,grain,noise,speakerFinish,surface,texture} from './finishes.js'
import {treadFinish} from './seating.js'

// Batch structural members by finish so the trusses cost only a few draws.
export function frame(parent){
 const batches=new Map(),up=new T.Vector3(0,1,0)
 function bar(a,b,r,c){
  const v=b.clone().sub(a),length=v.length()
  if(length<1e-5)return
  const g=new T.CylinderGeometry(r,r,length,8,1,true)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,v.normalize()))
  const mid=a.clone().lerp(b,.5);g.translate(mid.x,mid.y,mid.z)
  if(!batches.has(c))batches.set(c,[])
  batches.get(c).push(g)
 }
 function finish(){for(const [c,parts] of batches){
  const metal=new T.MeshStandardMaterial({color:c,metalness:.73,roughness:.36,envMapIntensity:1.16})
  metal.userData.finish='steel'
  parent.add(new T.Mesh(mergeGeometries(parts),metal))
  parts.forEach(g=>g.dispose())
 }}
 return {bar,finish}
}
const V=T.Vector3,tau=2*Math.PI
const straight=14.7,inner=23.45,lane=.48,count=6,outer=inner+lane*count
export function runningTrack(scene){
 const c=surface(2048,1344),scale=24
 c.translate(1024,672);c.scale(scale,scale)
 function oval(r){
  c.beginPath();c.moveTo(-straight,-r);c.lineTo(straight,-r)
  c.arc(straight,0,r,-Math.PI/2,Math.PI/2);c.lineTo(-straight,r)
  c.arc(-straight,0,r,Math.PI/2,Math.PI*1.5);c.closePath()
 }
 oval(outer+.15);c.fillStyle='#81776c';c.fill()
 for(let i=count;i>0;i--){
  oval(inner+i*lane);c.fillStyle=i%2?'#924838':'#9e5040';c.fill()
 }
 c.globalCompositeOperation='destination-out';oval(inner-.12);c.fill();c.globalCompositeOperation='source-over'
 c.strokeStyle='#eee1cb';c.lineWidth=.061
 for(let i=0;i<=count;i++){oval(inner+i*lane);c.stroke()}
 for(const side of [-1,1]){
  c.beginPath();c.moveTo(-10,side*inner);c.lineTo(-10,side*outer);c.stroke()
  c.font='bold .31px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#f4e5cd'
  for(let i=0;i<count;i++){
   const z=side*(inner+lane*(i+.5)),x=8+i*.56
   c.fillText(i+1,-10.38,z);c.fillRect(x,z-lane*.43,.07,lane*.86)
   c.fillRect(x-.55,z-.035,.20,.07)
  }
 }
 grain(c,97,12)
 const rubber=surface(256,256);rubber.fillStyle='#d9d9d9';rubber.fillRect(0,0,256,256);grain(rubber,20,62)
 const fleck=texture(rubber,false,true);fleck.wrapT=T.RepeatWrapping;fleck.repeat.set(34,22)
 const material=new T.MeshStandardMaterial({map:texture(c,true),bumpMap:fleck,bumpScale:.012,roughnessMap:fleck,roughness:1,alphaTest:.45,emissive:0x3c1d16,emissiveIntensity:.28})
 const track=new T.Mesh(new T.PlaneGeometry(2048/scale,1344/scale),material)
 track.rotation.x=-Math.PI/2;track.position.y=.023;scene.add(track)
 return material
}

// Local +Z points up the rake. Keep each tread exactly under its seat row.
export function modularSeating(scene,sections){
 const deck=treadFinish()
 const steel=new T.MeshStandardMaterial({color:0x626977,metalness:.72,roughness:.41})
 const trim=new T.MeshStandardMaterial({color:0x969896,metalness:.64,roughness:.39})
 const rubber=new T.MeshStandardMaterial({color:0x17191e,roughness:.94})
 steel.userData.finish=trim.userData.finish='support'
 const panels=new Map([[deck,[]],[steel,[]],[trim,[]],[rubber,[]]])
 const local=new T.Object3D(),base=new T.Matrix4(),up=new V(0,1,0)
 function part(mat,x,y,z,w,h,d,axis){
  local.position.set(x,y,z);local.scale.set(w,h,d);local.quaternion.identity()
  if(axis)local.quaternion.setFromUnitVectors(up,axis.normalize())
  local.updateMatrix();panels.get(mat).push(new T.Matrix4().multiplyMatrices(base,local.matrix))
 }
 function brace(a,b,r=.033,mat=steel){
  const mid=a.clone().lerp(b,.5),axis=b.clone().sub(a)
  part(mat,mid.x,mid.y,mid.z,r,axis.length(),r,axis)
 }
 for(const {x,z,eastWest,rows,w,d} of sections){
  const width=eastWest?d:w,span=width/3,back=rows*.345-.06,top=.34+.21*(rows-1)
  base.makeRotationY(eastWest?Math.sign(x)*Math.PI/2:z<0?Math.PI:0).setPosition(x,0,z)
  for(let i=0;i<rows;i++){
   const center=(i-(rows-1)/2)*.69,h=.34+.21*i
   for(let k=-1;k<=1;k++)part(deck,span*k,h-.044,center,span-.008,.088,.684)
   part(trim,0,h-.035,center-.343,width,.047,.018)
   part(rubber,0,h-.145,center-.315,width-.02,.14,.033)
   part(steel,0,h-.125,center+.17,width,.08,.064)
   for(let k=0;k<=3;k++){
    const u=(k/3-.5)*(width-.18)
    part(steel,u,h/2,center+.17,.062,h-.09,.062)
    part(trim,u,.105,center+.17,.086,.056,.086)
    part(trim,u,h-.144,center+.17,.092,.051,.095)
    part(rubber,u,.056,center+.17,.19,.066,.18)
    part(steel,u,h-.115,center,.061,.058,.67)
    if(i===rows-1){
     part(trim,u,h+.29,back,.038,.72,.038)
     if(k<3){
      const right=u+(width-.18)/3
      for(const sign of [0,1])brace(new V(u,.12+sign*(h-.29),center+.18),new V(right,h-.17-sign*(h-.29),center+.18))
     }
    }
    if((k===0||k===3)&&i%2===1){
     brace(new V(u,.1,center-.52),new V(u,h-.14,center+.17))
     brace(new V(u,h-.35,center-.52),new V(u,.1,center+.17))
    }
   }
  }
  for(const y of [.31,.64])part(trim,0,top+y,back,width-.14,.035,.035)
  part(rubber,0,top-.22,back,width-.12,.29,.038)
  for(const side of [-1,1]){
   const u=side*(width/2-.043)
   for(let i=1;i<rows;i+=2){
    const z=(i-(rows-1)/2)*.69+.18,h=.34+.21*i
    part(steel,u,h+.238,z,.034,.57,.034)
    if(i>1)brace(new V(u,h+.1,z-1.38),new V(u,h+.52,z),.04,trim)
   }
  }
 }
 for(const [mat,parts] of panels){
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),mat,parts.length)
  parts.forEach((m,i)=>mesh.setMatrixAt(i,m));scene.add(mesh)
 }
 return deck
}

export function stadium(scene){
 const {bar,finish}=frame(scene),steps=192
 function point(i,r,h){const a=tau*i/steps;return new V((r+22)*Math.cos(a),h,r*Math.sin(a))}
 // Sweep a curved cross-section around the bowl. The third coordinate
 // controls the saddle height independently of the lower facade.
 const at=(i,[r,y,lift=0])=>point(i,r,y+lift*Math.sin(tau*i/steps)**2)
 function skin(profile,material){
  const vertices=[],uv=[],indices=[],n=profile.length
  for(let i=0;i<=steps;i++)for(let j=0;j<n;j++){
   vertices.push(...at(i,profile[j]).toArray());uv.push(i/steps,1-j/(n-1))
   const k=i*n+j
   if(i&&j)indices.push(k-n-1,k-n,k,k-n-1,k,k-1)
  }
  const g=new T.BufferGeometry();g.setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals()
  const normal=g.attributes.normal,blend=new V(),other=new V()
  for(let j=0;j<n;j++){
   const last=steps*n+j
   blend.fromBufferAttribute(normal,j).add(other.fromBufferAttribute(normal,last)).normalize()
   normal.setXYZ(j,...blend);normal.setXYZ(last,...blend)
  }
  material.side=T.DoubleSide;scene.add(new T.Mesh(g,material))
 }
 const c=surface(4096,512),rough=surface(4096,512),rng=noise(95)
 rough.fillStyle='#858585';rough.fillRect(0,0,4096,512)
 rough.fillStyle='#bdbdbd';rough.fillRect(0,10,4096,128)
 function stripe(y,h,color){c.fillStyle=color;c.fillRect(0,y,4096,h)}
 stripe(0,512,'#a9b5c8');stripe(10,128,'#a45a3c');stripe(211,35,'#8e4933')
 for(let j=0;j<=5;j++)stripe(9+25.6*j,4,'#fff0da')
 for(let i=0;i<64;i++){
  c.fillStyle='#87472f';c.fillRect(i*64,154+12*(i%3),29,6)
  if(i%4===0)c.fillRect(i*64+25,193,24,5)
 }
 stripe(280,4,'#202033');stripe(463,49,'#60657a')
 // Staggered cladding joints break up the highlight without changing the facade profile.
 for(let y=138;y<512;y+=17){
  stripe(y,1,'#171e2a60');stripe(y+1,1,'#f1f5ff36')
  for(let x=-32;x<4096;x+=32){
   const u=x+((y-138)%34?16:0),v=Math.floor(rng()*9)
   c.fillStyle=rng()>.5?`rgba(255,255,255,${v/255})`:`rgba(12,20,30,${v/255})`;c.fillRect(u+1,y+2,31,15)
   c.fillStyle='#171e2a59';c.fillRect(u,y+1,1,16)
   c.fillStyle='#e0f0ff2c';c.fillRect(u+1,y+2,1,15)
   rough.fillStyle=`rgb(${127+v*3},${127+v*3},${127+v*3})`;rough.fillRect(u+1,y+2,31,15)
  }
 }
 grain(c,3,8);grain(rough,7,11)
 const map=texture(c,true,true),roughnessMap=texture(rough,false,true)
 const lip=[31,15.7,6.1],edge=[31,14.65,6.1]
 const curve=new T.CatmullRomCurve3([lip,[35,15.5,5.4],[39,15.1,4.4],[43,14.6,3],[47,13.9,1.8],[50,12.6,1],[51.6,10.4,.6],[51.8,8,.4],[51,6,.2],[49,4.5,0],[46,4,0]].map(p=>new V(...p)))
 skin(curve.getSpacedPoints(64).map(p=>p.toArray()),new T.MeshStandardMaterial({map,roughnessMap,metalness:.38,roughness:1}))
 skin([edge,lip],new T.MeshStandardMaterial({color:0x434853,metalness:.62,roughness:.39}))
 const lipLight=new T.MeshBasicMaterial({color:0xffdcab,toneMapped:false})
 skin([[30.98,14.81,6.1],[30.98,14.89,6.1]],lipLight)
 const liner=surface(512,256)
 liner.fillStyle='#434451';liner.fillRect(0,0,512,256)
 for(let x=0;x<512;x+=32){
  liner.fillStyle='#232532';liner.fillRect(x,0,3,256)
  liner.fillStyle='#686a76';liner.fillRect(x+3,0,2,256)
 }
 for(let y=0;y<256;y+=32){liner.fillStyle='#222330';liner.fillRect(0,y,512,2)}
 grain(liner,73,12)
 const panels=texture(liner,true,true);panels.repeat.set(24,2)
 const soffit=new T.MeshStandardMaterial({map:panels,bumpMap:panels,bumpScale:.028,metalness:.38,roughness:.52,emissive:0x14151c})
 soffit.userData.finish='liner'
 skin([edge,[44,12.7,2],[44,0]],soffit)
 skin([[44.1,0],[44.1,4],[46,4]],new T.MeshStandardMaterial({color:0x242338}))
 const deck=document.createElement('canvas');deck.width=2048;deck.height=128
 const paving=deck.getContext('2d'),shade=paving.createLinearGradient(0,0,0,128)
 for(const [stop,color] of [[0,'#0a0912'],[.44,'#151420'],[.73,'#585568'],[1,'#777488']])shade.addColorStop(stop,color)
 paving.fillStyle=shade;paving.fillRect(0,0,2048,128)
 for(let x=0;x<2048;x+=16){
  paving.fillStyle='#14152470';paving.fillRect(x,0,1,128)
  if(x%128===0){
   paving.fillRect(x,42,48,86);paving.fillStyle='#d4b699'
   for(const dx of [1,46])paving.fillRect(x+dx,48,1,80)
  }
 }
 const pavingMap=new T.CanvasTexture(deck);pavingMap.colorSpace=T.SRGBColorSpace;pavingMap.anisotropy=4
 grain(paving,18,9);pavingMap.needsUpdate=true
 skin([[43,-.04],[55,-.04]],new T.MeshStandardMaterial({map:pavingMap,roughness:.78,metalness:.12}))
 skin([[55,-.04],[55,-.64],[56,-.64],[56,-1.1],[54,-1.7],[0,-1.7]],new T.MeshStandardMaterial({color:0x363448}))
 const joints=[]
 for(let i=0;i<steps;i++){
  bar(point(i,54,0),point(i+1,54,0),.09,0xffc397)
  bar(point(i,55,-.56),point(i+1,55,-.56),.11,0x999ba8)
  bar(point(i,46,0),point(i,46,4),.16,0x939699)
  if(i%3)continue
  const lower=at(i,[31.4,14.03,6.1]),rear=at(i,[43.6,12.25,1.9])
  // Recessed radial Warren trusses, tied by three circumferential chords.
  const node=(j,upper=false)=>lower.clone().lerp(rear,j/8).add(new V(0,upper?0:-.53,0))
  for(let j=0;j<8;j++){
   bar(node(j),node(j+1),.067,0x515965)
   bar(node(j,j%2===0),node(j+1,j%2!==0),.043,0x969aaa)
   if(j%2===0){bar(node(j),node(j,true),.046,0x777c8c);joints.push(node(j))}
  }
  for(const j of [0,4,8]){
   const next=at(i+3,[31.4,14.03,6.1]).lerp(at(i+3,[43.6,12.25,1.9]),j/8)
   next.y-=.53;bar(node(j),next,.062,0x515965)
   if(j<8)bar(node(j+2),next,.031,0x777c8c)
  }
  bar(node(8),point(i,43.6,1.2),.17,0x515965)
  bar(node(6),point(i,43.6,10.9),.085,0x777c8c)
  bar(lower,rear,.104,0x777c8c)
  bar(lower,at(i+3,[31.4,14.03,6.1]),.09,0x777c8c)
  bar(lower,at(i+1.5,edge),.065,0x969aaa)
  bar(at(i+1.5,edge),at(i+3,[31.4,14.03,6.1]),.065,0x969aaa)
  for(const s of [-1,1]){
   bar(point(i,47,0),point(i+s,48,4.4),.13,0xc4c2cc)
   bar(at(i,[43,11.6,1.6]),at(i+s,edge),.095,0x9295a9)
  }
  bar(at(i,edge),at(i+3,edge),.14,0xcab9a7)
 }
 const hubs=new T.InstancedMesh(new T.SphereGeometry(.12,8,6),new T.MeshStandardMaterial({color:0x9b9da0,metalness:.7,roughness:.34}),joints.length)
 joints.forEach((p,i)=>hubs.setMatrixAt(i,new T.Matrix4().setPosition(p)));scene.add(hubs)
 finish()
 const wash=new T.Color()
 return (spill,room=1)=>{
  lipLight.color.setHex(0xffdcab).multiplyScalar(.012+.988*room*room)
  soffit.emissiveIntensity=.12+.88*room
  soffit.emissive.set(0x14151c)
  if(spill)soffit.emissive.add(wash.setRGB(spill.x,spill.y,spill.z,T.SRGBColorSpace).multiplyScalar(.23))
 }
}
export function stageRoof(rig,box){
 const roof=new T.Group();roof.position.y=stage.height-19.58;rig.add(roof)
 rig=roof
 const {bar,finish}=frame(rig)
 // Rounded double perimeter, with triangulated webs and an open service grid.
 const steel=0x59616a,edge=0x90959b,dark=0x333a42
 const outer=stageOutline(-2.35),inner=stageOutline(-.15),n=120
 const ring=(path,i,y)=>{const [x,z]=alongOutline(path,(i%n)/n);return new V(x,y,z)}
 for(let i=0;i<n;i++){
  for(const path of [inner,outer]){
   for(const y of [17.04,17.38,19.19,19.48])bar(ring(path,i,y),ring(path,i+1,y),y===19.48?.088:.059,steel)
   bar(ring(path,i,17.04),ring(path,i,19.48),.061,edge)
   bar(ring(path,i,17.38),ring(path,i+1,19.19),.048,steel)
   bar(ring(path,i,19.19),ring(path,i+1,17.38),.044,dark)
  }
  for(const y of [17.1,19.42]){
   bar(ring(inner,i,y),ring(outer,i,y),.055,steel)
   bar(ring(inner,i,y),ring(outer,i+1,y),.04,edge)
  }
 }
 function girder(x,z,u,v){
  const steps=Math.ceil(Math.hypot(u-x,v-z)/1.38)
  const at=(i,y)=>new V(x+(u-x)*i/steps,y,z+(v-z)*i/steps)
  for(const y of [17.7,18.9])bar(at(0,y),at(steps,y),.085,steel)
  for(let i=0;i<steps;i++){
   bar(at(i,17.7),at(i,18.9),.039,edge)
   bar(at(i,i%2?17.7:18.9),at(i+1,i%2?18.9:17.7),.054,steel)
  }
 }
 for(const x of [-19,-16,-10,-5,5,10,16,19])girder(x,-13.35,x,13.35)
 for(const z of [-10,-7,7,10])girder(-23.3,z,23.3,z)
 for(let i=-18;i<=18;i+=2)bar(new V(i,18.92,-13.35),new V(i,18.92,13.35),.023,edge)
 const disc=new T.Mesh(new T.CylinderGeometry(5.8,5.86,.24,64),new T.MeshStandardMaterial({color:0x8a9097,metalness:.48,roughness:.41}))
 disc.position.y=19.03;rig.add(disc)
 for(let i=0;i<24;i++){
  const a=i*tau/24
  bar(new V(0,19.17,0),new V(5.78*Math.cos(a),19.17,5.78*Math.sin(a)),.025,steel)
 }
 const blackened=new T.MeshStandardMaterial({color:0x26262a,metalness:.37,roughness:.61})
 const anodized=new T.MeshStandardMaterial({color:0x45454b,metalness:.66,roughness:.44})
 const grille=speakerFinish()
 const hub=new T.Mesh(new T.CylinderGeometry(.58,.66,.18,24),anodized);hub.position.y=19.23;rig.add(hub)
 const cloth=canopyFabric()
 const membrane=new T.PlaneGeometry(40.8,23.3,192,96),p=membrane.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)/20.4,y=p.getY(i)/11.65
  const tension=(1-x*x)*(1-y*y)
  const pleat=Math.cos(12*Math.PI*x),edge=Math.abs(y)**6
  p.setZ(i,.87*tension+.038*(1-x*x)*(pleat-1)+edge*.038*Math.cos(20*Math.PI*x))
 }
 membrane.computeVertexNormals()
 const canopy=new T.Mesh(membrane,new T.MeshStandardMaterial({map:cloth,color:0xdedcdd,roughness:.78,side:T.DoubleSide}))
 canopy.name='tourCanopy';canopy.rotation.x=-Math.PI/2;canopy.position.y=19.3;rig.add(canopy)
 for(const side of [-1,1]){
  bar(new V(-20.4,19.3,side*11.65),new V(20.4,19.3,side*11.65),.089,edge)
  bar(new V(side*20.4,19.3,-11.65),new V(side*20.4,19.3,11.65),.089,edge)
  for(let i=-20;i<=20;i+=2)bar(new V(i,19.3,side*11.65),new V(i,19.42,side*13.38),.035,steel)
  for(let i=-10;i<=10;i+=2)bar(new V(side*20.4,19.3,i),new V(side*23.38,19.42,i),.035,steel)
 }
 const speakers=new Map()
 function speaker(...args){
  const m=box(...args)
  if(!speakers.has(m.material))speakers.set(m.material,[])
  speakers.get(m.material).push(m)
 }
 for(const sign of [-1,1]){
  for(const z of [-7,7]){
   const x=sign*15.65
   for(const side of [-1,1])for(const other of [-1,1]){
    const a=new V(x+side*.38,3.77,z+other*.38),b=new V(x-side*.38,3.77,z+other*.38)
    bar(a.clone().setY(18.9),a,.069,steel)
    for(let j=0;j<15;j++){
     const start=a.clone().setY(j+3.77)
     bar(start,b.clone().setY(j+4.77),.035,edge)
     bar(start,new V(a.x,j+4.77,z-other*.38),.035,edge)
    }
   }
   // Mirror the suspension points in roof space before aiming the cabinets.
   const sz=Math.sign(z),sx=stage.screenWidth/2,szEdge=stage.screenDepth/2
   for(const [px,pz,yaw,drop,count,w,h,d,curve] of [
    [sx+.86,11,.16,.24,8,.98,.44,.81,.59],
    [sx+2.58,9.8,.78,.53,6,.81,.42,.71,.42],
    [sx+3.5,szEdge-.83,1.45,.32,7,.88,.42,.73,.47]
   ]){
    const spine=new T.Group();spine.position.set(sign*px,16.85-drop,sz*pz)
    spine.rotation.y=Math.atan2(sign*Math.sin(yaw),sz*Math.cos(yaw));rig.add(spine);spine.updateMatrix()
    spine.name='corner-array'
    const railZ=pz>10.5?11:pz>9?10:7
    for(const s of [-1,1]){
     const foot=new V(s*w*.36,0,0).applyMatrix4(spine.matrix)
     const anchor=new V(foot.x,17.7,sz*railZ)
     bar(anchor,foot,.026,0x66646a)
     bar(anchor,anchor.clone().setY(17.5),.069,0x45454b)
    }
    speaker(0,0,0,w,.12,d,anodized,spine)
    for(let j=0;j<count;j++){
     const t=j/(count-1),bend=curve*t**3
     const cabinet=new T.Group();cabinet.position.set(0,-.06-(j+.5)*h,-bend);cabinet.rotation.x=.52*t*t;spine.add(cabinet)
     speaker(0,0,0,w,h*.91,d,blackened,cabinet)
     speaker(0,0,d/2+.016,w*.89,h*.74,.032,grille,cabinet)
     speaker(0,-h*.26,d/2+.038,w*.83,.023,.017,anodized,cabinet)
     for(const side of [-1,1])speaker(side*w*.5,0,d*.19,.034,h*.94,.085,anodized,cabinet)
    }
   }
  }
 }
 rig.updateWorldMatrix(true,true)
 const inverse=rig.matrixWorld.clone().invert(),local=new T.Matrix4()
 for(const [material,parts] of speakers){
  const batch=new T.InstancedMesh(parts[0].geometry,material,parts.length)
  parts.forEach((part,i)=>{batch.setMatrixAt(i,local.multiplyMatrices(inverse,part.matrixWorld));part.removeFromParent()})
  rig.add(batch)
 }
 // Bridge the outer ring to the inner speaker suspension rails.
 for(const z of [-11,11])girder(-21,z,21,z)
 finish()
 return roof
}

export function stageDeck(rig,box){
 const outline=stageOutline()
 const shape=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)))
 const g=new T.ExtrudeGeometry(shape,{depth:stage.deck-.15,bevelEnabled:false})
 g.rotateX(-Math.PI/2);g.translate(0,.15,0)
 const uv=g.attributes.uv,pos=g.attributes.position
 for(let i=0;i<uv.count;i++)uv.setXY(i,pos.getX(i)/stage.width+.5,.5-pos.getZ(i)/stage.depth)
 const material=deckFinish(),skirt=new T.MeshStandardMaterial({color:0x24252b,roughness:.42,metalness:.54})
 const tread=new T.MeshStandardMaterial({color:0x45454b,roughness:.69,metalness:.32})
 rig.add(new T.Mesh(g,[material,skirt]))
 for(const s of [-1,1]){
  for(let i=0;i<8;i++)box(s*(25.26-i*.28),.135*(i+1),0,.28,.27*(i+1),2.8,tread,rig)
  for(let i=0;i<19;i++)box(s*(i+.5)*1.02,stage.deck+.012,11.85,.68,.023,.048,0xc9ae87,rig)
 }
 const turntable=new T.Group();rig.add(turntable)
 const disc=new T.Mesh(new T.CylinderGeometry(3.1,3.1,.15,48),new T.MeshStandardMaterial({color:0x333138,metalness:.55,roughness:.49}))
 disc.position.y=stage.deck+.08;turntable.add(disc)
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4
  box(2.68*Math.cos(a),stage.deck+.16,2.68*Math.sin(a),.25,.025,.075,0xaf8156,turntable).rotation.y=-a
 }
 const lifts=[-6,6].map(x=>box(x,stage.deck+.055,0,3.65,.11,2.8,tread,rig))
 const subs=new T.InstancedMesh(new T.BoxGeometry(.78,.47,.59),new T.MeshStandardMaterial({color:0x202025,roughness:.85}),76)
 const fronts=new T.InstancedMesh(new T.BoxGeometry(.7,.38,.024),speakerFinish(),76)
 const dummy=new T.Object3D()
 let sub=0
 function bass(x,z,nx,nz){
  dummy.position.set(x+nx*.39,.286,z+nz*.39);dummy.rotation.y=Math.atan2(nx,nz);dummy.updateMatrix();subs.setMatrixAt(sub,dummy.matrix)
  dummy.translateZ(.304);dummy.updateMatrix();fronts.setMatrixAt(sub++,dummy.matrix)
 }
 // Keep the central side stairs and all four front stair runs clear.
 for(const s of [-1,1])for(const a of [-1,1]){
  for(const center of [3,9,14])for(const dx of [-1.26,-.42,.42,1.26])bass(a*(center+dx),s*stage.depth/2,0,s)
  for(let i=0;i<7;i++)bass(s*stage.width/2,a*(2.2+i*1.13),s,0)
 }
 rig.add(subs,fronts)
 const jibs=[-1,1].map(s=>{
  const jib=new T.Group();jib.position.set(s*24.8,.79,s*8.7);rig.add(jib)
  box(0,-.52,0,1.25,.54,1.25,0x212127,jib)
  box(0,1.15,1.95,.09,.12,5.5,0x55535a,jib).rotation.x=.38
  box(0,2.05,4.52,.29,.23,.44,0x24242a,jib)
  return jib
 })
 meadow(rig,outline)
 return {material,update(time,level){
  turntable.rotation.y=time*.21*level
  lifts.forEach((lift,i)=>{lift.position.y=stage.deck+.055+level*(.16+.16*Math.cos(time*.45+i*Math.PI))})
  jibs.forEach((jib,i)=>{jib.rotation.y=(i+.5)*Math.PI+.38*Math.sin(time*.25+i)})
 }}
}

function meadow(rig,outline){
 const random=noise(862),roots=[],soil=[],indices=[]
 const count=880
 for(let i=0;i<count;i++){
  const [x,z,nx,nz]=alongOutline(outline,(i+.5)/count)
  if(Math.abs(x)>23&&Math.abs(z)<1.55)continue
  if(Math.abs(z)>13&&[6,17].some(d=>Math.abs(Math.abs(x)-d)<.78))continue
  const k=soil.length/3
  for(const t of [-.093,.093])for(const d of [.58,1.54])soil.push(x+d*nx+t*nz,.172,z+d*nz-t*nx)
  indices.push(k,k+1,k+2,k+2,k+1,k+3)
  for(let j=0;j<9;j++){
   const d=.61+.89*random(),t=(random()-.5)*.16
   roots.push([x+d*nx+t*nz,z+d*nz-t*nx,.68+.35*Math.sin(x*2+z)*Math.cos(z*3)+.28*random()])
  }
 }
 const turf=new T.BufferGeometry();turf.setAttribute('position',new T.Float32BufferAttribute(soil,3));turf.setIndex(indices);turf.computeVertexNormals()
 rig.add(new T.Mesh(turf,new T.MeshStandardMaterial({color:0x2e4325,side:T.DoubleSide,roughness:1})))
 const verts=[],colors=[],faces=[]
 for(let i=0;i<6;i++){
  const a=i*2.4,bend=.09+.22*random(),h=.26+.29*random(),k=verts.length/3
  for(let j=0;j<=3;j++)for(const s of [-1,1]){
   const t=j/3,w=s*(1-t)*.027,r=.025+bend*t*t
   verts.push(r*Math.cos(a)+w*Math.sin(a),t*h,r*Math.sin(a)-w*Math.cos(a))
   colors.push(.14+.85*t,.21+.79*t,.09+.58*t)
  }
  for(let j=k;j<k+6;j+=2)faces.push(j,j+1,j+2,j+2,j+1,j+3)
 }
 const tuft=new T.BufferGeometry();tuft.setIndex(faces);tuft.setAttribute('position',new T.Float32BufferAttribute(verts,3));tuft.setAttribute('color',new T.Float32BufferAttribute(colors,3));tuft.computeVertexNormals()
 const grass=new T.InstancedMesh(tuft,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.93}),roots.length)
 const dummy=new T.Object3D(),color=new T.Color()
 roots.forEach(([x,z,h],i)=>{
  dummy.position.set(x,.165,z);dummy.rotation.y=random()*tau;dummy.scale.set(.64,h,.64);dummy.updateMatrix();grass.setMatrixAt(i,dummy.matrix)
  grass.setColorAt(i,color.setHSL(.205+.065*random(),.44+.25*random(),.19+.21*random()))
 })
 grass.name='meadow';rig.add(grass)
}
