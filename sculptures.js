import * as T from 'three'
import {cornerPlinth as plinth} from './stage-layout.js'
import {noise,texture,surface,grain} from './finishes.js'

const bronze=new T.MeshStandardMaterial({color:0xaf9372,roughness:.46,metalness:.59})
const mane=new T.MeshStandardMaterial({color:0x79604b,metalness:.54,roughness:.52})
const rock=new T.MeshStandardMaterial({color:0x514943,roughness:.76,metalness:.16})
const ivory=new T.MeshStandardMaterial({color:0xecd6ad,roughness:.39,metalness:.33})
const eye=new T.MeshStandardMaterial({color:0x221f1a,roughness:.2})

// Sweep elliptical sections along a curved backbone, with independently tapered axes.
function sculpt(path,sides=14){
 const n=(path.length-1)*4,spine=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)))
 const verts=[],idx=[],u=new T.Vector3(),v=new T.Vector3(),ref=new T.Vector3(0,0,1)
 if(Math.abs(spine.getTangent(0).z)>.9)ref.set(0,1,0)
 for(let i=0;i<=n;i++){
  const t=i/n,p=spine.getPoint(t),dir=spine.getTangent(t),k=Math.min(path.length-2,Math.floor(i/4)),f=i/4-k
  u.crossVectors(ref,dir).normalize();v.crossVectors(dir,u).normalize();ref.copy(v)
  const radius=j=>T.MathUtils.lerp(path[k][j]??path[k][3],path[k+1][j]??path[k+1][3],f)
  const a=radius(3),b=radius(4)
  for(let j=0;j<sides;j++){
   const theta=j*Math.PI*2/sides
   verts.push(...p.clone().addScaledVector(u,a*Math.cos(theta)).addScaledVector(v,b*Math.sin(theta)).toArray())
   if(i){const h=i*sides+j,l=i*sides+(j+1)%sides;idx.push(h-sides,l-sides,h,h,l-sides,l)}
  }
 }
 const g=new T.BufferGeometry();g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.computeVertexNormals()
 const uv=[];for(let i=0;i<=n;i++)for(let j=0;j<sides;j++)uv.push(j/sides,i/n)
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));return g
}

