import {petals} from '../src/petals.js'
import assert from 'node:assert/strict'
const scene=petals()
const batches=scene.mesh.children
const count=()=>batches.reduce((sum,m)=>sum+(m.visible?m.count:0),0)
for(const ar of [.46,1.6]){
  for(let i=0;i<5;i++){
    scene.reset()
    scene.scatter(.5,.5,0)
    scene.draw(2,.61,ar,false,8)
    assert.equal(count(),5)
    assert.equal(batches.filter(m=>m.visible).length,3)
    assert.equal(batches[i].count,3)
    scene.draw(2,9,ar,false,8)
    assert.equal(count(),0)
  }
  for(let i=0;i<60;i++)scene.scatter(.5,.5,i*.05)
  scene.draw(2,3.6,ar,false,8)
  assert(count()<=30)
  scene.draw(2,4.3,ar,false,8)
  assert(count()<=15)
  scene.reset()
  const loop=time=>{
    scene.draw(2,time,ar,true,8)
    return batches.flatMap(m=>[m.count,...m.instanceMatrix.array.slice(0,m.count*16)])
  }
  const start=loop(0),end=loop(8)
  assert.deepEqual(start,end)
  assert(count()<=12&&count()>0)
  scene.draw(1,0,ar,false,8)
  assert.equal(scene.mesh.visible,false)
}
console.log('5 petals per tap, 5 rotating shapes, density limit and loop endpoints verified.')
