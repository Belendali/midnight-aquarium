// Build the small sounds locally. A splash is a cloud of short-lived
// resonances from air pockets of different sizes, plus the wake of the water.
const {sin,exp,min,max,floor,round,sqrt,random,PI}=Math
const rate=24000,tau=PI*2
const between=(a,b)=>a+(b-a)*random()
const samples=seconds=>new Float32Array(round(seconds*rate))
const coefficient=(hz,hzRate)=>1-exp(-tau*hz/hzRate)

// A soft band of turbulence. Random variation on two time scales keeps
// the wake from sounding like a steady burst of white noise.
function wash(a,at,length,amp,low,high,rise=.15,hzRate=rate){
  const lo=coefficient(low,hzRate),hi=coefficient(high,hzRate)
  const start=floor(at*hzRate),len=round(length*hzRate)
  let l=0,h=0,y=0,wobble=0,goal=0
  for(let i=0;i<len&&start+i<a.length;i++){
    if(i%257===0)goal=between(.4,1.6)
    wobble+=(goal-wobble)*.012
    h+=(2*random()-1-h)*hi
    y+=(h-y)*hi
    l+=(y-l)*lo
    const u=i/len
    const gain=u<rise?u/rise:(1-u)**2/((1-rise)**2)
    a[start+i]+=amp*gain*wobble*(y-l)
  }
}
function bubble(a,at,freq,amp,life=1,bend=between(.06,.35),attack=9){
  const start=floor(at*rate),len=round(rate*life*(.009+14/freq))
  const omega=tau*freq/rate
  let phase=0
  for(let i=0;i<len&&start+i<a.length;i++){
    const t=i/len
    phase+=omega*(1+bend*t)
    a[start+i]+=amp*sin(phase)*min(1,i/attack)*(1-t)**4
  }
}
function fizz(a,at,len,count,base,amp){
  for(let i=0;i<count;i++){
    const t=random(),k=1+random()**1.8*4
    bubble(a,at+t*t*len,min(5200,base*k),amp*between(.22,1)*(1-.55*t)/sqrt(k),between(.7,1.6))
  }
}
function slosh(a,at,len,amp,freq){
  wash(a,at,len,amp,82,720,.12)
  wash(a,at+len*.075,len*.8,amp*.24,430,3200,.16)
  fizz(a,at+len*.085,len*.72,125,freq,amp*.25)
}
function crinkle(a,at,len,amp){
  wash(a,at,len,amp*.23,1500,6700,.22)
  for(let j=0;j<42;j++){
    const t=random()
    wash(a,at+len*t*t,between(.003,.026),amp*between(.16,.85)*(1-t*.65),950,between(2500,7200),.045)
  }
}
// Render a fresh variation for each gesture. Leave the reflected sound to
// the shared room impulse, so quick taps don't restart a reverberation tail.
function gesture(kind){
  const a=samples(kind==='petals'?2.3:1.34)
  let peak=.225
  switch(kind){
    case 'dip':
      slosh(a,0,.49,1,340)
      bubble(a,.074,between(270,420),.42,1.8,.66)
      fizz(a,.118,.35,23,530,.26)
      break
    case 'catch':
    case 'lift':
      slosh(a,0,.44,.78,550)
      fizz(a,.082,.49,168,890,.14)
      for(let j=0;j<7;j++){
        const t=between(.2,.69)
        bubble(a,t,between(810,1870),.23*(1-t),2.3,.87)
        fizz(a,t,.039,9,1150,.08)
      }
      peak=kind==='catch'?.247:.164
      break
    case 'bag':
      crinkle(a,0,.32,.32)
      slosh(a,.026,.39,.74,420)
      bubble(a,.08,between(420,540),.61,2.4,1.3)
      bubble(a,.155,between(740,940),.22,2.2,.83)
      break
    case 'nudge':
      crinkle(a,0,.26,.26)
      crinkle(a,.31,.19,.11)
      bubble(a,.158,between(540,780),.32,1.82,.46)
      slosh(a,.045,.44,.61,425)
      slosh(a,.359,.41,.31,487)
      slosh(a,.717,.45,.11,450)
      peak=.192
      break
    case 'plant':
      wash(a,0,.61,.51,100,1170,.12)
      fizz(a,.042,.61,43,630,.158)
      bubble(a,.089,between(510,658),.22,1.55,.78)
      peak=.127
      break
    case 'sand':
      wash(a,0,.84,.17,765,4500,.28)
      fizz(a,.014,.78,160,1270,.061)
      peak=.086
      break
    case 'stone':
      for(let j=0;j<6;j++){
        const t=.054*j
        bubble(a,t,between(510,1080),.22,1.9,.75)
        fizz(a,t,.092,23,870,.089)
      }
      peak=.16
      break
    case 'settle':
      for(let j=0;j<8;j++){
        wash(a,between(0,.29),between(.012,.036),between(.14,.31),280,1900,.07)
      }
      peak=.076
      break
    case 'feed':
      for(let j=0;j<15;j++){
        const t=between(0,.238)
        wash(a,t,between(.014,.038),between(.15,.52),640,3400,.065)
        bubble(a,t+.245,between(1240,2480),.163,1.12)
      }
      fizz(a,.22,.31,16,1070,.073)
      wash(a,.231,.28,.25,240,2300,.19)
      peak=.138
      break
    case 'bite':
      bubble(a,0,between(610,890),.42,1.77,.9)
      fizz(a,.003,.065,14,980,.12)
      peak=.085
      break
    case 'petals':
      // Several soft, overlapping flutters open out into a long airy tail.
      wash(a,0,1.59,.26,90,680,.15)
      wash(a,.06,2.18,.017,1800,5400,.21)
      for(let i=0;i<21;i++){
        const t=1.35*random()**1.36
        wash(a,t,between(.08,.32),.026*(1-t*.65),870,3800,.35)
        bubble(a,t,between(1340,2650),.024*(1-t*.58),between(2,4),between(.04,.13),190)
      }
      peak=.063
      break
    case 'release':
      slosh(a,0,.85,.89,335)
      slosh(a,.23,.76,.46,570)
      fizz(a,.11,.79,43,460,.31)
      break
    case 'call':
      wash(a,0,.21,.76,165,1850,.03)
      fizz(a,.006,.158,28,845,.185)
      bubble(a,.022,between(470,607),.77,2.8,1.62)
      bubble(a,between(.082,.115),between(870,1090),.225,2.25,.94)
      wash(a,.079,.73,.28,85,710,.19)
      peak=.252
      break
  }
  let high=.001
  for(let i=0;i<a.length;i++)high=max(high,Math.abs(a[i]))
  return buffer(a,peak*between(.84,1)/high)
}

