import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import path from 'node:path'
import {catchOne} from './scoop.mjs'
import sharp from 'sharp'
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true,offline:true,reducedMotion:'reduce'})
 p.setDefaultTimeout(17000)
 p.on('pageerror',e=>{console.log(e);errors.push(String(e))})
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,2700));errors.push(m.text())}})
 await p.goto(pathToFileURL(path.resolve(process.env.GAME||'index.html')).href)
 await p.waitForSelector('#loading',{state:'detached'})
 const click=sel=>p.click(sel),wait=ms=>p.waitForTimeout(ms)
 const shot=name=>p.screenshot({path:'tests/'+name+'.jpg',quality:96})
 const show=async place=>{
   await click('button[data-place="'+place+'"]')
   await p.waitForSelector('body[data-state=result][data-place="'+place+'"]')
   await p.waitForFunction(()=>getComputedStyle(document.getElementById('curtain')).opacity==='0')
   await wait(200)
 }
 const tool=name=>click('[data-tool="'+name+'"]')
 const tap=(x,y)=>p.mouse.click(x,y)
 await click('#sound');await click('[data-tank="0"]')
 await p.waitForSelector('body[data-state=shop]')
 for(let i=0;i<3;i++)await catchOne(p)
 await click('#bagOpen');await p.waitForSelector('body[data-state=result]')
 await show(1)
 assert(await p.locator('#undo').isDisabled())
 await shot('gardenEmpty')
 await tool('sand');await tap(200,310);assert(await p.locator('#undo').isDisabled())
 await tap(545,405);await wait(640);await shot('gardenPour')
 await tap(705,465);await wait(1870);await shot('gardenSand')
 await tool('stone');await tap(590,410);await wait(430);await shot('gardenDrop')
 await tap(730,445);await wait(1750);await shot('gardenStone')
 await tool('plant');await tap(512,370);await wait(470);await shot('gardenFall')
 await tap(756,396);await wait(1440);await shot('gardenTwo')
 await tap(663,361);await wait(2140);await shot('gardenThree')
 assert(await p.locator('#undo').isEnabled())
 await tool('feed');await tap(647,350);await wait(660);await shot('gardenMeal')
 await click('#undo');await wait(1400);await shot('gardenUndo')
 await click('#clean');await wait(2650)
 assert(!(await p.locator('#garden').isVisible()))
 await shot('gardenQuiet');await tap(500,400);await wait(350)
 await show(2);assert(!await p.locator('#garden').isVisible())
 await wait(1800)
 for(let i=0;i<5;i++){
   await tap(425+i%2*362,295+i%3*85);await wait(1360)
   await shot('variety'+i)
 }
 await show(1);assert(await p.locator('#undo').isEnabled())
 const photo=async format=>{
   await click('#save')
   await click('[data-aspect="'+format+'"]')
   const d=p.waitForEvent('download')
   await click('#photo')
   const file=await d
   const name='tests/garden-'+format+'.jpg'
   await file.saveAs(name)
   const info=await sharp(name).metadata()
   assert.deepEqual([info.width,info.height],format==='wide'?[1920,1080]:[1080,1920])
   await click('#wall .dismiss')
 }
 await photo('wide');await photo('tall')
 for(const [width,height] of [[1024,650],[834,680],[720,385],[390,844],[320,620]]){
   await p.setViewportSize({width,height});await wait(320)
   await shot('garden'+width)
   const clear=await p.evaluate(()=>{
     const g=document.querySelector('#garden').getBoundingClientRect()
     return g.x>0&&g.right<=innerWidth&&['#topleft','#topright','#places'].every(sel=>{
       const b=document.querySelector(sel).getBoundingClientRect()
       return b.right<g.left||b.left>g.right||b.bottom<g.top||b.top>g.bottom
     })
   })
   assert(clear,'Tools overlap at '+width)
 }
 await p.tap('[data-tool="plant"]');await p.touchscreen.tap(159,310);await wait(1720)
 await shot('gardenTouch')
 for(let i=0;i<7;i++)await p.tap('#undo')
 assert(await p.locator('#undo').isDisabled())
 await shot('gardenClear')
 assert.deepEqual(errors,[])
 console.log('Bowl tools, undo, feeding, hidden interface, petals, scene changes, touch and exports passed.')
}finally{await browser.close()}
