const {min,max,sin,cos,PI,exp,abs}=Math
const mix=(a,b,t)=>a+(b-a)*t
const clamp=(x,a=0,b=1)=>min(b,max(a,x))
function step(a,b,t){
  const k=clamp((t-a)/(b-a))
  return k*k*(3-2*k)
}

// One continuous cast. Time can pause at the submerged pose for a drag.
// A click tracks the live fish up to the instant the rim cups it.
export function beginCast(point,now,span,normalMotion){
  const side=point.x>span*.28?-1:1
  const descent=.57+.24*clamp((24-point.y)/48)
  return {
    x:point.x,y:point.y,z:0,side,descent,start:now,rate:normalMotion?1:1.73,
    released:Infinity,held:null,splashed:false,lifted:false,
    release(t){this.released=max(this.descent,(t-this.start)*this.rate)}
  }
}
export function traceCast(c,{time,dt,ar,frame,radius,aim,fish,bag}){
  const t=(time-c.start)*c.rate,s=t-c.released
  const top=(frame.cy-.5+frame.h*.5)*100-.74
  const floor=(frame.cy-.5-frame.h*.5)*100
  const bank=(frame.cx-.5)*100*ar,width=frame.w*ar*50
  const hover=c.held||fish||aim
  const r=max(radius*.90,(hover?.size||0)*.91)
  const respond=1-exp(-dt*29*c.rate)
  const k=step(.045,.186,s)
  c.x=mix(c.x,hover.x,max(respond,k))
  c.y=mix(c.y,hover.y,max(respond,k))
  const depth=c.held?.z??fish?.fish.group.position.z??-9
  c.z=mix(c.z,depth,max(respond,k))
  const safe=x=>clamp(x,bank-width+.94*r,bank+width-.94*r)
  const contact=safe(c.x)
  const side=c.side
  const entry=step(0,c.descent,t)
  const under=step(.04,c.descent,t)
  const sweep=step(0,.29,s)
  const below=max(floor+.78*r,c.y-.55*r)
  const scoopY=min(top-.46*r,c.y+.42*r)
  const reach=mix(below,scoopY,sweep)
  const align=step(c.descent-.06,c.descent+.22,min(t,c.released))
  const approach=safe(contact+side*(.74+1.14*(1-under))*(1-align)*r)
  let x=mix(approach,contact,sweep)
  let y=mix(53+r,reach,entry)
  let z=mix(21,c.z-r*.55,entry)+sweep*r*.8
  let pitch=mix(-.54,-1.03,entry)-.25*sweep
  let yaw=side*mix(-.46,-.06,sweep)
  let roll=side*mix(-.23,.045,sweep)
  let lean=side*(.19+.24*(1-entry))-.10*contact/max(1,width)
  const empty=c.released<Infinity&&!fish
  const raiseTime=empty?.5:.48+.159*clamp((top-scoopY)/51)
  const up=step(empty?.05:.255,(empty?.05:.255)+raiseTime,s)
  const crest=min(36,top+.86*r)
  if(empty){
    y=mix(y,55+r,up)
    x=mix(x,approach,up)
    z=mix(z,24,up)
    return {x,y,z,r,pitch,yaw,roll,lean,wet:1,light:0,top,up,miss:up===1}
  }
  const highX=contact*.82
  x=mix(x,highX,up);y=mix(y,crest,up)
  z=mix(z,29,up);pitch=mix(pitch,-1.06,up)
  const elapsed=s-.255-raiseTime
  const carry=step(.035,.645,elapsed)
  const tip=step(.408,.716,elapsed)
  const leave=step(.646,.91,elapsed)
  const drop=step(.539,.854,elapsed)
  const size=r*(1+.093*up-.15*tip)
  const bx=(bag.x-.5)*ar*100,by=(bag.y-.5-bag.h*.189)*100
  // Cross above the lip of the aquarium, then tilt the net at the bag.
  x=mix(x,bx-size*.89,carry)+leave*size*1.34
  y=mix(y,by+size*.93,carry)+sin(PI*carry)*6
  y=mix(y,55+size,leave)
  z=mix(z,39,carry)
  roll=mix(roll,1.17,tip)
  yaw=mix(yaw,.13,carry)
  lean=mix(lean,.48,carry)
  return {x,y,z,r:size,pitch,yaw,roll,lean,wet:1-step(.74,1,up),
    light:.42*sweep,top,up,carry,drop,leave,tip,bx,by,
    enclosed:s>.165,seat:step(.165,.373,s),done:elapsed>=.914}
}
export function cradleFish(c,f,pose,anchor,time,bagHeight){
  const h=c.held
  const k=pose.seat,t=(time-h.since)*c.rate
  const a=pose.drop
  const turn=mix(h.angle,cos(h.angle)>=0?.22:PI-.22,k)
  const phase=h.phase+5.4*t+.36*sin(9*t)
  const size=mix(h.size,min(pose.r*1.09,h.size*1.15),pose.up)
  // Once the net starts to withdraw the fish keeps sliding toward the water.
  if(!c.edge||pose.leave===0)c.edge={...anchor}
  const x=mix(mix(h.x,c.edge.x,k),pose.bx,a)
  const y=mix(mix(h.y,c.edge.y,k),pose.by,a)+sin(PI*a)*.84
  f.fish.pose({
    x,y,z:mix(h.z,c.edge.z,k)+a*4,turn,
    size:mix(size,bagHeight*.309*37,a),
    tilt:mix(h.tilt,.114*sin(t*7.5),k)-.28*sin(PI*a),
    time,beat:1.14,phase,light:1+.037*k,
    water:h.tint,fog:h.fog*(1-pose.up)
  })
  return {turn,phase}
}
