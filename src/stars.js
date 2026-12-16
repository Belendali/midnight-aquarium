import * as T from 'three'
const {sin,cos,PI,min,max,pow,abs,exp}=Math
const tau=2*PI
const smooth=(a,b,x)=>{const u=min(1,max(0,(x-a)/(b-a)));return u*u*(3-2*u)}
const random=x=>{const f=sin(x*91.174+17.371)*17489.14;return f-Math.floor(f)}
const perTap=5,limit=6,capacity=perTap*limit
const silver=[.71,.94,1],gold=[1,.814,.51],pearl=[.97,.948,.89]

// A low crown, inset facets and a thin bevel catch the overhead light.
// Each ray has a front and back face, so the stars can tumble underwater.
function cut(points){
  const geometry=new T.BufferGeometry(),positions=[],edges=[]
  const corner=(i,scale,height)=>{
    const angle=i*PI/points+PI*.5
    const r=scale*(i%2?(points===5?.433:.265):1)
    return [r*cos(angle),r*sin(angle)*(points===4?1.25:1),height]
  }
  function triangle(a,b,c,r,s,t){
    positions.push(...a,...b,...c);edges.push(r,s,t)
  }
  for(let i=0;i<2*points;i++){
    const p=corner(i,1,0),q=corner(i+1,1,0)
    for(const side of [1,-1]){
      const u=side>0?i:i+1,v=side>0?i+1:i
      const a=corner(u,.84,side*(u%2?.064:.118)),b=corner(v,.84,side*(v%2?.064:.118))
      const c=side>0?p:q,d=side>0?q:p
      triangle([0,0,side*.36],a,b,0,.74,.74)
      triangle(a,c,d,.74,1,1)
      triangle(a,d,b,.74,1,.74)
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('edge',new T.Float32BufferAttribute(edges,1))
  geometry.computeVertexNormals()
  return geometry
}

const crystal={
  vertexShader:`
    attribute vec4 light;
    attribute float edge;
    varying vec4 paint;
    varying vec3 n;
    varying float rim;
    void main(){
      paint=light;rim=edge;
      n=normalize(mat3(instanceMatrix)*normal);
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    varying vec4 paint;
    varying vec3 n;
    varying float rim;
    void main(){
      float beam=max(0.,dot(n,normalize(vec3(-.4,.68,.61))));
      float facet=pow(max(0.,dot(n,normalize(vec3(-.23,.42,.88)))),25.);
      float line=smoothstep(.72,.89,rim);
      vec3 c=paint.rgb*(.48+.59*beam+.44*line);
      c+=vec3(.84,.98,1.)*(facet*.78+.42*pow(1.-rim,3.));
      gl_FragColor=vec4(c,paint.a*(.73+.21*line+.06*beam));
    }`
}
const lightSpill={
  blending:T.AdditiveBlending,
  vertexShader:`
    attribute vec4 light;
    varying vec4 paint;
    varying vec2 st;
    void main(){
      paint=light;st=uv*2.-1.;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    varying vec4 paint;
    varying vec2 st;
    void main(){
      vec2 a=abs(st);
      float d=length(a);
      float aura=.20*exp(-5.6*d*d)+.5*exp(-36.*d*d);
      float ray=exp(-85.*a.x-3.6*a.y)+exp(-85.*a.y-4.7*a.x);
      gl_FragColor=vec4(paint.rgb,paint.a*(aura+.94*ray)*(1.-smoothstep(.52,1.,d)));
    }`
}
function batch(geometry,shader,order){
  geometry.setAttribute('light',new T.InstancedBufferAttribute(new Float32Array(capacity*4),4))
  const material=new T.ShaderMaterial({...shader,transparent:true,depthWrite:false})
  const mesh=new T.InstancedMesh(geometry,material,capacity)
  mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=order
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return mesh
}
export function stars(){
  const mesh=new T.Group(),pose=new T.Object3D()
  const cuts=[4,5,6].map(n=>batch(cut(n),crystal,7))
  const glow=batch(new T.PlaneGeometry(1,1),lightSpill,8)
  mesh.add(...cuts,glow)
  let showers=[],number=0
  function scatter(x,y,now){
    showers.push({x,y,now,id:number++})
    if(showers.length>limit)showers.shift()
    if(showers.length>3)showers[showers.length-4].fade=now
  }
  function reset(){showers=[];mesh.visible=false}
  function add(m,tint,alpha){
    const index=m.count++
    pose.updateMatrix()
    m.setMatrixAt(index,pose.matrix)
    m.geometry.attributes.light.setXYZW(index,...tint,alpha)
  }
  function draw(place,seconds,ar,clean,period){
    mesh.visible=place===2
    if(!mesh.visible)return
    for(const m of mesh.children)m.count=0
    const compact=min(1,ar*1.28)
    function star(i,x,y,seed,t,alpha,scale){
      if(alpha<.001||abs(x)>ar*54||abs(y)>54)return
      const kind=[1,0,2,1,0][i%perTap]
      const tint=[gold,silver,pearl,silver,pearl][i%perTap]
      const k=tau*random(seed+5),z=-12+random(seed+81)*51+4*sin(k+.76*t),d=1-z/125
      const spin=(random(seed+27)>.5?1:-1)*(.23+random(seed+24)*.33)
      const glint=pow(.5+.5*cos(k+t*(2.21+.95*random(seed))),9)
      const sparkle=.89+.11*cos(2.13*t+k)+.16*glint
      const radius=d*scale*(.89+.11*compact)*[1.84,1.19,1.37,1.48,.91][i%perTap]*(.9+.23*random(seed+17))
      pose.position.set(x*d,y*d,z)
      pose.rotation.set(.49*sin(k+t*1.23),.68*cos(k*.71+t*1.47),k+spin*t+.15*sin(1.4*t+k),'ZXY')
      pose.scale.setScalar(radius)
      add(cuts[kind],tint,alpha*sparkle)
      // The soft optical flare stays in the camera plane as the facets turn.
      pose.rotation.set(0,0,.26*sin(k+.67*t))
      pose.scale.setScalar(radius*(4.56+1.92*glint))
      add(glow,tint,alpha*(.56+.68*glint))
    }
    if(clean){
      // Stagger the fades, with the travel phase repeating every eight seconds.
      for(let j=0;j<10;j++){
        const a=(seconds/period+(j+.36*random(j+1))/10)%1
        const x=((j*.618034+.11)%1-.5)*min(ar*81,105)+compact*4.35*sin(7.3*a+j)
        star(j,x,33-78*a+2.5*sin(5*a+j),j+9,a*period,smooth(0,.13,a)*(1-smooth(.81,1,a)),.93)
      }
    }else{
      showers=showers.filter(s=>seconds-s.now<8.8&&(s.fade===undefined||seconds-s.fade<.82))
      for(const s of showers){
        const opacity=s.fade===undefined?1:1-smooth(0,.82,seconds-s.fade)
        for(let i=0;i<perTap;i++){
          const seed=(s.id+1)*37+i,k=i*2.39996+s.id*1.853+.45
          const age=seconds-s.now-.039*i
          if(age<0)continue
          const life=5.8+2.5*random(seed+10)
          const spread=(1-exp(-age*1.98))*(.64+.44*random(seed+19))
          const sway=sin(1.33*age+k)-sin(k)
          const x=(s.x-.5)*100*ar+compact*(spread*18*cos(k)+sway*2.63+age*1.21*sin(k*.46))
          const y=(s.y-.5)*100+spread*(7+13*sin(k))-(3.21+2.23*random(seed+34))*age+1.31*sway
          const fade=smooth(0,.22,age)*(1-smooth(life-1.7,life,age))
          star(i,x,y,seed,age,opacity*fade,.48+.61*smooth(0,.54,age))
        }
      }
    }
    for(const m of mesh.children){
      m.visible=m.count>0
      if(!m.visible)continue
      m.instanceMatrix.needsUpdate=true;m.geometry.attributes.light.needsUpdate=true
    }
  }
  return {mesh,scatter,draw,reset}
}
