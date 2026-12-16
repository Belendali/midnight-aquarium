import * as T from 'three'
import {screen} from './water.js'
import {loopSeconds} from './destinations.js'

const {PI,sin,cos,atan,min,max}=Math
const mix=(a,b,s)=>a+(b-a)*s
const step=(start,end,t)=>{
  const v=max(0,min(1,(t-start)/(end-start)))
  return v*v*(3-2*v)
}

// The small foreground prop and the full-screen destination use the same water,
// actual caught models, and film. All coordinates here are measured from below.
const film=`
varying vec2 v;
uniform sampler2D store,sky,plastic,shoal;
uniform vec4 frame;
uniform vec2 tapAt;
uniform float phi,aspect,focus,impact,age,visibility,detail;
uniform float swing,slosh;
uniform bool stocked;
float wave(vec2 p){
  return .55*sin(32.*p.x+2.*phi+sin(25.*p.y+phi))+.45*cos(24.*p.y-phi+sin(p.x*13.-2.*phi));
}
vec3 background(vec2 at){
  float k=smoothstep(.24,.96,focus);
  vec3 town=vec3(0.);
  if(k<1.){
    // Ease toward the counter and throw the tanks out of focus behind the bag.
    vec2 s=mix(at,vec2(.86,.21),focus*.46);
    float lod=log2(1.+float(textureSize(store,0).y)*.020*focus);
    town=textureLod(store,s,lod).rgb;
    if(focus>.001){
      vec2 vec=vec2(.0,1.);
      for(int j=0;j<8;j++){
        vec=mat2(-.73737,.67549,-.67549,-.73737)*vec;
        town+=textureLod(store,s+vec*vec2(1./aspect,1.)*(.006+.011*sqrt(float(j)))*focus,lod).rgb;
      }
      town=town/9.;
    }
  }
  if(k==0.)return town;
  // Sample the uninterrupted sky on the two sides of the photo.
  vec2 cloud=vec2((at.x-.5)*min(aspect,1.9)*.58+.5,at.y);
  cloud+=vec2(.018*sin(phi),.013*cos(phi));
  vec2 l=vec2(.02+.335*clamp(cloud.x*1.41,0.,1.),cloud.y);
  vec2 r=vec2(.65+.335*clamp((cloud.x-.27)*1.36,0.,1.),cloud.y);
  vec3 air=mix(texture2D(sky,l).rgb,texture2D(sky,r).rgb,smoothstep(.28,.74,cloud.x));
  return mix(town,air,k);
}
void main(){
  vec2 p=(v-frame.xy)/frame.zw+.5;
  // Inverse rotation around the tied neck, in physical image units.
  vec2 pivot=vec2(.5,.678),ratio=vec2(.635,1.);
  float cs=cos(swing),sn=sin(swing);
  p=pivot+(mat2(cs,-sn,sn,cs)*((p-pivot)*ratio))/ratio;
  vec3 base=background(v);
  if(min(p.x,p.y)<.009||max(p.x,p.y)>.991){
    gl_FragColor=vec4(base,1.);return;
  }
  // Tiny deformation of the meniscus and a damped impulse as a fish goes in.
  float splash=exp(-impact*3.65);
  float surface=exp(-abs(.366-p.y)*36.);
  float surge=.008*sin(9.*p.x+phi)+splash*.054*cos(15.*p.x-16.*impact);
  p.y+=surge*surface;
  p.y+=slosh*(p.x-.5)*exp(-abs(.363-p.y)*11.);
  vec2 d=(v-tapAt)*vec2(aspect,1.);
  if(age<1.5)p+=normalize(d+.00001)*.012*sin(124.*length(d)-20.*age)*exp(-19.*abs(length(d)-age*.157))*(1.-age*.66);
  vec4 foil=textureLod(plastic,p,max(0.,detail-.23));
  float a=foil.a;
  if(a<.035){gl_FragColor=vec4(base,1.);return;}
  float sub=1.-smoothstep(.345,.372,p.y);
  float glint=smoothstep(.77,.974,max(foil.r,foil.g));
  float bend=wave(p);
  vec2 refractOffset=frame.zw*((p-.5)*vec2(-.11,-.085)+.006*vec2(bend,wave(p.yx)));
  vec3 behind=background(v+refractOffset);
  vec3 c=mix(base,behind,smoothstep(.045,.235,a)*(.23+.77*sub));
  // Scatter a little of the overhead fluorescence in the water. Preserve the
  // silhouette of the aquarium behind the folds, even at the small scale.
  float water=sub*smoothstep(.025,.255,a);
  vec3 blue=mix(vec3(.52,.825,.94),vec3(.77,.96,1.),focus);
  c=mix(c,blue,water*mix(.46,.19,focus));
  float inner=1.-smoothstep(.70,.96,p.y);
  float fold=a*(.32+.26*a+.27*glint)*mix(.95,.75,inner);
  c=mix(c,foil.rgb*vec3(1.01,1.055,1.11),fold);
  if(stocked&&sub>.001){
    vec2 fishUV=(p-vec2(.5,.2))/vec2(.836,.309)+.5;
    fishUV.y+=.003*bend+.006*splash*sin(13.*p.x+impact*22.);
    vec4 fish=textureLod(shoal,clamp(fishUV,vec2(.001),vec2(.999)),max(0.,detail+.08));
    fish*=smoothstep(.04,.21,a)*sub;
    // WebGL blends translucent fin edges using premultiplied alpha.
    c=c*(1.-fish.a)+fish.rgb;
    for(int i=0;i<10;i++){
      float id=float(i);
      float t=fract(phi*.318309886+id*.38196);
      vec2 b=vec2(.5+.31*sin(id*8.63)+.009*cos(phi*4.+id),.064+.287*t);
      float dst=length((p-b)*vec2(.74,1.));
      float halo=1.-smoothstep(.0004,.0026,abs(dst-.0039));
      c+=vec3(.32,.48,.5)*halo*sin(t*3.14159)*water;
    }
  }
  float shine=smoothstep(.52,.93,a)*(.067+.31*glint)*(1.-.38*focus);
  c+=shine*foil.rgb*(.83+.17*bend);
  if(foil.r>foil.g*1.7)c=mix(c,foil.rgb,a);
  c+=.039*water*pow(max(0.,bend),4.);
  if(age<1.6)c+=vec3(.135,.065,.008)*exp(-age*2.8)*min(1.,age*18.)*(water+glint*.68)*a*2.;
  gl_FragColor=vec4(mix(base,c,visibility),1.);
}`

