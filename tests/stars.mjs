import {stars} from '../src/stars.js'
import assert from 'node:assert/strict'
const scene=stars()
const cuts=scene.mesh.children.slice(0,3),glow=scene.mesh.children[3]
const count=()=>{
  const n=cuts.reduce((sum,m)=>sum+m.count,0)
  assert.equal(glow.count,n)
  return n
}
for(const ar of [.46,1.6]){
  for(let i=0;i<5;i++){
    scene.reset()
    scene.scatter(.5,.5,0)
    scene.draw(2,.61,ar,false,8)
    assert.equal(count(),5)
    assert.deepEqual(cuts.map(m=>m.count),[2,2,1])
    const before=cuts[0].instanceMatrix.array.slice(0,16)
    scene.draw(2,1.1,ar,false,8)
    assert.notDeepEqual(cuts[0].instanceMatrix.array.slice(0,16),before)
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
    return scene.mesh.children.flatMap(m=>[m.count,...m.instanceMatrix.array.slice(0,m.count*16),...m.geometry.attributes.light.array.slice(0,m.count*4)])
  }
  const start=loop(0),end=loop(8)
  assert.deepEqual(start,end)
  assert(count()<=10&&count()>0)
  scene.draw(1,0,ar,false,8)
  assert.equal(scene.mesh.visible,false)
}
console.log('Five stars, matching halos, three cuts, motion, fading and loop endpoints verified.')
