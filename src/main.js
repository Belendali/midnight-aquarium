import {createAisle} from './aisle.js'
import {createCarry} from './carry.js'
import * as T from 'three'
import {text,translate,titleFor} from './i18n.js'
import { Goldfish } from './fish.js'
import {makeNet,spray} from './net.js'
import {beginCast,traceCast,cradleFish} from './cast.js'
import {water,stream,finish,composite,loadImage} from './water.js'
import {audio,waterSound,soundScene} from './audio.js'
import {destinations} from './destinations.js'
import {installExport} from './export.js'
const $=id=>document.getElementById(id), body=document.body
const {PI,sin,cos,min,max,abs,pow,exp,sqrt}=Math
const clamp=(x,a=0,b=1)=>max(a,min(x,b)),mix=(a,b,t)=>a+(b-a)*t
const ease=x=>x*x*(3-2*x)
const assets=__MEDIA__
translate()
const maxFish=6
const soundscapes=['carry','bowl','dream','pond']
const touches=['nudge','feed','petals','call']
let noteId
function note(text){
  $('message').textContent=text;$('message').classList.add('visible')
  clearTimeout(noteId);noteId=setTimeout(()=>$('message').classList.remove('visible'),2300)
}
function display(mode){
  body.dataset.state=mode
  $('message').classList.remove('visible')
}
function soundToggle(){
  const on=$('sound').getAttribute('aria-pressed')!=='true'
  try{audio(on)}catch{note(text.audioError);return}
  $('sound').setAttribute('aria-pressed',String(on))
  titleFor($('sound'),on?text.audioOff:text.audioOn)
}
$('sound').onclick=soundToggle
document.querySelectorAll('dialog').forEach(dialog=>{
  dialog.querySelectorAll('.dismiss').forEach(btn=>btn.onclick=()=>dialog.close())
  dialog.onclick=e=>{
    if(e.target!==dialog)return
    const r=dialog.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.querySelector('.dismiss').click()
  }
})
// Nominal x, y, projected length, heading, variety and depth.
const school=[
  [.10,.22,8.1,1,1,.55],[.19,.13,5.8,1,0,.84],[.27,.32,11.1,-1,0,.14],
  [.40,.17,7.8,-1,4,.52],[.49,.28,13.6,1,2,.08],[.65,.13,8.8,-1,0,.44],
  [.745,.24,6.7,1,6,.72],[.896,.19,10.8,-1,1,.25],
  [.125,.535,12.1,1,2,.04],[.258,.58,6.2,1,6,.56],[.365,.48,8.1,1,3,.31],
  [.58,.515,7.3,-1,0,.37],[.686,.404,7.5,1,5,.49],[.813,.52,12.3,-1,0,.04],
  [.92,.64,7.4,-1,4,.7],[.08,.784,5.8,1,0,.78],[.208,.86,7.4,1,5,.48],
  [.345,.76,10.8,1,1,.16],[.463,.668,8.8,-1,0,.24],[.505,.915,6.2,1,6,.72],
  [.665,.87,6.5,-1,2,.58],[.755,.746,5.5,1,0,.78],[.879,.869,8.6,-1,0,.37],
  [.374,.098,4.6,1,0,.95],[.54,.098,5.6,1,0,.91],[.06,.341,5.2,1,6,.84],
  [.45,.553,5.2,1,4,.94],[.704,.603,4.6,1,0,.88]
]
const desktopCount=school.length
async function main(){
  $('bagIcon').src=assets.bag
  const textures=Object.fromEntries(await Promise.all(Object.keys(assets).map(async k=>[k,await loadImage(assets[k])])))
  const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance',alpha:false,preserveDrawingBuffer:false})
  renderer.autoClear=false
  const canvas=renderer.domElement
  $('world').appendChild(canvas)
  const scene=new T.Scene(),objects=new T.Scene(),post=new T.Scene()
  const cam=new T.PerspectiveCamera(2*Math.atan(.4)*180/PI,1,1,350)
  cam.position.z=125
  const rt1=new T.WebGLRenderTarget(1,1,{depthBuffer:true,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const rt2=new T.WebGLRenderTarget(1,1,{depthBuffer:true})
  const tank=water(textures),streams=[stream(),stream(),stream()],com=composite(rt1.texture),out=finish(rt2.texture),net=makeNet(),droplets=spray()
  const aisle=createAisle(textures,tank,streams)
  scene.add(tank.surface,...streams.map(s=>s.mesh));objects.add(com.surface,droplets.mesh);post.add(out.surface)
  const art=destinations(textures,rt1)
  let bowlTool='feed'
  const tools=[...document.querySelectorAll('#garden [data-tool]')]
  function selectTool(name){
    bowlTool=name
    for(const tool of tools)tool.setAttribute('aria-pressed',String(tool.dataset.tool===name))
    $('undo').disabled=!art.garden.count
  }
  for(const tool of tools)tool.onclick=()=>{
    selectTool(tool.dataset.tool)
    $('gesture').textContent=tool.title
    $('gesture').classList.remove('prompt')
    void $('gesture').offsetWidth
    $('gesture').classList.add('prompt')
  }
  $('undo').onclick=()=>{
    art.garden.undo()
    $('undo').disabled=!art.garden.count
    $('message').classList.remove('visible')
  }
  const carry=createCarry(textures,rt1.texture)
  const locations=[['tank','portrait'],['forest','forestVertical'],['reef','reefVertical']]
  const waterColors=[[.013,.379,.435],[.055,.294,.128],[.053,.136,.51]]
  const varieties=[
    school.map(row=>row[4]),
    [7,10,8,7,9,10,7,11,11,8,7,8,10,9,7,10,7,8,11,10,7,10,8,7,10,7,8,7],
    [16,12,13,16,12,15,12,14,14,16,15,12,16,13,15,16,12,15,12,14,13,16,12,16,12,16,12,16]
  ]
  let w,h,ar,port,span,radius,fishScale,viewCount
  let bag=[],mode='room',time=0,startTime=0,choice=null,press=null
  let cast=null,hold=false
  let cover=false,tankIndex=0,place=0,exporting=false
  let glassX=0,glassY=0,cameraX=0,cameraY=0,visit=-20
  const pools=varieties.map((kinds,source)=>school.map(([u,v,sz,dir,_,depth],i)=>{
    const kind=kinds[i]
    const fish=new Goldfish(kind,(i+1)*1.368+source*4.82)
    if(source===1&&kind===9)sz*=.861
    if(source===1&&kind===7)sz*=.85
    if(source===2&&kind===14)sz*=.89
    if(source===2)u=1-u
    if(source===1)v=clamp(v*.92+.02,.065,.91)
    scene.add(fish.group)
    fish.group.visible=false
    return {fish,kind,u,v,sz,dir,depth,source,base:v,seed:i*3.561+source*4.01,seq:i,angle:dir>0?0:PI,phase:i,dx:0,dy:0,x:0,y:0,size:0}
  }))
  let flock=pools[0],zoom=0,fromZoom=0,leg=0
  let focus=0,settle=0
  const naturalMotion=!matchMedia('(prefers-reduced-motion: reduce)').matches
  function resize(){
    if(exporting)return
    w=innerWidth;h=innerHeight;ar=w/h;port=ar<.95
    let scale=min(max(1.25,devicePixelRatio||1),2,Math.sqrt(3200000/(w*h)))
    renderer.setPixelRatio(scale);renderer.setSize(w,h,false)
    rt1.setSize(canvas.width,canvas.height);rt2.setSize(canvas.width,canvas.height)
    cam.aspect=ar;cam.updateProjectionMatrix()
    aisle.layout(ar,port)
    carry.measure()
    span=min(100*ar*(port?.87:.86),max(142,ar*78.3))
    fishScale=clamp(Math.sqrt(span/122),.68,1.16)
    radius=clamp(Math.sqrt(span/130)*9.9,6.45,11.5)
    viewCount=port?14:ar<1.3?21:desktopCount
    updateLayout()
  }
  function updateLayout(){
    const u=tank.u
    u.sceneMap.value=textures[locations[tankIndex][port?1:0]]
    u.portrait.value=port?1:0
    u.aspect.value=com.u.aspect.value=out.u.aspect.value=ar
    u.fit.value.set(port?.99:clamp(ar/1.7,.78,.990),port?clamp(.596/ar,.85,.990):clamp(1.87/ar,.88,.990))
    u.offset.value.set(0,0)
    const label=mode==='room'?text.title+' · '+text.chooseTank
      :mode==='result'?text.places[place]+' · '+bag.map(f=>text.breeds[f.kind]).join(text.separator)
      :text.tanks[tankIndex]+' · '+text.catchFish
    canvas.setAttribute('aria-label',label)
  }
  function refresh(){
    $('count').textContent=bag.length
    $('held').textContent=bag.length+' / '+maxFish
    $('bagAction').textContent=mode==='focus'&&bag.length===maxFish?text.packed:text.bag
    $('bagOpen').title=bag.length?text.openBag:text.empty
    $('bagOpen').setAttribute('aria-label',text.bagCount(bag.length,maxFish))
    $('words').textContent=mode==='focus'?'':mode==='room'?text.look:bag.length===maxFish?text.full:text.catchFish
    $('tankName').textContent=text.tanks[tankIndex]
    body.dataset.packed=String(!!bag.length)
    body.dataset.place=String(place);body.dataset.tank=String(tankIndex)
    for(const b of document.querySelectorAll('button[data-place]'))b.setAttribute('aria-pressed',String(+b.dataset.place===place))
  }
  $('language').onclick=()=>{
    translate(true)
    refresh()
    updateLayout()
    $('message').classList.remove('visible')
    if(mode==='result')$('gesture').textContent=place===1?text.actions[bowlTool]:text.gestures[place]
  }
  function state(next){
    mode=next;startTime=time;visit=-20
    if(next==='room'||next==='exit')soundScene('room')
    if(next==='enter')soundScene('tank')
    if(next==='focus')soundScene('carry')
    if(next==='result'){
      soundScene(soundscapes[place])
      art.reset()
      if(place===1)selectTool('feed')
      $('topright').prepend($('sound'),$('language'))
      $('gesture').textContent=text.gestures[place]
      $('gesture').classList.remove('prompt')
      if(text.gestures[place]){
        void $('gesture').offsetWidth
        $('gesture').classList.add('prompt')
      }
    }else if($('sound').parentElement===$('topright')){
      document.querySelector('.tools').prepend($('sound'),$('language'))
    }
    display(next);refresh();updateLayout()
    press=null;hold=false;canvas.style.cursor='default';body.classList.remove('quiet')
    if(next==='room'){zoom=0;glassX=glassY=cameraX=cameraY=0}
  }
  function transition(fn){
    if(cover||exporting)return
    cover=true;$('curtain').classList.add('cover')
    setTimeout(()=>{fn();setTimeout(()=>{$('curtain').classList.remove('cover');cover=false},60)},238)
  }
  function travel(inward){
    if(cover||exporting||choice||hold)return
    fromZoom=zoom
    leg=(inward?2.05:1.44)*(naturalMotion?1:.18)
    state(inward?'enter':'exit')
  }
  function changeTank(i){
    if(mode!=='room'||cover)return
    tankIndex=i;flock=pools[i]
    tank.u.tap.value=10
    travel(true)
  }
  function retreat(){
    if(mode==='shop'||mode==='enter')travel(false)
  }
  $('back').onclick=retreat
  function show(i){
    if(cover||exporting||choice||hold||!['shop','room','result'].includes(mode))return
    if(!bag.length){note(text.empty);return}
    if(mode!=='result'){
      // First let the last fish settle. No cut, modal or black curtain here.
      place=0;focus=0;settle=time
      state('focus')
      return
    }
    if(i===place)return
    transition(()=>{place=i;state('result');if(i===3)waterSound('release')})
  }
  function shop(){
    if(mode==='result')transition(()=>state('room'))
  }
  function putBack(index){
    const [f]=bag.splice(index,1)
    if(!f)return
    scene.add(f.fish.group);f.fish.group.visible=false
    refresh();updateLayout()
  }
  function inventory(){
    const list=$('fishList')
    list.replaceChildren()
    bag.forEach((f,i)=>{
      const row=document.createElement('div')
      row.innerHTML='<svg><use href="#fish"/></svg><span>'+text.breeds[f.kind]+'</span>'
      const btn=document.createElement('button')
      btn.textContent=text.returnFish(text.tanks[f.source])
      btn.onclick=()=>{
        putBack(i);waterSound('release')
        if(!bag.length){$('inventory').close();shop()}
        else inventory()
      }
      row.appendChild(btn);list.appendChild(row)
    })
    if(!$('inventory').open)$('inventory').showModal()
  }
  $('manage').onclick=inventory
  $('startOver').onclick=()=>{
    while(bag.length)putBack(0)
    art.garden.clear()
    $('inventory').close();shop()
  }
  $('bagOpen').onclick=()=>show(0)
  $('again').onclick=shop
  $('clean').onclick=()=>{$('gesture').classList.remove('prompt');body.classList.add('quiet');note(text.restore)}
  document.querySelectorAll('button[data-tank]').forEach(btn=>btn.onclick=()=>changeTank(+btn.dataset.tank))
  document.querySelectorAll('button[data-place]').forEach(btn=>btn.onclick=()=>show(+btn.dataset.place))
  document.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]')||cover||exporting||e.repeat)return
    if(body.classList.contains('quiet')){body.classList.remove('quiet');return}
    if(e.key==='Escape'){
      if(mode==='result')shop()
      else retreat()
    }
    if(mode==='room'&&['1','2','3'].includes(e.key))changeTank(Number(e.key)-1)
    const step=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0
    if(!step)return
    if(mode==='room'){
      const targets=[...document.querySelectorAll('button[data-tank]')]
      const current=targets.indexOf(document.activeElement)
      targets[current<0?0:(current+3+step)%3].focus()
    }
    if(mode==='result')show((place+4+step)%4)
  })
  function currentAllowed(f){
    if(!port)return f.seq<viewCount
    return [0,2,4,6,7,8,10,11,13,14,16,17,19,22].includes(f.seq)
  }
  const motion=(f,dt,frame)=>{
    if(bag.includes(f)||(f===choice&&cast?.held))return
    f.fish.group.visible=frame.inside&&currentAllowed(f)
    if(!f.fish.group.visible)return
    const {seed,depth,sz}=f
    const lane=(.5+.5*sin(time*.53+seed))**3
    let speed=(1.38+1.95*lane+1.05*depth)*fishScale*(.89+.11*frame.zoom)
    f.phase+=dt*(2.77+lane*2.3+depth*1.7)
    f.dx*=exp(-dt*1.12);f.dy*=exp(-dt*1.12)
    let vertical=clamp(f.base+.068*sin(seed+time*.43)+.063*sin(seed*.24+time*.21),.044,.956)
    if(port)vertical=clamp(f.base+.094*sin(f.seed+time*.38),.04,.98)
    let reach=max(.056,sz*fishScale*.84/span)
    if(f.u>=1-reach&&f.dir===1)f.dir=-1
    if(f.u<=reach&&f.dir===-1)f.dir=1
    let goal=(f.dir===1?0:PI)+(.365+.71*depth)*sin(time*.58+seed*.8)+.26*sin(time*.27+seed)
    f.angle+=(goal-f.angle)*(1-exp(-dt*1.92))
    f.u=clamp(f.u+dt*(cos(f.angle)*speed+f.dx)/span,reach*.93,1-reach*.93)
    f.v=clamp(f.v+(vertical-f.v)*(1-exp(-dt*.92))+dt*f.dy/46,.02,.98)
    f.x=(f.u-.5)*span+cameraX*(.52-depth)*3.54
    f.y=(port?18.9:21.8)-f.v*(port?43.6:47.7)+cameraY*(.45-depth)*2.05
    f.size=sz*fishScale*(1+.07*sin(time*.42+seed))
    let tilt=.197*sin(seed+time*.53)+.133*cos(time*.76+seed*1.2)
    // Project the same fish from its home pane to the close view, keeping
    // local coordinates independent of the camera's magnification.
    const k=frame.zoom
    const scale=frame.scale*(.45+.55*frame.weight)
    const flex=k*(1-k)*(1-2*depth)
    const paneW=frame.w*ar*100,paneH=frame.h*100
    const mx=.5-min(.38,f.size*scale*(f.kind===11?1.12:.96)/paneW)
    const my=.5-min(.38,f.size*scale*(f.kind===9?.87:.56)/paneH)
    const nx=mix((f.u-.5)*.925,(f.x/(ar*100)-frame.endX)/frame.endW,k)
    const ny=mix((.5-f.v)*.769,(f.y/100-frame.endY)/frame.endH,k)
    const px=(frame.cx-.5)*ar*100+paneW*clamp(nx+flex*2.45/paneW,-mx,mx)
    const py=(frame.cy-.5)*100+paneH*clamp(ny+flex*1.6/paneH,-my,my)
    if(k===1){f.x=px;f.y=py}
    f.fish.pose({x:px,y:py,z:-depth*46-3.3*sin(time*.67+seed),size:f.size*scale,
      time,turn:f.angle,tilt,phase:f.phase,beat:.72+lane*.46,water:waterColors[f.source],
      fog:.042+.391*depth**1.65,light:(1.05-.089*depth)*(.46+.54*frame.weight)})
  }
  function separate(dt,flock){
    for(const a of flock)if(a.fish.group.visible&&a.fish.group.parent===scene&&a!==choice){
      for(let i=a.seq+1;i<flock.length;i++){
        let b=flock[i]
        if(b===choice||!b.fish.group.visible||b.fish.group.parent!==scene)continue
        let x=(a.x-b.x)*.603,y=a.y-b.y,dist=Math.hypot(x,y)
        let range=.41*(a.size+b.size)
        if(dist<range){
          let force=dt*22*(1-dist/range)*(abs(a.depth-b.depth)<.43?1:.5)
          let dx=x/(dist+.01)*force,dy=y/(dist+.01)*force
          a.dx+=dx;b.dx-=dx;a.dy-=dy;b.dy+=dy
        }
      }
    }
  }
  function select(x,y,scale=1){
    let winner=null,best=1000
    for(const f of flock){
      if(!f.fish.group.visible||f.fish.group.parent!==scene)continue
      let dx=(x-f.x),dy=(y-f.y)
      let dxTail=clamp(dx,min(-.58*f.size*cos(f.angle),0),max(-.58*f.size*cos(f.angle),0))
      let d=min(Math.hypot(dx,dy*1.13),Math.hypot(dx-dxTail,dy*1.29)+abs(dxTail)*.63)
      if(d<radius*.85*scale+f.size*.16&&d+.56*f.depth<best){
        winner=f;best=d+.56*f.depth
      }
    }
    return winner
  }
  function ripple(x,y){tank.u.point.value.set(x/(100*ar)+.5,y/100+.5);tank.u.tap.value=0}
  function animateCast(dt){
    const c=cast,box=carry.frame(w,h,time,zoom,0)
    const f=choice||(press&&!press.drag?press.fish:null)
    const view=aisle.frames[tankIndex]
    const pose=traceCast(c,{time,dt,ar,frame:view,radius,aim:c.aim,fish:f,bag:box})
    const {x,y,r,top}=pose
    if(!c.splashed&&y-r*.76<=top){
      c.splashed=true
      droplets.burst(time,x,top,r,false)
      ripple(x,top);waterSound('dip',.5+x/(100*ar))
    }
    if(c.splashed&&!c.lifted&&y>=top&&pose.up>.04){
      c.lifted=true
      droplets.burst(time,x,top,r,true)
      ripple(x,top);waterSound(choice?'catch':'lift',.5+x/(100*ar))
    }
    if(choice&&pose.enclosed&&!c.held){
      const group=f.fish.group
      c.held={x:f.x,y:f.y,z:group.position.z,size:f.size,angle:f.angle,tilt:group.rotation.z,
        since:time,phase:f.phase,tint:waterColors[f.source],fog:.042+.391*f.depth**1.65}
      ripple(f.x,f.y)
      for(const b of flock)if(b!==f&&!bag.includes(b)&&Math.hypot(f.x-b.x,f.y-b.y)<17){
        b.dx+=(b.x-f.x)*.57;b.dy-=(b.y-f.y)*.59
      }
    }
    if(c.held&&pose.up>.75&&net.obj.parent===scene){
      objects.add(net.obj,f.fish.group)
    }
    const anchor=net.pose(pose,time,top,waterColors[tankIndex])
    com.u.blur.value=c.held ? .33*ease(clamp((pose.up-.75)/.25))*(1-pose.leave) : 0
    if(c.held){
      const swim=cradleFish(c,f,pose,anchor,time,box.h)
      if(!c.dropped&&pose.drop>=.76){
        c.dropped=true
        waterSound('bag',box.x)
      }
      if(pose.done){
        carry.arrived(f,time,swim.turn,swim.phase)
        bag.push(f);choice=null;f.fish.group.visible=false;place=0
        $('bagOpen').animate([{transform:'scale(1)'},{transform:'scale(1.1)'},{transform:'scale(1)'}],{duration:400})
        cast=null;net.obj.visible=false;state('shop')
        if(bag.length===maxFish){show(0);settle+=naturalMotion?.82:.32}
      }
    }else if(pose.miss){
      cast=null;net.obj.visible=false;state('shop')
      note(text.miss)
    }
  }
  function resultFrame(t,age=9,clean=false){
    if(place===0)carry.draw(renderer,bag,t,{clean,age})
    else art.draw(renderer,place,bag,t,age,clean,t-startTime)
  }
  installExport({
    canvas,getPlace:()=>place,
    prepare(width,height){
      exporting=true
      canvas.style.visibility='hidden'
      $('world').style.background=place===0?'#5ec7e2':place===1?'#eeeae8':place===2?'#081d1f':'#115342'
      renderer.setPixelRatio(1);renderer.setSize(width,height,false);rt1.setSize(width,height)
    },
    render:t=>resultFrame(t??time,9,true),
    restore(){
      exporting=false;resize();resultFrame(time,time-visit)
      canvas.style.visibility='';$('world').style.background=''
    }
  })
  function coords(e){
    return {x:(e.clientX-w/2)*100/h,y:(h/2-e.clientY)*100/h}
  }
  function move(e){
    if(mode!=='shop'||(press&&press.id!==e.pointerId))return
    const {x,y}=coords(e)
    glassX=clamp(x/span,-.5,.5);glassY=clamp(y/60,-.5,.5)
    if(press){
      if(Math.hypot(x-press.x,y-press.y)>2.2)press.drag=true
      cast.aim={x:clamp(x,-span*.5,span*.5),y:clamp(y,-27,22)}
    }else canvas.style.cursor=abs(x)<span*.55&&y<28&&y>-32&&select(x,y)?'pointer':'default'
  }
  canvas.onpointermove=move
  canvas.onpointerdown=e=>{
    if(e.button!==0||press||cover)return
    if(mode==='result'){
      if(body.classList.contains('quiet')){
        body.classList.remove('quiet');$('message').classList.remove('visible');return
      }
      const x=e.clientX/w,y=1-e.clientY/h
      const touched=place===0?carry.tap(x,y):art.tap(x,y,place,time,bowlTool)
      if(touched==='full'){note(text.noSpace);return}
      if(!touched)return
      if(place===1)$('undo').disabled=!art.garden.count
      $('gesture').classList.remove('prompt')
      visit=time;waterSound(place===1?bowlTool:touches[place],x)
      return
    }
    if(mode!=='shop')return
    if(bag.length>=maxFish){show(0);return}
    const p=coords(e)
    if(abs(p.x)>span*.57||p.y>28||p.y< -32)return
    e.preventDefault();canvas.setPointerCapture(e.pointerId)
    press={...p,id:e.pointerId,fish:select(p.x,p.y),drag:false}
    cast=beginCast(p,time,span,naturalMotion)
    cast.aim=p
    scene.add(net.obj);net.obj.visible=true
    hold=true;move(e)
  }
  canvas.onpointerup=e=>{
    if(!press||press.id!==e.pointerId||mode!=='shop')return
    const {x,y}=coords(e)
    const click=!press.drag&&Math.hypot(x-press.x,y-press.y)<3
    choice=(click&&press.fish)||select(x,y)
    cast.aim={x:clamp(x,-span*.5,span*.5),y:clamp(y,-27,22)}
    cast.release(time)
    state('lift')
  }
  canvas.onpointercancel=e=>{
    if(!press||press.id!==e.pointerId)return
    press=cast=null;hold=false;net.obj.visible=false
    canvas.style.cursor='default'
  }
  function draw(){
    const lens=mode==='focus'?focus:0
    const visible=bag.length?1:ease(clamp((zoom-.62)/.38))
    renderer.setRenderTarget(rt1);renderer.clear();renderer.render(scene,cam)
    renderer.setRenderTarget(rt2);renderer.clear();renderer.render(objects,cam)
    renderer.setRenderTarget(visible>0?rt1:null);renderer.clear();renderer.render(post,cam)
    if(visible>0)carry.draw(renderer,bag,time,{zoom,focus:lens,visibility:visible})
  }
  let prev=performance.now()
  function tick(now){
    let dt=clamp((now-prev)*.001,0,.064);prev=now
    if(document.hidden||exporting)return
    time+=dt
    if(mode==='result'){
      resultFrame(time,time-visit)
      return
    }
    if(mode==='focus'){
      const t=clamp((time-settle)/(naturalMotion?2.65:.53))
      focus=t*t*t*(t*(6*t-15)+10)
      if(t>=1){
        state('result')
        resultFrame(time)
        return
      }
    }
    if(mode==='enter'||mode==='exit'){
      const inward=mode==='enter',t=clamp((time-startTime)/leg)
      const s=t*t*t*(t*(6*t-15)+10)
      zoom=mix(fromZoom,inward?1:0,s)
      if(t>=1)state(inward?'shop':'room')
    }
    for(const u of [tank.u,...streams.map(s=>s.u),out.u])u.clock.value=time
    tank.u.tap.value+=dt
    cameraX+=(glassX-cameraX)*(1-exp(-3*dt));cameraY+=(glassY-cameraY)*(1-exp(-3*dt))
    com.u.blur.value=0
    const dx=.0075*cameraX,dy=.0052*cameraY+.0012*sin(time*.41)
    aisle.move(tankIndex,zoom,dt,canvas.height,dx,dy)
    for(let i=0;i<pools.length;i++){
      const frame=aisle.frames[i]
      const group=pools[i]
      for(const f of group)motion(f,dt,frame)
      if(frame.inside)separate(dt,group)
    }
    if(cast)animateCast(dt)
    droplets.tick(time,ar,canvas.height)
    draw()
  }
  window.addEventListener('resize',resize)
  resize();state('room');tick(performance.now())
  renderer.setAnimationLoop(tick)
  $('loading').classList.add('gone')
  setTimeout(()=>$('loading').remove(),1100)
}
main().catch(err=>{
  console.error(err)
  $('loading').innerHTML='<span style="font:16px sans-serif">'+text.startError+'</span>'
})
