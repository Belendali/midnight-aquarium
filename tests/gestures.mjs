import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'
import {pond,wallpaperPose} from '../src/pond.js'
import {catchOne} from './scoop.mjs'

for(const ar of [.46,1.6,2.1]){
 for(let n of [1,3,6]){
   const school=pond(),bag=Array.from({length:n},(_,i)=>({seed:i*3.561}))
   const tracks=bag.map(()=>[])
   for(let j=0;j<=30*120;j++){
     if(j%457===0)school.gather(.6,.3)
     const time=j/30
     school.step(time,bag,ar)
     for(let i=0;i<n;i++){
       const pose=school.pose(bag[i],time,n,ar)
       assert(Math.abs(pose.x)<ar*45&&Math.abs(pose.y)<39&&pose.size>0)
       assert(Number.isFinite(pose.tilt)&&Number.isFinite(pose.phase))
       if(j%30===0)tracks[i].push(pose)
     }
   }
   for(let i=0;i<n;i++){
     const path=tracks[i]
     const span=key=>Math.max(...path.map(t=>t[key]))-Math.min(...path.map(t=>t[key]))
     assert(span('x')>ar*19&&span('y')>21)
     const a=wallpaperPose(0,i,n,ar,bag[i].seed),b=wallpaperPose(Math.PI*2,i,n,ar,bag[i].seed)
     for(const key of ['x','y','tilt','roll','size'])assert(Math.abs(a[key]-b[key])<.00001)
   }
 }
}
console.log('Two minutes of free swimming per group and aspect ratio passed.')
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:1140,height:740},hasTouch:true,offline:true,reducedMotion:'no-preference'})
 p.setDefaultTimeout(18000)
 p.on('pageerror',e=>{console.log(e);errors.push(String(e))})
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,400));errors.push(m.text())}})
 await p.addInitScript(()=>{
   const create=AudioContext.prototype.createOscillator
   const connect=AudioNode.prototype.connect
   window.notes=0
   AudioContext.prototype.createOscillator=function(){window.notes++;return create.call(this)}
   AudioNode.prototype.connect=function(node,...args){
     if(node===this.context.destination&&!window.meter){
       window.meter=this.context.createAnalyser()
       connect.call(this,window.meter)
     }
     return connect.call(this,node,...args)
   }
 })
 await p.goto(pathToFileURL(path.resolve(process.env.GAME||'index.html')).href)
 await p.waitForSelector('#loading',{state:'detached'})
 const wait=ms=>p.waitForTimeout(ms)
 const click=s=>p.click(s)
 const snap=async name=>p.screenshot({path:'tests/'+name+'.jpg',quality:94})
 const show=async place=>{
   await click('button[data-place="'+place+'"]')
   await p.waitForSelector('body[data-state=result][data-place="'+place+'"]')
   await p.waitForFunction(()=>getComputedStyle(document.getElementById('curtain')).opacity==='0')
   await wait(180)
 }
 await click('#sound')
 await click('button[data-tank="0"]');await p.waitForSelector('body[data-state=shop]')
 for(let i=0;i<3;i++)await catchOne(p)
 await click('#bagOpen');await p.waitForSelector('body[data-state=result]');await wait(420)
 await snap('readyBag')
 await p.mouse.click(514,460);await wait(120);await snap('nudge')
 await p.mouse.click(604,437);await wait(995);await snap('settle')
 assert(await p.locator('#topright #sound').isVisible())
 const volume=()=>p.evaluate(()=>{
   let a=new Float32Array(meter.fftSize)
   meter.getFloatTimeDomainData(a)
   return Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length)
 })
 const wet=await volume()
 assert(wet>0&&wet<.15)
 await click('#sound');await wait(615)
 const off=await volume()
 console.log('Sound RMS',wet,'off',off)
 assert(off<.00001)
 await click('#sound')
 for(const place of [1,2]){
   await show(place);if(place===2)await wait(1940)
   await snap('rest'+place)
   await p.mouse.click(place===1?655:749,place===1?273:240)
   await wait(470);await snap(place===1?'food1':'petals1')
   await wait(920);await snap(place===1?'bite1':'petals2')
   await wait(1300);await snap(place===1?'after1':'petals3')
   await p.mouse.click(487,387);await wait(185);await p.mouse.click(524,322);await wait(590)
   await snap('twice'+place)
 }
 await show(3)
 await wait(1130);await snap('pond1')
 await wait(2060);await snap('pond2')
 await wait(5520);await snap('pondLate')
 await p.mouse.click(380,309);await wait(790);await snap('pondRipple')
 await wait(2160);await snap('pondLater')
 await p.mouse.click(775,439);await wait(2900);await snap('pondReturn')
 await p.setViewportSize({width:390,height:844});await wait(520)
 await p.touchscreen.tap(150,300);await wait(2770);await snap('touch3')
 for(const place of [0,1,2]){
   await show(place)
   if(place===2)await wait(2040)
   await p.touchscreen.tap(206,place===0?529:380);await wait(place===0?130:540)
   await snap('touch'+place)
 }
 await p.setViewportSize({width:320,height:650});await wait(260)
 assert(await p.evaluate(()=>document.querySelector('#topright').getBoundingClientRect().left>document.querySelector('#topleft').getBoundingClientRect().right))
 assert.equal(await p.evaluate(()=>window.notes),0)
 assert.deepEqual(errors,[])
 console.log('Bag, repeated feeding, petals, pond, audio and mobile controls OK.')
}finally{await browser.close()}
