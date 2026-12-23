import {spawn} from 'node:child_process'
import {readFile,writeFile,unlink} from 'node:fs/promises'

// Truss, roof wash, left/right stands, left/right apron, audience.
const shots={
 fenzhuan:{main:[353,222,741,173,353,329,741,329],side:[1005,240,1154,209,1005,477,1154,513],zones:[[310,132,410,36],[355,169,305,37],[139,302,169,80],[853,272,113,109],[356,388,210,76],[597,388,287,70],[498,465,318,84]]},
 yiwai:{main:[394,265,885,265,394,376,885,376],side:[14,359,132,346,37,506,151,480],zones:[[345,218,589,33],[120,132,1021,60],[25,234,230,34],[1035,231,226,37],[306,447,306,70],[670,445,304,71],[324,526,615,37]]},
 peiniquliulang:{main:[479,269,931,278,479,403,931,414],side:[6,2,129,8,4,202,127,181],zones:[[435,236,511,30],[350,190,578,43],[317,384,143,63],[1008,360,143,59],[443,449,206,47],[676,445,214,49],[371,532,573,71]]},
}
const ffmpeg=process.env.FFMPEG||'ffmpeg'
function run(args,onData){
 return new Promise((resolve,reject)=>{
  const child=spawn(ffmpeg,['-hide_banner','-loglevel','error',...args],{stdio:['ignore',onData?'pipe':'ignore','inherit']})
  child.on('error',reject);child.on('close',code=>code===0?resolve():reject(new Error(`FFmpeg exited with ${code}`)))
  if(onData)child.stdout.on('data',onData)
 })
}
function rectify(p,w,h){
 const [x,y]=[0,1].map(k=>Math.floor(Math.min(...p.filter((_,i)=>i%2===k))/2)*2)
 const [cw,ch]=[0,1].map((k)=>Math.ceil((Math.max(...p.filter((_,i)=>i%2===k))-(k?y:x)+2)/2)*2)
 const corners=p.map((n,i)=>`${i%2?'y':'x'}${i>>1}=${n-(i%2?y:x)}`).join(':')
 return `crop=${cw}:${ch}:${x}:${y},perspective=${corners}:sense=source:interpolation=cubic,scale=${w}:${h}:flags=lanczos,setsar=1`
}
function sampler(regions){
 const w=240,h=136,frame=Buffer.alloc(w*h*3),samples=[]
 const windows=regions.map(([x,y,r,b])=>[Math.round(x*w/1280),Math.round(y*h/720),Math.round((x+r)*w/1280),Math.round((y+b)*h/720)])
 const append=()=>{
  for(const [x,y,r,b] of windows){
   const sums=[0,0,0]
   for(let j=y;j<b;j++)for(let i=x;i<r;i++)for(let c=0;c<3;c++)sums[c]+=frame[(j*w+i)*3+c]**2
   for(const sum of sums)samples.push(Math.round(Math.sqrt(sum/((r-x)*(b-y)))))
  }
 }
 let used=0
 return {consume(chunk){
  for(let i=0;i<chunk.length;){
   const n=chunk.copy(frame,used,i,i+Math.min(frame.length-used,chunk.length-i));i+=n;used+=n
   if(used===frame.length){used=0;append()}
  }
 },finish(){if(used||!samples.length)throw new Error('Incomplete light samples');return Buffer.from(samples)}}
}
for(const name of process.argv.slice(2)){
 const {main,side,zones}=shots[name]
 let stabilize='',alternate=''
 const file=`scripts/${name}-${process.pid}.cmd`
 if(name==='peiniquliulang'){
  // Left LED translation from the fixed seating beside it, measured at 4 Hz.
  const motion=JSON.parse(await readFile('scripts/peiniquliulang-motion.json','utf8'))
  const commands=[]
  for(let i=0;i<motion.length*6;i++){
   const t=Math.max(0,(i-3)/6),j=Math.floor(t),a=motion[j],b=motion[j+1]??a
   const [x,y]=a.map((v,k)=>Math.round(v+(b[k]-v)*(t-j)))
   commands.push(`${(i/24).toFixed(6)} crop@near x ${Math.max(0,18+x)}, crop@near y ${340+y}, crop@right x ${Math.min(1178,1159+Math.round(x*1.1))}, crop@right y ${353+y};`)
  }
  await writeFile(file,commands.join('\n'))
  stabilize=`sendcmd=f=${file},split[l][r];[l]crop@near=134:206:18:340:exact=1,`
  // The near LED leaves the camera frame during this pan. Use the opposite LED then.
  alternate="[left];[r]crop@right=96:122:1159:353:exact=1,scale=134:192:flags=lanczos,setsar=1[right];[left][right]overlay=enable='between(t,289,298.6)'"
 }
 const crop=`[0:v]fps=24,split[m][s];[m]${rectify(main,480,192)}[wall];[s]${stabilize}${rectify(side,134,192)}${alternate}[portrait];[wall][portrait]hstack[atlas]`
 const light=sampler(zones)
 await Promise.all([
  run(['-y','-threads','2','-i',`${name}.mp4`,'-filter_complex_threads','2','-filter_complex',crop,'-map','[atlas]','-map','0:a:0','-c:v','libx264','-threads','3','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-c:a','copy','-movflags','+faststart',`media/${name}-panels.mp4`]),
  run(['-threads','2','-i',`${name}.mp4`,'-an','-vf','fps=8,scale=240:136','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],light.consume).then(()=>writeFile(`media/${name}-lights.bin`,light.finish())),
 ]).finally(()=>stabilize?unlink(file):undefined)
 console.log(`${name}: exported screen atlas and light samples`)
}
