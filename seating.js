import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {surface,texture,grain,noise} from './finishes.js'
import {standScale} from './bowl.js'

// Folded seats in the closed wedges share one low-poly shell and one draw.
export function emptySeats(scene,rows){
 const shell=new T.BoxGeometry(.426,.46,.068).rotateX(-.18).translate(0,.457,-.16)
 const pan=new T.BoxGeometry(.395,.32,.08).rotateX(.29).translate(0,.34,-.04)
 const mesh=new T.InstancedMesh(mergeGeometries([shell,pan]),new T.MeshStandardMaterial({color:0x343946,roughness:.72}),rows.length)
 const d=new T.Object3D();d.scale.setScalar(standScale)
 rows.forEach(([x,y,z,a],i)=>{d.position.set(x,y,z);d.rotation.y=a;d.updateMatrix();mesh.setMatrixAt(i,d.matrix)})
 scene.add(mesh);return mesh.material
}

export function seatFinish(){
 const paint=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.47,metalness:.08})
 // Only tint the moulded shell, not the steel hardware.
 paint.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
   if(color.r<.32)vColor.rgb=vec3(.092,.106,.122);`)
 }
 return paint
}

// Continuous injection-moulded shell. The side lips curl towards the sitter.
export function seatGeometry(){
 const profile=[[-.13,.215,.292,.035],[-.09,.21,.344,.028],[0,.15,.355,.024],[0,-.07,.329,.042],
  [0,-.134,.357,.058],[0,-.166,.45,.058],[0,-.185,.6,.043],[-.012,-.202,.688,.027],
  [-.041,-.212,.711,.021],[-.055,-.249,.693,.023],[-.029,-.224,.476,.042],[-.032,-.192,.296,.024],[-.13,.215,.292,.035]]
 const positions=[],indices=[],uv=[],colors=[]
 for(const [i,[inset,z,y,curve]] of profile.entries())for(let j=0;j<=6;j++){
  const u=j/3-1,k=positions.length/3,f=u*u
  positions.push(u*(.223+inset*.32),y+(i<5?.026:-.018)*f,z+f*curve)
  uv.push(j/6,i/12)
  const shade=i>9?.46:i===8?1:i<2?.67:.84+.12*f
  colors.push(shade,shade,shade)
  if(i&&j)indices.push(k-8,k-7,k,k-8,k,k-1)
 }
 for(const end of [0,6]){
  const rim=[0,1,2,3,4,5,6,7,8],back=[12,12,11,11,10,10,9,9,9]
  for(let i=1;i<rim.length;i++){
   const a=end+rim[i-1]*7,b=end+rim[i]*7,c=end+back[i]*7,d=end+back[i-1]*7
   indices.push(a,b,c);if(c!==d)indices.push(a,c,d)
  }
 }
 const shell=new T.BufferGeometry();shell.setIndex(indices)
 for(const [key,array,n] of [['position',positions,3],['uv',uv,2],['color',colors,3]])shell.setAttribute(key,new T.Float32BufferAttribute(array,n))
 shell.computeVertexNormals()
 const parts=[shell]
 for(const s of [-1,1]){
  parts.push(new T.BoxGeometry(.035,.298,.05).rotateX(-.17).translate(s*.149,.15,-.052))
  parts.push(new T.BoxGeometry(.064,.023,.23).translate(s*.149,.012,-.052))
 }
 parts.push(new T.BoxGeometry(.367,.048,.065).translate(0,.275,-.07))
 for(const g of parts.slice(1))g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(.29),3))
 const chair=mergeGeometries(parts);parts.forEach(p=>p.dispose());return chair
}

export function floorFinish(material,sections){
 const c=surface(2048,1344),random=noise(743)
 const sx=2048/(86*1.53),sz=1344/86
 c.fillStyle='#373b41';c.fillRect(0,0,2048,1344)
 for(let y=0;y<1344;y+=16)for(let x=0;x<2048;x+=32){
  const v=73+Math.floor(random()*9)
  c.fillStyle=`rgb(${v},${v+4},${v+10})`;c.fillRect(x+1,y+1,31,15)
  c.fillStyle='#a1a9b127';c.fillRect(x+1,y+1,30,1)
  c.fillStyle='#242831a0';c.fillRect(x+3,y+3,1,1);c.fillRect(x+28,y+12,1,1)
 }
 c.translate(1024,672);c.scale(sx,sz)
 for(const {x,z,w,d} of sections){
  c.fillStyle='#13151a';c.shadowBlur=13;c.shadowColor='#000000dd'
  c.fillRect(x-w/2+.07,z-d/2+.07,w-.14,d-.14)
  c.shadowBlur=0;c.strokeStyle='#c9bd976e';c.lineWidth=.055
  c.strokeRect(x-w/2-.08,z-d/2-.08,w+.16,d+.16)
 }
 grain(c,311,11);material.map=texture(c,true);material.color.setHex(0x999fab)
 material.roughness=.74;material.bumpMap=material.map;material.bumpScale=.009
}

export function treadFinish(){
 const c=surface(384,160)
 c.fillStyle='#34383e';c.fillRect(0,0,384,160)
 for(let y=4;y<160;y+=7)for(let x=3;x<384;x+=12){
  const u=x+(y%2)*6
  c.fillStyle='#484e54';c.fillRect(u,y,5,2);c.fillStyle='#272b30';c.fillRect(u,y+2,5,1)
 }
 for(const y of [5,151])for(const x of [6,371]){
  c.fillStyle='#15181b';c.fillRect(x,y,6,6);c.fillStyle='#9ca1a4';c.fillRect(x+1,y+1,4,3)
 }
 grain(c,97,9)
 const map=texture(c,true)
 return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.021,roughness:.76,metalness:.24})
}
