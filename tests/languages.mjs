import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'
import {catchOne} from './scoop.mjs'
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:1280,height:800},offline:true,hasTouch:true,reducedMotion:'reduce'})
 p.setDefaultTimeout(16000)
 p.on('pageerror',e=>{console.log(e);errors.push(String(e))})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const click=s=>p.click(s),wait=n=>p.waitForTimeout(n)
 const snap=name=>p.screenshot({path:'tests/lang'+name+'.jpg',quality:94})
 const resize=async(width,height)=>{await p.setViewportSize({width,height});await wait(175)}
 const load=()=>p.waitForSelector('#loading',{state:'detached'})
 const check=async()=>{
   const warnings=await p.evaluate(()=>{
     const out=[],get=s=>document.querySelector(s).getBoundingClientRect()
     const a=get('#topleft'),b=get('#topright'),c=get('#garden')
     if(a.right+1>b.left)out.push('overlap between top buttons')
     if(c.top<b.bottom&&c.bottom>b.top&&(c.right>b.left||c.left<a.right))out.push('tools overlap')
     for(const el of document.querySelectorAll('.result button, #garden, #places')){
       const r=el.getBoundingClientRect()
       if(!r.width)continue
       if(r.left<-.5||r.right>innerWidth+.5||el.scrollWidth>el.clientWidth+1)out.push([el.id||el.textContent,el.clientWidth,el.scrollWidth])
     }
     return out
   })
   if(warnings.length)console.log('viewport',p.viewportSize(),warnings)
   errors.push(...warnings)
 }
 const english=async()=>{
   const all=await p.evaluate(()=>[...document.querySelectorAll('button,nav,canvas,dialog,h2,#words,#gesture,#tankName')].map(el=>[el.textContent,el.title,el.getAttribute('aria-label')].join(' ')).join('\n'))
   assert(!/[\u4e00-\u9fff]/.test(all.replace(/^中 Switch to Chinese.*$/m,'')),all)
 }
 await p.goto(pathToFileURL(path.resolve(process.env.GAME||'index.html')).href)
 await load()
 assert.equal(await p.locator('.tools button').count(),2)
 assert.equal(await p.locator('#language').innerText(),'EN')
 await snap('ShopZh');await click('#language');await wait(260);await snap('ShopEn')
 assert.equal(await p.locator('#language').innerText(),'中')
 assert.deepEqual(await p.locator('button[data-tank]').allTextContents(),['Goldfish Tank','Planted Tank','Reef Tank'])
 await p.reload();await load()
 assert.equal(await p.locator('html').getAttribute('lang'),'en')
 await click('#sound');await click('[data-tank="0"]');await p.waitForSelector('body[data-state=shop]')
 await catchOne(p)
 await click('#language');assert.equal(await p.locator('#count').innerText(),'1')
 assert.equal(await p.locator('#sound').getAttribute('title'),'关闭声音')
 await click('#language')
 await resize(320,640);await snap('Catch')
 await click('#bagOpen');await p.waitForSelector('body[data-state=result]')
 await wait(390);await snap('Bag');await check()
 await click('#manage');await snap('List');await english()
 await click('#inventory .dismiss')
 await click('[data-place="1"]');await p.waitForSelector('body[data-place="1"]');await wait(550)
 await click('[data-tool=plant]');await p.touchscreen.tap(102,344)
 await wait(1250)
 for(const [w,h] of [[320,640],[375,812],[376,790],[390,844],[455,770],[575,375],[768,1024],[920,680],[951,650],[951,1024],[1024,680],[1071,700],[1161,780],[1180,790],[1241,820],[1280,800]]){
   await resize(w,h);await check()
   if([320,390,951,1280].includes(w))await snap('Bowl'+w)
 }
 await click('#language');await wait(270);await snap('BowlZh')
 assert.equal(await p.locator('#garden [aria-pressed="true"]').textContent(),'水草')
 assert(await p.locator('#undo').isEnabled())
 await resize(390,844);await check();await snap('MobileZh')
 await p.tap('#language')
 await click('#save');await wait(200);await snap('Save');await english()
 const download=p.waitForEvent('download')
 await click('#photo')
 const file=await download
 assert.equal(file.suggestedFilename(),'Midnight Aquarium-Fishbowl-Portrait.jpg')
 await click('#wall .dismiss')
 await click('[data-place="2"]');await wait(800);await snap('Dream')
 await click('[data-place="3"]');await wait(800);await snap('Pond')
 await click('#again');await p.waitForSelector('body[data-state=room]');await wait(450)
 assert(await p.locator('.tools #language').isVisible())
 await snap('ShopPhone')
 await click('#language');assert.equal(await p.locator('#count').innerText(),'1')
 assert.deepEqual(errors,[])
 console.log('Language, persistence, responsive controls, state and localized download passed.')
}finally{await browser.close()}
