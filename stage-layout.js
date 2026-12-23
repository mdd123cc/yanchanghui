// The venue uses two metres per scene unit.
export const stage={width:46.5,depth:26.5,height:18,deck:2.18,corner:3.2,screenWidth:35,screenDepth:16.4}
export const liftMax=3.35
export const cornerPlinth={x:37.6,z:21.6,width:7.3,depth:5.2,height:9.6}
export function underPlinth(x,z){
 const p=cornerPlinth
 return Math.abs(Math.abs(x)-p.x)<p.width/2+.28&&Math.abs(Math.abs(z)-p.z)<p.depth/2+.28
}
export const portrait={x:27.9,z:17.6}

export function stageOutline(inset=0,segments=12){
 const x=stage.width/2-inset,z=stage.depth/2-inset,r=stage.corner-inset
 const points=[]
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2
  const cx=(i===0||i===3?1:-1)*(x-r),cz=(i<2?1:-1)*(z-r)
  for(let j=0;j<=segments;j++){
   const t=a+Math.PI*j/(2*segments)
   points.push([cx+r*Math.cos(t),cz+r*Math.sin(t)])
  }
 }
 return [...points,points[0]]
}

export function alongOutline(points,t){
 const lengths=points.slice(1).map(([x,z],i)=>Math.hypot(x-points[i][0],z-points[i][1]))
 let d=t*lengths.reduce((a,b)=>a+b,0)
 for(let i=0;i<lengths.length;i++){
  if(d<=lengths[i]||i===lengths.length-1){
   const [x,z]=points[i],[u,v]=points[i+1],f=d/lengths[i]
   return [x+(u-x)*f,z+(v-z)*f,(v-z)/lengths[i],(x-u)/lengths[i]]
  }
  d-=lengths[i]
 }
}
