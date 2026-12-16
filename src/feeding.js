import * as T from 'three'
import {waterSound} from './audio.js'
const {PI,sin,cos,min,max,abs,hypot}=Math
const mix=(a,b,t)=>a+(b-a)*t
const clamp=(x,lo,hi)=>max(lo,min(x,hi))
const ease=(l,h,x)=>{let a=clamp((x-l)/(h-l),0,1);return a*a*(3-2*a)}

// The fish use height-relative units. A pellet and the fish that intercepts
// it therefore meet at the same point even on a tall phone.
export function feeding(){
  const geometry=new T.BufferGeometry()
  const positions=new T.BufferAttribute(new Float32Array(128*3),3)
  const sizes=new T.BufferAttribute(new Float32Array(128*2),2)
  geometry.setAttribute('position',positions)
  geometry.setAttribute('shape',sizes)
  const uniforms={aspect:{value:1},height:{value:1}}
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:false,
    vertexShader:`
      uniform float aspect,height;
      attribute vec2 shape;
      varying float opacity,spin,flavor;
      void main(){
        gl_Position=vec4(.02*position.xy/vec2(aspect,1.),.1,1.);
        opacity=shape.y;spin=position.z;flavor=shape.x*18.57;
        gl_PointSize=max(2.2,shape.x*height*.01);
      }`,
    fragmentShader:`
      varying float opacity,spin,flavor;
      float fleck(vec2 q){
        vec3 p=fract(q.xyx*vec3(.1031,.103,.0973));
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      void main(){
        vec2 v=gl_PointCoord-.5;
        vec2 p=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*v;
        // A small broken length of dry feed, with a chipped edge and coarse meal grain.
        vec2 q=abs(p)-vec2(.262,.171);
        float edge=length(max(q,0.))+min(max(q.x,q.y),0.)-.116;
        edge+=.044*(fleck(floor(p*9.))-.5)+.022*sin(14.*p.y+6.*p.x);
        vec3 clay=mix(vec3(.315,.172,.088),vec3(.596,.357,.185),.5+.5*sin(flavor));
        float grain=.85+.23*fleck(floor(14.*p))+.09*fleck(floor(p*6.));
        gl_FragColor=vec4(clay*grain,opacity*(1.-smoothstep(-.048,.041,edge)));
      }`})
  const bits=new T.Points(geometry,material)
  bits.frustumCulled=false;bits.renderOrder=10;bits.visible=false
  let jobs=new Map(),poses=new Map(),show=false,age=0,scale=1,aspect=1,count=0,serial=0
  let pending=null
  function reset(){
    jobs.clear();poses.clear();pending=null;bits.visible=false
  }
  function offer(x,y){
    pending={x,y}
  }
  function arrange(bag){
    const X=(pending.x-.5)*100*aspect
    const spread=7.2*scale
    const bound=17.8*scale
    const px=clamp(X,-bound,bound),py=18.8*scale
    const sorted=bag.map(f=>{
      const from=poses.get(f)
      return {f,from,dist:from?hypot(from.x-px,from.y-py):999}
    }).filter(v=>v.from).sort((a,b)=>a.dist-b.dist)
    const hungry=sorted.slice(0,3).sort((a,b)=>a.from.x-b.from.x)
    jobs.clear()
    for(const [k,{f,from}] of hungry.entries()){
      const lane=k-(hungry.length-1)/2
      const inset=spread*(hungry.length-1)*.5
      const targetX=clamp(px,-bound+inset,bound-inset)+lane*spread
      const targetY=(hungry.length===3?[5.4,11.7,5.1][k]:10.6-4*k)*scale
      const dir=abs(targetX)>bound*.55?Math.sign(targetX):from.x<targetX?1:-1
      const start=.08+.095*k
      const dist=hypot(from.x-targetX,from.y-targetY)
      const bite=start+.95+.315*k+min(1.32,dist/(24*scale))
      jobs.set(f,{from,dir,start,bite,k,
        sx:mix(px,targetX,.36),sy:py,tx:targetX,ty:targetY,seed:k*5.31+serial*.63})
    }
    pending=null;serial++
  }
  function dot(x,y,s,alpha,rotation){
    if(alpha<=.001||count>=128)return
    positions.setXYZ(count,x,y,rotation);sizes.setXY(count,s,alpha);count++
  }
  function begin(place,bag,seconds,clean,ar,h,fitY){
    count=0;bits.visible=false
    show=!clean&&place===1
    if(!show)return
    if(abs(ar-aspect)>.01){jobs.clear();poses.clear()}
    age=seconds;aspect=ar;scale=1/fitY
    uniforms.aspect.value=ar;uniforms.height.value=h
    if(pending&&poses.size)arrange(bag)
    if(age>5.8)jobs.clear()
    for(const job of jobs.values()){
      const {sx,sy,tx,ty,seed,bite,start}=job
      // The larger morsel reaches the fish's mouth first. Small crumbs
      // scatter, sink at slightly different speeds, then dissolve.
      for(let j=0;j<7;j++){
        const phase=seed+2.39996*j
        const t=age-start+.08-(j%3)*.028
        if(t<0)continue
        const enter=clamp(t/.25,0,1)
        const u=clamp((t-.25)/(bite-start-.17),0,1)
        const scatter=j===0?0:(.95+j*.53)*scale
        const x=mix(sx,tx,u)+sin(PI*u)*sin(phase+t*1.24)*scale+cos(phase)*scatter*(.21+.8*enter)
        const y=mix(sy,ty,u)+(1-enter*enter)*7.5*scale+sin(phase)*scatter+ (j===0?0:t*.46*cos(phase))
        const opacity=ease(0,.077,t)*(1-ease(bite-.09,bite+(j===0?.04:.2+j*.078),age))
        dot(x,y,(j===0?1.10+.11*sin(seed):.58+.18*sin(phase))*scale,opacity,phase+t*2)
      }
      const after=age-bite
      if(after>=0&&!job.eaten){
        job.eaten=true
        if(after<.12)waterSound('bite',.5+tx/(100*aspect))
      }
      if(after>0&&after<.48){
        for(let j=0;j<6;j++){
          const a=seed+j*1.04
          dot(tx+cos(a)*after*5,ty+after*(3+sin(a)*4),scale*.43,(1-after/.48)*.87,a)
        }
      }
    }
    bits.visible=count>0;geometry.setDrawRange(0,count)
    if(count){positions.needsUpdate=true;sizes.needsUpdate=true}
  }
  function move(f,pose){
    if(!show)return
    const job=jobs.get(f)
    if(job){
      const {from,dir,start,bite,tx,ty,k}=job
      const t=age-start
      const approach=ease(.05,bite-start,t)
      const steer=ease(0,min(.6,(bite-start)*.45),t)
      const back=ease(bite+.21,bite+2.42,age)
      const nibble=Math.exp(-(((age-bite)*10)**2))
      const turn=dir===1?.17:PI-.17
      const pitch=dir*clamp((ty-from.y)*.035,-.41,.51)
      const snout=pose.size*.468
      const x=tx-dir*(snout+(.94-.94*nibble)*scale)*cos(pitch)
      const y=ty-dir*snout*sin(pitch)
      const arc=sin(PI*approach)
      pose.x=mix(mix(from.x,x,approach),pose.x,back)
      pose.y=mix(mix(from.y,y,approach)+arc*scale*(k%2?1.4:-1.5),pose.y,back)
      pose.tilt=mix(mix(from.tilt,pitch,steer)+.105*nibble*dir,pose.tilt,back)
      pose.turn=mix(mix(from.turn,turn,steer),pose.turn,back)
      pose.beat+=(1-back)*(.43*arc+.31*nibble)
      pose.phase+=2*PI*approach
    }
    poses.set(f,{x:pose.x,y:pose.y,tilt:pose.tilt,turn:pose.turn})
  }
  return {bits,begin,offer,move,reset}
}
