const {atan2,sin,cos,PI,min,max,abs,hypot,exp}=Math
const tau=2*PI
const clamp=(v,a,b)=>min(b,max(a,v))
const noise=k=>{const v=sin(33.5131*k+.763)*19231.413;return v-Math.floor(v)}
const spaces=[
  [],[[.03,-.02]],[[-.164,.138],[.16,-.1]],
  [[-.202,.10],[.183,.167],[.025,-.193]],
  [[-.182,.192],[.215,.084],[.103,-.189],[-.233,-.098]],
  [[-.236,.134],[.145,.20],[.251,-.153],[-.161,-.213],[-.033,.005]],
  [[-.205,.20],[.018,.151],[.238,.066],[-.25,-.071],[-.065,-.19],[.17,-.203]]
]
function sizeOf(n,ar){return min(15.6,ar*21.3)*(n>3?.74:n>1?.897:1)}
function newSwimmer(f,i,n,ar){
  const [x,y]=spaces[n][i],seed=f.seed+3.285*i+1.17
  return {x:100*x*ar,y:100*y,angle:tau*noise(seed+6),speed:3,tail:seed,
    tx:0,ty:0,next:0,rest:0,serial:0,seed,depth:noise(seed+41)}
}
function limits(ar,size){
  return [max(ar*18,min(ar*42,ar*49-1.15*size)),min(34,46-size)]
}
// A new stretch of water to explore. Prefer paths with a little open water
// ahead of the nose. No waypoint list or time wrap in the live pond.
function wander(s,t,w,h){
  const seed=s.seed+19.72*++s.serial
  let best=-Infinity
  for(let k=0;k<8;k++){
    const x=(noise(seed+2*k)*2-1)*w*.91,y=(noise(seed+2*k+1)*2-1)*h*.91
    const dx=x-s.x,dy=y-s.y,d=hypot(dx,dy)
    const ahead=cos(atan2(dy,dx)-s.angle)
    const score=min(d,33)-.7*max(0,d-52)+8*ahead+noise(seed-k-31)*11
    if(score>best){best=score;s.tx=x;s.ty=y}
  }
  s.next=t+3.34+noise(seed+20)*5.13
  s.cruise=5.7+noise(seed+21)*4.41
  if(s.serial>1&&noise(seed+23)<.63)s.rest=t+.36+noise(seed+24)*1.64
}
export function pond(){
  const fish=new Map()
  let previous=0,aspect=1,call=null
  function reset(){fish.clear();previous=0;call=null}
  function gather(x,y){call={x,y,until:0}}
  function step(t,bag,ar){
    const dt=clamp(t-previous,0,.065)
    previous=t
    const n=bag.length,size=sizeOf(n,ar),[w,h]=limits(ar,size)
    for(const f of fish.keys())if(!bag.includes(f))fish.delete(f)
    bag.forEach((f,i)=>{
      if(!fish.has(f))fish.set(f,newSwimmer(f,i,n,ar))
      else if(abs(ar-aspect)>.0001){
        const s=fish.get(f);s.x*=ar/aspect;s.tx*=ar/aspect
      }
    })
    aspect=ar
    // Keep the tap in screen coordinates across rotations. Leave time for
    // the far side of the school to arrive before individuals drift off.
    if(call){
      call.tx=clamp((call.x-.5)*100*ar,-w,w)
      call.ty=clamp((call.y-.5)*100,-h,h)
      if(!call.until){
        let far=0
        for(const s of fish.values())far=max(far,hypot(call.tx-s.x,call.ty-s.y))
        call.until=t+2.25+min(3.6,far/(size*2.8))
      }else if(t>call.until+.8)call=null
    }
    for(const s of fish.values()){
      const following=call&&t<call.until+.8*noise(s.seed+17)
      if(following){
        s.tx=call.tx;s.ty=call.ty;s.next=s.rest=0
      }else if(t>=s.next||hypot(s.tx-s.x,s.ty-s.y)<5.4)wander(s,t,w,h)
      const distance=hypot(s.tx-s.x,s.ty-s.y)
      const sway=.24*sin(1.14*t+s.seed)+.13*cos(2.26*t-s.seed)
      const direct=atan2(s.ty-s.y,s.tx-s.x)+sway*(following?.14:1)
      let vx=cos(direct),vy=sin(direct),px=0,py=0
      for(const other of fish.values())if(other!==s){
        const dx=s.x-other.x,dy=s.y-other.y,d=hypot(dx,dy)+.001
        const avoid=following?max(0,1-d/(size*1.14))*1.26:max(0,1-d/(size*1.62))*1.88
        vx+=dx/d*avoid;vy+=dy/d*avoid
        const push=following?max(0,.86*size-d)*2.9:max(0,.91*size-d)*.93
        px+=dx/d*push;py+=dy/d*push
      }
      // Look ahead and bend smoothly back into open water before the bank.
      const edgeX=(s.x+cos(s.angle)*6)/w,edgeY=(s.y+sin(s.angle)*6)/h
      if(!following){
        vx-=Math.sign(edgeX)*max(0,abs(edgeX)-.72)*5
        vy-=Math.sign(edgeY)*max(0,abs(edgeY)-.72)*5
      }
      const delta=atan2(vy,vx)-s.angle
      const turn=atan2(sin(delta),cos(delta)),idle=t<s.rest
      const limit=dt*(following?4.5:2.28)
      s.angle+=clamp(turn*(1-exp(-dt*(following?6.2:idle?1:2.91))),-limit,limit)
      const pace=.84+.19*sin(1.6*t+s.seed)+.083*cos(2.7*t+2*s.seed)
      const stop=size*(.21+.074*n+.13*noise(s.seed+11))
      const desired=following
        ? min(size*(1.57+.25*pace)+distance*.25,max(0,distance-stop)*2.55)*(.11+.89*max(0,cos(turn)))
        : (idle?.53:s.cruise*pace)*(.65+.35*cos(turn))*min(1,.63+ar*.49)
      s.speed+=(desired-s.speed)*(1-exp(-dt*(following?6.3:2.86)))
      s.x=clamp(s.x+dt*(s.speed*cos(s.angle)+px),-w,w)
      s.y=clamp(s.y+dt*(s.speed*sin(s.angle)+py),-h,h)
      s.tail+=dt*(2.34+.43*min(25,s.speed)+.57*abs(turn))
    }
  }
  function pose(f,t,n,ar){
    const s=fish.get(f),depth=.19+.52*s.depth+.125*sin(.71*t+s.seed)
    return {x:s.x,y:s.y,tilt:s.angle,turn:.079*sin(.66*s.tail),roll:1.316+.132*cos(s.tail*.37),
      size:sizeOf(n,ar)*(1.068-.171*depth),fog:.056+.21*depth,light:1.127-.156*depth,
      phase:s.tail,beat:min(1.24,.42+.053*s.speed)}
  }
  return {step,pose,reset,gather}
}

// A separate periodic glide keeps the exported loop seamless. Soft S bends,
// independent tempos and a short drift near each turn avoid a shared orbit.
export function wallpaperPose(p,i,n,ar,seed){
  const [x,y]=spaces[n][i],size=sizeOf(n,ar)
  const heading=seed*.71+i*1.82
  const u=p+heading+.225*sin(p+seed)
  const length=min(12,ar*12)*(n>3?.736:1)
  const x1=length*sin(u),y1=.38*length*sin(2*u+.28*sin(seed))
  const tangent=atan2(.76*cos(2*u+.28*sin(seed)),cos(u))
  const ct=cos(heading),st=sin(heading)
  return {x:ar*100*x+ct*x1-st*y1,y:100*y+st*x1+ct*y1,
    tilt:heading+tangent,turn:.071*sin(2*u),roll:1.32+.12*cos(3*u),
    size:size*(.995+.046*sin(u)),fog:.134+.055*cos(u),light:1.05+.046*sin(u+seed),
    phase:seed+p*6+.43*sin(2*u),beat:.61+.18*cos(2*u)}
}
