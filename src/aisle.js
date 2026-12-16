// Front faces measured in the two full shop plates, including the water line and gravel.
const fronts=[
  [[291,254,1480,445],[278,543,867,765],[905,542,1502,765]],
  [[126,402,858,665],[126,766,858,1019],[124,1118,858,1396]]
]
const closeup=[
  [[.094,.230,.906,.827],[.093,.230,.907,.827],[.094,.230,.907,.827]],
  [[.066,.257,.926,.81],[.061,.267,.939,.839],[.047,.251,.953,.834]]
]
const lerp=(a,b,t)=>a+(b-a)*t
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x))
const smooth=(a,b,x)=>{const r=clamp((x-a)/(b-a));return r*r*(3-2*r)}
function rect(l,t,r,b){return {cx:(l+r)*.5,cy:1-(t+b)*.5,w:r-l,h:b-t}}
function project(dest,src,kx,ky,x,y){
  dest.cx=.5+(src.cx-.5)*kx+x;dest.cy=.5+(src.cy-.5)*ky+y
  dest.w=src.w*kx;dest.h=src.h*ky
}
export function createAisle(textures,tank,streams){
  const u=tank.u
  const buttons=Array.from(document.querySelectorAll('#shelves button'))
  const frames=[{},{},{}]
  let bases,targets,fitX,fitY,isPortrait,aspect,hover=-1
  const light=[0,0,0]
  buttons.forEach((b,i)=>{
    b.onpointerenter=()=>hover=i
    b.onpointerleave=()=>hover=-1
    b.onfocus=()=>hover=i
    b.onblur=()=>hover=-1
  })
  function layout(ar,port){
    aspect=ar;isPortrait=Number(port)
    const img=port?textures.shopVertical:textures.shop
    u.room.value=img
    // Preserve all three tanks even on an almost square viewport.
    fitX=port?clamp(ar/.56,.90,1):clamp(ar/1.68,.839,1)
    fitY=port?clamp(.59/ar,.942,1):1
    bases=fronts[isPortrait].map(([l,t,r,b],i)=>{
      let sx=img.image.width,sy=img.image.height
      const pane=rect(l/sx,t/sy,r/sx,b/sy)
      u.windows.value[i].set(pane.cx,pane.cy,pane.w,pane.h)
      let base={}
      project(base,pane,1/fitX,1/fitY,0,0)
      let hit=buttons[i]
      let cap=port?.028:.035
      hit.style.left=(base.cx-base.w/2)*100+'%'
      hit.style.top=(1-base.cy-base.h/2-cap)*100+'%'
      hit.style.width=base.w*100+'%'
      hit.style.height=(base.h+cap)*100+'%'
      return base
    })
    targets=closeup[isPortrait].map(r=>rect(...r))
  }
  function move(selected,z,dt,bufferHeight,dx,dy){
    const near=targets[selected],start=bases[selected]
    const wEnd=near.w/u.fit.value.x,hEnd=near.h/u.fit.value.y
    // Interpolate magnification in log space, while panning to the selected pane.
    const sx=Math.pow(wEnd/start.w,z),sy=Math.pow(hEnd/start.h,z)
    const endX=(near.cx-.5-dx)/u.fit.value.x,endY=(near.cy-.5-dy)/u.fit.value.y
    const cx=lerp(start.cx,.5+endX,z)
    const cy=lerp(start.cy,.5+endY,z)
    const shiftX=cx-.5-(start.cx-.5)*sx,shiftY=cy-.5-(start.cy-.5)*sy
    u.roomFrame.value.set(-shiftX*fitX/sx,-shiftY*fitY/sy,fitX/sx,fitY/sy)
    // Both images are registered at the waterline. Only the local detail
    // dissolves, while every fish keeps swimming on the same continuous path.
    const fx=near.w/(start.w*sx),fy=near.h/(start.h*sy)
    u.detail.value.set(near.cx-.5-(cx-.5)*fx,near.cy-.5-(cy-.5)*fy,fx,fy)
    const detail=smooth(.33,.89,z)
    u.blend.value=detail
    u.crest.value=near.cy+near.h*.5
    for(let i=0;i<3;i++){
      const f=frames[i],base=bases[i],target=targets[i]
      project(f,base,sx,sy,shiftX,shiftY)
      const active=i===selected
      f.endX=endX;f.endY=endY;f.endW=wEnd;f.endH=hEnd
      f.weight=active?1:1-detail
      f.inside=f.weight>.002&&f.cx+f.w*.5>0&&f.cy+f.h*.5>0&&f.cx-f.w*.5<1&&f.cy-f.h*.5<1
      f.zoom=active?z:0
      f.scale=lerp(Math.sqrt(base.h*base.w/(near.h*near.w)),1,f.zoom)
      if(!active)f.scale*=Math.sqrt(sx*sy)
      f.scale*=1+(base.w/base.h*aspect>4?.18:.046)*(1-f.zoom)
      const a=streams[i]
      a.mesh.visible=f.inside
      let kx=target.w/f.w,ky=target.h/f.h
      a.u.fit.value.set(kx,ky)
      a.u.offset.value.set(target.cx-.5-(f.cx-.5)*kx,target.cy-.5-(f.cy-.5)*ky)
      a.u.resolution.value=bufferHeight*clamp(f.h/.6,.43,1)*f.weight
      a.u.portrait.value=isPortrait
      light[i]+=((i===hover&&z===0?1:0)-light[i])*(1-Math.exp(-dt*8))
    }
    u.hover.value.set(...light)
  }
  return {layout,move,frames}
}
