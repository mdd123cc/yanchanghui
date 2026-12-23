import * as T from 'three'

export function venueReflections(renderer,scene){
 const studio=new T.Scene();studio.background=new T.Color(0x49494f)
 const panels=new T.PlaneGeometry(1,1)
 for(const [x,y,z,w,h,color,gain] of [[-5,7,3,8,4,0xd9e5ff,1.7],[6,3,-5,4,7,0xffe2bf,1.1],[1,8,-4,9,2,0xe8ebff,.75]]){
  const panel=new T.Mesh(panels,new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(gain)}))
  panel.position.set(x,y,z);panel.scale.set(w,h,1);panel.lookAt(0,0,0);studio.add(panel)
 }
 const pmrem=new T.PMREMGenerator(renderer)
 scene.environment=pmrem.fromScene(studio,.055,.1,25,{size:128}).texture
 scene.environmentIntensity=.36
 pmrem.dispose();panels.dispose();studio.children.forEach(panel=>panel.material.dispose())
}

export function surface(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h
 return c.getContext('2d')
}
export function texture(ctx,color=false,wrap=false){
 const map=new T.CanvasTexture(ctx.canvas)
 if(color)map.colorSpace=T.SRGBColorSpace
 if(wrap)map.wrapS=T.RepeatWrapping
 map.anisotropy=4
 return map
}
export function noise(seed){
 return ()=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
 }
}
export function grain(ctx,seed,amount){
 const {width,height}=ctx.canvas,r=noise(seed),image=ctx.getImageData(0,0,width,height)
 for(let i=0;i<image.data.length;i+=4){
  const offset=(r()-.5)*amount
  for(let j=0;j<3;j++)image.data[i+j]+=offset
 }
 ctx.putImageData(image,0,0)
}

// Re-trace the narrow tour lettering in the original roof artwork's coordinates.
export function canopyFabric(){
 const c=surface(2400,1280)
 c.scale(8,8);c.fillStyle='#deded9';c.fillRect(0,0,300,160)
 c.save();c.translate(-47,-40);c.fillStyle='#a80732'
 for(const path of [
  'M88 51H144V56H107V75H132Q141 75 141 84V183Q141 194 130 194H116V191H128Q131 191 131 184V84Q131 78 126 78H107V184Q107 194 96 194H84V191H95Q98 191 98 185V56H88Z',
  'M150 50L167 53L160 59Z M186 50L197 50L184 59H176Z M149 71Q149 62 158 62H185Q194 62 194 71V97Q194 106 185 106H158Q149 106 149 97Z M157 69V88L168 78V65H161Q157 65 157 69Z M176 65V72L184 65Z M186 68L176 78V103H182Q186 103 186 98Z M168 85L157 94V98Q157 103 161 103H168Z M146 112H198V115H146Z M149 130Q149 121 159 121H185Q194 121 194 130V184Q194 194 185 194H159Q149 194 149 184Z M158 130V184Q158 191 163 191H180Q185 191 185 184V130Q185 124 180 124H163Q158 124 158 130Z',
  'M208 52Q225 56 239 45V62H243Q260 62 249 81L218 116Q213 122 213 135V160Q213 193 251 190L258 183L255 195Q203 198 203 162V135Q203 122 214 112L239 82Q251 65 237 65H203V62H230V55Q215 56 208 52Z',
  'M260 52H308V56H288V97H305V101H288V191H308V195H258V191H278V101H262V97H278V56H260Z'
 ])c.fill(new Path2D(path),'evenodd')
 c.restore()
 for(let x=0;x<=300;x+=25){
  c.fillStyle='#25324224';c.fillRect(x-.15,0,.18,160)
  c.fillStyle='#ffffff66';c.fillRect(x+.03,0,.17,160)
 }
 c.strokeStyle='#66686c';c.lineWidth=.45;c.strokeRect(.65,.65,298.7,158.7)
 grain(c,336,8)
 return texture(c,true)
}

export function deckFinish(){
 const w=1024,h=576,c=surface(w,h),r=surface(w,h),random=noise(12)
 c.fillStyle='#191a1c';c.fillRect(0,0,w,h)
 r.fillStyle='#5f5f5f';r.fillRect(0,0,w,h)
 for(let y=0;y<h;y+=48)for(let x=-64;x<w;x+=64){
  const u=x+(y%96?32:0),v=43+Math.floor(random()*9),s=143+Math.floor(random()*43)
  c.fillStyle=`rgb(${v},${v},${v+3})`;c.fillRect(u+1,y+1,63,47)
  r.fillStyle=`rgb(${s},${s},${s})`;r.fillRect(u+1,y+1,63,47)
  c.fillStyle='#a0a5af24';c.fillRect(u+2,y+2,61,1)
  for(const dx of [4,60])for(const dy of [4,44]){
   c.fillStyle='#161719';c.fillRect(u+dx,y+dy,2,2)
   c.fillStyle='#80838a';c.fillRect(u+dx,y+dy,1,1)
  }
 }
 for(let i=0;i<460;i++){
  const x=random()*w,y=random()*h,len=2+random()*18
  c.fillStyle=i%4===0?'#b1aea11b':'#090b1024';c.fillRect(x,y,len,1)
 }
 grain(c,23,11);grain(r,31,16)
 const finish=texture(r)
 return new T.MeshPhysicalMaterial({map:texture(c,true),roughnessMap:finish,roughness:.81,metalness:.32,
  bumpMap:finish,bumpScale:.013,clearcoat:.32,clearcoatRoughness:.29})
}

export function speakerFinish(){
 const c=surface(128,64);c.fillStyle='#4c4e52';c.fillRect(0,0,128,64)
 for(let y=1;y<64;y+=5)for(let x=1;x<128;x+=5){
  const u=x+(y%2?0:2)
  c.fillStyle='#797b81';c.fillRect(u,y,3,3)
  c.fillStyle='#151619';c.fillRect(u,y,3,2)
 }
 return new T.MeshStandardMaterial({map:texture(c,true),metalness:.53,roughness:.49})
}
