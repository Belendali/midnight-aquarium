import * as T from 'three'
import {waterSound} from './audio.js'

const {sin,cos,PI,sqrt,abs,max,min,pow,random}=Math
const tau=2*PI
const clamp=(x,l,h)=>max(l,min(h,x))
const range=(l,h)=>l+random()*(h-l)
const palette=[
  [.39,.415,.404],[.65,.612,.543],[.81,.787,.705],[.50,.558,.561],
  [.282,.311,.326],[.736,.564,.416],[.835,.768,.658],[.55,.506,.432]
]
// Build one draw call per handful. Local y is height above the dish and
// z is depth on its floor. The photo, screen and both exports share this frame.
const vertexShader=`
uniform vec2 fit,offset;
uniform float phi,age;
attribute vec3 detail;
attribute vec3 tint;
varying vec3 col,N,p;
varying vec2 st;
varying float kind,seed,wet,level;
void main(){
  col=tint;st=uv;N=normal;kind=detail.x;seed=detail.z;
  vec3 q=position;
  float a=age-detail.y;
  float t=clamp(a,0.,1.);
  if(kind<.5){
    float f=smoothstep(0.,14.,q.y);
    q.x+=f*(.69*sin(2.*phi+q.x*.158+q.y*.21)+.24*sin(3.*phi+.14*q.y+seed));
    q.z+=.5*f*cos(phi+q.x*.27+seed);
  }
  if(kind<1.5||kind==3.){
    float fall=kind==3.?1.-t*(.63+.37*t):1.-smoothstep(0.,1.,t);
    q.y+=38.9*fall;
    q.x+=sin(t*3.14159)*(.78*sin(seed)+.56);
    if(kind>.5)q.y+=.48*max(0.,sin(21.*(a-1.)))*(1.-smoothstep(1.,1.21,a));
  }else if(kind==2.){
    q.y*=smoothstep(.92,1.59,age);
    q.y-=1.4*(1.-smoothstep(.86,1.22,age));
  }
  wet=kind==2.?smoothstep(.91,1.18,age):smoothstep(.65,1.08,a);
  p=q;
  q.y+=-21.94+.0054*q.x*q.x-.164*q.z;
  level=q.y;
  q.z-=27.;
  q.xy=(q.xy-100.*offset)/fit.y;
  gl_Position=projectionMatrix*vec4(q.xy*(1.-q.z/125.),q.z-125.,1.);
}`
const fragmentShader=`
uniform float phi;
varying vec3 col,N,p;
varying vec2 st;
varying float kind,seed,wet,level;
float hash(vec2 q){
  vec3 v=fract(vec3(q.xyx)*vec3(.1031,.103,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
void main(){
  if(level>15.38||level< -24.05)discard;
  vec3 n=normalize(N);
  if(n.z<-.05)n=-n;
  float side=dot(n,normalize(vec3(-.46,.81,.53)));
  float gleam=sin(2.22*p.x+1.83*p.y+.62*p.z+1.6*sin(p.x*2.04-p.y*.81+phi));
  vec3 c=col;
  if(kind<.5){
    float s=st.x*2.-1.,t=st.y;
    float midrib=exp(-abs(s)*21.);
    float vein=pow(.5+.5*cos(34.*t-5.*abs(s)+sin(6.*t)),9.);
    float fiber=pow(.5+.5*cos(s*34.+sin(t*5.)),6.);
    float through=.69+.30*abs(side)+.21*n.y;
    c*=through*(.63+.52*smoothstep(.06,.95,t)+.09*vein-.079*fiber);
    c+=vec3(.24,.265,.06)*(.47*midrib+.39*pow(abs(s),7.)+.38*pow(t,4.));
    c+=vec3(.035,.077,.088)*pow(1.-abs(n.z),3.);
    c*=.67+.33*smoothstep(.0,3.,p.y);
  }else if(kind==2.){
    if(wet<=.001)discard;
    float grit=hash(floor(p.xz*vec2(9.,4.)));
    c*=.71+.29*side+.31*grit;
    c*=.84+.16*smoothstep(-.16,.67,p.y);
    c=mix(vec3(.835,.811,.79),c,wet);
  }else{
    float grit=hash(floor(p.xy*vec2(13.,12.)+p.z*7.));
    float seam=sin(p.x*2.4+p.y*5.2+.9*sin(p.z*3.)+seed);
    c*=.66+.37*side+.15*grit;
    c+=.054*pow(.5+.5*seam,18.);
    c+=.082*pow(max(0.,dot(n,normalize(vec3(-.34,.61,.76)))),10.);
    c*=.7+.3*smoothstep(.01,.67,p.y);
    c+=vec3(.053,.068,.084)*pow(1.-abs(n.z),3.);
  }
  c+=vec3(.055,.063,.061)*smoothstep(.83,1.,gleam)*max(.16,n.y);
  c+=vec3(.034,.044,.044);
  gl_FragColor=vec4(c,1.);
}`
const shadowShader=`
varying vec2 st;
varying float wet;
void main(){
  float d=length(st*2.-1.);
  gl_FragColor=vec4(.11,.14,.125,.45*wet*(1.-smoothstep(.04,1.,d)));
}`
function surface(){
  const coords=[],uv=[],info=[],colors=[],indices=[]
  function patch(cols,rows,kind,delay,seed,color,point){
    const base=coords.length/3
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const s=i/cols,t=j/rows
      coords.push(...point(s,t));uv.push(s,t)
      info.push(kind,delay,seed);colors.push(...color)
      if(i&&j){
        const k=base+j*(cols+1)+i
        indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)
      }
    }
  }
  function build(){
    const g=new T.BufferGeometry()
    for(const [name,data,size] of [['position',coords,3],['uv',uv,2],['detail',info,3],['tint',colors,3]]){
      g.setAttribute(name,new T.Float32BufferAttribute(data,size))
    }
    g.setIndex(indices);g.computeVertexNormals()
    return g
  }
  return {patch,build}
}
function sculpt(tool,x,z,style,sand){
  const object=surface(),shadow=surface()
  function shade(x,z,rx,rz,delay,base=0){
    shadow.patch(1,1,4,delay,0,[0,0,0],(u,v)=>[x+rx*(2*u-1),base+.012,z+rz*(2*v-1)])
  }
  function pebble(px,pz,r,delay){
    // A handful of gravel settles on previously poured sand. Because undo
    // is chronological, a supporting pile always outlasts its pebbles.
    const base=max(0,...sand.map(s=>1.04*(1-((px-s.x)/8.6)**2-((pz-s.z)/8.5)**2)))
    const tint=palette[Math.floor(random()*palette.length)]
    const h=range(.43,.81)*r,b=range(.56,.98)*r,seed=range(0,tau)
    const tilt=range(-.25,.25)
    object.patch(15,10,1,delay,seed,tint,(u,v)=>{
      const a=u*tau,t=PI*(v-.5),s=sin(t),c=cos(t)
      const d=1+.089*sin(3*a+seed)*c+.07*sin(5*t+seed)+.048*sin(4*a+2*t)
      return [px+r*d*cos(a)*c,base+h*(.83+d*s+tilt*cos(a)*c),pz+b*d*sin(a)*c]
    })
    shade(px+.28*r,pz+.1*r,1.54*r,1.51*b+.77,delay,base)
  }
  if(tool==='stone'){
    const split=range(-.6,.6)
    for(const [i,[dx,dz,r]] of [[-.7,-1.15,1.96],[2.38,1,1.35],[-3.29,.75,1.09],
      [-1.11,2.55,.94],[.66,3.18,.67],[4.01,-1.53,.79],[-4.58,-1.73,.59],[2.74,3.94,.37]].entries()){
      pebble(x+dx+range(-.3,.3),z+dz+dx*split,r*range(.98,1.18),range(0,.18)+i*.018)
    }
  }
  if(tool==='sand'){
    const seed=range(0,tau),tint=[.85,.747,.595]
    const rx=range(8,10.2),rz=range(7.9,9.6)
    function point(d,a){
      const r=d*(.93+.087*sin(a*3+seed)+.057*sin(a*7)+.024*cos(a*19))
      const px=x+rx*cos(a)*r,pz=z+rz*sin(a)*r
      return [px,(1.16+.14*sin(px)+.079*sin(2*pz))*max(0,1-d*d),pz]
    }
    object.patch(70,16,2,0,seed,tint,(s,t)=>point(t,tau*s))
    shade(x+.32,z+.38,rx*1.29,rz*1.48,.08)
    for(let i=0;i<295;i++){
      const [px,y,pz]=point(sqrt(random())*1.12,random()*tau)
      const r=range(.052,.182)*(i%13===0?1.67:1)
      const tint=i%8? [range(.73,.97),range(.64,.85),range(.52,.72)]:palette[i%7]
      object.patch(4,2,3,range(0,.69),range(0,tau),tint,(u,v)=>[
        px+cos(u*tau)*sin(v*PI)*r,y-.79*cos(v*PI)*r,pz+sin(u*tau)*sin(v*PI)*r
      ])
    }
  }
  if(tool==='plant'){
    const scale=range(.87,1.04)
    const green=[[.078,.42,.193],[.345,.61,.126],[.08,.47,.333],[.196,.541,.145],[.467,.657,.107],[.146,.368,.125]]
    function blade(ox,oy,oz,dx,dy,dz,width,slender=false,stem=false){
      const seed=range(0,tau),twist=range(-.83,.83),curl=range(-.55,.55)
      const tint=green[Math.floor(random()*green.length)]
      const len=Math.hypot(dx,dy)
      object.patch(stem?2:8,slender?21:12,0,0,seed,tint,(s,t)=>{
        const arch=sin(PI*t)
        const shape=stem?1:slender?(.7+.35*arch)*(1-pow(t,6)):pow(max(0,sin(PI*pow(t,1.34))),.69)
        const across=(s*2-1)*width*shape
        const rot=twist+curl*t*2.2
        const wave=slender?.73*arch*sin(5.48*t+seed):.18*arch*sin(3*t+seed)
        return [
          ox+dx*t*(stem||slender?.4+.6*t:1)+wave+dy/len*across*cos(rot),
          oy+dy*t+(stem?0:arch*len*.098)-dx/len*across*cos(rot),
          oz+dz*t+sin(rot)*across+.24*across*across+.38*arch*sin(t*5+seed)
        ]
      })
    }
    if(style===0){
      for(let i=0;i<15;i++){
        const a=i*2.39996,r=range(.6,5.6)
        blade(x+.15*r*cos(a),.16,z+.24*r*sin(a),r*cos(a),scale*(17-1.65*r)*range(.74,1.13),r*sin(a),range(.24,.63),true)
      }
    }else if(style===1){
      for(let i=0;i<12;i++){
        const a=i*2.39996,r=range(1.1,5.7),h=(13-r*1.52)*range(.72,1.13)*scale
        const dx=cos(a)*r,dz=sin(a)*r
        blade(x,.13,z,dx*.36,h*.34,dz*.36,.113,false,true)
        blade(x+dx*.36,.13+h*.34,z+dz*.36,dx*.78,h*.75,dz*.78,range(.8,1.48))
      }
    }else{
      for(let i=-1;i<=1;i++){
        const h=(15-4*abs(i))*scale,dx=i*3.39+range(-.62,.62)
        blade(x,.03,z,dx,h,0,.137,false,true)
        for(let j=1;j<=7;j++)for(const side of [-1,1]){
          const t=(j+side*.19)/7.48
          blade(x+dx*t*(.4+.6*t),h*t,z,side*range(1.2,2.24)*(1.32-t*.58),range(1.16,2.21),range(-1,1),range(.42,.72))
        }
      }
    }
    for(let i=0;i<6;i++){
      const a=i*2.4,r=i*.38
      pebble(x+cos(a)*r,z+sin(a)*r,range(.5,1.02),0)
    }
  }
  return [object.build(),shadow.build()]
}

