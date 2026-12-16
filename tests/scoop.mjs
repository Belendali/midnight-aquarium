import assert from 'node:assert/strict'

export async function catchOne(p,type='point',target=null){
  await p.waitForSelector('body[data-state=shop]')
  const n=Number(await p.locator('#count').textContent())+1
  const {width:w,height:h}=p.viewportSize()
  const aim=[[.5,.42],[.37,.542],[.45,.535],[.55,.598],[.687,.458],[.323,.363],[.34,.681],[.243,.57],[.74,.674],[.558,.37],[.232,.367],[.753,.52],[.497,.673]]
  if(target)aim.unshift(target)
  for(let y=.34;y<.75;y+=.097)for(let x=.18;x<.9;x+=.09)aim.push([x,y])
  for(const [x,y] of aim){
    if(type==='touch')await p.touchscreen.tap(w*x,h*y)
    else if(type==='drag'){
      await p.mouse.move(w*.61,h*.61);await p.mouse.down()
      await p.mouse.move(w*x,h*y,{steps:5});await p.mouse.up()
    }else await p.mouse.click(w*x,h*y)
    await p.waitForFunction(()=>document.body.dataset.state!=='lift')
    if(Number(await p.locator('#count').textContent())===n)break
  }
  await p.waitForFunction(n=>+document.getElementById('count').textContent===n,n)
  await p.waitForSelector(n===6?'body[data-state=result]':'body[data-state=shop]')
  await p.waitForTimeout(390)
  assert.equal(await p.locator('#held').textContent(),n+' / 6')
  console.log('Caught',n,type,await p.locator('canvas').getAttribute('aria-label'))
}
