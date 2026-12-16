import assert from 'node:assert/strict'
import {pond} from '../src/pond.js'
for(const ar of [.46,1.6,2.1])for(const n of [1,3,6]){
  const pool=pond(),bag=Array.from({length:n},(_,i)=>({seed:i*3.561}))
  let frame=0
  const step=frames=>{
    for(let i=0;i<frames;i++)pool.step(frame++/60,bag,ar)
    return bag.map(f=>pool.pose(f,(frame-1)/60,n,ar))
  }
  const distance=(poses,x,y)=>Math.max(...poses.map(p=>Math.hypot(p.x-(x-.5)*100*ar,p.y-(y-.5)*100)))
  step(60)
  pool.gather(.7,.66)
  const first=step(175)
  assert(distance(first,.7,.66)<16)
  pool.gather(.72,.72)
  step(10)
  pool.gather(.31,.35)
  const second=step(210)
  assert(distance(second,.31,.35)<14)
  assert(distance(second,.7,.66)>25)
  const later=step(450)
  assert(later.some((p,i)=>Math.hypot(p.x-second[i].x,p.y-second[i].y)>8))
  pool.gather(.03,.98)
  step(43)
  pool.reset()
  const fresh=pond()
  fresh.step(0,bag,ar)
  frame=0
  assert.deepEqual(step(1),bag.map(f=>fresh.pose(f,0,n,ar)))
}
console.log('Pond approach, redirect, free swimming and reset passed at 3 sizes with 1, 3 and 6 fish.')
