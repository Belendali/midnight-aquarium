import {chromium} from 'playwright-core'
import path from 'node:path'
import fs from 'node:fs'
const b=await chromium.launch({channel:'chrome',headless:true})
try{
  let p=await b.newPage({offline:true,viewport:{width:480,height:300}})
  await p.setContent('<input type=file><video muted preload=auto></video>')
  const casting=!!process.env.CAST,sound=!!process.env.SOUND
  await p.locator('input').setInputFiles(path.resolve(sound?'午夜水族馆-声音与池塘.mp4':casting?'午夜水族馆-捞鱼预览.mp4':'午夜水族馆-四个去处.mp4'))
  await p.evaluate(()=>document.querySelector('video').src=URL.createObjectURL(document.querySelector('input').files[0]))
  await p.waitForFunction(()=>document.querySelector('video').readyState>=2)
  let url=await p.evaluate(async ({casting,sound})=>{
    let c=document.createElement('canvas'),v=document.querySelector('video')
    c.width=960;c.height=900
    let g=c.getContext('2d')
    const points=sound?[4.48,v.duration-22.5,v.duration-15.6,v.duration-8.46,v.duration-5.97,v.duration-2.2]:casting?[3.92,4.34,4.65,5.28,5.62,v.duration-.58]:[.87,5.84,14.15,v.duration-6.35,v.duration-4.65,v.duration-.23]
    for(let i=0;i<points.length;i++){
      await new Promise(r=>{v.onseeked=r;v.currentTime=points[i]})
      g.drawImage(v,i%2*480,Math.floor(i/2)*300,480,300)
    }
    return c.toDataURL('image/jpeg',.95)
  },{casting,sound})
  fs.writeFileSync('tests/'+(sound?'soundCheck':casting?'scoopCheck':'endingsCheck')+'.jpg',Buffer.from(url.split(',')[1],'base64'))
}finally{await b.close()}