export function sculptures(rig,workshop){
 const patina=surface(256,256);patina.fillStyle='#999999';patina.fillRect(0,0,256,256);grain(patina,316,62)
 const relief=texture(patina,false,true);relief.wrapT=T.RepeatWrapping;relief.repeat.set(2,2)
 for(const mat of [bronze,mane,rock]){
  mat.bumpMap=relief;mat.bumpScale=mat===rock?.035:.008
  mat.roughnessMap=relief;mat.roughness=mat===rock?1:mat===mane?.85:.65
  mat.userData.finish=mat===rock?'stone':'bronze'
 }
 bronze.color.setHex(0xb48858);bronze.metalness=.71
 mane.color.setHex(0x68432e);ivory.color.setHex(0xeac597)
 const random=noise(31)
 for(const side of [-1,1])for(const kind of ['eagle','lion']){
  const g=new T.Group();rig.add(g)
  const s=kind==='eagle'?-1:1
  g.position.set(s*plinth.x,plinth.height,side*plinth.z)
  g.rotation.y=Math.atan2(side*plinth.z,-s*plinth.x)
  {
   const base=new T.Group();base.position.set(g.position.x,0,g.position.z);rig.add(base)
   const {block,tube,finish}=workshop(base),w=plinth.width,d=plinth.depth,h=plinth.height
   block(0,h/2,0,w-.3,h,d-.3,rock)
   for(const y of [.16,h*.5,h-.12]){
    block(0,y,0,w,.22,d,mane)
    block(0,y+.11,0,w+.035,.038,d+.035,bronze)
   }
   for(const a of [-1,1])for(const b of [-1,1]){
    block(a*(w/2-.1),h/2,b*(d/2-.1),.2,h,.2,mane)
    for(let j=0;j<6;j++)block(a*(w/2-.1),.57+j*1.68,b*(d/2-.1),.24,.065,.24,bronze)
   }
   for(const b of [-1,1])for(let i=0;i<4;i++){
    const x=(i%2-1)*w/2,y=Math.floor(i/2)*h/2
    for(const a of [-1,1])tube([[x,y+(a<0?h/2:0),b*d/2],[x+w/2,y+(a>0?h/2:0),b*d/2]],.056,bronze,true)
   }
   finish();g.scale.setScalar(1.47)
  }
  const {add,block,tube,finish}=workshop(g)
  const carve=(path,mat=bronze,n)=>add(sculpt(path,n),mat)
  const ball=(x,y,z,w,h,d,a=0,mat=bronze,tilt=0)=>add(new T.SphereGeometry(1,24,16).scale(w,h,d).rotateZ(a).rotateX(tilt).translate(x,y,z),mat)
  const width=4.8
  block(0,.29,0,width,.56,3.16,rock)
  block(0,.59,0,width+.06,.1,3.19,mane)
  for(const b of [-1,1])for(const x of [-1,1]){
   block(x*(width/2-.23),.7,b*1.38,.24,.14,.24,mane)
   ball(x*(width/2-.23),.79,b*1.38,.095,.07,.095,0,ivory)
  }
  {
   for(let j=0;j<3;j++)for(let i=0;i<14;i++){
    const a=i*Math.PI/7+j*.31,r=1-j*.21
    const stone=new T.IcosahedronGeometry(1,2),p=stone.attributes.position
    for(let k=0;k<p.count;k++){
     const v=new T.Vector3().fromBufferAttribute(p,k)
     v.multiplyScalar(1+.19*Math.sin(5*v.x+3*v.y+i)*Math.cos(v.z*4+j)+.048*Math.sin(14*v.y-9*v.z+i));p.setXYZ(k,v.x,v.y,v.z)
    }
    stone.computeVertexNormals()
    add(stone.rotateY(i*2.1).scale(.62+random()*.29,.42+random()*.12,.55).translate(1.65*r*Math.cos(a),.92+j*.31,.93*r*Math.sin(a)),rock)
   }
  }
  if(kind==='eagle'){
   ball(.24,1.76,0,1.23,.5,.81,.04,rock)
   ball(0,3.28,0,.71,1.32,.63,-.45);ball(.61,4.36,0,.48,.52,.48,0,ivory)
   carve([[.89,4.39,0,.18],[1.25,4.37,0,.16],[1.45,4.26,0,.092],[1.4,4.05,0,.01]],bronze)
   for(const b of [-1,1]){
    tube([[1.38,4.24,b*.07],[1.19,4.26,b*.15],[.96,4.28,b*.17]],.014,eye)
    ball(1.14,4.42,b*.15,.045,.018,.016,0,eye)
    // Overlapping coverts wrap around the chest, below the pale ruff.
    for(let row=0;row<5;row++)for(let j=0;j<8;j++){
     const a=(j+.5*(row%2))*.37,y=3.76-row*.21,r=.67-.025*row
     const x=(y-3.28)*.46+r*Math.cos(a),z=b*.96*r*Math.sin(a)
     carve([[x,y,z,.04],[x+.04,y-.14,z*1.06,.125,.063],[x-.14,y-.36,z*.96,.003]],(row+j)%5?bronze:mane,8)
    }
    ball(.85,4.5,b*.36,.066,.065,.056,0,eye)
    carve([[1.03,4.51,b*.23,.01],[.87,4.57,b*.36,.065],[.6,4.61,b*.42,.005]],ivory)
    for(let j=0;j<13;j++){
     const a=j*.24
     carve([[.56+.38*Math.cos(a),4.28,b*.36*Math.sin(a),.04],[.5+.47*Math.cos(a),4.07,b*.48*Math.sin(a),.096],[.36+.55*Math.cos(a),3.76+.09*Math.cos(4*a),b*.55*Math.sin(a),.002]],ivory,8)
    }
    for(let j=0;j<15;j++){
     const t=j/14,x=.36-.99*t,y=3.84+1.25*t,z=b*(.31+1.49*t)
     carve([[x-.12,y+.12,z,.053],[x,y,z+b*.17,.16,.11],[x-.14,y-.19,z+b*.37,.112],[x-.4,y-.32,z+b*.49,.007]],j%3?bronze:mane,8)
    }
    carve([[0,3.76,b*.28,.38],[-.16,4.35,b*.96,.34],[-.64,4.93,b*1.66,.24],[-1.45,5.36,b*2.15,.06]])
    for(let layer=0;layer<3;layer++)for(let j=0;j<15;j++){
     const t=j/14,x=-.06-.88*t+.12*layer,y=3.86+1.24*t,z=b*(.34+1.63*t),l=1-.24*layer
     const tip=[x-l*(1.17+.68*t),y+l*(2.55*t-.95),z+b*l*(.29+.61*t)]
     const mid=[x-.68*l,y+l*(t-.21),z+b*.32*l]
     carve([[x,y,z,.12,.11],[...mid,.18,.095],[...tip,.009]],layer===1?mane:bronze,8)
     tube([[x+.05,y,z],mid,tip],.011,ivory)
     if(!layer)for(let k=1;k<=5;k++){
      const f=k/7,stem=mid.map((v,i)=>v+(tip[i]-v)*f)
      tube([stem,[stem[0]-.14,stem[1]+.12*t,stem[2]+b*.075]],.009,mane,true)
     }
    }
    carve([[.03,3.11,b*.27,.19],[.18,2.69,b*.32,.12],[.36,2.29,b*.36,.085]])
    for(let j=-1;j<=1;j++){
     const z=b*.36+j*.14
     tube([[.36,2.29,b*.36],[.56,2.28,b*.36+j*.1],[.69,2.13,z]],.052,bronze)
     carve([[.66,2.17,z,.05],[.72,2.1,z,.039],[.68,2.01,z,.004]],mane,8)
    }
    ball(-.94,2.91,b*.19,1.21,.17,.25,.39,bronze)
   }
  }else{
   carve([[-1.92,3.37,0,.02],[-1.61,3.46,0,.56,.46],[-1.17,3.49,0,.72,.65],[-.47,3.45,0,.56,.52],[.25,3.44,0,.64,.58],[.94,3.56,0,.83,.71],[1.51,3.77,0,.57,.55],[1.86,3.86,0,.01]],bronze,32)
   ball(1.21,3.85,0,.91,1.06,.83,-.19,mane)
   for(let j=0;j<78;j++){
    const a=j*2.4,c=Math.cos(a),s=Math.sin(a),x=1.88-.72*random(),r=.57+.24*random()
    carve([[x,3.88+c*r*.68,s*r*.68,.135],[x-.16,3.88+c*r,s*r,.25,.145],[x-.41,3.79+c*(r+.23),s*(r+.23),.164,.112],[x-.66-random()*.36,3.53+c*(r+.39),s*(r+.25),.007]],j%5?mane:bronze,9)
   }
   for(let j=0;j<96;j++){
    const a=j*2.4,c=Math.cos(a),s=Math.sin(a),r=.85+.16*random(),x=1.66+.18*random()
    carve([[x,3.88+c*.64,s*.64,.035],[x-.21,3.86+c*r,s*r,.075,.043],[x-.51,3.71+c*(r+.15),s*(r+.13),.05,.031],[x-.83-random()*.46,3.46+c*(r+.26),s*(r+.23),.004]],j%3?mane:bronze,6)
   }
   ball(1.94,4.07,0,.64,.65,.61);ball(2.35,3.94,0,.48,.32,.39);ball(2.74,4.08,0,.11,.095,.195,0,eye)
   ball(2.38,3.75,0,.394,.15,.29,-.08,mane)
   for(const b of [-1,1]){
    ball(1.9,4.61,b*.46,.125,.16,.122,0,bronze)
    ball(2.37,4.3,b*.49,.024,.024,.022,0,ivory)
    for(let j=0;j<3;j++){
     tube([[2.34-j*.07,4.48+j*.04,b*.21],[2.16-j*.07,4.53+j*.04,b*.34],[2.02-j*.08,4.46+j*.05,b*.49]],.015,mane)
     for(let k=0;k<3;k++)ball(2.63-j*.07,3.99-k*.048,b*(.33+.03*j),.015,.015,.015,0,mane)
    }
    carve([[.84,3.98,b*.42,.12],[.93,3.6,b*.54,.32,.22],[1.12,3.21,b*.47,.22],[1.06,2.89,b*.44,.09]])
    carve([[-1.34,3.87,b*.39,.15],[-1.19,3.5,b*.48,.37,.25],[-1.03,3.07,b*.43,.27],[-1.33,2.77,b*.45,.11]])
    ball(2.32,4.28,b*.45,.092,.073,.07,0,eye)
    carve([[2.45,4.27,b*.31,.01],[2.31,4.37,b*.46,.079],[2.08,4.43,b*.54,.039],[1.96,4.33,b*.57,.005]],mane)
    ball(2.41,3.94,b*.19,.29,.22,.22,0,bronze)
    tube([[2.72,3.94,0],[2.54,3.82,b*.22],[2.13,3.81,b*.39]],.033,eye)
    for(let j=0;j<4;j++)tube([[2.52,3.96,b*.32],[2.58-j*.05,3.98-j*.03,b*.51],[2.53-j*.12,3.88-j*.045,b*.73]],.009,ivory)
    ball(1.83,4.58,b*.43,.22,.24,.15,0,mane)
    for(const x of [-1.23,1.04]){
     const foot=x+b*.23
     ball(foot+.12,1.74,b*.43,.78,.39,.53,.04,rock)
     carve([[x,3.8,b*.32,.12],[x,3.55,b*.37,.32],[x+.14,3.22,b*.44,.33,.26],[x+(x<0?-.12:.08),2.81,b*.45,.21],[foot,2.28,b*.43,.157]],bronze,20)
     ball(foot+.14,2.21,b*.43,.37,.18,.24)
     for(let j=-1;j<=1;j++)ball(foot+.37,2.19,b*.43+j*.118,.16,.105,.082)
    }
   }
   tube([[-1.41,3.74,0],[-2.18,3.5,0],[-2.47,2.8,.1],[-2.86,2.38,.13]],.081,bronze)
   ball(-2.93,2.3,.13,.24,.13,.12,.64,mane)
  }
  finish()
  g.name=kind
 }
}
