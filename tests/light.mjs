import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'
import {catchOne} from './scoop.mjs'

const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
  const url=process.env.GAME_URL||pathToFileURL(path.resolve(process.env.GAME||'index.html')).href
  const p=await browser.newPage({viewport:{width:1160,height:744},hasTouch:true,reducedMotion:'reduce',offline:!process.env.GAME_URL})
  p.setDefaultTimeout(22000)
  p.on('pageerror',e=>{console.log(e);errors.push(String(e))})
  p.on('console',m=>{if(m.type()==='error'){console.log(m.location().url.slice(0,145),m.text().slice(0,2200));errors.push(m.text())}})
  const click=s=>p.click(s),wait=t=>p.waitForTimeout(t)
  const snap=name=>p.screenshot({path:'tests/'+name+'.jpg',quality:96})
  const show=async i=>{
    await click('button[data-place="'+i+'"]')
    await p.waitForSelector('body[data-state=result][data-place="'+i+'"]')
    await wait(440)
  }
  await p.goto(url,{timeout:45000})
  await p.waitForSelector('#loading',{state:'detached'})
  await click('#sound')
  await click('[data-tank="0"]')
  for(let i=0;i<3;i++)await catchOne(p)
  await click('#bagOpen');await p.waitForSelector('body[data-state=result]')
  await show(2)
  assert.equal(await p.locator('#gesture').textContent(),'轻点水中，撒下星星')
  await click('#language')
  assert.equal(await p.locator('#gesture').textContent(),'Tap to scatter stars')
  await click('#language')
  await wait(1230)
  await p.mouse.click(449,312);await wait(1060);await snap('starTap')
  await p.mouse.click(758,387);await wait(1550);await snap('starDrift')
  await show(3);await wait(895);await snap('jadeDay')
  await p.mouse.click(565,325);await wait(761);await snap('jadeRing')
  await wait(2140);await snap('jadeGather')
  await p.setViewportSize({width:390,height:844})
  await p.touchscreen.tap(220,520);await wait(1780);await snap('jadeMobile')
  await show(2);await wait(1650)
  await p.touchscreen.tap(177,358);await wait(1530);await snap('starMobile')
  assert.deepEqual(errors,[])
  console.log('Dream and pond passed with sound, language switch, pointer and touch.')
}finally{await browser.close()}
