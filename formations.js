import {MathUtils} from 'three'

// Media seconds, roof formation, apron formation, laser geometry. The lower
// truss keeps the underlying wash and specials while these two layers move.
const score={
 fenzhuan:[
  [0,'silk','breath','horizon'],[12,'focus','silk','ribbon'],[24,'rim','breath','horizon'],
  [33,'silk','mirror','ribbon'],[43,'focus','breath','horizon'],[52,'rim','silk','ribbon'],
  [61,'focus','mirror','lattice'],[70,'silk','chase','ribbon'],[81,'rim','breath','horizon'],
  [93,'silk','mirror','ribbon'],[102,'focus','silk','horizon'],[109,'silver','silver'],
  [118,'off','off'],[132,'rim','breath'],[141,'steps','chase','horizon'],
  [149.9,'burst','burst','lattice'],[153,'steps','mirror','horizon'],[164,'scissor','chase','ribbon'],
  [174,'silver','burst','lattice'],[181,'steps','scissor','horizon'],[190,'mirror','burst','helix'],
  [200,'scissor','chase','lattice'],[211,'focus','silk','ribbon'],[220,'rim','breath','horizon'],
  [226,'burst','mirror','helix'],[232,'scissor','steps','lattice'],[238,'steps','burst','horizon'],
  [245,'silver','scissor','helix'],[251,'off','off']
 ],
 yiwai:[
  [0,'silver','focus'],[1.4,'off','off'],[5,'silver','prism'],[11,'rim','prism'],
  [23,'steps','mirror'],[34,'chase','prism'],[45,'mirror','chase'],[52,'rim','silk'],
  [65,'breath','mirror'],[76,'rim','prism'],[87,'chase','silk'],[94,'rim','breath'],
  [107,'focus','burst'],[112,'steps','prism'],[126,'mirror','chase'],[139,'chase','mirror'],
  [149,'rim','prism'],[157,'silver','breath'],[164,'rim','focus'],[172,'focus','silver'],
  [175.1,'burst','scissor','lattice'],[180,'scissor','mirror','ribbon'],[190,'steps','prism','horizon'],
  [201,'mirror','scissor','helix'],[212,'silver','mirror','lattice'],[223,'scissor','chase','ribbon'],
  [235,'burst','prism','helix'],[249,'rim','silk'],[258,'breath','prism'],[269,'rim','breath'],[271,'off','off']
 ],
 peiniquliulang:[
  [0,'off','off'],[6,'embers','breath'],[22,'focus','embers'],[36,'embers','silk'],
  [47,'tide','breath'],[58,'rim','tide'],[69,'breath','silk'],[84,'off','off'],
  [94,'embers','tide'],[112,'focus','silk'],[130,'tide','mirror'],[146,'breath','tide'],
  [161,'focus','tide'],[178,'tide','silk'],[193,'rim','breath'],[201,'breath','tide'],
  [219,'tide','mirror'],[234,'focus','silk'],[249,'embers','tide'],[263,'silver','breath'],
  [277,'embers','mirror'],[293,'focus','tide'],[305,'embers','silk'],[315,'tide','breath'],
  [326,'embers','breath'],[340,'focus','embers'],[350,'off','off']
 ],
 opening:[
  [0,'embers','breath'],[18,'lantern','silk'],[42,'focus','embers'],[65,'silk','lantern'],
  [88,'rim','embers'],[103,'lantern','mirror'],[119,'focus','chase'],[137,'rim','lantern'],
  [151,'silver','steps'],[160,'embers','mirror'],[174,'steps','lantern'],[181,'lantern','breath'],
  [199,'burst','chase'],[211,'silver','mirror'],[220,'embers','silk'],[238,'rim','breath'],
  [254,'lantern','steps'],[269,'silver','focus'],[282,'rim','off'],[288,'chase','steps'],
  [298,'blades','mirror','horizon'],[305,'burst','blades','lattice'],[315,'steps','chase'],
  [322,'silver','blades','ribbon'],[329,'focus','silk'],[345,'rim','breath'],
  [360,'cathedral','tide'],[379,'tide','focus'],[395,'focus','cathedral'],[410,'silk','tide'],
  [425,'cathedral','mirror','ribbon'],[438,'rim','tide'],[454,'focus','breath'],[469,'tide','silk'],
  [484,'cathedral','chase'],[500,'silver','tide'],[512,'rim','focus'],[524,'focus','off'],
  [530.8,'off','off'],[540.3,'iris','breath'],[547,'burst','scissor','lattice'],
  [557,'blades','chase','horizon'],[569,'silver','burst','ribbon'],[577,'steps','blades','lattice'],
  [589,'iris','mirror'],[605,'scissor','chase','helix'],[617,'blades','steps','horizon'],
  [632,'silver','mirror','ribbon'],[643,'mirror','cathedral'],[654,'tide','blades','helix'],
  [665,'chase','scissor','lattice'],[677,'rim','silk'],[690,'iris','steps','horizon'],
  [708,'blades','scissor','lattice'],[721,'cathedral','mirror'],[732,'focus','off'],
  [740,'burst','blades','helix'],[750,'steps','burst','lattice'],[765,'silver','chase','ribbon'],
  [778,'scissor','steps','helix'],[794,'iris','breath'],[805,'rim','off'],
  [812,'blades','silver','lattice'],[825,'steps','cathedral','ribbon'],[840,'iris','scissor','horizon'],
  [855,'burst','steps','helix'],[870,'silver','blades','lattice'],[884,'rim','tide'],
  [889,'cathedral','focus'],[901,'tide','mirror','ribbon'],[910,'blades','chase','helix'],
  [922,'scissor','mirror','lattice'],[938,'iris','burst','horizon'],[950,'silver','scissor','ribbon'],
  [962,'burst','silver','lattice'],[967,'rim','breath']
 ]
}

