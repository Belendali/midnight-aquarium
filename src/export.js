import {Muxer,ArrayBufferTarget} from 'mp4-muxer'
import {text} from './i18n.js'
import {loopSeconds} from './destinations.js'

const $=id=>document.getElementById(id)
const fps=30,frames=loopSeconds*fps
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
function requireActive(signal){if(signal.aborted)throw new DOMException(text.cancel,'AbortError')}
function download(blob,name){
  const link=document.createElement('a')
  const url=URL.createObjectURL(blob)
  link.href=url;link.download=name
  document.body.appendChild(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),120000)
}
async function movie(canvas,draw,signal,progress){
  const {width,height}=canvas
  const config={codec:'avc1.42002a',width,height,framerate:fps,bitrate:11500000,latencyMode:'realtime',avc:{format:'avc'}}
  const native=window.VideoEncoder&&window.VideoFrame&&await VideoEncoder.isConfigSupported(config).catch(()=>null)
  if(native?.supported){
    const muxer=new Muxer({target:new ArrayBufferTarget(),video:{codec:'avc',width,height,frameRate:fps},fastStart:'in-memory'})
    let fault
    const encoder=new VideoEncoder({
      output:(chunk,meta)=>{try{muxer.addVideoChunk(chunk,meta)}catch(e){fault=e}},
      error:e=>{fault=e}
    })
    try{
      encoder.configure(config)
      for(let i=0;i<frames;i++){
        requireActive(signal)
        if(fault)throw fault
        draw(i/fps)
        const frame=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/fps),duration:Math.round((i+1)*1e6/fps)-Math.round(i*1e6/fps)})
        try{encoder.encode(frame,{keyFrame:i%(fps*2)===0})}finally{frame.close()}
        if(i%3===0){progress(i/frames);await pause(0)}
        while(encoder.encodeQueueSize>6){requireActive(signal);await pause(4)}
      }
      await encoder.flush()
      if(fault)throw fault
      muxer.finalize()
      return [new Blob([muxer.target.buffer],{type:'video/mp4'}),'mp4']
    }catch(e){
      requireActive(signal)
      if(!window.MediaRecorder)throw e
    }finally{if(encoder.state!=='closed')encoder.close()}
  }
  // Some embedded browsers expose recording without WebCodecs.
  if(!window.MediaRecorder||!canvas.captureStream)throw Error('no video codec')
  const mimeType=['video/mp4;codecs=avc1.42E02A','video/mp4','video/webm;codecs=vp9','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
  if(!mimeType)throw Error('no recorder')
  const stream=canvas.captureStream(fps)
  try{
    const rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:11500000})
    const chunks=[]
    let failure
    const stopped=new Promise(resolve=>{
      rec.ondataavailable=e=>{if(e.data.size>0)chunks.push(e.data)}
      rec.onstop=resolve
      rec.onerror=e=>{failure=e.error||new Error('recording');resolve()}
    })
    draw(0);rec.start()
    const start=performance.now()
    try{
      for(;;){
        requireActive(signal)
        if(failure)throw failure
        const t=(performance.now()-start)*.001
        if(t>=loopSeconds)break
        draw(t);progress(t/loopSeconds)
        await pause(16)
      }
    }finally{if(rec.state!=='inactive')rec.stop()}
    await stopped
    if(!chunks.length||failure)throw new Error('empty recording')
    const ext=mimeType.includes('mp4')?'mp4':'webm'
    return [new Blob(chunks,{type:'video/'+ext}),ext]
  }finally{stream.getTracks().forEach(t=>t.stop())}
}
export function installExport({canvas,prepare,restore,getPlace,render}){
  let format='tall',running=null
  const wall=$('wall')
  const formats=[...wall.querySelectorAll('[data-aspect]')]
  function choose(type){
    format=type
    formats.forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.aspect===type)))
  }
  formats.forEach(x=>x.onclick=()=>choose(x.dataset.aspect))
  $('save').onclick=()=>{
    if(running)return
    choose(innerWidth<innerHeight?'tall':'wide')
    $('wallSub').textContent=text.places[getPlace()]+'  ·  '+text.loop
    $('error').textContent=''
    wall.showModal()
  }
  const abort=()=>running?.abort()
  wall.oncancel=e=>{if(running){e.preventDefault();abort()}}
  wall.querySelector('.dismiss').onclick=()=>running?abort():wall.close()
  function progress(t){
    $('bar').style.width=Math.round(t*100)+'%'
    $('label').textContent=text.progress+'  '+Math.round(t*100)+'%'
  }
  async function save(still){
    if(running)return
    running=new AbortController()
    const signal=running.signal
    $('error').textContent=''
    $('progress').hidden=false
    formats.forEach(x=>x.disabled=true)
    $('photo').textContent=text.cancel
    $('movie').disabled=true
    progress(0)
    const [width,height]=format==='tall'?[1080,1920]:[1920,1080]
    const name=[text.title,text.places[getPlace()],format==='tall'?text.portrait:text.landscape].join('-')
    try{
      prepare(width,height)
      let blob,extension
      if(still){
        render(null)
        blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.97))
        extension='jpg'
      }else{
        ;[blob,extension]=await movie(canvas,render,signal,progress)
      }
      requireActive(signal)
      if(!blob?.size)throw Error('empty output')
      progress(1)
      download(blob,name+'.'+extension)
      $('error').textContent=text.saved(extension.toUpperCase())
    }catch(e){
      if(e.name!=='AbortError'){
        console.error(e)
        $('error').textContent=text.exportError
      }
    }finally{
      restore()
      $('progress').hidden=true;$('label').textContent=text.movie
      formats.forEach(x=>x.disabled=false)
      $('photo').textContent=text.photo
      $('movie').disabled=false
      running=null
    }
  }
  $('movie').onclick=()=>save(false)
  $('photo').onclick=()=>running?abort():save(true)
}
