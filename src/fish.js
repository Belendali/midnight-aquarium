import * as T from 'three'
const {sin,cos,PI,pow,sqrt}=Math
const tau=PI*2
const profiles=[
  [0,0], [.015,.067], [.055,.123], [.13,.176], [.24,.226], [.36,.25],
  [.46,.245],[.59,.207],[.73,.14],[.86,.083],[.954,.064],[1,.057]
]
function radius(s){
  let i=1
  while(profiles[i][0]<s && i<profiles.length-1)i++
  let [a,x]=profiles[i-1],[b,y]=profiles[i], t=(s-a)/(b-a)
  let [c,z]=profiles[Math.max(0,i-2)],[d,w]=profiles[Math.min(profiles.length-1,i+1)]
  return (2*t+1)*(1-t)**2*x + t*(1-t)**2*(b-a)*(y-z)/(b-c)
    + t*t*(3-2*t)*y + t*t*(t-1)*(b-a)*(w-x)/(d-a)
}
class Surface{
  xyz=[]; st=[]; part=[]; faces=[]
  add(n,m,k,point){
    const base=this.xyz.length/3
    for(let i=0;i<=n;i++){
      for(let j=0;j<=m;j++){
        const s=i/n,t=j/m
        this.xyz.push(...point(s,t))
        this.st.push(s,t); this.part.push(k)
        if(i<n&&j<m){
          let a=base+i*(m+1)+j,b=a+m+1
          this.faces.push(a,b,a+1,a+1,b,b+1)
        }
      }
    }
  }
  bake(){
    let g=new T.BufferGeometry()
    for(const [n,arr,k] of [['position',this.xyz,3],['uv',this.st,2],['part',this.part,1]])g.setAttribute(n,new T.Float32BufferAttribute(arr,k))
    g.setIndex(this.faces);g.computeVertexNormals()
    return g
  }
}
// Local axes run from tail to snout (+x), up (+y) and across the fish (+z).
function sculpt(kind){
  const height=[.96,1.07,.83,1.11,.96,.88,.77,.47,.55,1.42,.47,.68,.88,.98,1.21,1.02,.70][kind]
  const length=[1.08,.87,.8,1.05,1.18,1,.81,.53,.98,.69,.61,1.32,.58,.61,.55,.54,.82][kind]
  const solid=new Surface(), fins=new Surface()
  const angelfish=kind===9, reef=kind>=12, thin=height<.7
  const bodyWidth=angelfish?.54:reef?.81:1
  function section(s){
    let h=radius(s)*height, w=radius(s)*(.81-.25*s)*Math.sqrt(height)*bodyWidth
    if(angelfish||reef)h*=1-.14*Math.cos(s*tau)
    return [.47-.93*s,.022*s-.014*sin(s*tau),h,w]
  }
  solid.add(52,40,0,(s,v)=>{
    const [x,y,h,w]=section(s)
    let c=cos(v*tau),l=sin(v*tau)
    return [x,y+h*c*(c<0?1.03:1),w*l]
  })
  // A pair of convex eyes with separate corneal surfaces.
  for(let side of [-1,1]){
    let [x,y,h,w]=section(.144)
    let r=kind===3?.073:thin?.038:angelfish?.041:.051
    solid.add(14,20,1,(s,v)=>{
      let a=s*PI, dx=r*sin(a)*cos(v*tau),dy=r*sin(a)*sin(v*tau)
      return [x+dx+.008*cos(a),y+.044*height+dy,side*(w*.938+r*.72*cos(a)-.32*dx)]
    })
  }
  solid.add(20,8,2,(s,v)=>[.466+.012*sin(tau*v)+.007*cos(s*tau),-.008+(.022+.009*cos(tau*v))*cos(s*tau),(.045+.011*cos(tau*v))*sin(s*tau)])
  if(kind>=7){
    // Single fork, delta, rounded paddle or halfmoon tail.
    const fan=kind===8||kind===11
    fins.add(26,40,3,(s,t)=>{
      const v=t*2-1, wide=kind===11?.36:fan?.255:thin?.122:.178
      const fork=kind===7||kind===10||kind===13||kind===16
      const tip=fork?.285+.242*v*v:.505-.116*v*v
      const scallop=.019*sin(32*t+1.2)+.025*cos(7*t)
      return [-.41-length*s*(tip+scallop*(fan?1:.25)),.018+.052*height*v+wide*s*sin(v*1.44)-s*s*(fan?.058:.006),s*s*(fan?.076:.032)*sin(11*t)+.012*s*sin(61*t)]
    })
    // Soft-rayed continuous fins; extended filaments for the freshwater angelfish.
    for(const side of [-1,1]){
      fins.add(18,36,6,(s,t)=>{
        const [x,y,h]=section((reef?.176:.255)+t*(reef?.753:.674))
        const a=sin(PI*t)
        const flare=angelfish?.415*Math.exp(-Math.pow((t-.38)/.23,2))+.093:kind===11?(side<0?.235:.154):thin?.071:.086
        const trail=angelfish?.317:kind===11?.27:thin?.12:.074
        return [x-s*(trail*a+.045),y+side*(h*.822+s*(flare*pow(a,.58)+h*.205)),s*.026*sin(18*t)]
      })
      fins.add(13,16,4,(s,t)=>{
        const f=sin(PI*t)
        return [.2-s*(.119+.135*f),-.029*height-.045*t-s*(.028+.12*t+.04*f)*height,side*(.141*sqrt(height)*bodyWidth+s*(.034+.092*f))]
      })
      if(angelfish||kind===11){
        fins.add(19,5,5,(s,t)=>[.193-.04*t-s*s*.258,-.104*height-s*(angelfish?.544:.23),side*(.049+s*.061+.013*sin(s*8))])
      }
    }
    return [solid.bake(),fins.bake()]
  }
  // The two leaves of the double tail are broad pleated fans.
  for(let sign of [-1,1]){
    fins.add(25,40,3,(s,t)=>{
      let v=2*t-1, flare=pow(s,.85)
      let len=(.283+.30*pow(Math.abs(v),1.63)+.043*v-.054*pow(v,8))*(.98+.035*sin(10*v+sign))*length
      return [-.404-s*len+.03*s*sin(v*5),.018+(.065+flare*.27)*sin(v*1.34)-.078*s*s+.026*s*sin(5*v+sign),
        sign*(.012+flare*(.15-.076*v))+.034*flare*sin(t*PI*4.5+sign*2+s*2)]
    })
    // Pectoral, pelvic and anal fins.
    fins.add(14,17,4,(s,t)=>{
      const f=sin(t*PI)
      return [.194-s*(.132+.162*f+.028*t),-.049-.038*t-s*(.017+.172*t+.052*f),sign*(height**.5*.154+s*(.058+.092*f))]
    })
    fins.add(10,11,5,(s,t)=>[-.018-.061*t-s*(.122+.096*sin(t*PI)),-.152*height-s*(.128-.096*t+.074*sin(t*PI)),sign*(.051+.098*s)])
    fins.add(10,11,5,(s,t)=>[-.239-.068*t-s*(.158+.027*sin(t*PI)),-.058*height-s*(.095-.061*t+.076*sin(t*PI)),sign*(.021+.05*s)])
  }
  fins.add(15,26,6,(s,t)=>{
    let [x,y,h]=section(.29+.59*t)
    return [x-s*(.12+.075*t),y+h*.91+s*(.168*height*(1-t)**1.45+.048)*pow(1-t,.32)*(.62+.38*Math.min(1,t*14)),.018*sin(8*t)*s]
  })
  return [solid.bake(),fins.bake()]
}
const vertexShader=`
attribute float part;
uniform float phase, beat, seed;
varying vec2 st;
varying vec3 obj, norm, viewPos;
varying float k;
void main(){
  vec3 p=position;
  float a=max(0.,.29-p.x);
  float cycle=phase+5.0*p.x;
  float sway=.178*beat;
  p.z+=sway*a*a*sin(cycle);
  p.x+=.052*beat*a*a*(.6+.4*cos(cycle*2.));
  float bend=sway*a*(5.*a*cos(cycle)-2.*sin(cycle));
  if (part>2.5){
    if(part<3.5){
      p.y+=.042*uv.x*uv.x*sin(cycle+uv.y*3.);
      p.z+=.066*uv.x*uv.x*sin(cycle+uv.y*5.);
    } else if(part<5.5) {
      p.z+=sign(position.z)*.074*uv.x*cos(phase+part);
      p.x+=.065*uv.x*.75*sin(phase+part);
      p.y+=.041*uv.x*sin(phase+part);
    } else {p.z+=.032*uv.x*sin(phase+position.x*8.);}
  }
  if(part>1.5&&part<2.5) p.y+=.009*cos(phase*2.)*cos(uv.x*6.283);
  vec3 n=normal;
  n.x-=bend*n.z;
  norm=normalMatrix*n;
  st=uv;k=part;obj=position;
  vec4 mv=modelViewMatrix*vec4(p,1.);
  viewPos=-mv.xyz;
  gl_Position=projectionMatrix*mv;
}`
const fragmentShader=`
varying vec2 st;
varying vec3 obj, norm, viewPos;
varying float k;
uniform float phase, kind, seed, fog, time, light, opacity, warm;
uniform vec3 waterColor;
float hash(vec2 p) {
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
  vec3 n=normalize(norm);
  vec3 v=normalize(viewPos);
  if(dot(n,v)<0.)n=-n;
  float edge=pow(1.-max(0.,dot(n,v)),2.);
  vec3 l=normalize(vec3(-.25,.92,.48));
  vec3 h=normalize(v+l);
  vec3 r=reflect(-v,n);
  float diff=dot(n,l);
  float s=st.x,t=st.y;
  vec2 xy=obj.xy;float y=xy.y;
  vec3 white=vec3(.997,.972,.913),red=vec3(1.18,.154,.031);
  float color=1.,black=0.,pale=0.;
  float bl=noise(xy*5.+seed)+.23*noise(xy*17.-seed)+.14*noise(xy*48.+seed);
  vec3 body=vec3(1.);
  float A=1.;
  float glint=0.;
  if(k<.5){
    float belly=smoothstep(.02,.222,-y+.06*(bl-.7));
    float face=smoothstep(.03,.37,xy.x);
    if(kind>6.5){
      vec3 ink=vec3(.032,.034,.081), gold=vec3(1.22,.82,.042);
      float sideY=y-.031*xy.x;
      if(kind<7.5){
        body=mix(vec3(.24,.315,.433),white,smoothstep(-.01,.08,-y));
        body=mix(body,red,smoothstep(.32,.49,s)*(1.-smoothstep(-.03,.013,y)));
        body=mix(body,vec3(.016,1.14,1.38),1.-smoothstep(.017,.032,abs(y-.026+.012*sin(s*5.))));
      }else if(kind<8.5){
        body=mix(vec3(.063,.515,.628),vec3(.37,.999,.83),s);
        body=mix(body,white,smoothstep(.02,.1,-y));
        body=mix(body,gold,1.-smoothstep(.052,.07,length(xy-vec2(.002,.018))));
        body=mix(body,ink,smoothstep(.71,.81,noise(xy*22.+seed)));
        body=mix(body,red,smoothstep(.63,.84,s));
      }else if(kind<9.5){
        body=mix(vec3(.56,.65,.795),white,bl);
        body=mix(body,vec3(1.14,.81,.27),smoothstep(.08,.37,y+xy.x*.5));
        body=mix(body,ink,.92*smoothstep(.7,.87,cos(20.*s-2.72+1.7*y)));
      }else if(kind<10.5){
        float bands=cos(118.*(y-.022*s+.012*sin(4.*s)));
        body=mix(vec3(.072,.135,.306),vec3(1.18,.886,.41),smoothstep(-.35,.1,bands));
      }else if(kind<11.5){
        body=mix(vec3(.043,.125,.574),vec3(.015,.923,1.23),bl-.1);
        body=mix(body,vec3(.017,.036,.144),face*.79);
        body=mix(body,red,.8*smoothstep(.0,.11,-y)*s);
      }else if(kind<12.5){
        float stripe=min(min(abs(s-.25-.075*y),abs(s-.566+.046*cos(15.*y))),abs(s-.897));
        body=mix(vec3(1.22,.36,.025),vec3(1.25,.73,.12),belly);
        body=mix(ink,body,smoothstep(.08,.098,stripe));
        body=mix(white,body,smoothstep(.055,.066,stripe));
      }else if(kind<13.5){
        body=mix(vec3(.021,.22,.893),vec3(.09,.705,1.14),belly+.12*bl);
        float band=abs(y-.102+.131*pow(s*1.35,2.));
        body=mix(body,ink,1.-smoothstep(.04,.09,band));
        body=mix(body,ink,smoothstep(.48,.61,s)*(1.-smoothstep(.05,.087,abs(y+.04))));
        body=mix(body,gold,smoothstep(.882,.92,s));
      }else if(kind<14.5){
        body=mix(white,gold,smoothstep(.25,.72,s));
        body*=.91+.09*sin(93.*s+49.*abs(y));
        body=mix(body,ink,1.-smoothstep(.049,.078,abs(s-.147-.27*y)));
        body=mix(body,ink,1.-smoothstep(.079,.094,length(xy-vec2(-.171,.127))));
      }else if(kind<15.5){
        body=mix(vec3(1.32,.125,.033),vec3(1.25,.62,.049),.89-.86*abs(y)*3.);
        body=mix(body,ink,smoothstep(.77,.95,cos(34.*s+2.*y))*smoothstep(.19,.33,s)*(1.-smoothstep(.71,.87,s)));
      }else{
        body=mix(vec3(.769,.067,.715),vec3(1.37,.284,.457),smoothstep(-.15,.159,y));
        body=mix(body,vec3(1.32,.639,.16),face*.87);
        body=mix(body,vec3(.934,.45,.95),belly);
      }
    }else if(kind<.5){
      body=mix(vec3(1.18,.195,.044),vec3(1.18,.61,.07),clamp(.35-2.45*y-.24*face+.49*(bl-.6),0.,1.));
      body=mix(body,white,.78*belly);
    }else if(kind<1.5){
      color=smoothstep(.0,.04,.193-length((xy-vec2(.27,.217))*vec2(.82,1.09))+.052*(bl-.69));
      body=mix(white,vec3(1.18,.106,.058),color);
    }else if(kind<2.5||abs(kind-5.)<.4){
      color=smoothstep(.6,.665,bl+y*.91+face*.08);
      body=mix(white,mix(red,vec3(1.12,.42,.032),belly),color);
      if(kind>4.5)black=smoothstep(.648,.749,noise(xy*10.+seed)+.15*noise(xy*32.)+.16*y);
    }else if(kind<3.5){
      body=mix(vec3(.08,.09,.139),vec3(.66,.35,.117),belly*(.56+.56*bl));
    }else if(kind<4.5){
      body=mix(vec3(.96,.97,1.),white,.44+.55*bl);
      body=mix(body,vec3(1.13,.51,.26),.68*face*(1.-belly));
    }else{
      body=mix(vec3(1.2,.455,.018),vec3(1.14,.87,.26),clamp(bl-.22-y*1.55,0.,1.));
      body=mix(body,white,.9*belly);
    }
    body=mix(body,vec3(.086,.078,.098),black);
    // Staggered fan-shaped individual scales with a pigmented base and metallic lip.
    vec2 sc=vec2(21.*s+2.*y*y,abs(t-.5)*32.);
    sc.x+=.5*mod(floor(sc.y),2.);
    vec2 g=fract(sc)-.5;
    float f=hash(floor(sc)+seed);
    float lip=fract(g.x+.64*g.y*g.y+.62);
    float region=smoothstep(.219,.32,s)*(1.-smoothstep(.85,1.,s));
    float spec=pow(max(0.,dot(n,h)),19.);
    float str=smoothstep(.015,.16,lip)*(1.-smoothstep(.58,1.,lip));
    body*=1.+region*(.085*str-.12*(1.-str)+(f-.5)*.10);
    glint=region*(.027+.15*spec)*smoothstep(.0,.4,lip)*(1.-smoothstep(.5,.87,lip))*(.12+f*1.18);
    glint+=region*pow(f,6.)*(.108+.49*spec)*str;
    float gill=s-.258+.08*((y-.015)*5.)*((y-.015)*5.);
    body*=1.-.26*exp(-abs(gill)*132.)*(1.-smoothstep(.07,.18,abs(y)));
    glint+=.18*exp(-abs(gill-.014)*114.);
    float cheek=length((xy-vec2(.288,-.052))*vec2(1.,1.25));
    body=mix(body,vec3(1.,.45,.29),.25*(1.-smoothstep(.015,.1,cheek)));
    body*=.968+.058*noise(xy*180.);
  }else if(k<1.5){
    float iris=sin(s*3.14159);
    if(s>.51)iris=1.;
    vec3 ring=mix(vec3(.96,.62,.15),white,.52+.43*sin(t*101.));
    body=mix(vec3(.021,.013,.018),ring,smoothstep(.57,.68,iris));
    body=mix(body,vec3(.26,.146,.082),smoothstep(.84,.98,iris));
    if(abs(kind-3.)<.1)body*=.65;
    glint+=.95*pow(max(0.,dot(n,h)),65.)+.56*smoothstep(.89,1.,r.y);
    glint+=.87*exp(-180.*pow(length(n.xy-vec2(-.3,.33)),2.));
  }else if(k<2.5){
    body=mix(vec3(.96,.42,.22),vec3(1.,.78,.47),sin(t*6.283)*.5+.5);
    if(abs(kind-3.)<.1)body*=.16;
  }else{
    float lobes=k<3.5?23.:k>5.5?18.:10.;
    float thread=t*lobes+.15*sin(8.*t+2.*s);
    float ray=.5+.5*cos(6.28318*thread);
    float vein=pow(ray,4.);
    float fringe=smoothstep(.58,1.,s);
    float margin=pow(abs(2.*t-1.),7.);
    vec3 fin=mix(vec3(1.26,.38,.026),vec3(1.3,.75,.25),s*.69+.25*ray);
    if(kind>5.5)fin+=vec3(0,.28,.09);
    if(abs(kind-1.)<.1||abs(kind-4.)<.1)fin=white;
    if(abs(kind-2.)<.1||abs(kind-5.)<.1)fin=mix(white,red,smoothstep(.49,.64,noise(vec2(3.*t,s)+seed)+.3*(.6-s)));
    if(kind>6.5){
      vec3 dark=vec3(.035,.06,.122);
      if(kind<7.5)fin=mix(vec3(.43,.797,.97),white,s);
      else if(kind<8.5){
        fin=mix(vec3(1.24,.27,.05),vec3(.019,.942,1.21),margin+.34*(1.-s));
        fin=mix(fin,dark,smoothstep(.57,.7,noise(vec2(t*17.,s*6.))));
      }else if(kind<9.5)fin=mix(vec3(.089,.116,.159),white,.29+.36*ray+.26*fringe);
      else if(kind<10.5)fin=mix(vec3(.35,.44,.72),vec3(1.14,.955,.56),vein+margin);
      else if(kind<11.5)fin=mix(vec3(.016,.247,.936),vec3(.03,.955,1.13),ray*.57+s*.3);
      else if(kind<12.5)fin=mix(vec3(1.22,.36,.025),dark,smoothstep(.63,.82,s));
      else if(kind<13.5)fin=k<3.5?vec3(1.22,.934,.028):mix(vec3(.06,.247,.94),dark,fringe);
      else if(kind<14.5)fin=mix(vec3(1.23,.85,.031),dark,smoothstep(.65,.89,s));
      else if(kind<15.5)fin=mix(red,vec3(.282,.273,1.),fringe);
      else fin=mix(vec3(.914,.21,.863),vec3(1.16,.497,.325),s);
    }
    body=mix(fin,white,.08+.24*fringe+.25*vein+.16*margin);
    if(abs(kind-3.)<.1)body=mix(vec3(.063,.068,.115),vec3(.43,.32,.22),vein*.52+fringe*.44);
    body*=.86+.2*ray+.1*noise(vec2(t*60.,s*5.));
    A=clamp(.86-.42*s+.18*vein+.11*margin-.21*fringe,.15,.99);
    if(k>3.5)A*=.89;
    if(kind>6.5)A=mix(A,.93,(kind>11.5||abs(kind-8.)<.3||abs(kind-11.)<.3)?.67:.21);
    glint=.1*vein+.11*margin;
  }
  float caustic=sin(obj.x*21.+obj.y*9.+sin(obj.y*25.-time)+.94*sin(time+seed)+seed);
  vec3 illum=vec3(.75,.713,.694)+vec3(.318,.389,.41)*diff;
  // Side reflections from the cool glass, and the warm key passing through the scales.
  float facing=max(.0,dot(n,v));
  illum*=.817+.183*sqrt(facing);
  illum+=vec3(.082,.011,.0)*max(0.,n.x);
  illum+=vec3(.124,.17,.20)*smoothstep(.76,1.,caustic)*max(0.,n.y);
  illum+=vec3(.038,.167,.238)*max(0.,-n.y);
  vec3 c=body*illum;
  float shine=pow(max(0.,dot(n,h)),39.)*.19+smoothstep(.94,.995,r.y)*.13;
  if(k>.5&&k<1.5)shine*=.2;
  c+=(glint+shine)*vec3(1.,.992,.89);
  c+=edge*vec3(.13,.25,.25)*(.66+n.y*.36);
  if(k<.5){
    c+=vec3(.0,.029,.069)*(.52-.5*diff);
    c+=vec3(.34,.14,.06)*pow(max(.0,-n.y),4.)*(1.-black)*.43;
    c+=vec3(.18,.46,.51)*pow(max(0.,n.y),9.)*.36;
  }
  c=min(c,vec3(.786))+.215*(1.-exp(-max(c-.786,vec3(0.))*4.9));
  c=mix(c,c*vec3(1.02,.82,.775)+vec3(.04,.027,.066),warm);
  c=mix(c,waterColor,fog)*light;
  gl_FragColor=vec4(c,A*opacity);
}`
const models=new Map()
export class Goldfish{
  constructor(kind,seed){
    this.kind=kind;this.seed=seed
    if(!models.has(kind))models.set(kind,sculpt(kind))
    this.group=new T.Group()
    this.uniforms={}
    for(let [key,value] of Object.entries({kind,seed,waterColor:new T.Vector3(.013,.379,.435),phase:0,beat:1,fog:0,time:0,light:1,opacity:1,warm:0}))this.uniforms[key]={value}
    models.get(kind).forEach((geometry,i)=>{
      const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:this.uniforms,side:T.DoubleSide,transparent:!!i,depthWrite:!i})
      material.forceSinglePass=true
      const piece=new T.Mesh(geometry,material)
      piece.frustumCulled=false
      this.group.add(piece)
    })
  }
  pose({x,y,z,size,dir=1,turn=0,tilt=0,time,beat=1,fog=0,light=1,warm=0,phase,roll,water}){
    const d=1-z/125
    this.group.position.set(x*d,y*d,z)
    this.group.scale.setScalar(size*d)
    this.group.rotation.set(roll??.055*sin(time*2.3+this.seed),dir>0?-turn:PI+turn,tilt,'ZXY')
    const u=this.uniforms
    if(water)u.waterColor.value.set(...water)
    u.time.value=time;u.phase.value=phase??time*4.1+this.seed;u.beat.value=beat;u.fog.value=fog;u.light.value=light;u.warm.value=warm
  }
}