// Air through leaves, running water, and the hollow bubbles of an aerator.
// The two ears hear different parts of each texture at slightly different
// rates. Each bed loops independently, without a single recurring downbeat.
function texture(type,seconds){
  const a=samples(seconds)
  if(type==='air'){
    for(let i=0;i<45;i++){
      const t=random()*seconds
      wash(a,t,between(1.8,4),.62,70,between(250,690),.47)
      wash(a,t,between(.64,2.95),.049,1000,4200,.43)
    }
  }else if(type==='flow'){
    for(let i=0;i<82;i++){
      const t=random()*seconds
      wash(a,t,between(.5,1.93),.26,125,920,.39)
      wash(a,t,.76,.072,900,4300,.31)
      fizz(a,t,.739,136,between(620,1380),.118)
    }
  }else{
    for(let i=0;i<62;i++){
      const t=random()*seconds,f=between(255,710)
      fizz(a,t,between(.17,.74),floor(between(11,32)),f,between(.06,.146))
      wash(a,t,.67,.34,67,346,.22)
    }
  }
  let power=0
  for(let i=0;i<a.length;i++){
    a[i]*=min(1,i/4600,(a.length-1-i)/4600)
    power+=a[i]*a[i]
  }
  return buffer(a,.02*sqrt(a.length/power))
}
const mixes={
  // wind, running water, bubbles, reflection send
  room:  [.175,.345,.215,.18],
  tank:  [.08,.43,.412,.16],
  carry: [.248,.03,.023,.052],
  bowl:  [.14,.045,.089,.12],
  dream: [.24,.01,.118,.75],
  pond:  [.29,.32,.048,.072]
}
let ctx,master,send,scene='room',active=false,last=-1
const beds=[]
function buffer(a,scale){
  const b=ctx.createBuffer(1,a.length,rate)
  const data=b.getChannelData(0)
  for(let i=0;i<a.length;i++)data[i]=a[i]*scale
  return b
}
function place(source,x,out){
  const pan=ctx.createStereoPanner()
  pan.pan.value=x;source.connect(pan);pan.connect(out)
  return pan
}
function setup(){
  ctx=new (window.AudioContext||window.webkitAudioContext)()
  master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination)
  const room=ctx.createConvolver(),ir=ctx.createBuffer(2,round(2.34*ctx.sampleRate),ctx.sampleRate)
  for(let ear=0;ear<2;ear++){
    const taps=ir.getChannelData(ear)
    wash(taps,.017+ear*.004,.38,1,124,5400,.048,ctx.sampleRate)
    wash(taps,.036,2.28,.48,110,3200,.058,ctx.sampleRate)
  }
  room.buffer=ir
  send=ctx.createGain();send.connect(room);room.connect(master)
  for(const [type,seconds,speed] of [['air',12.71,.98],['flow',10.41,1.07],['aerator',13.17,.93]]){
    const bed=ctx.createGain(),data=texture(type,seconds)
    bed.gain.value=mixes[scene][beds.length];bed.connect(master);beds.push(bed)
    for(const side of [-1,1]){
      const loop=ctx.createBufferSource()
      loop.buffer=data;loop.loop=true
      loop.playbackRate.value=speed+side*.043
      place(loop,side*.68,bed)
      loop.start(0,random()*seconds)
    }
  }
  send.gain.value=mixes[scene][3]
}
export function soundScene(next){
  if(next===scene)return
  scene=next
  if(!ctx)return
  const levels=mixes[scene]
  beds.forEach((bed,i)=>bed.gain.setTargetAtTime(levels[i],ctx.currentTime,.39))
  send.gain.setTargetAtTime(levels[3],ctx.currentTime,.12)
}
export function audio(on){
  if(!ctx)setup()
  active=on
  if(on)ctx.resume()
  master.gain.setTargetAtTime(on?1:0,ctx.currentTime,on?.095:.033)
}
export function waterSound(kind,x=.5){
  if(!active||document.hidden)return
  const now=ctx.currentTime,interval=now-last
  if(interval<.066)return
  last=now
  const s=ctx.createBufferSource(),level=ctx.createGain()
  s.buffer=gesture(kind)
  s.playbackRate.value=between(.95,1.05)
  level.gain.value=.58+.42*min(1,interval/.32)
  s.connect(level)
  const pan=place(level,max(-.64,min(.64,(x-.5)*1.32)),master)
  pan.connect(send)
  s.start()
}
document.addEventListener('visibilitychange',()=>{
  if(!ctx)return
  if(document.hidden)ctx.suspend()
  else if(active)ctx.resume()
})
