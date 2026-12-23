import * as T from 'three'
import {underPlinth,stageOutline} from './stage-layout.js'

// Radial bands on the ticket plan, not surveyed building floors or row counts.
const bands=[
 {r:27.35,h:.49,rows:13,pitch:.29,rise:.14},
 {r:31.55,h:3.2,rows:9,pitch:.26,rise:.135},
 {r:34.35,h:5.34,rows:9,pitch:.27,rise:.145},
 {r:37.25,h:7.62,rows:19,pitch:.30,rise:.17}
]
const seatWidth=.237,deg=Math.PI/180
export const standScale=.48
const range=(a,b)=>Array.from({length:Math.abs(b-a)+1},(_,i)=>String(a+i*Math.sign(b-a)).padStart(2,'0'))
const layout={
 A:[['06','05','04','2-3',null,'2-1','03','02','01'],['07','08','09',null,null,null,'10','11','12'],range(21,13),range(22,31)],
 B:[range(1,9),range(19,10),range(20,30),range(38,31)],
 C:[range(1,9),range(19,10),range(20,28),range(38,29)],
 E:[range(9,1),range(10,19),range(30,20),range(31,38)]
}
export const sectors=[]
for(const [zone,levels] of Object.entries(layout))levels.forEach((codes,level)=>{
 const side=zone==='B'||zone==='E',extent=side?49:41
 const step=2*extent/codes.length
 const center={A:-90,B:180,C:90,E:0}[zone],dir=zone==='B'||zone==='C'?-1:1
 codes.forEach((code,i)=>{
  let start=-extent+i*step,end=start+step
  if(side&&level===3){
   const edges=[-49,-42,-31,-21,-6,6,21,31,42,49],k=i+(i>=4?1:0)
   start=edges[k];end=edges[k+1]
  }
  const a=(center+dir*start)*deg,b=(center+dir*end)*deg
  sectors.push({zone,level,name:code&&zone+code,a,b,...bands[level]})
 })
})
// The four grey wedges cut through individual blocks, not just their boundaries.
export function obstructed(a){
 const angle=Math.atan2(Math.abs(Math.sin(a)),Math.abs(Math.cos(a)))/deg
 return angle>=20.5&&angle<=42
}
// Blend the track's straights into the ellipse at the outer fascia.
function point(a,r,h){
 const x=Math.cos(a)*1.53*r,z=Math.sin(a)*r
 const dx=Math.cos(a)*1.53*27-T.MathUtils.clamp(Math.cos(a)*1.53*27,-14.7,14.7),dz=Math.sin(a)*27
 const k=Math.max(0,26.98/Math.hypot(dx,dz)-1)*Math.max(0,(43-r)/16)
 return new T.Vector3(x+dx*k,h,z+dz*k)
}
export function seatMap(){
 const meta={},people=[],vacant=[]
 for(const s of sectors){
  if(!s.name)continue
  const seats=[]
  for(let i=0;i<s.rows;i++){
   const at=t=>point(T.MathUtils.lerp(s.a,s.b,t),s.r+i*s.pitch,s.h+i*s.rise+.012)
   const length=at(0).distanceTo(at(1)),cols=Math.floor((length-.64)/seatWidth),row=[]
   for(let j=0;j<cols;j++){
    const t=.5+(j-(cols-1)/2)*seatWidth/length,a=T.MathUtils.lerp(s.a,s.b,t)
    const {x,y,z}=at(t)
    if(underPlinth(x,z))continue
    const seat=[x,y,z,Math.atan2(-x,-z),s.level]
    if(obstructed(a)||obstructed(Math.atan2(z,x/1.53))){vacant.push(seat);continue}
    row.push(seat)
   }
   // A lone seat at the edge of a masked row stays folded with its neighbours.
   if(row.length<2){vacant.push(...row);continue}
   people.push(...row)
   seats.push(row.map(([x,y,z])=>[x,y+.61,z]))
  }
  meta[s.name]={...s,seats}
 }
 return {meta,people,vacant}
}

