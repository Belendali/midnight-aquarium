import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true})
const script=(await build({entryPoints:['src/audio.js'],globalName:'sounds',format:'iife',bundle:true,write:false})).outputFiles[0].text
const rate=44100
const cues=[
  [1.45,'@tank'],[2.9,'dip',.24],[3.69,'catch',.29],[4.42,'bag',.88],
  [5.5,'@carry'],[6.88,'nudge',.62],[8.32,'@bowl'],[9.15,'feed',.44],[10.4,'bite',.48],[10.85,'bite',.55],
  [11.45,'@dream'],[12.26,'petals',.71],[13.62,'petals',.31],[15.5,'@pond'],[15.6,'release'],
  [17.36,'call',.28],[19.47,'call',.74],[21.5,'off']]
const length=22.5
try{
 const page=await browser.newPage({offline:true})
 await page.addScriptTag({content:script})
 const {channels,levels}=await page.evaluate(async({rate,cues,length})=>{
  const ctx=new OfflineAudioContext(2,Math.round(rate*length),rate)
  const resume=ctx.resume.bind(ctx)
  window.AudioContext=function(){return ctx}
  ctx.resume=async()=>{}
  sounds.audio(true)
  for(const [time,event,x] of cues)ctx.suspend(time).then(()=>{
   if(event==='off')sounds.audio(false)
   else if(event.startsWith('@'))sounds.soundScene(event.slice(1))
   else sounds.waterSound(event,x)
   resume()
  })
  const rendered=await ctx.startRendering()
  const channels=[rendered.getChannelData(0),rendered.getChannelData(1)]
  const levels=[[0,'room'],...cues].map(([time,event],i)=>{
    let sum=0,peak=0,count=0,diff=0
    const end=Math.round(rate*(cues[i]?.[0]||length))
    for(let j=Math.round(time*rate);j<end;j++){
      const l=channels[0][j],r=channels[1][j]
      sum+=l*l+r*r;diff+=(l-r)**2;peak=Math.max(peak,Math.abs(l),Math.abs(r));count+=2
    }
    return [event,Math.round(20*Math.log10(peak)),Math.round(10*Math.log10(sum/count)),Math.round(100*Math.sqrt(diff/sum))]
  })
  const pcm=new Int16Array(rendered.length*2)
  for(let i=0;i<rendered.length;i++)for(let c=0;c<2;c++)pcm[2*i+c]=Math.round(32767*channels[c][i])
  const bytes=new Uint8Array(pcm.buffer)
  let str=''
  for(let i=0;i<bytes.length;i+=16384)str+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return {levels,channels:btoa(str)}
 },{rate,cues,length})
 console.log('event, peak dB, RMS dB, stereo diff %',levels)
 const pcm=Buffer.from(channels,'base64')
 const head=Buffer.alloc(44)
 head.write('RIFF');head.writeUInt32LE(pcm.length+36,4);head.write('WAVEfmt ',8);head.writeUInt32LE(16,16);head.writeUInt16LE(1,20)
 head.writeUInt16LE(2,22);head.writeUInt32LE(rate,24);head.writeUInt32LE(rate*4,28);head.writeUInt16LE(4,32);head.writeUInt16LE(16,34)
 head.write('data',36);head.writeUInt32LE(pcm.length,40)
 fs.writeFileSync(process.env.OUT||'tests/listen.wav',Buffer.concat([head,pcm]))
 assert(levels.every(([name,peak,rms])=>peak < -1 && rms > -85), 'Check gain staging')
 assert(levels[0][3]>1)
 assert(pcm.subarray(-Math.floor(rate*.25)*4).every(x=>x===0),'Muted tail should be silent')
}finally{await browser.close()}
