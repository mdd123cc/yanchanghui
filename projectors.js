import * as T from 'three'
import {airGLSL} from './shafts.js'

export function projectors(scene,rays,laserOrigins,optics,field){
 const count=rays.length,geometry=new T.BufferGeometry(),lenses=new T.BufferGeometry()
 function attribute(g,key,length,size,dynamic=true){
  const value=new T.BufferAttribute(new Float32Array(length*size),size)
  if(dynamic)value.setUsage(T.DynamicDrawUsage)
  g.setAttribute(key,value);return value
 }
 const position=attribute(geometry,'position',count*6,3),color=attribute(geometry,'lightColor',count*6,3),shape=attribute(geometry,'shape',count*6,3)
 const heading=attribute(geometry,'heading',count*6,3)
 const uv=attribute(geometry,'uv',count*6,2),indices=[]
 const edgeOrigin=new T.Vector3(),edgeRay=new T.Vector3()
 const banks=rays.map(({origin:o},i)=>Math.sin(o.x*.27+o.z*.36+o.y*.17)*.67+.33*Math.sin(i*13.1))
 const lensPosition=attribute(lenses,'position',count+laserOrigins.length,3,false),lensColor=attribute(lenses,'lightColor',count+laserOrigins.length,3)
 const lensAxis=attribute(lenses,'lensAxis',lensPosition.count,3)
 const housing=new T.InstancedMesh(new T.CylinderGeometry(.23,.27,.48,8),new T.MeshStandardMaterial({color:0x35343a,roughness:.49,metalness:.65}),lensPosition.count)
 const glass=new T.CircleGeometry(.17,8).rotateX(-Math.PI/2),emission=new T.InstancedBufferAttribute(lensColor.array,3).setUsage(T.DynamicDrawUsage)
 glass.setAttribute('lightColor',emission)
 const faces=new T.InstancedMesh(glass,new T.ShaderMaterial({
  vertexShader:`attribute vec3 lightColor;varying vec3 rgb;void main(){rgb=lightColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 rgb;void main(){gl_FragColor=vec4(vec3(.09,.09,.11)+rgb,1.);}`}),lensPosition.count)
 const dummy=new T.Object3D(),axis=new T.Vector3(0,1,0),direction=new T.Vector3()
 function aim(i,origin,dir){
  direction.copy(dir).normalize()
  lensAxis.setXYZ(i,direction.x,direction.y,direction.z)
  dummy.quaternion.setFromUnitVectors(axis,direction)
  dummy.position.copy(origin);dummy.updateMatrix();faces.setMatrixAt(i,dummy.matrix)
  dummy.position.addScaledVector(direction,-.244);dummy.updateMatrix();housing.setMatrixAt(i,dummy.matrix)
 }
 for(let i=0;i<lensPosition.count;i++){
  const ray=rays[i],origin=ray?.origin??laserOrigins[i-count]
  aim(i,origin,ray?.dir??origin);lensPosition.setXYZ(i,origin.x,origin.y,origin.z)
  if(!ray)continue
  const q=i*6
  for(let j=q;j<q+2;j++)indices.push(j,j+3,j+1,j+3,j+4,j+1)
 }
 geometry.setIndex(indices)
 const blend={transparent:true,depthWrite:false,blending:T.AdditiveBlending}
 const clock={value:0}
 const beams=new T.Mesh(geometry,new T.ShaderMaterial({...blend,side:T.DoubleSide,uniforms:{clock,optics},
  vertexShader:`attribute vec3 lightColor,shape,heading;varying vec2 v;varying vec3 profile,rgb,world,axis;
   void main(){axis=heading;v=vec2((uv.x*2.-1.)*shape.z,uv.y);world=position;rgb=lightColor;profile=shape;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v;varying vec3 profile,rgb,world,axis;uniform float clock;
   ${airGLSL}
   void main(){
    float d=v.x/max(.001,profile.z),r=d*d,t=v.y;
    if(optics>.5){
     vec3 view=cameraPosition-world;
     vec3 sight=normalize(view);
     float mu=dot(normalize(axis),sight);
     float phase=phaseGain(mu);
     float core=exp(-r*mix(44.,10.,profile.y));
     float cone=(.64*core+.52*exp(-r*mix(9.,4.,profile.y))+.13*exp(-3.*r))*(1.-smoothstep(.6,1.,abs(d)));
     float path=t*length(axis);
     // Integrate across the visible chord of the cone, with a finite path
     // near the axis so looking into a lamp does not wash out the frame.
     float chord=profile.z*sqrt(max(0.,1.-r)/max(.09,1.-mu*mu));
     vec3 offset=sight*min(2.4,chord*.48);
     float air=density(world,clock);
     if(chord>.6)air=mix(air,density(world+offset,clock),.5*smoothstep(.6,1.6,chord));
     float transmittance=beamTransmission(path,profile.z,chord);
     float fade=(1.-smoothstep(.72,1.,t))*smoothstep(.35,2.3,length(view));
     float intensity=profile.x*phase*cone*fade*transmittance*air;
     vec3 light=rgb+vec3(.045*core*length(rgb)*exp(-.35*path));
     gl_FragColor=vec4(light,intensity/(1.+.85*intensity));return;
    }
    float core=exp(-r*mix(48.,15.,profile.y));
    float skirt=.47*exp(-r*8.)+.15*exp(-r*3.);
    float drift=dot(world,vec3(.41,.73,.24))-.81*clock;
    float air=.91+.085*sin(drift+sin(world.z*.83+clock*.37))+.05*sin(drift*2.9+world.x);
    float fade=(1.-smoothstep(.48,1.,t))/(1.+t*2.2);
    float f=(core*.78+skirt)*fade*air;
    gl_FragColor=vec4(rgb+vec3(.14*length(rgb)*core*(1.-t)),profile.x*f);}` }));beams.material.forceSinglePass=true
 const pixelScale={value:0}
 const points=new T.Points(lenses,new T.ShaderMaterial({...blend,uniforms:{pixelScale,optics},
  vertexShader:`uniform float pixelScale,optics;attribute vec3 lightColor,lensAxis;varying vec3 rgb;void main(){vec4 p=modelViewMatrix*vec4(position,1.);
   float aim=max(0.,dot(lensAxis,normalize(cameraPosition-position)));
   float flare=pow(aim,12.);
   gl_Position=projectionMatrix*p;gl_PointSize=clamp(pixelScale*(1.68+optics*flare*1.85)/max(1.,-p.z),3.,40.);
   rgb=lightColor*mix(1.,.14+.59*aim+.72*flare,optics);}`,
  fragmentShader:`varying vec3 rgb;void main(){vec2 q=gl_PointCoord-.5;float r=dot(q,q);
   float core=exp(-r*420.),halo=.58*exp(-r*78.)+.13*exp(-r*16.);
   float flare=.16*exp(-abs(q.y)*78.-abs(q.x)*5.);
   gl_FragColor=vec4(rgb+vec3(.33*core*length(rgb)),core+halo+flare);}` }))
 housing.instanceMatrix.setUsage(T.DynamicDrawUsage);faces.instanceMatrix.setUsage(T.DynamicDrawUsage)
 beams.frustumCulled=housing.frustumCulled=faces.frustumCulled=false;scene.add(housing,faces,beams,points)
 return {start(resolution,visible,time){
  field.reset()
  clock.value=time
  beams.visible=points.visible=housing.visible=faces.visible=visible;pixelScale.value=resolution
 },set(i,rgb,white,power,soft,origin,end,side,startWidth,endWidth){
  const r=rgb.x+(.94-rgb.x)*white,g=rgb.y+(.94-rgb.y)*white,b=rgb.z+(1-rgb.z)*white
  aim(i,origin,end)
  const bank=banks[i]*optics.value
  endWidth*=1.+bank*.16
  power*=1.-bank*.17
  const stop=field.cast(origin,end,endWidth,power,r,g,b)
  const gain=Math.min(2.2,power*3.4)
  lensColor.setXYZ(i,r*gain,g*gain,b*gain)
  for(let j=0;j<6;j++){
   const across=j%3-1,k=i*6+j
   let f=j<3?stop:0
   if(j<3&&across&&optics.value&&endWidth>.85){
    edgeOrigin.copy(origin).addScaledVector(side,across*startWidth)
    edgeRay.copy(end).addScaledVector(side,across*(endWidth-startWidth))
    f=field.trace(edgeOrigin,edgeRay)
   }
   const radius=startWidth+(endWidth-startWidth)*f,w=across*radius
   // Keep the original path fraction: a nearby occluder must not pull the far fade forward.
   uv.setXY(k,.5+.5*across,f)
   position.setXYZ(k,origin.x+end.x*f+side.x*w,origin.y+end.y*f+side.y*w,origin.z+end.z*f+side.z*w)
   heading.setXYZ(k,end.x,end.y,end.z)
   color.setXYZ(k,r,g,b);shape.setXYZ(k,power,soft,radius)
  }
 },clear(i){
  lensColor.setXYZ(i,0,0,0)
  for(let j=0;j<6;j++)position.setXYZ(i*6+j,0,0,0)
 },laser(i,rgb,strength){lensColor.setXYZ(i+count,rgb.x*strength,rgb.y*strength,rgb.z*strength)},end(){
  field.finish()
  uv.needsUpdate=lensAxis.needsUpdate=heading.needsUpdate=position.needsUpdate=color.needsUpdate=shape.needsUpdate=lensColor.needsUpdate=emission.needsUpdate=true
  housing.instanceMatrix.needsUpdate=faces.instanceMatrix.needsUpdate=true
 }}
}
