import {catchOne} from './scoop.mjs'
import {chromium} from 'playwright-core'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:1280,height:800},offline:true})
 p.setDefaultTimeout(24000)
 p.on('pageerror',e=>{errors.push(e);console.error(e)})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
 await p.goto(pathToFileURL(path.resolve(process.env.GAME||'index.html')).href)
 const wait=ms=>p.waitForTimeout(ms)
 const click=sel=>p.click(sel)
 await p.waitForSelector('#loading',{state:'detached'})
 const howMany=process.env.SIX?2:process.env.GARDEN?3:1
 for(const tank of process.env.MIX||process.env.SIX?[0,1,2]:[0]){
   if(tank){await click('#back');await p.waitForSelector('body[data-state=room]');await wait(450)}
   await click('button[data-tank="'+tank+'"]')
   await p.waitForSelector('body[data-state=shop]');await wait(490)
   for(let n=0;n<howMany;n++)await catchOne(p)
 }
 if(!process.env.SIX)await click('#bagOpen')
 await p.waitForSelector('body[data-state=result]')
 await wait(480)
 console.log(await p.locator('canvas').getAttribute('aria-label'))
 const output=process.env.DEST||'tests/wallpapers'
 await fs.mkdir(output,{recursive:true})
 const scenes=(process.env.PLACES||'0,1,2,3').split(',')
 for(const i of scenes){
   await click('button[data-place="'+i+'"]')
   await wait(560)
   if(i==='1'&&process.env.GARDEN){
     for(const [tool,x,y] of [['sand',555,405],['sand',710,400],['stone',581,425],['stone',706,382],['plant',514,378],['plant',755,407],['plant',677,352]]){
       await click('button[data-tool="'+tool+'"]')
       await p.mouse.click(x,y)
     }
   }
   await click('#save')
   for(const format of (process.env.FORMATS||'tall,wide').split(',')){
     await click('button[data-aspect="'+format+'"]')
     const download=p.waitForEvent('download',{timeout:80000})
     await click('#movie')
     const d=await download
     const file=path.join(output,d.suggestedFilename().replace('午夜水族馆',process.env.SIX?'午夜水族馆-六条小鱼':'午夜水族馆'))
     await d.saveAs(file)
     const stats=await fs.stat(file)
     const blob=await fs.readFile(file)
     assert.equal(blob.subarray(4,8).toString(),'ftyp')
     // Playback is checked using a local file in an independent video element.
     const q=await browser.newPage()
     await q.setContent('<input type=file><video muted playsinline preload=auto></video>')
     await q.locator('input').setInputFiles(path.resolve(file))
     await q.evaluate(()=>document.querySelector('video').src=URL.createObjectURL(document.querySelector('input').files[0]))
     await q.waitForFunction(()=>document.querySelector('video')?.readyState>=2)
     await q.evaluate(()=>{document.querySelector('video').pause();document.querySelector('video').style.cssText='width:100%;height:100%;object-fit:contain';document.body.style.margin='0';document.querySelector('input').hidden=true})
     await q.setViewportSize(format==='tall'?{width:360,height:640}:{width:800,height:450})
     await q.screenshot({path:'tests/clip'+i+'-'+format+'.jpg',quality:92})
     const info=await q.evaluate(async()=>{
        const v=document.querySelector('video')
        v.pause()
        const frame=document.createElement('canvas');frame.width=160;frame.height=160
        const g=frame.getContext('2d')
        async function at(seconds){
          const ready=new Promise(r=>v.onseeked=r)
          v.currentTime=seconds;await ready
          g.drawImage(v,0,0,160,160)
          return g.getImageData(0,0,160,160).data
        }
        const first=await at(.002),second=await at(2.95),last=await at(v.duration-.015)
        let diff=0,edge=0
        for(let j=0;j<first.length;j+=4){diff+=Math.abs(first[j]-second[j]);edge+=Math.abs(first[j]-last[j])}
        return [v.videoWidth,v.videoHeight,v.duration,diff,edge]
     })
     await q.close()
     console.log(file,stats.size,'bytes',info)
     assert.deepEqual(info.slice(0,2),format==='tall'?[1080,1920]:[1920,1080])
     assert(Math.abs(info[2]-8)<.08&&info[3]>1000)
     assert(info[4]<info[3])
   }
   await click('#wall .dismiss')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
