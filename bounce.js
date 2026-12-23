import * as T from 'three'
import {stage,portrait} from './stage-layout.js'

const portraits=[]
for(const x of [-portrait.x,portrait.x])for(const z of [-portrait.z,portrait.z]){
 const angle=Math.atan2(-x*.59,z)
 portraits.push({x,z,nx:Math.sin(angle),nz:Math.cos(angle)})
}
// Clip the centre ray to actual panel faces. The opening between lifted
// panels remains transparent, including for a ray leaving the opposite side.
export function screenStop(o,d,lift){
 let stop=1
 const sx=stage.screenWidth/2,sz=stage.screenDepth/2
 for(const sign of [-1,1]){
  for(let i=0;i<2;i++){
   const t=i?(sign*sz-o.z)/d.z:(sign*sx-o.x)/d.x
   if(!(t>0&&t<stop)||Math.abs(i?o.x+t*d.x:o.z+t*d.z)>(i?sx:sz))continue
   const h=o.y+t*d.y-stage.deck-.16
   if((h>=lift.x&&h<=lift.x+3.3)||(h>=lift.y+3.3&&h<=lift.y+9.9))stop=t
  }
 }
 for(const {x,z,nx,nz} of portraits){
  const dx=x-o.x,dz=z-o.z,t=(dx*nx+dz*nz)/(d.x*nx+d.z*nz)
  if(!(t>0&&t<stop)||Math.abs(o.y+t*d.y-7.35*1.13)>5.21*1.13)continue
  if(Math.abs((dx-t*d.x)*nz-(dz-t*d.z)*nx)<3.64*.81)stop=t
 }
 return stop
}

