// Only the output of the game's own Web Audio graph is routed to the video.
// This test does not need a microphone or system audio capture.
export async function startTrack(p){
  await p.evaluate(()=>{
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(node,...args){
      if(node===this.context.destination){
        const bus=this.context.createMediaStreamDestination()
        connect.call(this,bus)
        window.track=new MediaRecorder(bus.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:256000})
        AudioNode.prototype.connect=connect
      }
      return connect.call(this,node,...args)
    }
  })
  await p.click('#sound')
  await p.evaluate(()=>{
    window.audioBlob=new Promise(resolve=>track.ondataavailable=e=>resolve(e.data))
    window.epoch=(performance.timeOrigin+performance.now())/1000
    track.start()
  })
}
export async function stopTrack(p){
  return await p.evaluate(async()=>{
    track.stop()
    const bytes=new Uint8Array(await (await audioBlob).arrayBuffer())
    let s=''
    for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384))
    return {epoch,base64:btoa(s)}
  })
}
export async function mixTrack(q,recording,start,duration){
  const lead=start-recording.epoch
  const seconds=await q.evaluate(async({base64,lead,duration})=>{
    const rate=48000
    const raw=Uint8Array.from(atob(base64),c=>c.charCodeAt(0))
    const ctx=new OfflineAudioContext(2,1,rate)
    const track=await ctx.decodeAudioData(raw.buffer)
    const encoder=new AudioEncoder({
      output:(chunk,meta)=>mux.addAudioChunk(chunk,meta),
      error:e=>{throw e}
    })
    encoder.configure({codec:'mp4a.40.2',sampleRate:rate,numberOfChannels:2,bitrate:192000})
    const length=Math.floor(rate*duration/1024)*1024
    let peak=0,sum=0
    for(let i=0;i<length;i+=1024){
      const data=new Float32Array(2048)
      for(let ch=0;ch<2;ch++){
        const plane=track.getChannelData(ch)
        for(let j=0;j<1024;j++){
          const time=i+j
          const edge=Math.min(1,time/(rate*.075),(length-time)/(rate*.48))
          const v=(plane[time+Math.round(lead*rate)]||0)*edge
          data[1024*ch+j]=v
          peak=Math.max(peak,Math.abs(v));sum+=v*v
        }
      }
      const frame=new AudioData({format:'f32-planar',sampleRate:rate,numberOfFrames:1024,numberOfChannels:2,
        timestamp:Math.round(i*1e6/rate),data})
      encoder.encode(frame)
      frame.close()
      if(encoder.encodeQueueSize>100)await new Promise(r=>setTimeout(r,5))
    }
    await encoder.flush();encoder.close()
    if(peak<.06||peak>.99||sum<1)throw new Error('Unexpected audio level '+peak+' '+sum)
    return {length:track.duration,peak,rms:Math.sqrt(sum/length/2)}
  },{base64:recording.base64,lead,duration})
  console.log('Audio',seconds,'trim',lead)
}
