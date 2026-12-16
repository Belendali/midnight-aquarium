import * as T from 'three'
const {sin,cos,PI,min,max,pow,abs,exp}=Math
const smooth=(a,b,x)=>{const u=min(1,max(0,(x-a)/(b-a)));return u*u*(3-2*u)}
const random=x=>{const f=sin(x*91.174+17.371)*17489.14;return f-Math.floor(f)}
const perTap=5,limit=6
// Pigment runs from the narrow base to the translucent outer edge.
const blooms=[
  [[.81,.135,.29],[1,.769,.802]],   // 樱花
  [[.86,.633,.332],[1,.992,.911]],  // 玉兰
  [[.392,.19,.688],[.852,.798,1]],  // 紫藤
  [[.956,.326,.046],[1,.866,.351]], // 金盏
  [[.546,.027,.128],[1,.397,.491]]  // 玫瑰
]
function bloom(kind){
  const g=new T.PlaneGeometry(1,1,22,24)
  const {position,uv}=g.attributes
  for(let i=0;i<position.count;i++){
    const t=uv.getY(i),s=uv.getX(i)*2-1
    const arch=(bend,curve)=>pow(max(0,sin(PI*pow(t,bend))),curve)
    let w,lip,cup
    if(kind===0){
      w=.405*arch(1.47,.53)
      lip=-.16*exp(-s*s*14)*pow(t,5)
      cup=.24*t*t+.085*s*s
    }else if(kind===1){
      w=.237*arch(1.09,.74)
      lip=.032*s*t
      cup=.37*t*t+.18*abs(s)*sin(t*PI)
    }else if(kind===2){
      w=.466*arch(1.68,.58)
      lip=-.135*s*s*pow(t,3)+.06*sin(PI*s)*t
      cup=.36*s*s*t+.12*t*t+.081*sin(s*PI)*t
    }else if(kind===3){
      w=.178*arch(1.23,.31)
      lip=(.04*cos(8.5*s)-.035*s*s)*pow(t,7)
      cup=.17*sin(PI*t)+.07*s*s
    }else{
      w=.49*arch(1.58,.42)
      lip=.089*sin(4*s+.46)*pow(t,3)-.068*t*s*s
      cup=.32*t*t+.21*s*s*t-.43*pow(t,6)+.076*sin(4*s)*t
    }
    position.setXYZ(i,w*s,t-.48+lip,cup+.013*cos(11*s)*t)
  }
  g.computeVertexNormals()
  g.setAttribute('petal',new T.InstancedBufferAttribute(new Float32Array(limit*perTap*2),2))
  const [root,tip]=blooms[kind]
  const material=new T.ShaderMaterial({
    uniforms:{root:{value:new T.Vector3(...root)},tip:{value:new T.Vector3(...tip)}},
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`
      attribute vec2 petal;
      varying vec2 st,paint;
      varying float diffuse;
      void main(){
        st=uv;paint=petal;
        vec3 n=normalize(mat3(instanceMatrix)*normal);
        diffuse=.724+.276*abs(dot(n,normalize(vec3(.36,.8,.55))));
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform vec3 root,tip;
      varying vec2 st,paint;
      varying float diffuse;
      void main(){
        float s=st.x*2.-1., t=st.y;
        vec3 c=mix(root,tip,smoothstep(.025,.91,t));
        float vein=pow(.5+.5*cos(23.*s+1.6*t*sin(5.*s)),12.);
        c*=1.-.135*vein*(1.-t);
        c=mix(c,vec3(1.,.925,.89),paint.x*.155);
        c+=.085*smoothstep(.72,1.,abs(s))+.059*pow(t,3.);
        gl_FragColor=vec4(c*diffuse,paint.y*(.985-.087*t));
      }`})
  const mesh=new T.InstancedMesh(g,material,limit*perTap)
  mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=7
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return mesh
}
export function petals(){
  const mesh=new T.Group(),kinds=blooms.map((_,i)=>bloom(i))
  mesh.add(...kinds)
  const dummy=new T.Object3D()
  let sprays=[],number=0
  function scatter(x,y,now){
    sprays.push({x,y,now,id:number++})
    if(sprays.length>limit)sprays.shift()
    // Let older petals dissolve softly when the water is tapped repeatedly.
    if(sprays.length>3)sprays[sprays.length-4].fade=now
  }
  function reset(){sprays=[];mesh.visible=false}
  function draw(place,seconds,ar,clean,period){
    mesh.visible=place===2
    if(!mesh.visible)return
    for(const m of kinds)m.count=0
    const compact=min(1,ar*1.28)
    function placePetal(index,x,y,seed,t,alpha,large){
      if(alpha<.001||abs(x)>ar*54||abs(y)>55)return
      const m=kinds[index],n=m.count++,k=seed*3.37
      const z=-13+random(seed+81)*58,d=1-z/125
      dummy.position.set(x*d,y*d,z)
      const spin=(random(seed+27)-.5)*1.36
      dummy.rotation.set(.62*sin(k+t*1.57)+.24,.88*cos(t*1.77+k*.41),k+t*spin+.67*sin(k+t*1.77),'ZXY')
      const length=d*(2.52+1.41*random(seed+18))*large*(.79+.21*compact)
      dummy.scale.set(length*(.9+.22*random(seed+5)),length,length)
      dummy.updateMatrix()
      m.setMatrixAt(n,dummy.matrix)
      m.geometry.attributes.petal.setXY(n,random(seed+41),alpha)
    }
    if(clean){
      for(let j=0;j<12;j++){
        const a=(seconds/period+random(j+16))%1
        const x=(random(j+1)-.5)*min(ar*79,100)+compact*(4.1*sin(8*a+j)+6.3*a)
        placePetal(j%kinds.length,x,34-87*a,j+9,a*period,smooth(0,.12,a)*(1-smooth(.82,1,a)),1)
      }
    }else{
      sprays=sprays.filter(s=>seconds-s.now<8.9&&(s.fade===undefined||seconds-s.fade<.8))
      for(const s of sprays){
        const opacity=s.fade===undefined?1:1-smooth(0,.8,seconds-s.fade)
        for(let i=0;i<perTap;i++){
          // Three matching petals, a paler companion and a contrasting shape.
          const kind=(s.id+[0,1,0,2,0][i])%kinds.length
          const seed=(s.id+1)*37+i,k=i*2.39996+s.id*1.853
          const age=seconds-s.now-.043*i
          if(age<0)continue
          const life=5.4+2.9*random(seed+10)
          const spread=(1-exp(-age*1.32))*(.63+.39*random(seed+19))
          const sway=sin(1.55*age+k)-sin(k)
          const x=(s.x-.5)*100*ar+compact*(spread*20*cos(k)+sway*2.63+age*1.26*sin(k*.46))
          const y=(s.y-.5)*100+spread*(7+12*sin(k))-(4.39+2.7*random(seed+34))*age+1.13*sway
          placePetal(kind,x,y,seed,age,opacity*smooth(0,.18,age)*(1-smooth(life-1.23,life,age)),1.14)
        }
      }
    }
    for(const m of kinds){
      m.visible=m.count>0
      if(!m.visible)continue
      m.instanceMatrix.needsUpdate=true;m.geometry.attributes.petal.needsUpdate=true
    }
  }
  return {mesh,scatter,draw,reset}
}