// Top-down irradiance atlas. Intersect the light axis with the apron or
// the sloped seating bowl, then stretch its footprint at grazing angles.
export function lightField(optics,sections=[],lift=new T.Vector2()){
 const w=336,h=224,scale=2.5,data=new Uint8ClampedArray(w*h*4)
 const roof=new Uint8ClampedArray(data.length)
 const maps=[data,roof,new Uint8Array(data.length),new Uint8Array(data.length)].map(buffer=>{
  const tex=new T.DataTexture(new Uint8Array(buffer.buffer),w,h)
  tex.minFilter=tex.magFilter=T.LinearFilter
  return tex
 })
 const layers=maps.slice(0,2).map((tex,i)=>({tex,direction:maps[i+2],moment:new Float32Array(data.length),flux:new Float32Array(data.length),dirty:new Uint32Array(w*h),count:0}))
 const heights=new Float32Array(w*h)
 for(const {x,z,w:width,d,rows,eastWest} of sections){
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const dx=(i+.5-w/2)/scale-x,dz=(j+.5-h/2)/scale-z
   if(Math.abs(dx)>width/2||Math.abs(dz)>d/2)continue
   const row=Math.floor((eastWest?Math.sign(x)*dx:Math.sign(z)*dz)/.69+rows/2)
   if(row>=0&&row<rows)heights[i+j*w]=.34+.21*row
  }
 }
 function height(x,z){
  if(Math.abs(x)<stage.width/2&&Math.abs(z)<stage.depth/2)return stage.deck
  const i=Math.floor(w/2+x*scale),j=Math.floor(h/2+z*scale)
  const floor=i>=0&&i<w&&j>=0&&j<h?heights[i+j*w]:0
  return Math.max(floor,(Math.sqrt(x*x/2.3409+z*z)-27)*.69)
 }
 // Match the saddle and the elliptical opening of the inner roof liner.
 function overhead(x,z,y){
  const a=Math.sqrt(x*x/2809+z*z/961),b=Math.sqrt(x*x/4356+z*z/1936)
  if(a<1)return false
  const t=(a-1)/(a-b),s=z/(31+13*t)
  return b<1&&y>=14.65-1.95*t+(6.1-4.1*t)*s*s
 }
 // Bracket the first crossing, even when a ray exits a riser before its endpoint.
 function surface(x,y,z){
  if(y<11.1&&x*x/2.3409+z*z<=1849&&y<=height(x,z))return 1
  if(y>=12.7&&y<=21.2&&overhead(x,z,y))return 2
  return 0
 }
 const contact={t:1,kind:0}
 function trace(o,d,out=contact){
  const limit=optics.value?screenStop(o,d,lift):1
  out.t=limit;out.kind=limit<1?3:0
  if(!optics.value)return limit
  const rate=1/Math.max(1,d.length())
  let lo=0
  while(lo<limit){
   const y=o.y+d.y*lo
   let hi=Math.min(limit,lo+rate*(y<5?.32:1.25))
   const kind=surface(o.x+d.x*hi,o.y+d.y*hi,o.z+d.z*hi)
   if(kind){
    for(let k=0;k<7;k++){
     const t=(lo+hi)*.5
     if(surface(o.x+d.x*t,o.y+d.y*t,o.z+d.z*t))hi=t
     else lo=t
    }
    out.kind=kind;out.t=hi;return hi
   }
   lo=hi
  }
  return limit
 }
 function cast(o,d,radius,power,r,g,b){
  if(!optics.value)return 1
  const hi=trace(o,d)
  if(contact.kind===0||contact.kind===3||power<.008)return hi
  const upper=contact.kind===2,layer=layers[+upper],buffer=layer.flux,m=layer.moment
  const x=o.x+hi*d.x,z=o.z+hi*d.z
  const length=Math.max(.001,d.length()),flat=Math.hypot(d.x,d.z)
  const slope=!upper&&Math.hypot(x/1.53,z)>27?.69:0
  const radial=(x*d.x/2.3409+z*d.z)/Math.max(.01,Math.hypot(x/1.53,z))
  const cos=Math.min(1,Math.max(.18,Math.abs(d.y-slope*radial)/(length*Math.sqrt(1+slope*slope))))
  const u=flat?d.x/flat:1,v=flat?d.z/flat:0,cx=w*.5+x*scale,cy=h*.5+z*scale
  const footprint=.105+(radius-.105)*hi
  const size=scale*Math.hypot(upper?1.1:.49,footprint),extent=size/Math.max(.32,cos)
  const gain=power*cos*Math.exp(-.014*length*hi)*2.25/(.65+.58*footprint*footprint)
  const energy=(.213*r*r+.715*g*g+.072*b*b)/length
  const left=Math.max(0,Math.floor(cx-extent)),right=Math.min(w,cx+extent)
  for(let j=Math.max(0,Math.floor(cy-extent));j<Math.min(h,cy+extent);j++){
   for(let i=left;i<right;i++){
    const dx=i+.5-cx,dy=j+.5-cy
    const q=(((dx*u+dy*v)*Math.max(.32,cos))**2+(dy*u-dx*v)**2)/(size*size)
    if(q>=1)continue
    const f=gain*(1-q)**2/(1+4*q),p=(i+j*w)*4
    if(!buffer[p+3]){layer.dirty[layer.count++]=p;buffer[p+3]=1}
    buffer[p]+=r*r*f;buffer[p+1]+=g*g*f;buffer[p+2]+=b*b*f
    const weight=f*energy
    m[p]-=weight*d.x;m[p+1]-=weight*d.y;m[p+2]-=weight*d.z;m[p+3]+=weight*length
   }
  }
  return hi
 }
 return {map:maps[0],ceiling:maps[1],directions:maps.slice(2),cast,trace,reset(){
  for(const layer of layers)if(layer.count){
   layer.tex.image.data.fill(0);layer.direction.image.data.fill(0)
   layer.tex.needsUpdate=layer.direction.needsUpdate=true;layer.count=0
  }
 },finish(){
  // Use one exposure per texel to preserve hue under overlapping spots.
  for(const {tex,flux,dirty,count,direction,moment:m} of layers)if(count){
   const dst=tex.image.data,dir=direction.image.data
   for(let i=0;i<count;i++){
    const p=dirty[i],gain=255/(1+Math.max(flux[p],flux[p+1],flux[p+2]))
    // Premultiply by confidence so interpolation against unlit texels is stable.
    const alpha=Math.round(255*m[p+3]/(.055+m[p+3])),k=.5*alpha/Math.max(1e-9,m[p+3])
    dir[p+3]=alpha
    for(let c=0;c<3;c++){
     dst[p+c]=Math.round(gain*flux[p+c]);dir[p+c]=Math.round(.5*alpha+k*m[p+c])
     flux[p+c]=m[p+c]=0
    }
    flux[p+3]=m[p+3]=0
   }
   tex.needsUpdate=direction.needsUpdate=true
  }
 }}
}
