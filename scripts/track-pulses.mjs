import {execFileSync} from 'node:child_process'
import {writeFile} from 'node:fs/promises'

// Bake the bass envelope so seeking, muting and mobile playback share one clock.
for(const name of ['opening','fenzhuan','yiwai','peiniquliulang']){
const pcm=execFileSync(process.env.FFMPEG||'ffmpeg',[
 '-v','error','-i',`media/${name}-${name==='opening'?'av':'panels'}.mp4`,'-vn','-ac','1','-af','highpass=f=38,lowpass=f=165',
 '-ar','1200','-f','s16le','pipe:1',
],{maxBuffer:2**22})
const pulse=[]
let average=.08,peak=0
for(let i=0;i+80<=pcm.length;i+=80){
 let power=0
 for(let j=i;j<i+80;j+=2)power+=(pcm.readInt16LE(j)/32768)**2
 const level=Math.sqrt(power/40)
 average+=.045*(level-average)
 peak=Math.max(peak*.82,Math.min(1,(level-average*.82)/(average*.86+.025)))
 pulse.push(Math.round(255*peak))
}
await writeFile(`media/${name}-pulse.bin`,Buffer.from(pulse))
}
