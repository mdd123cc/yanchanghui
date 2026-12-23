const {chromium}=require('playwright')
const fs=require('node:fs/promises')
const path=require('node:path')

const output=process.argv[2]??'.tmp/concert-frames'
const url=process.env.CONCERT_URL??'http://localhost:5181'
const fps=Number(process.env.CAPTURE_FPS??5)
const shots=[
 // Source times are clip-local; the website applies the show timeline offset.
 {track:1,time:0,from:[51,35,45],to:[49,35,41],aim:[0,8,0],fov:53,wire:true},
 {track:1,time:6,from:[36,157,41],to:[27,147,40],aim:[0,0,0],fov:49,wide:true},
 {track:1,time:12,from:[19,11,36],to:[11,10,34],aim:[0,8,0],fov:53},
 {track:1,time:18,from:[0,6,34],to:[-4,7,32],aim:[0,8,0],fov:63},
 {track:1,time:24,from:[-30,8,5],to:[-34,9,8],aim:[1,8,0],fov:67},
 {track:1,time:30,from:[-11,12,39],to:[-8,13,44],aim:[0,8,0],fov:54},
]
const hook=`
renderer.setAnimationLoop(null)
const captureCamera=animateCamera
let film,wireScene
animateCamera=(time,dt)=>{
 if(!film)return captureCamera(time,dt)
 const {from,to,aim,fov,wide,u}=film
 camera.position.fromArray(from).lerp(new V().fromArray(to),u)
 camera.lookAt(...aim);camera.fov=fov;camera.near=.12;camera.updateProjectionMatrix()
 resolution.value=canvas.height/(2*Math.tan(fov*Math.PI/360))
 overview.visible=false;homeMix.value=wide?.28:0
}
window.captureConcert=async(shot,elapsed,first)=>{
 film={...shot,u:elapsed/6};home=false;flight=null;seated=false
 if(shot.wire){
  if(!wireScene){
   wireScene=new T.Scene();wireScene.background=new T.Color(0x07101c)
   rig.updateMatrixWorld(true)
   rig.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||o.material?.transparent||!o.geometry?.attributes.position)return
    const edges=new T.LineSegments(new T.EdgesGeometry(o.geometry,26),new T.LineBasicMaterial({color:0x7e9cc0,transparent:true,opacity:.38}))
    edges.matrix.copy(o.matrixWorld);edges.matrixAutoUpdate=false;wireScene.add(edges)
   })
  }
  animateCamera(0,0);renderer.render(wireScene,camera)
 }else{
  if(track!==tracks[shot.track])selectTrack(shot.track)
  if(video.readyState<1){video.preload='auto';await new Promise((ok,fail)=>{video.addEventListener('loadedmetadata',ok,{once:true});video.addEventListener('error',fail,{once:true})})}
  const target=shot.time+elapsed
  if(Math.abs(video.currentTime-target)>.001){
   const ready=new Promise(ok=>video.addEventListener('seeked',ok,{once:true}));video.currentTime=target;await ready
  }
  prepare();wall.setScreen(texture,track.layout);texture.needsUpdate=true
  if(first){showLighting();wall.update(8)}
  lastTime=10000+elapsed*1000-200;render(10000+elapsed*1000)
 }
 return canvas.toDataURL('image/jpeg',.94).split(',')[1]
}`

async function capture(){
 await fs.mkdir(output,{recursive:true})
 const browser=await chromium.launch({args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:640,height:296}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
  await page.route('**/@vite/client*',r=>r.fulfill({contentType:'text/javascript',body:'export function createHotContext(){return {accept(){},prune(){}}};export function updateStyle(){};export function removeStyle(){}'}))
  await page.route('**/main.js*',async r=>{const resp=await r.fetch();await r.fulfill({response:resp,body:await resp.text()+hook})})
  await page.goto(`${url}/?lab=1`)
  await page.waitForFunction(()=>window.captureConcert)
  for(let i=0;i<shots.length;i++){
   const count=process.env.CONCERT_TEST?2:6*fps
   const pending=[]
   for(let n=0;n<count;n++){
    const file=path.join(output,`${i}-${String(n).padStart(3,'0')}.jpg`)
    if(!process.env.CONCERT_TEST&&await fs.stat(file).catch(()=>null))continue
    pending.push(n)
   }
   // Re-warm lifted panels on the first captured frame of a resumed shot too.
   for(const n of pending){
    const file=path.join(output,`${i}-${String(n).padStart(3,'0')}.jpg`)
    const elapsed=process.env.CONCERT_TEST?n*5.8:n/fps
    const data=await page.evaluate(([shot,t,first])=>window.captureConcert(shot,t,first),[shots[i],elapsed,n===pending[0]])
    await fs.writeFile(file,Buffer.from(data,'base64'))
    if(errors.length)throw Error(errors[0])
   }
   console.log(`Shot ${i+1}/${shots.length}: ${pending.length} new frames (${count} total)`)
  }
 }finally{await browser.close()}
}
capture().catch(e=>{console.error(e);process.exitCode=1})
