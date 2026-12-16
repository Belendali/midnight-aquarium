import * as T from 'three'
const {sin,cos,PI}=Math
const tau=2*PI
const vertexShader=`
uniform float waterY,clock,immerse;
varying float wet;
varying vec2 st;
varying vec3 n,p,w;
void main(){
 st=uv; n=normalMatrix*normal;p=position;
 vec4 vp=modelViewMatrix*vec4(position,1.);
 w=-vp.xyz;
 gl_Position=projectionMatrix*vp;
 vec2 screen=gl_Position.xy/gl_Position.w;
 float dy=waterY-screen.y+.004*sin(screen.x*57.+clock*3.);
 wet=immerse*smoothstep(-.009,.009,dy);
 gl_Position.x+=wet*gl_Position.w*(.0028+.0017*sin(screen.y*48.+clock*2.));
}`
function enamel(id,glow,water){
  return new T.ShaderMaterial({vertexShader,uniforms:{id:{value:id},glow,...water},fragmentShader:`
    varying vec2 st;
    varying vec3 n,p,w;
    uniform float id,glow;
    uniform vec3 tint;varying float wet;
    void main(){
      vec3 normal=normalize(n);
      vec3 r=reflect(-normalize(w),normal);
      float edge=pow(1.-max(0.,dot(normal,normalize(w))),2.);
      float y=normal.y*.5+.5;
      vec3 c;
      float shine=smoothstep(.84,.98,r.y)+.58*smoothstep(.8,.987,r.x)+.32*smoothstep(.93,.99,-r.y);
      if(id<.5){
        float wrap=pow(.5+.5*cos(6.283*105.*st.x+6.283*st.y),10.);
        c=mix(vec3(.51,.026,.011),vec3(1.31,.296,.128),y);
        c+=vec3(.15,.051,.05)*cos(st.y*18.);
        c*=1.-wrap*.32;
        c+=.51*shine+vec3(.19,.079,.03)*edge;
        c+=glow*vec3(.18,.33,.17);
      }else if(id<1.5){
        c=mix(vec3(.06,.078,.113),vec3(.41,.66,.67),.52+.42*sin(r.x*9.+r.y*4.));
        c+=vec3(.54,.69,.79)*smoothstep(.22,.64,r.y);
        c+=vec3(1.,.88,.77)*smoothstep(.78,.87,-r.y);
        c+=.8*shine+.2*edge;
      }else if(id<2.5){
        c=mix(vec3(.27,.021,.006),vec3(1.08,.217,.082),.34+y*.62);
        c+=.37*shine+.21*edge;
        c*=.85+.15*smoothstep(.08,.17,fract(st.y*47.));
      }else{
        c=vec3(.89,.68,.42)*(.67+.58*y)+shine*.69;
      }
      c=mix(c,c*vec3(.70,.87,.89)+.36*tint,wet);
      c+=.85*wet*(1.-wet)*vec3(.45,.91,1.);
      gl_FragColor=vec4(c,1.);
    }`})
}
function gauze(water){
  const g=new T.BufferGeometry(),p=[],uv=[],idx=[]
  const M=96,N=32
  for(let j=0;j<=N;j++){
    const v=j/N
    let r=.99*Math.cos(v*1.568)
    for(let i=0;i<=M;i++){
      const u=i/M,a=u*tau
      let f=r*(1+v*(.087*sin(8*a+v*7)+.078*cos(5*a+v*3.2)))
      p.push(f*cos(a)-.068*v,f*sin(a)-.17*v,-1.03*sin(v*1.534)-v*.052*r*cos(7*a+v*4))
      uv.push(u,v)
      if(j<N&&i<M){
        let k=j*(M+1)+i
        idx.push(k,k+1,k+M+2,k,k+M+2,k+M+1)
      }
    }
  }
  g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals()
  return new T.Mesh(g,new T.ShaderMaterial({vertexShader,uniforms:water,transparent:true,depthWrite:false,side:T.DoubleSide,
    fragmentShader:`
    varying vec2 st;
    varying vec3 n,p,w;
    varying float wet;
    float weave(float s){
      float px=clamp(fwidth(s)*.47,.006,.38);
      return 1.-smoothstep(.083-px,.083+px,abs(fract(s+.5)-.5));
    }
    void main(){
      float a=weave(st.x*43.+st.y*12.);
      float b=weave(st.x*43.-st.y*12.);
      float edge=1.-abs(dot(normalize(n),normalize(w)));
      vec3 c=mix(vec3(.53,.79,.79),vec3(1.,1.,.92),abs(normalize(n).y)*.81+.07);
      float strength=.06+.39*max(a,b)+.15*edge+.23*smoothstep(.92,.995,st.y);
      gl_FragColor=vec4(c*mix(vec3(1.),vec3(.73,.94,1.),wet),strength*(1.-.26*wet));
    }`}))
}
export function makeNet(){
  const obj=new T.Group(),glow={value:0}
  const water={waterY:{value:.54},clock:{value:0},immerse:{value:1},tint:{value:new T.Vector3()}}
  const [rim,steel,grip,brass]=[0,1,2,3].map(c=>enamel(c,glow,water))
  const mesh=gauze(water),hoop=new T.Group()
  obj.add(hoop)
  mesh.material.forceSinglePass=true
  mesh.renderOrder=2
  hoop.add(mesh)
  function ring(r,d,z,mat){
    let m=new T.Mesh(new T.TorusGeometry(r,d,16,144),mat)
    m.position.z=z
    hoop.add(m)
  }
  ring(1,.0315,0,rim)
  ring(.975,.008,.013,brass)
  ring(.963,.009,-.007,rim)
  let shaft=new T.Group()
  obj.add(shaft)
  function bar(from,to,r1,r2,mat){
    let m=new T.Mesh(new T.CylinderGeometry(r2,r1,to-from,32),mat)
    m.position.y=(from+to)/2
    shaft.add(m)
  }
  // The pole is hinged at the collar. Its end stays above the tank even
  // when the hoop turns face-up to hold the fish.
  bar(-.033,.16,.047,.069,steel)
  bar(.14,.42,.07,.076,grip)
  bar(.21,.23,.078,.078,brass)
  bar(.39,.46,.081,.079,steel)
  bar(.45,4.26,.042,.053,steel)
  bar(4.21,4.39,.072,.081,steel)
  bar(4.32,4.36,.085,.089,brass)
  bar(4.39,4.52,.093,.106,grip)
  bar(4.5,15,.112,.115,grip)
  obj.traverse(child=>child.frustumCulled=false)
  const up=new T.Vector3(0,1,0),direction=new T.Vector3(),bowl=new T.Vector3()
  function pose({x,y,z,r,pitch,yaw,roll,lean,wet,light},time,surface,tint){
    const d=1-z/125
    obj.position.set(x*d,y*d,z)
    obj.scale.setScalar(r*d)
    hoop.rotation.set(pitch,yaw,roll,'ZXY')
    shaft.position.set(.435,.9,0).applyQuaternion(hoop.quaternion)
    direction.set(lean,1,.19).normalize()
    shaft.quaternion.setFromUnitVectors(up,direction)
    water.clock.value=time;water.immerse.value=wet
    water.waterY.value=surface*.02;water.tint.value.set(...tint)
    glow.value=light
    // Project the actual pocket of the mesh. The fish follows this anchor
    // through the lift and pivot rather than an independent screen trajectory.
    bowl.set(0,-.065,-.39).applyQuaternion(hoop.quaternion).multiplyScalar(r*d).add(obj.position)
    const k=1-bowl.z/125
    return {x:bowl.x/k,y:bowl.y/k,z:bowl.z}
  }
  return {obj,pose}
}

