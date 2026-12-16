import * as T from 'three'
export function loadImage(url){
  return new T.TextureLoader().loadAsync(url)
}
const vert=`varying vec2 v;
void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`
export function screen(uniforms,frag){
  const surface=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:frag,depthWrite:false,depthTest:false}))
  surface.frustumCulled=false
  surface.renderOrder=-100
  return surface
}
export function water(textures){
  const u={sceneMap:{value:textures.tank},clock:{value:0},fit:{value:new T.Vector2(1,1)},offset:{value:new T.Vector2(0,0)},point:{value:new T.Vector2(0,0)},tap:{value:99},portrait:{value:0},aspect:{value:1}}
  Object.assign(u,{room:{value:textures.shop},windows:{value:[0,1,2].map(()=>new T.Vector4())},roomFrame:{value:new T.Vector4()},detail:{value:new T.Vector4()},blend:{value:0},hover:{value:new T.Vector3()},crest:{value:.77}})
  const surface=screen(u,`
varying vec2 v;
uniform sampler2D sceneMap,room;
uniform vec4 roomFrame,detail,windows[3];
uniform vec3 hover;
uniform float blend,crest;
uniform float clock, tap,portrait,aspect;
uniform vec2 offset,fit,point;
float pane(vec2 p, vec2 a,vec2 b){
  vec2 x=smoothstep(a-vec2(.004),a+vec2(.004),p)*(1.-smoothstep(b-vec2(.004),b+vec2(.004),p));return x.x*x.y;
}
void main(){
  vec2 uv=(v-.5)*detail.zw+.5+detail.xy;
  float t=clock;
  vec2 p=uv;

  float fill=pane(uv,vec2(mix(.093,.062,portrait),.176),vec2(mix(.907,.928,portrait),crest+.008));
  float waterline=1.-smoothstep(.0,.074,abs(uv.y-crest+.018));
  vec2 s=uv*vec2(58.,37.);
  float a=sin(s.x+2.*sin(s.y+t)+t*1.3)+sin(s.x*1.34+s.y-t*.83);
  float b=cos(s.x*.7-s.y+t*.76)+sin(s.x*.54+s.y-t*1.12);
  float wave=.00058+.00215*waterline+.001*smoothstep(.65,.82,1.-uv.y);
  vec2 ds=(v-point)*vec2(aspect,1.);
  float radius=length(ds);
  float rip=sin(radius*137.-tap*13.)*exp(-455.*pow(abs(radius-tap*.167),2.))*max(0.,1.-tap*.68);
  // Flatten the disturbance into the water surface when the rim crosses it.
  float crossLine=1.-smoothstep(.012,.056,abs(((point.y-.5)*detail.w+.5+detail.y)-crest));
  float ringR=length(ds*vec2(1.,6.4));
  float waveFront=crossLine*(1.-smoothstep(.15,.96,tap))*exp(-126.*pow(abs(ringR-.026-tap*.255),2.));
  float rings=waveFront*sin(129.*ringR-tap*30.);
  p.y+=rings*.008;
  p+=fill*(vec2(a,b)*wave+ds/(.01+radius)*rip*.008);
  vec3 col=texture2D(sceneMap,p).rgb;
    float streak=sin(uv.x*61.+uv.y*18.+sin(uv.x*10.+t*.62)*1.5);
    float beam=smoothstep(.4,1.,streak)*smoothstep(.22,.71,uv.y);
    col=col*(1.+.018*sin(t*.85)+.003*sin(t*21.));
    col+=fill*(vec3(.33,.91,1.)*(.036*beam+.034*rip)+vec3(.0,.012,.018)*a*waterline);
    col+=vec3(.56,.92,1.)*(.28*pow(max(0.,rings),3.)+.045*waveFront);
    col*=mix(1.,.93,fill*(1.-waterline));

  if(blend<1.){
    vec2 q=(v-.5)*roomFrame.zw+.5+roomFrame.xy;
    vec2 warp=vec2(0.);
    float lamp=0.,glint=0.;
    for(int i=0;i<3;i++){
      vec4 bounds=windows[i];
      vec2 a=(q-bounds.xy)/bounds.zw;
      float inside=pane(a,vec2(-.492),vec2(.495));
      float surface=1.-smoothstep(.0,.16,abs(a.y-.458));
      float ripple=sin(19.*a.x+t*1.4+sin(13.*a.y-t))+cos(a.x*48.+t+5.*a.y);
      warp+=vec2(.00052*cos(17.*a.y+t),.00105*ripple)*inside*(.35+surface);
      lamp+=inside*(.027*sin(t*.82+float(i))+.12*hover[i]);
      glint+=inside*(.025*surface*ripple+.019*sin(31.*a.x-8.*a.y+sin(t)+float(i))*max(0.,a.y+.35));
    }
    vec3 street=texture2D(room,q+warp).rgb*(1.+lamp)+glint*vec3(.37,.93,1.);
    float edge=smoothstep(.0,.021,min(min(q.x,1.-q.x),min(q.y,1.-q.y)));
    vec2 border=min(uv,1.-uv);
    float imageEdge=smoothstep(.0,.047,min(border.x,border.y));
    float d=mix(blend*imageEdge,blend,smoothstep(.84,1.,blend));
    col=mix(street,col,d+(1.-d)*(1.-edge)*smoothstep(.15,.44,blend));
  }
  gl_FragColor=vec4(col,1.);
}`)
  return {surface,u}
}
export function composite(texture){
  const u={src:{value:texture},blur:{value:0},aspect:{value:1}}
  const surface=screen(u,`
varying vec2 v;
uniform sampler2D src;
uniform float blur,aspect;
void main(){
  vec3 c=texture2D(src,v).rgb;
  if(blur>.001){
    vec2 dir=vec2(0.,1.);
    vec3 total=vec3(0.);
    for(int i=0;i<25;i++){
      dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
      total+=texture2D(src,v+dir*sqrt(float(i))*.0034*blur/vec2(aspect,1.)).rgb;
    }
    c=mix(c,(total/25.)*vec3(.39,.52,.59)+vec3(.006,.019,.034),blur);
  }
  gl_FragColor=vec4(c,1.);
}`)
  return {surface,u}
}
export function finish(texture){
  const u={src:{value:texture},aspect:{value:1},clock:{value:0}}
  let surface=screen(u,`
varying vec2 v;
uniform sampler2D src;
uniform float clock,aspect;
float random(vec2 st){return fract(52.982*fract(dot(st,vec2(.06711,.005837))));}
void main(){
  vec2 q=v-.5;
  vec2 unit=vec2(.001/aspect,.001);
  vec2 chrom=unit*q*dot(q,q)*3.4;
  vec2 pixel=.50/vec2(textureSize(src,0));
  vec3 c=texture2D(src,v).rgb;
  c.r=texture2D(src,v+chrom).r;
  c.b=texture2D(src,v-chrom).b;
  vec3 soft=texture2D(src,v+pixel).rgb+texture2D(src,v-pixel).rgb;
  soft+=texture2D(src,v+vec2(pixel.x,-pixel.y)).rgb+texture2D(src,v+vec2(-pixel.x,pixel.y)).rgb;
  c=mix(c,.25*soft,.44);
  vec3 glow=vec3(0.);
  vec2 p=vec2(.0,1.);
  for(int i=0;i<10;i++){
    p=mat2(-.73737,.67549,-.67549,-.73737)*p;
    vec3 b=texture2D(src,v+p*unit*(1.8+float(i)*1.37)).rgb;
    glow+=max(b-vec3(.57),vec3(0.));
  }
  c+=glow*vec3(.053,.048,.055);
  float vign=1.-smoothstep(.06,.55,dot(q,q))*.45;
  c*=vign;
  c+=vec3(.005,.005,.012);
  c+=.035*(random(gl_FragCoord.xy+floor(clock*15.)*vec2(7.,39.))-.5);
  gl_FragColor=vec4(c,1.);
}`)
  return {surface,u}
}
export function stream(){
  let points=[],speeds=[]
  for(let i=0;i<440;i++){
    const dust=i>169
    const x=dust?(Math.random()-.5)*.783:(i%2===0?-1:1)*(.343+Math.random()*.015)
    points.push(x,Math.random(),dust?0:1)
    speeds.push(Math.random(),Math.random(),Math.random())
  }
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('seed',new T.Float32BufferAttribute(speeds,3))
  const u={clock:{value:0},fit:{value:new T.Vector2()},offset:{value:new T.Vector2()},resolution:{value:1},portrait:{value:0}}
  let m=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,
    vertexShader:`
    uniform vec2 fit,offset;
    uniform float clock,resolution,portrait;
    attribute vec3 seed;
    varying float bubble,intensity;
    void main(){
      float t=clock; bubble=position.z;
      float y=fract(position.y+t*(.005+.018*seed.x+bubble*(.13+.134*seed.z)));
      float x=position.x;
      x+=sin(2.*y+t*.32+seed.y*72.)*.012*(1.+y);
      x+=sin(y*18.+seed.z*100.+t*2.)*bubble*.0033;
      vec2 uv=(vec2(x, mix(.242,.757-.026*portrait,y)-.5)-offset)/fit;
      gl_Position=vec4(uv*2.,.92,1.);
      gl_PointSize=max(1.,resolution*(.001+.002*seed.z+bubble*(.0008+.004*pow(seed.y,3.))));
      intensity=(.16+.41*bubble)*smoothstep(.0,.18,y)*(1.-smoothstep(.93,1.,y))*(.42+seed.x);
    }`,fragmentShader:`
    varying float bubble,intensity;
    void main(){
      vec2 a=gl_PointCoord-.5;
      float r=length(a);
      float col=1.-smoothstep(.0,.5,r);
      if(bubble>.5)col=.56*exp(-abs(r-.346)*16.)+1.4*exp(-length(a+vec2(.08,.2))*8.);
      gl_FragColor=vec4(.62,.91,1.,col*intensity);
    }`})
  const mesh=new T.Points(g,m)
  mesh.frustumCulled=false
  mesh.renderOrder=-12
  return {mesh,u}
}
