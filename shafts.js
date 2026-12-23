import * as T from 'three'

// Sample the same drifting air volume across neighbouring beams.
export const airGLSL=`uniform float optics;
 float phaseGain(float mu){
  // Mild forward scattering, with a bounded peak when facing a fixture.
  float q=max(.25,1.25-mu);
  float hg=.75*inversesqrt(q)/q;
  return .39+.53*hg/(1.+.15*hg);
 }
 // Beam power spreads over a disc while the visible scattering path grows
 // across its chord. A finite emitting aperture bounds the near field.
 float beamTransmission(float path,float radius,float chord){
  float column=.48+1.24*chord/(.43+chord);
  return 1.39*column*exp(-.014*path)/(.84+.75*radius*radius);
 }
 float density(vec3 p,float time){
  vec3 v=p*vec3(.31,.52,.29)+time*vec3(.22,-.11,.08);
  float eddy=sin(v.x+sin(v.z))*cos(v.y+.7*sin(v.x*.83));
  float veil=sin(2.6*v.z+v.y+eddy*2.)+.41*cos(5.*v.y+2.*v.x);
  float layer=.83+.25*exp(-.024*abs(p.y-4.)*abs(p.y-4.));
  return layer*(.91+.29*eddy+.105*veil)*exp(-.009*distance(cameraPosition,p));
 }`

// One camera-facing scattering slice per fixture, driven by the lens shader itself.
export function ledShafts(rig,emitters,uniforms,program){
 const cueMotion=uniforms.sequence?`
   if(sequence==1.){
    sweep=.14*sin(a*4.+tempo()*.34);wave=.28+.26*wave;
   }else if(sequence==2.){
    sweep=.75*sin(tempo()*.7+floor(a*3.)*1.57);
    wave=pow(.5+.5*cos(floor(signalData.x*48.)*1.571-tempo()*1.5),4.);
   }else if(sequence==3.){
    sweep=(mod(floor(signalData.x*48.),2.)*2.-1.)*(.77+.33*sin(tempo()*.52));
    wave=.45+.52*wave;
   }else if(sequence==4.){
    sweep=sin(a*2.+tempo()*.32);wave=.48+.42*cos(a*3.-tempo()*.41);
   }`:''
 const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 geometry.instanceCount=emitters.length
 for(const [key,size] of [['source',3],['axis',3],['signalData',4]]){
  geometry.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(emitters.flatMap(e=>e[key])),size))
 }
 const vertexShader=`attribute vec3 source,axis;attribute vec4 signalData;uniform float optics;
  varying vec3 scatter,world,beamUV,heading;
  ${program}
  void main(){
   vec3 rgb=emission();
   float a=signalData.x*6.283185;
   float sweep=sin(a*3.-tempo()*.51+.36*sin(tempo()*.27+a));
   float wave=pow(.5+.5*cos(a*6.-tempo()+source.y*.39),4.);
   if(optics>.5){
    float bank=floor(signalData.x*36.);
    float pan=bank*1.0472-tempo()*.47+source.y*.37;
    sweep=.78*sin(pan+.28*sin(pan*2.))+.22*sweep;
    wave=.72*pow(.5+.5*cos(pan*1.5),3.)+.28*wave;
   }
   ${cueMotion}
   float low=1.-step(4.,source.y),up=step(17.2,source.y);
   float pitch=mix(-.68+.23*sweep,.44+.39*sweep,up);
   pitch=mix(pitch,.19+.27*wave+.09*sweep,low);
   if(low>.5&&neon>.01)pitch=max(pitch,.68+.34*wave);
   vec3 tangent=vec3(-axis.z,0.,axis.x);
   vec3 dir=normalize(axis+tangent*(.52*sweep+.16*sin(a*9.+tempo()*.33))+vec3(0.,pitch,0.));
   float reach=mix(8.,23.,wave)+beat*4.;
   heading=dir*reach;
   vec3 side=normalize(cross(dir,cameraPosition-source)+vec3(.00001));
   float bankVariation=optics*sin(source.x*.49+source.z*.38+source.y*.6);
   float width=mix(.068,reach*(.033+.029*wave)*(1.+.19*bankVariation),uv.y);
   // Trim the sub-pixel halo without rescaling the visible beam profile.
   float lateral=width*(uv.x*2.-1.)*mix(1.,.82,optics);
   world=source+dir*reach*uv.y+side*lateral;
   beamUV=vec3(lateral,uv.y,width);
   scatter=rgb/(1.+.58*length(rgb))*(.16+.52*wave+.10*beat)*(.72+.28*abs(dot(dir,normalize(cameraPosition-source))));
   if(optics>.5)scatter*=(.36+.86*wave)*(1.-.21*bankVariation);
   gl_Position=max(scatter.r,max(scatter.g,scatter.b))<.001?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(world,1.);
  }`
 const material=new T.ShaderMaterial({uniforms:{airTime:uniforms.clock,...uniforms},vertexShader,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
  fragmentShader:`uniform float clock,airTime;varying vec3 scatter,world,beamUV,heading;
   ${airGLSL}
   void main(){
    float x=beamUV.x/beamUV.z,t=beamUV.y;
    float dust=dot(world,vec3(.63,.81,.39))-.54*clock;
    float air=.84+.12*sin(dust+.9*sin(world.z*.7+clock*.29))+.065*sin(2.47*dust+world.x);
    float core=exp(-x*x*34.);
    float profile=.74*core+.42*exp(-x*x*6.5)+.105*exp(-x*x*2.8);
    float fade=(1.-smoothstep(.36,1.,t))/(1.+3.6*t);
    if(optics>.5){
     float mu=dot(normalize(heading),normalize(cameraPosition-world));
     float chord=beamUV.z*sqrt(max(0.,1.-x*x)/max(.09,1.-mu*mu));
     air=density(world,airTime)*phaseGain(mu);
     profile=(.58*exp(-x*x*23.)+.48*exp(-x*x*5.))*(1.-smoothstep(.65,.82,abs(x)));
     fade=(1.-smoothstep(.5,1.,t))*beamTransmission(length(heading)*t,beamUV.z,chord)*.39;
    }
    gl_FragColor=vec4(scatter+vec3(.14*length(scatter)*core),air*profile*fade*smoothstep(.4,2.5,distance(cameraPosition,world)));
   }`})
 material.forceSinglePass=true
 const beams=new T.Mesh(geometry,material);beams.frustumCulled=false;rig.add(beams)
}
