// Run from project root: node --experimental-default-type=module tools/check-lighting.mjs
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3} from 'three'
import {lightingDesk} from '../choreography.js'
import {shapeBeam} from '../formations.js'

const zones=Array.from({length:7},()=>new Vector3())
const desk=lightingDesk(zones,new Vector3(),new Vector3(),new Vector3(),{value:1})
const read=path=>readFileSync(path,'latin1')
for(const id of ['opening','fenzhuan','yiwai','peiniquliulang']){
 const opening=id==='opening',rate=opening?12:15
 const lighting=read(`${opening?'':'media/'}${id}-lights.bin`),pulse=read(`media/${id}-pulse.bin`)
 const frames=lighting.length/(opening?21:64),track={id,rate,lighting,pulse}
 assert(Number.isInteger(frames)&&frames>0,`${id}: unexpected lighting stride`)
 assert(Math.abs(frames/rate-pulse.length/30)<1,`${id}: lighting and audio clocks differ`)
 const formations=new Set()
 for(let i=0;i<frames;i++){
  const show=desk(track,i/rate),{phrase}=show
  formations.add(`${phrase.top}/${phrase.base}`)
  if(opening){
   assert(show.banks.every(b=>b>=0&&b<=1))
   assert(show.pigments.every(v=>v.toArray().every(Number.isFinite)))
   if(show.time>=531&&show.time<540.3){
    assert.equal(show.master,0);assert.equal(show.laser,0)
    assert(zones.every(v=>v.lengthSq()===0))
   }
   if(!phrase.laser)assert.equal(show.laser,0)
  }
  for(const zone of [1,6]){
   const p={gain:1,width:2,soft:0,bank:.5,white:new Vector3(1,1,1)},d=new Vector3(0,12,15)
   const ray={origin:new Vector3(12,zone===1?17:2,13),zone,angle:.4,power:.6}
   shapeBeam(show,ray,i,d,new Vector3(),p)
   assert([p.gain,p.width,p.soft,...d,...zones[zone]].every(Number.isFinite),`${id}: invalid beam at ${i}`)
   if(zone===6&&id==='yiwai')assert(d.y>=10)
   if(phrase.top==='off'&&phrase.base==='off')assert.equal(p.gain,0)
  }
 }
 assert(formations.size>(opening?40:10))
 const seek=()=>JSON.stringify(desk(track,37.25))
 const saved=seek();desk(track,193);assert.equal(seek(),saved)
 console.log(id,frames,'frames,',formations.size,'roof/apron pairs')
}
