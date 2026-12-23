const {execFileSync}=require('node:child_process')
const fs=require('node:fs')
const path=require('node:path')

const ffmpeg=process.env.FFMPEG??'ffmpeg'
const font=process.env.CONCERT_FONT??'/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
const fps=Number(process.env.CAPTURE_FPS??5)
const frames=process.argv[2]??'.tmp/concert-frames'
const output=process.argv[3]??'exports/concert-trailer.mp4'
const captions=['四面舞台','赣州 · 场馆全景','灯光亮起','内场 · 正面','内场 · 侧面','万兽之王']
const clips=[]
const run=args=>execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'})
const label=(text,size,x,y,color='0xf6ead6',extra='')=>
 `drawtext=fontfile=${font}:text='${text}':fontsize=${size}:fontcolor=${color}:x=${x}:y=${y}:shadowcolor=black@0.75:shadowx=1:shadowy=2${extra}`
fs.mkdirSync(path.dirname(output),{recursive:true})
for(const [i,caption] of captions.entries()){
 const clip=path.join(frames,`edit-${i}.mp4`),filters=[
  'tpad=stop_mode=clone:stop_duration=0.5','minterpolate=fps=30:mi_mode=blend',
  'scale=1280:592:flags=lanczos','setsar=1','vignette=angle=PI/8',
 ]
 if(i===0)filters.push('fade=t=in:d=0.6')
 if(i<5){
  filters.push('drawbox=x=54:y=481:w=42:h=2:color=0xddae77:t=fill')
  filters.push(label(`0${i+1}  /  赣州百场`,16,54,495,'0xddae77'))
  filters.push(label(caption,28,54,524))
 }else{
  filters.push('drawbox=x=0:y=0:w=iw:h=ih:color=black@0.45:t=fill')
  filters.push(label('万 兽 之 王',76,'(w-tw)/2',220))
  filters.push('drawbox=x=605:y=328:w=70:h=1:color=0xddae77:t=fill')
  filters.push(label('薛之谦巡回演唱会  /  赣州站',23,'(w-tw)/2',350,'0xddae77'))
  filters.push('fade=t=out:st=5.1:d=0.9')
 }
 run(['-framerate',String(fps),'-i',path.join(frames,`${i}-%03d.jpg`),'-vf',filters.join(','),'-t','6',
  '-c:v','libx264','-crf','17','-preset','fast','-pix_fmt','yuv420p',clip])
 clips.push(`file '${path.basename(clip)}'`)
}
const list=path.join(frames,'edit-list.txt');fs.writeFileSync(list,`${clips.join('\n')}\n`)
run(['-f','concat','-safe','0','-i',list,'-i','media/yexin.mp4','-map','0:v:0','-map','1:a:0',
 '-af','afade=t=in:d=0.65,afade=t=out:st=34:d=2','-t','36','-c:v','copy','-c:a','aac','-b:a','128k','-movflags','+faststart',output])
console.log(output)
