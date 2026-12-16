import * as T from 'three'
import {feeding} from './feeding.js'
import {bowlGarden} from './garden.js'
import {pond,wallpaperPose} from './pond.js'
import {stars} from './stars.js'
import {screen} from './water.js'
const {sin,cos,PI,atan,min,max}=Math
export const loopSeconds=8
const tau=2*PI
const common=`
varying vec2 v;
uniform sampler2D base;
uniform int place;
uniform vec2 fit,offset,tapAt;
uniform float phi,aspect,age;
vec2 coord(vec2 q){return (q-.5)*fit+.5+offset;}
float ring(vec2 p, float phase){
  float d=length(p);
  float a=fract(phase);
  return sin((d-.29*a)*161.)*exp(-abs(d-.29*a)*27.)*sin(3.14159*a);
}
float waterWave(vec2 q){
  return sin(52.*q.x+sin(64.*q.y-phi*2.)+phi*2.)+cos(57.*q.y-phi+sin(19.*q.x+phi));
}
// Sky reflected in the open water, with less fill near the shaded banks.
// Use the same colour response for both the bed and the layer above the fish.
vec3 pondLight(vec3 c,vec2 q){
  float l=dot(c,vec3(.24,.61,.15));
  float water=smoothstep(.012,.16,c.g-c.r)*smoothstep(.024,.16,c.b);
  float sky=1.-smoothstep(.26,.66,length((q-vec2(.54,.55))*vec2(1.14,.86)));
  float opening=.34+.66*water;
  float patchLight=sin(12.*q.x+5.*q.y+.37*sin(phi))*sin(15.*q.y-7.*q.x+.28*cos(phi));
  vec3 clear=mix(c,vec3(.74*c.r+.26*c.g,c.g,.78*c.b+.22*c.g),opening);
  clear=pow(max(clear,vec3(0.)),vec3(.772,.756,.73));
  float reflection=opening*(.28+.22*sky+.069*patchLight);
  reflection*=smoothstep(.015,.19,l)*(1.-smoothstep(.34,.8,l));
  vec3 light=mix(vec3(.41,.894,.941),vec3(.655,1.,.884),smoothstep(.12,.54,l));
  vec3 result=mix(clear,light,reflection);
  return result+vec3(.094,.076,.032)*smoothstep(.4,.84,l);
}
vec2 ripple(vec2 xy){
  vec2 delta=(xy-tapAt)*vec2(aspect,1.);
  if(place==3&&age<2.1){
    delta.y*=1.2;
    return normalize(delta+vec2(.00001))*ring(delta,age/2.1)*.004;
  }
  if(age<1.48)return normalize(delta+vec2(.00001))*ring(delta,age*.66)*.006;
  return vec2(0.);
}
`
const plate=common+`
void main(){
  vec2 q=coord(v);
  vec3 c;
  if(place==1){
    c=texture2D(base,q).rgb;
    c+=vec3(.09,.078,.044)*pow(max(0.,sin(q.x*39.+phi*2.+sin(q.y*27.))),16.)*smoothstep(.93,1.,c.r);
  }else if(place==2){
    vec2 a=q;
    a.y+=.0058*waterWave(q)*smoothstep(.695,.825,q.y);
    a.x+=.007*sin(phi+49.*q.y+cos(42.*q.x+phi))*smoothstep(.695,.83,q.y);
    c=texture2D(base,a).rgb;
    float ray=sin(32.*q.x-7.*q.y+sin(phi)*1.1);
    float glow=pow(max(0.,1.-abs(q.x-.526)*2.),3.);
    c+=vec3(.071,.12,.13)*glow*pow(.5+.5*ray,4.)*smoothstep(.0,.72,q.y);
  }else{
    vec2 a=q;
    float w=waterWave(q);
    a.x+=w*.00135;
    a.y+=.00135*waterWave(q.yx+.5);
    float r=ring((q-vec2(.377,.76))*vec2(1.,1.31),phi/6.283185*2.);
    r+=ring((q-vec2(.334,.244))*vec2(1.,1.47),phi/6.283185+.4);
    a+=vec2(r*.003,r*.004);
    c=pondLight(texture2D(base,a).rgb,a);
    c+=r*vec3(.047,.051,.044);
    c+=smoothstep(.66,.95,c.g)*vec3(.076,.07,.044)*max(0.,w);
  }
  gl_FragColor=vec4(c,1.);
}`
const finish=common+`
uniform sampler2D layer;
uniform vec2 pixel;
void main(){
  vec2 q=coord(v);
  vec2 disturbance=ripple(v);
  if(place==1){
    // Keep the glass rim and the table stationary when food hits the surface.
    float inside=1.-smoothstep(.148,.184,abs(q.x-.5));
    disturbance*=inside*smoothstep(.263,.323,q.y)*(1.-smoothstep(.658,.681,q.y));
  }
  vec2 p=v+disturbance;
  float w=waterWave(q);
  if(place==3)p+=vec2(.00075*w,.0012*waterWave(q.yx));
  vec3 c=texture2D(layer,p).rgb;
  vec2 d=pixel*.57;
  c=c*.54+.115*(texture2D(layer,p+d).rgb+texture2D(layer,p-d).rgb+
    texture2D(layer,p+d*vec2(1.,-1.)).rgb+texture2D(layer,p+d*vec2(-1.,1.)).rgb);
  if(place==1){
    vec3 b=texture2D(base,q).rgb;
    c=mix(c,b,.1452*smoothstep(.86,.989,b.r));
  }else if(place==2){
    vec3 b=vec3(0.);
    for(int i=0;i<9;i++){
      float ang=2.4*float(i);
      b+=max(vec3(0.),texture2D(layer,p+vec2(cos(ang)/aspect,sin(ang))*(.004+.0014*float(i))).rgb-.48);
    }
    c+=.071*b;
  }else{
    vec3 reflected=pondLight(texture2D(base,q).rgb,q);
    c=mix(c,reflected,.07+.081*smoothstep(.62,.94,reflected.g));
    c+=vec3(.07,.066,.052)*smoothstep(1.4,1.96,w);
    if(age<2.1){
      vec2 delta=(v-tapAt)*vec2(aspect,1.2);
      float r=length(delta)-.29*age/2.1+.00125*w;
      float crest=cos(245.*r)*exp(-abs(r)*48.);
      float shine=.72+.24*dot(normalize(delta+vec2(.00001)),vec2(.6,.8))+.07*w;
      c+=vec3(.191,.203,.16)*(max(crest,0.)+.39*min(crest,0.))*shine
        *smoothstep(.0,.13,age)*(1.-smoothstep(.55,2.1,age));
    }
  }
  gl_FragColor=vec4(c,1.);
}`
function bubbles(uniforms){
  const geom=new T.BufferGeometry()
  let seeds=[]
  for(let i=0;i<238;i++){
    seeds.push(.5+.5*sin(i*174.814), ((i*3783)%637)/637, ((i*873)%431)/431)
  }
  geom.setAttribute('position',new T.Float32BufferAttribute(seeds,3))
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,vertexShader:`
    uniform int place;
    uniform float phi,aspect;
    uniform vec2 fit,offset,pixel;
    varying float alpha;
    void main(){
      float t=fract(phi/6.283185+position.y);
      float x=position.x;
      float y=t;
      float size=pow(position.z,4.);
      alpha=sin(t*3.14159)*(.15+.55*size);
      if(place==2){
        x=.5+.33*(x-.5)+.038*sin(phi*2.+position.z*53.);
        y=.035+.688*t;
      }else{
        x=.5+(x-.5)*.29+.005*sin(phi*3.+position.z*46.);
        y=.329+.292*t;
        if(position.z<.948)alpha=0.;
        alpha*=.48;
      }
      gl_Position=vec4(((vec2(x,y)-.5-offset)/fit)*2.,.52,1.);
      gl_PointSize=(.0015+size*(place==2?.007:.004))/pixel.y;
    }`,fragmentShader:`
    varying float alpha;
    void main(){
      vec2 a=gl_PointCoord-.5;
      float k=.61*exp(-abs(length(a)-.37)*19.)+1.26*exp(-length(a+vec2(.12,.215))*9.);
      gl_FragColor=vec4(.923,1.,1.,alpha*k);
    }`})
  const points=new T.Points(geom,mat)
  points.frustumCulled=false
  points.renderOrder=8
  return points
}
// The live scene and the clean wallpaper share the same models and lighting.
export function destinations(textures,target){
  const stage=new T.Scene(),post=new T.Scene()
  const cam=new T.PerspectiveCamera(2*Math.atan(.4)*180/PI,1,1,350)
  cam.position.z=125
  const images=[null,textures.bowl,textures.dream,textures.creek]
  const u={base:{value:null},layer:{value:target.texture},place:{value:0},fit:{value:new T.Vector2()},offset:{value:new T.Vector2()},
    phi:{value:0},aspect:{value:1},pixel:{value:new T.Vector2()},tapAt:{value:new T.Vector2()},age:{value:5}}
  const air=bubbles(u),meal=feeding(),starlight=stars(),pool=pond()
  const garden=bowlGarden(u)
  let lastMeal=-20
  stage.add(screen(u,plate),air,meal.bits,starlight.mesh,garden.group)
  post.add(screen(u,finish))
  function tap(x,y,place,now,tool='feed'){
    if(place===1){
      const ar=u.aspect.value,sy=u.fit.value.y
      const dx=(x-.5)*ar*sy,dy=(y-.5)*sy-.026
      if(dx*dx/.099+dy*dy/.079>1.05)return false
      if(tool==='feed'){
        meal.offer(x,y);lastMeal=now
      }else if(!garden.add(tool,dx*100,dy*100,now))return 'full'
      y=.5+.183/sy
      x=.5+max(-.177,min(.177,dx))/(sy*ar)
    }
    if(place===2)starlight.scatter(x,y,now)
    if(place===3)pool.gather(x,y)
    u.tapAt.value.set(x,y)
    return true
  }
  function draw(renderer,place,bag,seconds,age=5,clean=false,arrival=10){
    const {width,height}=renderer.domElement
    let ar=width/height
    cam.aspect=ar;cam.updateProjectionMatrix()
    let p=tau*(seconds%loopSeconds)/loopSeconds
    u.phi.value=p;u.place.value=place;u.aspect.value=ar;u.age.value=age
    u.pixel.value.set(1/width,1/height)
    u.base.value=images[place];air.visible=place!==3
    const fit=u.fit.value,off=u.offset.value
    off.set(0,0)
    if(place===1){
      let sy=max(clean?.926:1,.72/ar)
      fit.set(ar*sy/1.5,sy)
      off.y=clean?0:-.026
    }else if(place===2){
      fit.set(min(1,.54+ar*.438),.995)
    }else{
      fit.set(min(1,ar*1.14)*.993,min(1,1.3/ar)*.993)
      off.y=ar>1.45?.037:0
    }
    meal.begin(place,bag,seconds-lastMeal,clean,ar,height,fit.y)
    garden.draw(place,seconds,clean)
    starlight.draw(place,seconds,ar,clean,loopSeconds)
    if(place===3&&!clean)pool.step(arrival,bag,ar)
    const n=bag.length
    const positions=[
      [],[[0,0]],
      [[-.195,.125],[.192,-.147]],
      [[-.209,-.138],[.193,-.148],[.008,.212]],
      [[-.173,.231],[.201,-.24],[.192,.126],[-.215,-.132]],
      [[-.194,.207],[.205,-.204],[-.016,.014],[.174,.29],[-.21,-.265]],
      [[-.155,.237],[.203,-.22],[.132,.042],[-.134,-.299],[.189,.319],[-.229,-.027]]
    ][n]
    const wideGrid=[
      [[-.238,.177],[.239,-.169],[.212,.19],[-.211,-.184]],
      [[-.25,.191],[.213,-.22],[.014,.027],[.279,.185],[-.203,-.185]],
      [[-.284,.122],[.21,-.252],[-.009,.269],[-.233,-.238],[.258,.093],[.011,-.083]]
    ]
    const seats=(n>=4&&(place===1||place===2&&ar>1))?wideGrid[n-4]:positions
    bag.forEach((f,i)=>{
      const fish=f.fish
      if(fish.group.parent!==stage)stage.add(fish.group)
      fish.group.visible=true
      const [a,b]=seats[i], phase=p+(i?i*2.31:.36)
      let x,y,z=4+i*6,size,tilt,turn,roll=.056*sin(3*phase),light=1,fog=0
      const speed=phase+.138*sin(phase*2.)+.083*sin(phase+f.seed)
      const proportion=n<4?1:.83+.021*f.sz
      if(place===3){
        const pose=clean?wallpaperPose(p,i,n,ar,f.seed):pool.pose(f,arrival,n,ar)
        fish.pose({...pose,z,time:p,size:pose.size*proportion,water:[.19,.546,.5]})
        return
      }
      if(place===1){
        const tall=f.kind===9
        const sizeFactor=tall?.74:f.kind===11?.88:1
        const ww=.51,hh=.31
        const wiggle=n===1?.186:n===2?.086:n===3?.056:n===4?.084:.067
        const px=.5+(a+wiggle*sin(speed))*ww/1.5
        const py=.465+(b+(n===1?.111:n<=3?.061:.045)*cos(phase*2+.8)+.012*sin(phase+f.seed))*hh
        x=(px-.5-off.x)*ar*100/fit.x
        y=(py-.5-off.y)*100/fit.y
        size=[0,.161,.124,.108,.105,.093,.088][n]*100*sizeFactor/fit.y
        turn=PI/2-atan(5.95*cos(speed))
        tilt=.11*cos(2.*phase)
        light=.986
      }else if(place===2){
        const wide=min(ar,1.54)
        x=(a*.96+(n===1?.172:n<4?.082:.078)*sin(speed))*wide*100
        y=-7+54*b+(n<4?6.4:3.5)*sin(phase+.11)+1.65*cos(phase*2)
        size=min(14,ar*21)*(n===1?1:n<4?.778:.69)*(1+.105*sin(2*phase))
        turn=PI/2-atan(3.5*cos(speed))
        tilt=.42*cos(phase+.235)+.184*sin(phase*2)
        light=1.12+.14*cos(phase)
      }
      if(place===2 && arrival<2.6 && !clean){
        const t=min(1,max(0,(arrival-i*.13)/1.88))
        const s=t*t*(3-2*t)
        x*=.18+.82*s
        y=-55*(1-s)+y*s
        tilt+=(1-s)*(cos(turn)>=0?1.03:-1.03)
        size*=.4+.6*s
      }
      const pose={x,y,z,size:size*proportion,tilt,roll,turn,beat:.69+.09*sin(phase*2),time:p,phase:phase*5+f.seed,fog,light,water:[.04,.32,.19]}
      meal.move(f,pose)
      fish.pose(pose)
    })
    renderer.setRenderTarget(target);renderer.clear();renderer.render(stage,cam)
    renderer.setRenderTarget(null);renderer.clear();renderer.render(post,cam)
  }
  function reset(){lastMeal=-20;meal.reset();starlight.reset();pool.reset()}
  return {draw,tap,reset,garden}
}