export function spray(){
  const g=new T.BufferGeometry(),seeds=[]
  for(let i=0;i<84;i++)seeds.push((i*17%83)/83,(i*73%89)/89,(i*29%59)/59)
  g.setAttribute('position',new T.Float32BufferAttribute(seeds,3))
  const u={event:{value:new T.Vector4()},age:{value:8},ar:{value:1},height:{value:1}}
  const mat=new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:u,
    vertexShader:`
      uniform vec4 event;
      uniform float age,ar,height;
      varying float alpha;
      void main(){
        float a=position.x,b=position.y,c=position.z;
        float t=age-.138*c;
        float radius=event.z;
        float dx=(2.*a-1.)*radius;
        float life=.32+b*.41;
        float x=event.x+dx*(.58+t*1.47)+.31*sin(c*21.+t*10.);
        float y=event.y+(9.+22.*b)*t-58.*t*t;
        if(a<.31 && event.w<.5){
          x=event.x+radius*sin(c*19.)*(.31+t*.84);
          y=event.y-(2.+15.*b)*sin(t*4.1);
          life=.75;
        }
        alpha=smoothstep(0.,.036,t)*(1.-smoothstep(.36,1.,t/life))*(.48+.5*c);
        gl_Position=vec4(.02*x/ar,.02*y,0.,1.);
        gl_PointSize=max(1.6,height*(.0014+.004*c*c));
      }`,
    fragmentShader:`
      varying float alpha;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float edge=1.-smoothstep(.015,.116,abs(length(q)-.345));
        float spec=1.-smoothstep(.035,.202,length(q+vec2(.13,.17)));
        gl_FragColor=vec4(.81,.96,1.,alpha*(edge*.61+spec));
      }`})
  const mesh=new T.Points(g,mat)
  mesh.renderOrder=8;mesh.frustumCulled=false;mesh.visible=false
  let start=-10
  function burst(t,x,y,r,up){
    start=t;u.event.value.set(x,y,r,up?1:0)
  }
  function tick(t,aspect,height){
    mesh.visible=t-start<.93
    u.age.value=t-start;u.ar.value=aspect;u.height.value=height
  }
  return {mesh,burst,tick}
}