// One transparent atlas for the overhead picker; hit testing uses the same paths.
export function seatingPlan(meta){
 const canvas=document.createElement('canvas');canvas.width=3072;canvas.height=2048
 const ctx=canvas.getContext('2d'),paths=[],scale=canvas.width/138
 ctx.translate(canvas.width/2,canvas.height/2);ctx.scale(scale,scale)
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round'
 const stage=new Path2D()
 for(const [x,z] of stageOutline())stage.lineTo(x,z)
 stage.closePath();ctx.fillStyle='#383641';ctx.fill(stage);ctx.lineWidth=.14;ctx.strokeStyle='#a4a0ad';ctx.stroke(stage)
 ctx.font='bold 3px sans-serif';ctx.fillStyle='white';ctx.fillText('舞 台',0,0)
 for(const s of sectors){
  const {name,a,b,r,rows,level,pitch}=s,open=meta[name]?.seats.length
  const path=new Path2D(),inner=r-.46,outer=r+pitch*(rows-.46)
  for(const radius of [inner,outer])for(let j=0;j<=8;j++){
   const v=point(T.MathUtils.lerp(a,b,radius===inner?j/8:1-j/8),radius,0)
   path.lineTo(v.x,v.z)
  }
  path.closePath()
  ctx.fillStyle=!open?'#44464bd9':level===3?'#387c9bb8':s.zone==='B'||s.zone==='E'?'#507b55bd':'#70578fbd'
  ctx.fill(path)
  if(open&&(s.zone==='B'||s.zone==='E')){
   ctx.save();ctx.clip(path);ctx.fillStyle='#44464b'
   for(let i=0;i<32;i++){
    const t=T.MathUtils.lerp(a,b,(i+.5)/32)
    if(!obstructed(t))continue
    ctx.beginPath();ctx.moveTo(0,0)
    for(const v of [t-(b-a)/64,t+(b-a)/64])ctx.lineTo(80*Math.cos(v),53*Math.sin(v))
    ctx.fill()
   }
   ctx.restore()
  }
  ctx.lineWidth=.115;ctx.strokeStyle='#15151e';ctx.stroke(path)
  if(!name&&level===1)continue
  if(open)paths.push([path,name])
  const angle=(a+b)/2,p=point(angle,(inner+outer)/2,0)
  ctx.save();ctx.translate(p.x,p.z)
  const rot=Math.atan2(Math.cos(angle),-1.53*Math.sin(angle))
  ctx.rotate(Math.cos(rot)<0?rot+Math.PI:rot)
  ctx.font=`bold ${level===3?1.85:1.46}px Arial,sans-serif`;ctx.fillStyle=open?'#fff':'#b9bbc0'
  ctx.fillText(name||'控台',0,0,4.8);ctx.restore()
 }
 ctx.resetTransform()
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 const plan=new T.Mesh(new T.PlaneGeometry(138,92),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}))
 plan.rotation.x=-Math.PI/2;plan.position.y=11.85;plan.renderOrder=9
 plan.userData.pick=uv=>{
  const x=(uv.x-.5)*138,z=(.5-uv.y)*92
  if(obstructed(Math.atan2(z,x/1.53)))return
  return paths.find(([path])=>ctx.isPointInPath(path,x,z))?.[1]
 }
 return plan
}

