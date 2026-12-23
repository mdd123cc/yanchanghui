import {Vector3,MathUtils} from 'three'
import {formation} from './formations.js'

const {smoothstep,lerp,clamp}=MathUtils
const peak=v=>Math.max(v.x,v.y,v.z)
// Seconds, transition length, wash, aerial beams, apron beams, laser, mist, spectrum, motion.
const scenes={
 fenzhuan:[
  [0,0,0xe62745,.08,.12,.1,.17,0,'veil'],[5,.6,0xff573f,.24,.35,.32,.22,0,'veil'],
  [17,1,0xe9182a,.1,.21,.53,.13,0,'veil'],[47,1,0xff253e,.16,.3,.26,.16,0,'veil'],
  [60,.6,0xff5156,.52,.55,.65,.24,0,'veil'],[79,.8,0xff2029,.19,.36,.47,.16,0,'veil'],
  [93,3,0xff8a88,.21,.18,.12,.11,0,'veil'],[109,2,0xffc9bc,.34,.17,0,.085,0,'veil'],
  [118,1.8,0xd13c43,.015,.03,0,.025,0,'black'],[132,1,0xff3842,.46,.3,.06,.06,0,'crown'],
  [149.9,.4,0xff1c27,.88,1.32,1,.15,0,'cross'],[151.2,1,0xee0c16,.24,.79,.88,.13,0,'cross'],
  [174,.7,0xff2428,.78,1.04,1.06,.14,0,'cross'],[183,1,0xff1725,.89,.88,1.24,.11,0,'crown'],
  [211,2,0xff5146,.36,.53,.41,.16,0,'veil'],[226,.8,0xff1537,.66,1.06,1.18,.12,0,'cross'],
  [238,.55,0xf32a54,.94,1.14,1.35,.1,0,'crown'],[251,.8,0x982333,.025,.02,0,.016,0,'black'],[254,.3,0x000000,0,0,0,0,0,'black']],
 yiwai:[
  [0,0,0xffdfa4,.22,.27,0,.06,0,'white'],[1.4,.45,0x7094c9,.02,.08,0,.02,0,'black'],
  [5,1,0xe04c94,.51,.96,.09,.105,.72,'prism'],[12,2,0x9358ff,.38,1.15,.08,.11,1,'prism'],
  [51,2,0xf8639b,.2,.77,.04,.1,.65,'carpet'],[94,.8,0xff1474,.28,.47,0,.11,0,'carpet'],
  [108,.4,0xff3091,.56,1.24,.16,.13,.93,'prism'],[118,2,0x9257ff,.5,1.14,.14,.12,1,'prism'],
  [157,.65,0xffdfaa,.16,.4,0,.088,0,'white'],[175.1,.25,0x479fff,1.3,1.22,.36,.18,.32,'cross'],
  [177.8,1,0xe68dff,1.08,1.28,.43,.14,.91,'cross'],[212,1,0xff92c9,.91,1.03,.25,.14,.82,'cross'],
  [249,1,0x9769fd,.37,1.13,.08,.145,.89,'carpet'],[269,.8,0x59318d,.12,.4,0,.05,.44,'carpet'],[271,.5,0,0,0,0,0,0,'black']],
 peiniquliulang:[
  [0,0,0x6498da,.01,.03,0,.018,0,'solo'],[6,2,0xff8741,.19,.13,0,.06,0,'ember'],
  [47,3,0xaf69dc,.1,.31,0,.09,0,'tide'],[64,3,0x536dd1,.04,.17,0,.045,0,'tide'],
  [84,2,0x793e47,.01,.05,0,.018,0,'solo'],[94,1,0xdd7049,.14,.27,0,.06,0,'ember'],
  [112,3,0x8c6fe4,.11,.29,0,.07,0,'tide'],[130,4,0x3c6df3,.12,.38,0,.083,0,'tide'],
  [161,3,0x578bff,.23,.34,0,.075,0,'tide'],[201,4,0x4665ac,.07,.19,0,.05,0,'tide'],
  [219,3,0x4b82ff,.38,.36,0,.096,0,'dawn'],[249,4,0x759bff,.56,.35,0,.11,0,'dawn'],
  [277,3,0x6396ff,.68,.48,0,.12,0,'dawn'],[315,3,0x659fff,.45,.29,0,.095,0,'dawn'],
  [326,2,0xf3916d,.11,.25,0,.056,0,'ember'],[350,3,0xb56965,.035,.1,0,.03,0,'solo'],[359,2,0x779bd1,0,0,0,.012,0,'solo']]
}
// Section changes from the wide shots. Interpolate through transitions, including after a seek.
const looks={
 opening:[[0,0xffbc74],[104,0xffb768],[137,0xff8235],[180,0xffde96],[264,0xffb463],[282,0xe6c6ff],
  [303,0x796aff],[326,0xf2dfff],[349,0x699dff],[430,0x3386ff],[506,0x6bbfff],[530,0x91bfff],
  [540,0xff1231],[595,0xf81539],[628,0xff5194],[638,0x889cff],[658,0xb77fff],[676,0xff193f],
  [720,0xd84388],[745,0xff2348],[781,0xee86ce],[795,0xd40920],[811,0xff172d],[824,0xb1c7ff],
  [849,0xff324d],[880,0xff1735],[894,0x749fff],[910,0x80aeff],[924,0xff2061],[951,0xef517d],[967,0x7e9aff]],
}
for(const cues of Object.values(looks))for(const cue of cues){
 const c=cue[1];cue[1]=new Vector3(c>>16,(c>>8)&255,c&255).divideScalar(255)
}
function sample(data,index,stride,channel){
 const f=Math.min(index,data.length/stride-1),i=Math.floor(f)*stride+channel
 return lerp(data.charCodeAt(i),data.charCodeAt(Math.min(i+stride,data.length-stride+channel)),f%1)
}
export function lightingDesk(zones,tint,sticks,rhythm,optics){
 const accent=new Vector3(),levels=new Float32Array(7)
 const pigments=Array.from({length:10},()=>new Vector3())
 const banks=new Float32Array(10),warm=new Vector3(1,.69,.38),ice=new Vector3(.32,.57,1)
 const color=(v,n)=>v.set(n>>16,(n>>8)&255,n&255).divideScalar(255)
 const next=new Vector3()
 return ({id,lighting,rate,pulse},time)=>{
  const opening=id==='opening',diamond=id==='fenzhuan',neon=id==='yiwai',stride=opening?21:64
  const phrase=optics.value?formation(id,time):null
  let motion,fade=1,sky,fan,laser=0,mist,rainbow=0,blackout=0,solo=0
  if(opening){
   const cues=looks[id];accent.copy(cues[0][1])
   for(let i=1;i<cues.length;i++)accent.lerp(cues[i][1],smoothstep(time,cues[i-1][0],cues[i][0]))
   if(phrase)blackout=smoothstep(time,530.25,530.8)*(1-smoothstep(time,540.3,541.45))
  }else{
   const list=scenes[id],i=list.findLastIndex(row=>time>=row[0]),row=list[i],prev=list[Math.max(0,i-1)]
   const t=row[1]?smoothstep(time,row[0],row[0]+row[1]):1,channel=k=>lerp(prev[k],row[k],t)
   color(accent,prev[2]).lerp(color(next,row[2]),t)
   motion=t<.5?prev[8]:row[8];sky=channel(3);fan=channel(4);laser=channel(5);mist=channel(6);rainbow=channel(7)
   const weight=name=>lerp(Number(prev[8]===name),Number(row[8]===name),t)
   blackout=weight('black');solo=weight('solo')
   fade=Math.min(1,peak(accent)*1.5)
   for(let j=0;j<10;j++){
    const lamp=pigments[j]
    for(let c=0;c<3;c++)lamp.setComponent(c,sample(lighting,time*rate,stride,34+j*3+c))
    const high=peak(lamp),pedestal=Math.min(lamp.x,lamp.y,lamp.z)*.52
    lamp.subScalar(pedestal).divideScalar(Math.max(1,high-pedestal))
    banks[j]=smoothstep(sample(lighting,time*rate,stride,24+j),12,154)
   }
  }
  const beat=sample(pulse,time*30,1,0)/255
  let attack=0
  for(let i=0;i<7;i++){
   const v=zones[i],offset=i*3
   let prior=0
   for(let c=0;c<3;c++){
    const raw=sample(lighting,time*rate,stride,offset+c)
    prior=Math.max(prior,sample(lighting,Math.max(0,time-.32)*rate,stride,offset+c))
    v.setComponent(c,raw)
   }
   const high=peak(v),low=Math.min(v.x,v.y,v.z)
   attack=Math.max(attack,smoothstep(high-prior,5,52))
   levels[i]=smoothstep(high,opening?13:9,opening?142:102)**.62
   // Remove the camera's black pedestal before normalizing hue, not after dimming.
   v.subScalar(low*.57).divideScalar(Math.max(1,high-low*.57))
   v.lerp(accent,(diamond?.65:.24)+.27*(1-levels[i]))
   if(motion==='dawn')v.lerp(i===0?warm:ice,i===0?.71:.54)
   if(motion==='white')v.lerp(warm,.54)
   v.multiplyScalar((opening?.105+.91*levels[i]:fade*(.018+.86*levels[i]))/Math.max(.3,peak(v)))
  }
  const [roof,canopy,left,right,a,b,floor]=zones
  const energy=.32*levels[0]+.18*levels[1]+.25*(levels[4]+levels[5])
  const hit=Math.min(1,beat*.8+attack*.68)
  tint.addVectors(a,b).multiplyScalar(.42).addScaledVector(roof,.16)
  sticks.copy(floor).multiplyScalar(.42).addScaledVector(tint,.39).addScaledVector(canopy,.19)
  sticks.divideScalar(Math.max(.01,peak(sticks))).lerp(accent,diamond?.64:.23)
  sticks.multiplyScalar((.48+.31*levels[6]+.23*energy+.22*hit)/Math.max(.001,peak(sticks)))
  const balance=clamp((right.length()+b.length()-left.length()-a.length())*1.6,-1,1)
  if(!opening){
   for(let j=0;j<3;j++)sticks.setComponent(j,sample(lighting,time*rate,stride,21+j))
   const high=peak(sticks)
   sticks.divideScalar(Math.max(1,high)).lerp(accent,diamond?.72:.23).multiplyScalar(fade*(.075+.57*smoothstep(high,9,104)+.14*hit))
   laser*=.42+.58*levels[6]+.27*hit
  }
  const after=t=>Math.max(0,time-t)
  let phase=diamond?time*3.4+after(150)*3.2+after(226)*1.7:
   neon?time*2.65+after(120)*.95+after(175)*1.9:opening?time*.91-after(350)*.54+after(547)*2.27:time*.49+after(216)*.38+after(264)*.52-after(312)*.85
  if(opening&&phrase){
   // Continuous phase across tempo changes, derived from the media clock for seeks.
   phase=time*.82+after(103)*.88+after(151)*.68-after(220)*1.39+after(282)*2.2-after(345)*2.48+
    after(425)*.43-after(512)*.64+after(540.3)*3.37-after(630)*1.3+after(708)*1.14-after(794)*2.41+
    after(812)*3.17-after(884)*3.24+after(910)*2.91
   const cold=time>=345&&time<540.3,finale=time>=540.3
   // Reconstruct five upper and five lower banks from the seven recorded regions.
   for(let j=0;j<10;j++){
    const low=j>=5,u=(j%5-2)*.5,edge=Math.abs(u),wing=low?(u<0?4:5):(u<0?2:3)
    const center=low?6:0,luminance=lerp(levels[center],levels[wing],.27+.58*edge)
    const travel=phase*(low?-.86:1)+u*3.7+balance*1.4
    const chase=(.5+.5*Math.cos(travel))**3
    const gate=low?phrase.base:phrase.top
    banks[j]=gate==='off'?0:clamp((.18+.82*luminance)*(.56+.61*chase+.29*hit),0,1)
    const pigment=pigments[j].copy(zones[center]).lerp(zones[wing],.28+.59*edge)
    pigment.divideScalar(Math.max(.08,peak(pigment))).lerp(accent,.26)
    if(time>=812&&time<884) pigment.lerp(low?ice:next.set(1,.055,.12),.44+.23*hit)
   }
   sky=(cold?.32:finale?.47:.18)+levels[1]*.58+levels[0]*.32+.42*attack
   fan=(cold?.24:.14)+.54*(levels[4]+levels[5])+.31*hit
   mist=(cold?.084:finale?.079:.052)+.042*energy
   laser=phrase.laser?phrase.strength*(finale?.56+.55*hit:.21+.28*hit):0
   if(cold){
    // Keep blue shafts readable against the dark screen without raising house lights.
    for(const i of [0,1,6])zones[i].lerp(ice,.16+.14*levels[i])
   }
   sticks.lerp(accent,.31).multiplyScalar(.82+.18*beat)
  }
  const drive=.18+.54*energy+.45*attack+.54*laser
  rhythm.set(hit,phase,drive)
  let wash=opening?1:motion==='black'?.18:diamond?.55:neon?.66:.48
  let room=1,master=1
  if(optics?.value){
   // Screen flashes can be bright in a blackout. Fade fixtures independently
   // of the video, using media time so that seeking restores the same cue.
   const exposure=smoothstep(energy,.035,.86)
   master=(1-(opening?1:.98)*blackout-.74*solo)*(.24+.76*smoothstep(energy,.015,.48))
   room=(.13+.75*exposure+.09*hit)*(1-.94*blackout-.71*solo)*fade
   wash=(opening?.85:diamond?.52:neon?.64:.46)*(.1+.9*room)
   for(const v of zones)v.multiplyScalar(master)
   tint.multiplyScalar(master);laser*=master;fade*=master
   const level=peak(sticks),target=opening?(.13+.6*exposure+.14*hit):(.18+.67*Math.sqrt(level)+.14*hit)
   sticks.lerp(accent,diamond?.48:.12).multiplyScalar(target/Math.max(.01,peak(sticks)))
   sticks.multiplyScalar((1-.71*blackout-.41*solo)*Math.min(1,peak(accent)*1.5))
  }
  const special=optics?.value&&diamond?blackout*smoothstep(time,117,121)*(1-smoothstep(time,131,133)):0
  return {time,phase,phrase,neon,pigments:opening&&!phrase?null:pigments,accent,energy,beat:hit,laser,rainbow,balance,rise:levels[0],motion,banks,fade,wash,room,master,special,
   sky:sky??.24+1.85*levels[1]+.32*hit,fan:fan??.24+1.68*levels[6]+.58*hit,
   haze:diamond?mist:0,mist:mist??.024+.056*energy,
   spread:diamond?1.45:neon?1.08:opening?.58+.49*energy:1.56}
 }
}