export function formation(id,time){
 const list=score[id],i=list.findLastIndex(c=>time>=c[0])
 const [start,top,base,laser]=list[i],next=list[i+1]?.[0]??Infinity
 const fade=id==='peiniquliulang'?1.9:top==='burst'?.14:id==='opening'&&time<282?1.55:.55
 const strength=MathUtils.smoothstep(time-start,0,fade)*MathUtils.smoothstep(next-time,0,Math.min(fade,.65))
 const pattern=['rim','silver','embers','lantern'].includes(top)?1:['burst','steps','chase'].includes(top)?2:['scissor','mirror','blades'].includes(top)?3:4
 return {top,base,laser,strength,pattern}
}

// Aim in the local tangent/normal frame of each face, including the short sides.
export function shapeBeam(show,ray,index,end,rgb,profile){
 const {origin:p,zone,angle}=ray,{phrase,phase,beat}=show
 const low=zone===6,kind=low?phrase.base:phrase.top
 const front=Math.abs(p.z)>12,sign=Math.sign(front?p.z:p.x)
 const u=(front?p.x/21:p.z/12),d=index%4<2?-1:1
 const t=phase*.48+sign*.7+(low?1.4:0),s=Math.sin(t),v=Math.sin(t-u*3.4)
 const chase=(.5+.5*Math.cos(phase*1.25-angle*4))**5
 const pair=(.5+.5*Math.sin(t*1.6+d*1.57))**2
 let pan=0,lift=16,reach=17,width=1,gain=1,soft=0,white=0
 switch(kind){
  case 'lantern':{
   const crest=Math.exp(-18*(Math.abs(u)-(.5+.46*s))**2)
   pan=-u*6+2*v;lift=low?13:-16;reach=5+3*crest;width=2.9;soft=.84;gain=.08+1.14*crest;white=.32*crest;break
  }
  case 'cathedral':{
   const arc=Math.cos(u*3.14+t*.61)
   pan=-u*(front?24:15)+3*s;lift=23+6*arc;reach=3+3*v;width=.98;gain=.21+.85*(.5+.5*arc)**2;white=.29;break
  }
  case 'iris':{
   const open=.5+.5*Math.sin(t*.73)
   pan=u*(41*open-21);lift=low?18:10+14*open;reach=7+11*open;width=.64+.86*open;gain=.28+pair*.73+.42*beat;break
  }
  case 'blades':{
   const bank=Math.floor((u+1)*4),swing=Math.sin(t+bank*.85)
   pan=17*swing;lift=low?17+5*swing:-15+6*swing;reach=15;width=.58;gain=.13+1.37*(.5+.5*Math.cos(bank*1.57-phase))**3;white=bank%2===0?.57:.04;break
  }
  case 'off':gain=0;break
  case 'rim':gain=.08+.22*chase;lift=6;reach=8;width=2;break
  case 'breath':pan=u*8;lift=11+v*4;reach=10;width=4.6;soft=1;gain=.22+.28*(.5+.5*v);break
  case 'silk':pan=-u*12+8*v;lift=low?15:-14;reach=8+4*s;width=4.1;soft=.95;gain=.17+.76*chase;break
  case 'focus':pan=-u*(front?21:12)+4*s;lift=low?15:-17;reach=low?8:3;width=1.5;gain=.14+.91*Math.exp(-7*(u-.67*s)**2);white=.49;break
  case 'silver':pan=u*12+3*s;lift=low?18:-18;reach=14;gain=.44+.72*pair;white=.84;width=.83;break
  case 'mirror':pan=u*(8+15*s);lift=16+6*Math.cos(t);gain=.32+.76*Math.abs(u)+.29*beat;width=1.25;break
  case 'steps':pan=7*s;lift=20+7*d;reach=12;gain=.06+1.52*(.5+.5*Math.cos(Math.round(u*4)*1.57-phase*1.5))**6;width=.76;break
  case 'burst':pan=u*(12+17*beat);lift=24-10*Math.abs(u);reach=18;gain=.51+.76*beat+.42*chase;white=.34*beat;width=.86;break
  case 'scissor':pan=d*(12+9*s)-9*u;lift=low?16+5*v:-14+5*v;reach=18;gain=.3+.87*pair;white=d>0?.38:0;width=.71;break
  case 'chase':pan=12*v;lift=18+8*s;gain=.06+1.55*chase;width=1.12;break
  case 'prism':pan=14*u+4*s;lift=14+4*v;reach=15;width=2.8;soft=.63;gain=.42+.27*pair;break
  case 'embers':pan=4*v;lift=low?12:-15;reach=7;width=2;soft=.58;gain=.11+.65*chase;rgb.set(1,.58,.24);break
  case 'tide':pan=10*v;lift=low?12+4*v:-14;reach=12+4*s;width=3.2;soft=.89;gain=.22+.52*(.5+.5*v);rgb.set(.22+.21*pair,.5+.25*pair,1);break
 }
 const w=kind==='off'?1:phrase.strength
 end.x=MathUtils.lerp(end.x,front?pan:sign*reach,w)
 end.y=MathUtils.lerp(end.y,lift,w)
 end.z=MathUtils.lerp(end.z,front?sign*reach:pan,w)
 if(low&&show.neon)end.y=Math.max(10,end.y)
 if(white)rgb.lerp(profile.white,white*w)
 profile.width=MathUtils.lerp(profile.width,width,w)
 profile.soft=MathUtils.lerp(profile.soft,soft,w)
 profile.gain=MathUtils.lerp(profile.gain,gain*ray.power*(low?show.fan:show.sky)*show.fade*(.45+.82*profile.bank),w)
}