export function buildBowl(scene,materials,red,dim){
 const concrete=materials.get(0x211f36),wall=materials.get(0x060609)
 const batches=new Map(),rails=[],lights=[],booth=[]
 function quad(mat,a,b,c,d){
  if(!batches.has(mat))batches.set(mat,[])
  const pos=batches.get(mat)
  for(const v of [a,b,c,a,c,d])pos.push(v.x,v.y,v.z)
 }
 function beam(list,p,q,w,h=w){
  const part=new T.Object3D()
  part.position.lerpVectors(p,q,.5);part.lookAt(q);part.scale.set(w,h,p.distanceTo(q));part.updateMatrix();list.push(part.matrix)
 }
 for(const s of sectors){
  const {r,h,rows,rise,a,b,level,pitch}=s,front=r-.55,back=r+pitch*(rows-.5)
  const prev=bands[level-1],base=prev?prev.h+(prev.rows-1)*prev.rise:0
  const inner=prev?prev.r+prev.pitch*(prev.rows-.5):front
  const n=6
  for(let j=0;j<n;j++){
   const u=T.MathUtils.lerp(a,b,j/n),v=T.MathUtils.lerp(a,b,(j+1)/n)
   const strip=(mat,r1,y1,r2,y2)=>quad(mat,point(u,r1,y1),point(v,r1,y1),point(v,r2,y2),point(u,r2,y2))
   strip(concrete,inner,base,front,base)
   strip(wall,front,base,front,h)
   strip(dim,front-.012,h-.32,front-.012,h-.13)
   strip(red,front-.015,h-.105,front-.015,h-.064)
   strip(concrete,front,h,r-pitch/2,h)
   for(let i=0;i<rows;i++){
    const edge=r+pitch*(i-.5),y=h+rise*i
    strip(concrete,edge,y,edge+pitch,y)
    if(i)strip(concrete,edge,y-rise,edge,y)
   }
   if(level===3)strip(wall,back,h+rise*(rows-1),back,0)
   const p=point(u,front,h),q=point(v,front,h)
   beam(rails,p,point(u,front,h+.5),.031)
   for(const offset of [.26,.51])beam(rails,point(u,front,h+offset),point(v,front,h+offset),.026)
   if(level&&j%3===0)beam(rails,point(u,front,base),p,.115)
   if(!s.name){
    const roof=h+rise*(rows-1)+.55
    strip(wall,front+.16,h,front+.16,roof)
    strip(concrete,front+.12,roof,back,roof)
    beam(booth,point(u,front+.13,roof-.46),point(v,front+.13,roof-.46),.06,.68)
    beam(rails,p,point(u,front+.15,roof),.075)
   }
  }
  for(let i=0;i<rows;i++){
   const edge=r+pitch*(i-.5),y=h+i*rise,at=(d,k)=>point(a,edge+d,y+k)
   const p=at(.04,.015),q=at(.05,.015),along=point(a+.001,edge+.04,y+.015).sub(p).setLength(.265)
   beam(lights,p.clone().sub(along),p.clone().add(along),.05,.025)
   if(i%2===0||i===rows-1)beam(rails,q,at(.05,.62),.032)
   if(i<rows-1)beam(rails,at(.05,.62),at(.05+pitch,.62+rise),.033)
  }
  // Close the exposed ends of the upper decks flanking the two entrance gaps.
  for(const t of [a,b])if(level===3&&Math.abs(Math.sin(t))<.11){
   for(let i=0;i<rows;i++){
    const x=r+pitch*(i-.5),y=h+i*rise
    quad(wall,point(t,x,base),point(t,x,y),point(t,x+pitch,y),point(t,x+pitch,base))
   }
  }
 }
 for(const [mat,pos] of batches){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals()
  mat.side=T.DoubleSide;scene.add(new T.Mesh(g,mat))
 }
 function instances(list,params){
  const mat=new T.MeshStandardMaterial(params),obj=new T.InstancedMesh(new T.BoxGeometry(),mat,list.length)
  list.forEach((m,i)=>obj.setMatrixAt(i,m));scene.add(obj);return mat
 }
 const steel=instances(rails,{color:0x9398a1,metalness:.7,roughness:.38})
 const glass=instances(booth,{color:0x294455,metalness:.48,roughness:.18})
 const aisleLight=instances(lights,{color:0xa99a86,emissive:0xffdfb5,emissiveIntensity:.48})
 return {aisleLight,finishes:[steel,glass,aisleLight]}
}
