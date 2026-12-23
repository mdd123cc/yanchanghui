// Run with FFMPEG=/path/to/ffmpeg node tools/sample-tour.cjs from the project root.
const {spawn}=require('node:child_process')
const fs=require('node:fs')
// Coordinates in the 240x135 analysis image. Five segments follow each visible truss.
const shots=[
 ['粉钻','fenzhuan',[48,30,27,24,20,19],[58,79,81,84,86,86],[[52,14,32,10],[32,52,29,16],[159,47,25,24],[31,77,40,15],[132,71,31,11],[34,93,76,13]]],
 ['意外','yiwai',[63,42,42,42,42,42],[59,92,92,92,92,92],[[58,9,120,18],[31,73,29,21],[179,74,29,21],[61,95,54,10],[124,95,53,10],[41,106,55,9]]],
 ['陪你去流浪','peiniquliulang',[75,46,46,47,48,49],[62,102,102,101,100,99],[[35,46,34,18],[51,73,29,15],[183,73,25,15],[73,87,38,10],[124,86,41,10],[59,108,110,9]]]
]
function measure(frame,x,y,w,h){
 const sum=[0,0,0],hot=[0,0,0];let weight=0
 for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
  const p=(j*240+i)*3,k=(Math.max(frame[p],frame[p+1],frame[p+2])/255)**3
  weight+=k
  for(let c=0;c<3;c++){const v=frame[p+c];sum[c]+=v*v;hot[c]+=k*v}
 }
 return sum.map((s,c)=>Math.round(.68*Math.sqrt(s/(w*h))+.32*hot[c]/(weight+.8)))
}
function sample(frame,top,base,areas){
 const bands=[top,base].map(([x,...ys])=>ys.map((y,i)=>measure(frame,x+i*18,y-3,18,7)))
 const mean=bank=>bank[0].map((_,c)=>Math.round(bank.reduce((s,v)=>s+v[c],0)/5))
 const [sky,l,r,a,b,crowd]=areas.map(area=>measure(frame,...area))
 const lamps=bands.flat()
 return [...mean(bands[0]),...sky,...l,...r,...a,...b,...mean(bands[1]),...crowd,...lamps.map(rgb=>Math.max(...rgb)),...lamps.flat()]
}
async function extract([name,id,...areas]){
 const ff=spawn(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-threads','4','-i',name+'.mp4','-an','-vf','fps=15,scale=240:135','-pix_fmt','rgb24','-f','rawvideo','-'],{stdio:['ignore','pipe','inherit']})
 const done=new Promise((resolve,reject)=>{ff.on('error',reject);ff.on('close',resolve)})
 const frame=Buffer.alloc(240*135*3),values=[];let used=0
 for await(const chunk of ff.stdout)for(let i=0;i<chunk.length;){
  const n=chunk.copy(frame,used,i,i+frame.length-used);used+=n;i+=n
  if(used===frame.length){values.push(...sample(frame,...areas));used=0}
 }
 if(await done||used||!values.length)throw Error(name+' incomplete')
 fs.writeFileSync(`media/${id}-lights.bin`,Buffer.from(values));console.log(name,values.length/64,'frames')
}
;(async()=>{for(const shot of shots)await extract(shot)})()
