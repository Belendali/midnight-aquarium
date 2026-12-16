import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:1440,height:900},offline:true,hasTouch:true})
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,2400));errors.push(m.text())}})
 p.on('pageerror',m=>{console.log('ERROR',m);errors.push(m)})
 await p.goto(pathToFileURL(path.resolve('index.html')).href)
 p.setDefaultTimeout(12000)
 const wait=ms=>p.waitForTimeout(ms)
 const click=sel=>p.click(sel)
 const snap=async n=>{await p.screenshot({path:'tests/'+n+'.jpg',quality:94});console.log(n,await p.locator('body').getAttribute('data-state'))}
 await p.waitForSelector('#loading',{state:'detached'})
 await snap('room')
 console.log('fps',await p.evaluate(async()=>{let a=performance.now();for(let i=0;i<21;i++)await new Promise(requestAnimationFrame);return 21000/(performance.now()-a)}))
 for(let i=0;i<3;i++){
   await click('button[data-tank="'+i+'"]')
   await wait(805);await snap('moving'+i)
   await wait(126);await snap('near'+i)
   await p.waitForSelector('body[data-state=shop]');await wait(440);await snap('close'+i)
   await click('#back');await p.waitForSelector('body[data-state=room]');await wait(430)
 }
 await p.setViewportSize({width:390,height:844});await wait(800);await snap('roomPhone')
 await p.tap('button[data-tank="2"]');await wait(1000);await snap('movingPhone')
 await p.waitForSelector('body[data-state=shop]');await wait(500);await snap('nearPhone')
 await p.tap('#back');await p.waitForSelector('body[data-state=room]');await wait(450)
 await p.setViewportSize({width:960,height:940});await wait(460);await snap('roomSquare')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
