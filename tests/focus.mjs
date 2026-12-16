import {chromium} from 'playwright-core'
import {catchOne} from './scoop.mjs'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true,reducedMotion:'no-preference',offline:true})
 p.setDefaultTimeout(20000)
 p.on('pageerror',e=>errors.push(String(e)))
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,480))}})
 await p.goto(pathToFileURL(path.resolve(process.env.GAME||'index.html')).href)
 await p.waitForSelector('#loading',{state:'detached'})
 const wait=ms=>p.waitForTimeout(ms)
 const click=sel=>p.click(sel)
 const shot=async name=>p.screenshot({path:'tests/'+name+'.jpg',quality:94})
 const until=async s=>{await p.waitForSelector('body[data-state="'+s+'"]');await wait(380)}
 const enter=async n=>{await click('button[data-tank="'+n+'"]');await until('shop')}
 await enter(0)
 await shot('emptyBag');await catchOne(p);await wait(560);await shot('firstFish')
 await catchOne(p,'drag')
 await click('#back');await until('room');await shot('packedShop')
 await enter(1)
 await catchOne(p);await catchOne(p)
 await click('#back');await until('room')
 await enter(2)
 await catchOne(p);await wait(630);await shot('fiveDesktop')
 await p.evaluate(()=>{
   let start=null,previous=null
   window.timeline=[]
   const watch=()=>{
     const now=performance.now(),mode=document.body.dataset.state
     if(mode==='focus'||mode==='result'){
       if(start===null)start=now
       window.timeline.push([Math.round(now-start),mode,getComputedStyle(document.querySelector('#places')).visibility,+document.getElementById('count').textContent])
     }
     if(mode!=='result')requestAnimationFrame(watch)
   }
   watch()
 })
 const record=(async()=>{
   await p.waitForSelector('body[data-state=focus]')
   await wait(120);await shot('fullBag')
   await wait(1100);await shot('panBag')
   await wait(405);await shot('nearBag')
   await wait(365);await shot('zoomBag')
 })()
 await Promise.all([record,catchOne(p)])
 await until('result')
 await shot('bagDestination')
 const data=await p.evaluate(()=>window.timeline)
 console.log('Focus frames',data.length,'begin',data[0],'end',data.at(-1))
 assert(data.length>8&&data.at(-1)[0]>=3200)
 assert(data.every(f=>f[3]===6&&(f[1]!=='focus'||f[2]==='hidden')))
 await click('#manage');await p.locator('#fishList button').nth(2).click()
 await click('#inventory .dismiss')
 await click('#again');await until('room')
 await p.setViewportSize({width:390,height:844});await wait(600)
 await enter(2)
 await wait(720);await shot('carryPhone')
 await catchOne(p,'touch');await until('result');await shot('destinationPhone')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
