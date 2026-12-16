import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'
import {catchOne} from './scoop.mjs'
import sharp from 'sharp'
import {startTrack,stopTrack,mixTrack} from './soundtrack.mjs'

// Aim at visible orange scales in the goldfish tank so the clip shows a
// single click for each cast, even when the fish have moved between takes.
async function pick(p,index){
  const frame=await sharp(await p.screenshot()).resize(160,100).removeAlpha().raw().toBuffer()
  const [tx,ty]=[[84,41],[55,59],[112,55],[42,46],[76,63],[107,41]][index]
  let best=-Infinity,spot=null
  for(let y=31;y<=73;y++)for(let x=23;x<=128;x++){
    let score=0
    for(let v=y-2;v<=y+2;v++)for(let u=x-3;u<=x+3;u++){
      const k=(v*160+u)*3
      if(frame[k]>154&&frame[k]-frame[k+1]>50&&frame[k]-frame[k+2]>67)score++
    }
    if(score<3)continue
    score-=.255*Math.hypot(x-tx,y-ty)
    if(score>best){spot=[(x+.5)/160,(y+.5)/100];best=score}
  }
  return spot
}

const browser=await chromium.launch({channel:'chrome',headless:true})
const width=1280,height=800,errors=[]
const sound=!!process.env.SOUND, endings=!!process.env.ENDINGS||sound
try{
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'no-preference',offline:true})
  p.on('pageerror',e=>errors.push(String(e)))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.goto(pathToFileURL(path.resolve(process.env.GAME||'index.html')).href)
  await p.waitForSelector('#loading',{state:'detached'})
  if(sound)await startTrack(p)
  if(endings&&!sound){
    await p.click('button[data-tank="0"]')
    await p.waitForSelector('body[data-state=shop]')
    for(let i=0;i<3;i++)await catchOne(p)
    await p.click('#bagOpen')
    await p.waitForSelector('body[data-state=result]')
  }
  const cdp=await p.context().newCDPSession(p)
  const samples=[]
  cdp.on('Page.screencastFrame',({data,metadata,sessionId})=>{
    cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
    let s=metadata.timestamp
    if(samples.length&&s-samples.at(-1).s<.023)return
    samples.push({s,data})
  })
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:94,maxWidth:width,maxHeight:height,everyNthFrame:1})
  await p.waitForTimeout(720)
  if(endings){
    if(sound){
      await p.click('button[data-tank="0"]')
      await p.waitForSelector('body[data-state=shop]')
      for(let i=0;i<3;i++)await catchOne(p,'point',await pick(p,i))
      await p.click('#bagOpen')
      await p.waitForSelector('body[data-state=result]')
      await p.waitForTimeout(450)
    }
    const select=async i=>{
      await p.click('button[data-place="'+i+'"]')
      await p.waitForSelector('body[data-place="'+i+'"]')
      await p.waitForFunction(()=>getComputedStyle(document.getElementById('curtain')).opacity==='0')
    }
    await p.mouse.click(573,490);await p.waitForTimeout(2010)
    await select(1);await p.waitForTimeout(740)
    await p.mouse.click(705,298);await p.waitForTimeout(4050)
    await select(2);await p.waitForTimeout(2320)
    await p.mouse.click(565,314);await p.waitForTimeout(1730)
    await p.mouse.click(767,389);await p.waitForTimeout(3270)
    await select(3);await p.waitForTimeout(1580)
    await p.mouse.click(855,302);await p.waitForTimeout(3470)
    await p.mouse.click(423,452);await p.waitForTimeout(4650)
  }else{
    await p.click('button[data-tank="0"]')
    await p.waitForSelector('body[data-state=shop]')
    await p.waitForTimeout(660)
    for(let i=0;i<6;i++){
      await catchOne(p,'point',await pick(p,i))
      await p.waitForTimeout(215)
    }
  }
  await p.waitForTimeout(900)
  await cdp.send('Page.stopScreencast')
  assert.equal(await p.locator('#count').textContent(),endings?'3':'6')
  assert(await p.locator('#places').isVisible())
  assert.deepEqual(errors,[])
  const track=sound?await stopTrack(p):null
  await p.close()
  const duration=samples.at(-1).s-samples[0].s
  console.log('frames sampled',samples.length,'seconds',duration)
  const fps=30, count=Math.round(duration*fps)
  let frames=[],i=0
  for(let f=0;f<count;f++){
    const when=samples[0].s+f/fps
    while(i+1<samples.length&&samples[i+1].s-when<when-samples[i].s)i++
    frames.push(samples[i].data)
  }
  const q=await browser.newPage({offline:true,viewport:{width,height}})
  await q.goto(pathToFileURL(path.resolve('README.md')).href)
  await q.setContent('<video muted playsinline preload="auto" width="1280" height="800"></video>')
  await q.addScriptTag({path:'node_modules/mp4-muxer/build/mp4-muxer.js'})
  await q.evaluate(({width,height,fps,sound})=>{
    window.mux=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:'avc',width,height,frameRate:fps},audio:sound?{codec:'aac',sampleRate:48000,numberOfChannels:2}:undefined,firstTimestampBehavior:'offset',fastStart:'in-memory'})
    window.enc=new VideoEncoder({output:(chunk,meta)=>mux.addVideoChunk(chunk,meta),error:e=>{throw e}})
    enc.configure({codec:'avc1.42002a',width,height,framerate:fps,bitrate:7800000,latencyMode:'realtime',avc:{format:'avc'}})
    window.n=0
  },{width,height,fps,sound})
  if(sound)await mixTrack(q,track,samples[0].s,count/fps)
  for(let j=0;j<count;j+=15){
    await q.evaluate(async({batch,fps})=>{
      for(let data of batch){
        const raw=atob(data)
        const pixels=new Uint8Array(raw.length)
        for(let k=0;k<raw.length;k++)pixels[k]=raw.charCodeAt(k)
        const bmp=await createImageBitmap(new Blob([pixels],{type:'image/jpeg'}))
        const frame=new VideoFrame(bmp,{timestamp:Math.round(n*1e6/fps),duration:Math.round((n+1)*1e6/fps)-Math.round(n*1e6/fps)})
        enc.encode(frame,{keyFrame:n%(2*fps)===0})
        n++;frame.close();bmp.close()
        while(enc.encodeQueueSize>8)await new Promise(r=>setTimeout(r,3))
      }
    },{batch:frames.slice(j,j+15),fps})
  }
  const dl=q.waitForEvent('download')
  await q.evaluate(async ({endings,sound})=>{
    await enc.flush();enc.close();mux.finalize()
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([mux.target.buffer],{type:'video/mp4'}))
    a.download=sound?'午夜水族馆-声音与池塘.mp4':endings?'午夜水族馆-四个去处.mp4':'午夜水族馆-捞鱼预览.mp4';a.click()
    document.querySelector('video').src=a.href
  },{endings,sound})
  const file=await dl
  await file.saveAs(file.suggestedFilename())
  await q.waitForFunction(()=>document.querySelector('video').readyState>=2)
  const len=await q.evaluate(()=>document.querySelector('video').duration)
  assert(Math.abs(len-duration)<.08)
  console.log('Decoded',file.suggestedFilename(),len)
}finally{await browser.close()}