export function bowlGarden({fit,offset,phi}){
  const group=new T.Group(),items=[]
  function add(tool,dx,dy,now){
    if(items.length>=24)return false
    const limit=tool==='sand'?10.6:tool==='stone'?14.7:16.2
    const x=clamp(dx,-limit,limit)
    const z=clamp(-dy*.38,-5,6)*(1-.63*(x/limit)**2)
    const style=items.filter(i=>i.tool==='plant').length%3
    const age={value:0}
    const meshes=sculpt(tool,x,z,style,items.filter(i=>i.tool==='sand')).map((geometry,i)=>{
      const material=new T.ShaderMaterial({uniforms:{fit,offset,phi,age},
        vertexShader,fragmentShader:i?shadowShader:fragmentShader,
        side:T.DoubleSide,transparent:!!i,depthWrite:!i,forceSinglePass:true})
      const mesh=new T.Mesh(geometry,material)
      mesh.frustumCulled=false
      mesh.renderOrder=i?-3:0
      group.add(mesh)
      return mesh
    })
    items.push({tool,now,age,meshes,x,z})
    return true
  }
  function undo(){
    const item=items.pop()
    if(item)for(const m of item.meshes){
      group.remove(m);m.geometry.dispose();m.material.dispose()
    }
  }
  function clear(){while(items.length)undo()}
  function draw(place,seconds,clean){
    group.visible=place===1&&items.length>0
    if(!group.visible)return
    for(const item of items){
      const elapsed=seconds-item.now
      item.age.value=clean?3:elapsed
      if(!clean&&!item.settled&&elapsed>=1){
        item.settled=true
        if(elapsed<1.12&&item.tool==='stone')waterSound('settle',.5+item.x/(150*fit.value.x))
      }
    }
  }
  return {group,add,draw,undo,clear,get count(){return items.length}}
}
