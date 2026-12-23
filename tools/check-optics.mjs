import assert from 'node:assert/strict'
import {Vector2,Vector3} from 'three'
import {lightField,screenStop} from '../bounce.js'
import {stage,liftMax,portrait} from '../stage-layout.js'
import {projectors} from '../projectors.js'
import {Scene} from 'three'

const lift=new Vector2(),dir=new Vector3(0,0,-12)
const stop=y=>screenStop(new Vector3(0,y,14),dir,lift)
assert.equal(stop(4),(14-stage.screenDepth/2)/12)
lift.set(0,liftMax)
assert.equal(stop(8),1)
assert.ok(stop(4)<1)
lift.setScalar(liftMax)
assert.equal(stop(4),1)
for(const x of [-portrait.x,portrait.x])for(const z of [-portrait.z,portrait.z]){
 const t=screenStop(new Vector3(x,7,z-5),new Vector3(0,0,10),lift)
 assert.ok(Math.abs(t-.5)<1e-6)
}

lift.setScalar(0)
const field=lightField({value:1},[],lift),pixels=field.map.image.data
const origin=new Vector3(0,12,11),down=new Vector3(0,-15,0)
assert.ok(field.cast(origin,new Vector3(0,-15,-12),1,1,1,1,1)<.3)
field.finish()
assert.ok(!pixels.some(Boolean))
const hit={}
const riser=lightField({value:1},[{x:32,z:0,w:4,d:6,rows:6,eastWest:true}])
const crossing=riser.trace(new Vector3(26,.8,0),new Vector3(12,0,0),hit)
assert.equal(hit.kind,1)
assert.ok(crossing>.35&&crossing<.65)
field.trace(new Vector3(0,13,0),new Vector3(0,10,0),hit)
assert.equal(hit.kind,0)
field.trace(new Vector3(0,13,34),new Vector3(0,12,0),hit)
assert.equal(hit.kind,2)
field.trace(new Vector3(0,6,22),new Vector3(0,0,20),hit)
assert.equal(hit.kind,1)
field.trace(new Vector3(0,6,14),dir,hit)
assert.equal(hit.kind,3)
const scene=new Scene(),corner=new Vector3(stage.screenWidth/2-.1,6,14)
const lamps=projectors(scene,[{origin:corner,dir}],[],{value:1},field)
lamps.start(1,true,0)
lamps.set(0,new Vector3(1,1,1),0,1,0,corner,dir,new Vector3(1,0,0),.1,3)
lamps.end()
const uv=scene.children.find(c=>c.geometry.attributes.heading).geometry.attributes.uv
assert.ok(uv.getY(1)<.5&&uv.getY(2)===1)
function overlap(colors){
 field.reset()
 for(const rgb of colors){
  const t=field.cast(origin,down,1,10,...rgb)
  assert.ok(Math.abs(t-(12-stage.deck)/15)<.002)
 }
 field.finish()
 return pixels.slice()
}
const colors=[[1,0,0],[0,.6,0]],first=overlap(colors)
assert.ok(first.some((v,i)=>i%4===0&&v>200&&v>first[i+1]&&first[i+1]>0&&first[i+2]===0))
assert.deepEqual(overlap(colors.reverse()),first)
const incoming=field.directions[0].image.data
assert.ok(incoming.some((v,i)=>i%4===1&&v>200&&v>incoming[i-1]))
field.reset()
field.finish()
assert.ok(!pixels.some(Boolean))
assert.ok(!incoming.some(Boolean))
field.cast(origin,new Vector3(6,-15,0),1,1,1,1,1)
field.finish()
assert.ok(incoming.some((v,i)=>i%4===0&&incoming[i+3]>100&&v<incoming[i+3]*.4))
console.log('PASS: lift gap, screen edge, riser, roof, bowl, direction, hue, order and reset')
