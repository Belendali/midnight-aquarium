import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:1200,height:750},hasTouch:true,offline:true,reducedMotion:'no-preference'})
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,850));errors.push(m.text())}})
 p.on('pageerror',e=>{errors.push(String(e));console.log(e)})
 await p.addInitScript(()=>{
   const raf=window.requestAnimationFrame.bind(window)
   let now=performance.now()
   window.requestAnimationFrame=f=>raf(()=>f(now))
   window.advance=async ms=>{
     for(let left=ms;left>0;left-=40){
       now+=Math.min(left,40)
       await new Promise(raf)
     }
     await new Promise(raf)
   }
 })
 await p.goto(pathToFileURL(path.resolve(process.env.GAME||'index.html')).href)
 p.setDefaultTimeout(15000)
 await p.waitForSelector('#loading',{state:'detached'})
 const step=t=>p.evaluate(ms=>advance(ms),t)
 const shot=async n=>p.screenshot({path:'tests/cast-'+n+'.jpg',quality:95})
 const count=()=>p.locator('#count').innerText()
 const state=()=>p.locator('body').getAttribute('data-state')
 const enter=async k=>{await p.click('button[data-tank="'+k+'"]');await step(2390);await p.waitForTimeout(360)}
 await enter(0)
 await shot('idle')
 await p.mouse.click(600,315)
 assert.equal(await state(),'lift')
 let t=0
 for(let at of [230,340,520,710,900,1080,1290,1510,1780,2070,2220,2450,2700]){
   await step(at-t);t=at;await shot(at)
   console.log(at,await state(),await count())
 }
 const before=Number(await count())
 assert.equal(before,1)
 await p.mouse.move(608,420);await p.mouse.down();await step(880);await shot('held')
 await p.mouse.move(330,382,{steps:5});await step(400);await shot('drag')
 await p.mouse.up();await step(2700);await shot('end')
 console.log('drag before & after',before,await count())
 assert.equal(await count(),'2')
 await p.mouse.click(866,548)
 await step(1000);await shot('bottom');await step(1960)
 assert.equal(await count(),'3')
 await p.mouse.click(30,606);await step(780);await shot('emptyNet')
 await step(1250)
 assert.equal(await state(),'shop')
 assert.equal(await count(),'3')
 await p.click('#back');await step(1750);await p.waitForTimeout(380)
 await p.setViewportSize({width:390,height:844});await step(160)
 await enter(2)
 await p.touchscreen.tap(189,368)
 t=0
 for(let at of [395,770,1050,1500,2110,2690]){
   await step(at-t);t=at;await shot('phone'+at)
   console.log(at,await state(),await count())
 }
 assert.equal(await count(),'4')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