// Home ranges in the local (200 x 100) water volume. The upper lanes are
// narrower because the folded sides of the bag slope inward.
const lanes=[
  [],[[0,0]],[[-38,13],[39,-14]],
  [[-43,-14],[39,-19],[4,21]],
  [[-31,20],[40,-21],[35,13],[-41,-14]],
  [[-38,19],[43,-18],[0,-1],[37,26],[-41,-24]],
  [[-33,22],[43,-19],[26,3],[-31,-27],[36,27],[-46,-3]]
]
function swim(f,i,n,p){
  const [a,b]=lanes[n][i]
  const cycle=p+(i?i*2.31:.36)
  const t=cycle+.138*sin(cycle*2)+.083*sin(cycle+f.seed)
  const width=[0,36,19,14,17,13,14][n]
  const height=[0,12,8,6.5,6,5.5,5][n]
  return {
    x:a+width*sin(t),y:b+height*cos(cycle*2+.8)+1.44*sin(cycle+f.seed),
    turn:PI/2-atan(5.95*cos(t)),tilt:.13*cos(cycle*2),
    size:[0,74,53,46,42,37,35][n]*(f.kind===9?.73:f.kind===11?.885:1)*(n<4?1:.83+.021*f.sz),
    roll:.056*sin(3*cycle),phase:cycle*5+f.seed,beat:.73+.11*sin(cycle*2)
  }
}
export function createCarry(textures,store){
  const stage=new T.Scene(),layer=new T.Scene()
  const cam=new T.PerspectiveCamera(2*Math.atan(.4)*180/PI,2,1,360)
  cam.position.z=125
  const target=new T.WebGLRenderTarget(960,480,{
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthBuffer:true
  })
  const u={
    store:{value:store},sky:{value:textures.sky},plastic:{value:textures.bag},shoal:{value:target.texture},
    aspect:{value:1},phi:{value:0},frame:{value:new T.Vector4()},impact:{value:10},
    stocked:{value:false},focus:{value:0},visibility:{value:1},tapAt:{value:new T.Vector2()},age:{value:10},detail:{value:0},
    swing:{value:0},slosh:{value:0}
  }
  layer.add(screen(u,film))
  let last=-100,newFish=null,launch=0,hoverTurn=0,anchor
  let impulse=0,lean=0,side=1,contact=0
  const amplitude=matchMedia('(prefers-reduced-motion: reduce)').matches?.05:.177
  function measure(){
    const r=document.getElementById('pack').getBoundingClientRect()
    anchor={x:r.left+r.width/2,y:innerHeight-r.top+1,width:r.width}
  }
  function arrived(f,t,turn,phase){
    last=t;newFish=f;hoverTurn=turn;launch=phase
  }
  function frame(W,H,t,zoom,focus,clean=false){
    const p=2*PI*t/loopSeconds
    const delta=clean?10:t-last
    const bounce=delta<2?.055*sin(delta*13)*Math.exp(-delta*3):0
    const width=anchor.width*(.72+.28*zoom)*(1+bounce)
    const height=width/.736
    const closeHeight=min(H*(clean?.826:.766),W*(clean?1.385:1.22))
    const h=mix(height,closeHeight,focus)
    const w=mix(width,closeHeight*.635,focus)
    const dx=(.0065*sin(p)+.022*bounce)*w
    const dy=.0062*h*cos(p*2)
    return {
      x:(mix(anchor.x,W*.5,focus)+dx)/W,
      y:(mix(anchor.y+height*.5,H*(clean?.5:.521),focus)+dy+sin(focus*PI)*H*.037)/H,
      w:w/W,h:h/H
    }
  }
  function draw(renderer,bag,t,{zoom=1,focus=1,visibility=1,age=9,clean=false}={}){
    const W=clean?renderer.domElement.width:innerWidth,H=clean?renderer.domElement.height:innerHeight
    const p=2*PI*(t%loopSeconds)/loopSeconds
    const box=frame(W,H,t,zoom,focus,clean)
    const elapsed=clean?10:t-last,n=bag.length
    u.frame.value.set(box.x,box.y,box.w,box.h)
    u.detail.value=Math.log2(textures.bag.image.width/(box.w*renderer.domElement.width))
    u.aspect.value=W/H;u.phi.value=p;u.stocked.value=!!n;u.impact.value=elapsed
    u.visibility.value=visibility;u.focus.value=focus;u.age.value=age
    const hit=age<2.8&&!clean&&focus===1
    const decay=hit?Math.exp(-1.86*age):0
    const angle=decay*(lean*cos(9.6*age)+impulse*sin(9.6*age))
    u.swing.value=angle
    u.slosh.value=.57*angle+decay*.063*side*sin(14*age)
    if(n){
      bag.forEach((f,i)=>{
        if(f.fish.group.parent!==stage)stage.add(f.fish.group)
        f.fish.group.visible=true
        const pose=swim(f,i,n,p)
        if(hit){
          const a=max(0,age-.025*(i%4))
          const dart=step(0,.25,a)*(1-step(.35,1.86,a))
          const away=pose.x>contact?1:-1
          pose.x+=dart*(n<3?15:9)*away-60*angle
          pose.y+=dart*(i%2?4:-4)-pose.x*angle*.34
          pose.turn=mix(pose.turn,away>0?.3:PI-.3,.84*dart)
          pose.tilt+=dart*.14*sin(6*a+i)
          pose.beat+=dart*.53
          pose.phase+=2*PI*step(0,1.13,a)
        }
        if(elapsed<.64&&bag[n-1]===newFish){
          const s=step(0,.62,elapsed)
          if(f===newFish){
            pose.x*=s;pose.y=mix(36,pose.y,s)-sin(PI*s)*6
            pose.size=mix(37,pose.size,s)
            pose.turn=mix(hoverTurn,pose.turn,s)
            const gap=pose.phase-launch-elapsed*5.2
            pose.phase-=(1-s)*Math.atan2(sin(gap),cos(gap))
          }else{
            const before=swim(f,i,n-1,p)
            for(const k of ['x','y','size'])pose[k]=mix(before[k],pose[k],s)
          }
        }
        f.fish.pose({...pose,time:p,z:4+i*6,light:1.035,water:[.06,.37,.44]})
      })
      renderer.setRenderTarget(target)
      renderer.setClearAlpha(0);renderer.clear();renderer.render(stage,cam)
      renderer.setClearAlpha(1)
    }
    renderer.setRenderTarget(null);renderer.clear();renderer.render(layer,cam)
  }
  function tap(x,y){
    const b=u.frame.value,cx=(x-b.x)/b.z,cy=(y-b.y)/b.w+.5
    const fine=cy>.68?.245:Math.min(.49,.055+(.68-cy)*1.04)
    if(cy<.012||cy>.994||Math.abs(cx)>fine+.075)return false
    side=Math.abs(cx)<.03?-side:cx<0?1:-1
    lean=u.swing.value
    impulse=side*amplitude
    u.tapAt.value.set(x,y)
    contact=cx*240
    return true
  }
  return {draw,frame,measure,arrived,tap}
}
