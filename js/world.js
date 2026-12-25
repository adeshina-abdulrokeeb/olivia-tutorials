// The living background: one particle swarm that reshapes itself, plus lit 3D set pieces for the home flight.
import * as T from '../vendor/three.js';
const still=matchMedia('(prefers-reduced-motion:reduce)').matches,phone=innerWidth<800;
const force=new URLSearchParams(location.search).get('q');
const low=force?force==='low':phone||(navigator.hardwareConcurrency||4)<=4;
const COL={mth:'#3f74ff',chm:'#ff3d86',phy:'#ff9a1f',aur:'#4ff0be'},TAU=Math.PI*2;
let inited=false,R,scene,cam,comp,bloom,pts,route='home',scroll=0,mouse=[0,0],mx=0,my=0,groups={},N=low?6500:15000,running=true,ok=true;running=false;
try{R=new T.WebGLRenderer({canvas:document.getElementById('sky'),antialias:!low,powerPreference:'high-performance'})}catch(e){ok=false}
const rnd=(a=1)=>(Math.random()-.5)*2*a,mixc=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t);

// ---- shapes: every function returns [x,y,z, colour] for particle i
const F={
 galaxy(i){const c=i%3,k=Math.random(),r=1.7+k*5.6,a=c*TAU/3+r*.62+rnd(.34)*(1+.4*r/3),o=['mth','chm','phy'][c];return[Math.cos(a)*r,rnd(.16)*(3.4-r*.32)*.7,Math.sin(a)*r,mixc(COL[o],'#ffffff',Math.random()**4)]},
 knot(i){const t=i/N*TAU*1,p=2,q=5,r=2+.8*Math.cos(q*t),a=p*t,b=Math.random()*TAU,w=.27*Math.sqrt(Math.random())+.05;const n=[Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b)];return[r*Math.cos(a)+n[0]*w,r*Math.sin(a)+n[2]*w,.95*Math.sin(q*t)+n[1]*w,mixc('#2d5bff','#9fe3ff',.5+.5*Math.sin(t*3))]},
 dna(i){const s=i%10,y=rnd(4.1),a=y*1.45;if(s<7){const k=i%2?Math.PI:0;return[1.35*Math.cos(a+k)+rnd(.09),y,1.35*Math.sin(a+k)+rnd(.09),mixc(i%2?'#ff2f7c':'#ffd0e2','#ffffff',Math.random()*.35)]}const yy=Math.round(y*3.2)/3.2,b=yy*1.45,u=rnd(1.3);return[u*Math.cos(b),yy+rnd(.03),u*Math.sin(b),new T.Color(u>0?'#ff7aac':'#7aa2ff')]},
 orbits(i){const s=i%8;if(s<2){const u=Math.random()*TAU,v=Math.acos(rnd(1)),r=.78;return[r*Math.sin(v)*Math.cos(u),r*Math.cos(v),r*Math.sin(v)*Math.sin(u),mixc('#ffcf6b','#ff7a00',Math.random())]}const k=s-2,r=1.45+k*.42,a=Math.random()*TAU,e=1-.045*k,t=k*.24-.5,x=r*Math.cos(a)+rnd(.025),z=r*e*Math.sin(a)+rnd(.025);return[x,z*Math.sin(t)+rnd(.02),z*Math.cos(t),mixc('#ffb54d','#ffffff',k/9)]},
 tree(i){return TREE[i%TREE.length]},
 dust(){const r=5+Math.random()*13,a=Math.random()*TAU,b=rnd(1);return[r*Math.cos(a),b*8,r*Math.sin(a)-6,mixc(['#7aa2ff','#ff7aac','#ffb54d','#5ef0c4'][Math.random()*4|0],'#ffffff',.35)]}};
const TREE=[];(function grow(p,d,l,w,n){const e=p.clone().addScaledVector(d,l),k=n>4?150:n>2?60:26;for(let i=0;i<k;i++){const t=Math.random(),q=p.clone().lerp(e,t);TREE.push([q.x+rnd(w),q.y+rnd(w*.4),q.z+rnd(w),mixc('#b8864b','#ffe0a8',Math.random())])}
  if(!n){for(let i=0;i<34;i++)TREE.push([e.x+rnd(.34),e.y+rnd(.26),e.z+rnd(.34),mixc('#2fd39a','#d8ff7a',Math.random())]);return}
  const m=n>4?3:2+(Math.random()>.45);for(let i=0;i<m;i++){const v=d.clone().multiplyScalar(.95).add(new T.Vector3(rnd(.82),rnd(.32)+.1,rnd(.82))).normalize();grow(e,v,l*(.7+Math.random()*.16),w*.62,n-1)}})(new T.Vector3(0,-3,0),new T.Vector3(.06,1,0),1.5,.17,6);
for(let i=TREE.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[TREE[i],TREE[j]]=[TREE[j],TREE[i]]}
const cache={};const shape=n=>cache[n]??=(()=>{const p=new Float32Array(N*3),c=new Float32Array(N*3);for(let i=0;i<N;i++){const[x,y,z,k]=F[n](i);p.set([x,y,z],i*3);c.set([k.r,k.g,k.b],i*3)}return{p,c}})();

// ---- shaders
const NOISE=`vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return -1.+2.*fract(sin(p)*43758.5453);}
float ns(vec3 p){vec3 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);return mix(mix(mix(dot(h3(i),f),dot(h3(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x),mix(dot(h3(i+vec3(0,1,0)),f-vec3(0,1,0)),dot(h3(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),mix(mix(dot(h3(i+vec3(0,0,1)),f-vec3(0,0,1)),dot(h3(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x),mix(dot(h3(i+vec3(0,1,1)),f-vec3(0,1,1)),dot(h3(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z);}`;
function particles(){const g=new T.BufferGeometry,a=shape('galaxy');g.setAttribute('position',new T.BufferAttribute(a.p,3));for(const k of['b','ca','cb'])g.setAttribute(k,new T.BufferAttribute(new Float32Array(N*3),3));const s=new Float32Array(N);for(let i=0;i<N;i++)s[i]=Math.random();g.setAttribute('s',new T.BufferAttribute(s,1));g.boundingSphere=new T.Sphere(new T.Vector3,99);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{m:{value:0},t:{value:0},z:{value:1},o:{value:1}},vertexShader:`attribute vec3 b,ca,cb;attribute float s;uniform float m,t,z;varying vec3 c;varying float f;
  void main(){float k=smoothstep(0.,1.,clamp((m*1.45-s*.45),0.,1.));float w=sin(k*3.14159);vec3 p=mix(position,b,k);float a=w*(s-.5)*5.;p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;p+=w*vec3(sin(s*91.),cos(s*57.),sin(s*33.))*1.7;p+=.035*vec3(sin(t*.9+s*60.),cos(t*.7+s*80.),sin(t*.8+s*40.));c=mix(ca,cb,k);f=.55+.45*sin(t*1.6+s*70.);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=z*(9.+22.*pow(s,9.))/max(.6,-v.z);}`,
  fragmentShader:`varying vec3 c;varying float f;uniform float o;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,0.,d);gl_FragColor=vec4(c*(.75+a*.9),a*a*f*o);}`});
  return new T.Points(g,m)}
let from='',to='';function setMorph(a,b,m){const g=pts.geometry;if(a!==from||b!==to){const A=shape(a),B=shape(b);for(const[k,v]of[['position',A.p],['b',B.p],['ca',A.c],['cb',B.c]]){g.attributes[k].array.set===undefined;g.attributes[k]=new T.BufferAttribute(v,3)}from=a;to=b}pts.material.uniforms.m.value=m}

// ---- set pieces
const phys=(c,o={})=>new T.MeshPhysicalMaterial({color:c,roughness:.16,metalness:.1,clearcoat:1,clearcoatRoughness:.12,envMapIntensity:1.15,...o});
function build(){
  const orb=groups.orb=new T.Group;const om=new T.ShaderMaterial({uniforms:{t:{value:0}},vertexShader:NOISE+`uniform float t;varying vec3 n,v,q;void main(){vec3 p=position;float d=ns(p*1.5+t*.32)*.34+ns(p*3.4-t*.25)*.1;vec3 e=normal;p+=e*d;q=p;vec4 w=modelViewMatrix*vec4(p,1.);n=normalize(normalMatrix*normalize(e-.55*vec3(ns(p*1.5+vec3(.1,0,0)+t*.32)-ns(p*1.5+t*.32),ns(p*1.5+vec3(0,.1,0)+t*.32)-ns(p*1.5+t*.32),ns(p*1.5+vec3(0,0,.1)+t*.32)-ns(p*1.5+t*.32))*10.));v=normalize(-w.xyz);gl_Position=projectionMatrix*w;}`,
   fragmentShader:`varying vec3 n,v,q;uniform float t;void main(){vec3 N=normalize(n);float f=pow(1.-max(dot(N,v),0.),2.1);float h=.5+.5*sin(q.y*1.7+N.x*2.4+t*.35),g=.5+.5*sin(q.x*1.9-N.y*2.+t*.27);vec3 c=mix(vec3(.10,.27,1.),vec3(1.,.13,.42),h);c=mix(c,vec3(1.,.55,.08),g*g*.75);float sp=pow(max(dot(reflect(-v,N),normalize(vec3(.5,.8,.6))),0.),38.);float s2=pow(max(dot(reflect(-v,N),normalize(vec3(-.8,.2,.5))),0.),14.);gl_FragColor=vec4(min(c*(.2+f*1.1)+vec3(.75,.95,1.)*sp*1.1+c*s2*.6,vec3(1.15)),1.);}`});
  orb.add(new T.Mesh(new T.IcosahedronGeometry(1.12,low?20:48),om));orb.userData.m=om;
  for(const[i,k]of['mth','chm','phy'].entries()){const r=new T.Mesh(new T.TorusGeometry(1.85+i*.36,.011,8,160),new T.MeshBasicMaterial({color:COL[k]}));r.rotation.set(1.25+i*.33,.35*i-.3,0);const s=new T.Mesh(new T.SphereGeometry(.13,32,24),phys(COL[k],{emissive:COL[k],emissiveIntensity:.55}));r.add(s);s.userData={r:1.85+i*.36,s:.55-i*.12,o:i*2.1};orb.add(r)}
  const math=groups.math=new T.Group;[[new T.IcosahedronGeometry(.52,0),-1.9,1.55,.6],[new T.OctahedronGeometry(.5,0),2.05,1.25,-.2],[new T.TetrahedronGeometry(.55,0),1.75,-1.65,.7],[new T.DodecahedronGeometry(.44,0),-1.75,-1.7,.1]].forEach(([g,x,y,z],i)=>{const m=new T.Mesh(g,phys(['#2d5bff','#e8efff','#1739c9','#7aa2ff'][i],{flatShading:true,metalness:.35,roughness:.12}));m.position.set(x,y,z);m.userData.y=y;math.add(m)});
  const chem=groups.chem=new T.Group,ben=new T.Group,mol=(p,r,c)=>{const m=new T.Mesh(new T.SphereGeometry(r,40,28),phys(c));m.position.copy(p);ben.add(m)},bond=(a,b,w=.075)=>{const d=b.clone().sub(a),m=new T.Mesh(new T.CylinderGeometry(w,w,d.length(),16),phys('#c9d2ea',{metalness:.5}));m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());ben.add(m)};
  const ring=[...Array(6)].map((_,i)=>new T.Vector3(Math.cos(i*TAU/6)*.82,Math.sin(i*TAU/6)*.82,0));ring.forEach((p,i)=>{mol(p,.25,'#39415c');bond(p,ring[(i+1)%6]);if(i%2===0){const q=ring[(i+1)%6];bond(p.clone().multiplyScalar(.8),q.clone().multiplyScalar(.8),.045)}const h=p.clone().multiplyScalar(1.68);mol(h,.16,'#ff3d86');bond(p,h)});ben.position.set(2.05,-.9,.9);ben.scale.setScalar(.8);chem.add(ben);
  const w=new T.Group;const wm=(x,y,r,c)=>{const m=new T.Mesh(new T.SphereGeometry(r,40,28),phys(c));m.position.set(x,y,0);w.add(m)};wm(0,0,.36,'#ff3d86');wm(-.42,-.32,.21,'#ffffff');wm(.42,-.32,.21,'#ffffff');w.position.set(-1.9,1.65,.6);chem.add(w);chem.userData={ben,w};
  const ph=groups.phy=new T.Group,metal=phys('#ffd9a0',{metalness:1,roughness:.17}),gy=[];[1.28,1.08,.88].forEach((r,i)=>{const m=new T.Mesh(new T.TorusGeometry(r,.045,20,120),metal);gy.push(m);(i?gy[i-1]:ph).add(m)});const rot=new T.Group;rot.add(new T.Mesh(new T.CylinderGeometry(.62,.62,.13,64),phys('#ff9a1f',{metalness:.65,roughness:.2})),new T.Mesh(new T.CylinderGeometry(.035,.035,1.72,16),metal));gy[2].add(rot);ph.userData={gy,rot};ph.position.set(0,0,0);
  for(const g of Object.values(groups))scene.add(g)}

const STOPS=['galaxy','knot','dna','orbits','tree'],KEYS=['orb','math','chem','phy',null];
const wide=()=>innerWidth/innerHeight;
function resize(){const w=innerWidth,h=innerHeight;R.setPixelRatio(Math.min(devicePixelRatio,low?1.25:1.75));R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();pts.material.uniforms.z.value=h/(low?210:230)*Math.min(devicePixelRatio,1.5)*2.1;comp?.setSize(w,h)}
let last=0,t=0,dim=1,fpsN=0,fps0=0;
function tick(now){if(!running)return;requestAnimationFrame(tick);if(document.hidden)return;const inner=route!=='home';if(inner&&now-last<(low?66:40))return;const dt=Math.min(.05,(now-last)/1e3);last=now;if(!still)t+=dt;
  mx+=(mouse[0]-mx)*.05;my+=(mouse[1]-my)*.05;const u=pts.material.uniforms;u.t.value=t;const side=wide()>1.05?1:0;
  let x=0,y=0,z=0,ry=t*.07,sc=1;
  if(!inner){const p=Math.max(0,Math.min(STOPS.length-1.0001,scroll)),i=Math.floor(p),f=p-i,k=f*f*(3-2*f);setMorph(STOPS[i],STOPS[i+1],k);const X=[2.5,-2.85,2.9,-3.1,0],Y=[0,0,0,0,1.15];x=side*(X[i]*(1-k)+X[i+1]*k);y=side?0:1.35*(1-(i===3?k:0));y+=Y[i]*(1-k)+Y[i+1]*k;sc=(side?1:.62)*(i===0?1-.32*k:i===1?.68+.32*k:i===2?1-.22*k:.78-.02*k);if(bloom)bloom.strength=.3-.16*Math.max(0,1-Math.abs(p-1)*1.6);
    KEYS.forEach((g,j)=>{if(!g)return;const d=Math.max(0,1-Math.abs(p-j)*2.3),e=d*d*(3-2*d),o=groups[g];o.visible=e>.01;const px=side*X[j];o.scale.setScalar(e*(side?[1,.72,1,.85][j]:.62));o.position.set(px,(side?0:1.35)+(1-e)*(p>j?2.4:-2.4),0)});u.o.value=i===3?1-.62*k:1}
  else{for(const g of Object.values(groups))g.visible=false;if(to!=='dust'){tweenTo('dust')}u.o.value=route==='galaxy'?.55:.5;x=0;y=0;ry=t*.012}
  if(tw){tw.k=Math.min(1,tw.k+dt/1.6);u.m.value=tw.k;if(tw.k>=1){setMorph('dust','dust',0);tw=null}}
  pts.position.set(x,y,z);pts.rotation.y=ry;pts.scale.setScalar(sc);pts.rotation.x=inner?0:(scroll<.6?.42*(1-scroll/.6):0);
  const o=groups.orb;if(o.visible){o.userData.m.uniforms.t.value=t;o.rotation.y=t*.12;for(const r of o.children)for(const s of r.children)if(s.userData.r){const a=t*s.userData.s+s.userData.o;s.position.set(Math.cos(a)*s.userData.r,Math.sin(a)*s.userData.r,0)}}
  if(groups.math.visible)groups.math.children.forEach((m,i)=>{m.rotation.set(t*.4+i,t*.55+i,0);m.position.y=m.userData.y+Math.sin(t*.9+i*1.7)*.16});
  if(groups.chem.visible){const{ben,w}=groups.chem.userData;ben.rotation.set(.4+Math.sin(t*.4)*.3,t*.6,0);w.rotation.set(0,t*.8,.2);w.position.y=1.65+Math.sin(t)*.12}
  if(groups.phy.visible){const{gy,rot}=groups.phy.userData;gy[0].rotation.set(.3,t*.35,0);gy[1].rotation.x=t*.62;gy[2].rotation.y=t*.8;rot.rotation.y=t*9}
  cam.position.set(mx*.45,.15-my*.35,inner?9:8.4);cam.lookAt(0,0,0);comp&&!inner?comp.render():R.render(scene,cam);
  if(!inner&&comp){if(!fpsN++)fps0=now;if(fpsN===80&&80/((now-fps0)/1e3)<26)comp=null}}
let tw=null;function tweenTo(n){const a=from&&pts.material.uniforms.m.value<.5?from:to||'galaxy';setMorph(a,n,0);tw={k:0}}
const World=window.World={ok,low,T,phys,go(r){const was=route;route=r;document.body.classList.toggle('in',r!=='home'&&r!=='galaxy'&&r!=='lab');if(r==='home'&&was!=='home'){tw=null;from=''}},scroll(s){scroll=s},start(){World.pause(false)},pause(b){const r=running;if(!ok)return;if(!b)init();running=!b;if(b&&r&&pts){for(const g of Object.values(groups))g.visible=false;tw=null;setMorph('dust','dust',0);pts.position.set(0,0,0);pts.scale.setScalar(1);pts.rotation.x=0;pts.material.uniforms.o.value=.5;cam.position.set(0,.15,9);cam.lookAt(0,0,0);R.render(scene,cam)}if(!r&&running){from='';last=performance.now();requestAnimationFrame(tick)}}};
function init(){if(inited)return;inited=true;R.toneMapping=T.ACESFilmicToneMapping;R.setClearColor('#05070e',1);scene=new T.Scene;scene.fog=new T.FogExp2('#05070e',.035);cam=new T.PerspectiveCamera(42,1,.1,80);
  const pm=new T.PMREMGenerator(R),env=pm.fromScene(new T.RoomEnvironment(),.04).texture;scene.environment=env;scene.environmentIntensity=.55;World.env=env;
  const L=(c,i,x,y,z)=>{const l=new T.DirectionalLight(c,i);l.position.set(x,y,z);scene.add(l)};L('#ffffff',2.2,4,6,6);L('#5b8cff',2.4,-6,1,2);L('#ff4d8d',1.8,5,-4,1);
  pts=particles();scene.add(pts);build();setMorph('galaxy','knot',0);
  if(!low){comp=new T.EffectComposer(R);comp.addPass(new T.RenderPass(scene,cam));bloom=new T.UnrealBloomPass(new T.Vector2(innerWidth/2,innerHeight/2),.34,.45,.78);comp.addPass(bloom);comp.addPass(new T.OutputPass)}
  resize();addEventListener('resize',resize);addEventListener('pointermove',e=>mouse=[e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1],{passive:true});}
if(!ok)document.body.style.background='radial-gradient(circle at 70% 30%,#1b2f7a,#05070e 60%)';
dispatchEvent(new Event('world'));

// ---- the lesson galaxy
World.galaxy=(box,L,status,open)=>{const cv=box.querySelector('canvas');let r;try{r=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true})}catch{return()=>{}}
  const s=new T.Scene,c=new T.PerspectiveCamera(44,1,.1,100);s.environment=(()=>{const p=new T.PMREMGenerator(r);return p.fromScene(new T.RoomEnvironment(),.04).texture})();s.environmentIntensity=.5;const dl=new T.DirectionalLight('#fff',2.4);dl.position.set(3,6,5);s.add(dl);
  const g=new T.Group;s.add(g);const nodes=[],arm=['mth','chm','phy'];
  const core=new T.Mesh(new T.IcosahedronGeometry(.62,1),phys('#ffffff',{flatShading:true,metalness:.6,roughness:.1}));g.add(core);
  arm.forEach((k,a)=>{const M=L.filter(l=>l.c===k),P=M.map((l,i)=>{const q=a*TAU/3+i*.235,d=1.75+i*(5.6/M.length)*.92;return new T.Vector3(Math.cos(q)*d,Math.sin(i*1.05+a)*.52,Math.sin(q)*d)});
    const cu=new T.CatmullRomCurve3([new T.Vector3,...P]);g.add(new T.Mesh(new T.TubeGeometry(cu,120,.016,6),new T.MeshBasicMaterial({color:COL[k],transparent:true,opacity:.6})));
    M.forEach((l,i)=>{const z=status(l.id),m=new T.Mesh(new T.SphereGeometry(.2+.03*z,32,24),phys(COL[k],{emissive:COL[k],emissiveIntensity:[.3,.75,1.3][z],roughness:z?.16:.4}));m.position.copy(P[i]);m.userData=l;g.add(m);nodes.push(m);if(z===2){const h=new T.Mesh(new T.TorusGeometry(.36,.014,8,48),new T.MeshBasicMaterial({color:'#5ef0c4'}));h.rotation.x=1.3;m.add(h)}const e=document.createElement('div');e.className='lab'+(i?'':' big');e.textContent=i?l.n:COURSE[k].code;e.style.color=i?'':`var(--${k})`;box.append(e);m.userData2=e})});
  let ry=.4,rx=.62,d=13,vy=0,drag=null,hov=null,on=1,tm=0,L0=0,moved=0;const ray=new T.Raycaster,v=new T.Vector2(9,9),q=new T.Vector3;
  const size=()=>{const b=box.getBoundingClientRect();r.setPixelRatio(Math.min(devicePixelRatio,low?1.25:2));r.setSize(b.width,b.height,false);c.aspect=b.width/b.height;c.updateProjectionMatrix();d=c.aspect<1?19:c.aspect<1.4?16:13};size();const ro=new ResizeObserver(size);ro.observe(box);
  cv.onpointerdown=e=>{drag=[e.clientX,e.clientY];moved=0;cv.setPointerCapture(e.pointerId)};cv.onpointermove=e=>{const b=cv.getBoundingClientRect();v.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);if(drag){vy=(e.clientX-drag[0])*.004;ry+=vy;rx=Math.max(.1,Math.min(1.4,rx+(e.clientY-drag[1])*.004));moved+=Math.abs(e.clientX-drag[0])+Math.abs(e.clientY-drag[1]);drag=[e.clientX,e.clientY]}};
  cv.onpointerup=()=>{drag=null;if(moved<8){pick();if(hov)fly(hov)}};cv.onwheel=e=>{e.preventDefault();d=Math.max(6,Math.min(20,d+e.deltaY*.008))};let fl=null;const fly=m=>{if(!fl)fl={m,k:0}};
  const pick=()=>{ray.setFromCamera(v,c);const h=ray.intersectObjects(nodes,false)[0]?.object||null;if(h!==hov){hov=h;cv.style.cursor=h?'pointer':'grab';box.dispatchEvent(new CustomEvent('hov',{detail:h?.userData.id}))}};
  const loop=n=>{if(!on)return;requestAnimationFrame(loop);const dt=Math.min(.05,(n-L0)/1e3);L0=n;tm+=dt;if(!drag){vy*=.95;ry+=vy+(still||hov?0:dt*.05)}pick();core.rotation.set(tm*.4,tm*.6,0);const shift=c.aspect>1.2?1.7:0;
    let cx=d*Math.cos(rx)*Math.sin(ry),cy=d*Math.sin(rx),cz=d*Math.cos(rx)*Math.cos(ry);c.position.set(cx,cy,cz);c.lookAt(0,0,0);c.translateX(-shift);
    if(fl){fl.k+=dt/.75;const k=Math.min(1,fl.k)**2;c.position.lerp(fl.m.position.clone().multiplyScalar(1.02),k*.985);c.lookAt(fl.m.position);if(fl.k>=1){const id=fl.m.userData.id;fl=null;open(id);return}}
    r.render(s,c);const b=[box.clientWidth,box.clientHeight];for(const m of nodes){const e=m.userData2,h=m===hov||m.userData.id===box.dataset.h;m.scale.setScalar(m.scale.x+((h?1.7:1)-m.scale.x)*.18);q.copy(m.position).project(c);const big=e.classList.contains('big');e.style.transform=`translate(${(q.x*.5+.5)*b[0]+(big?20:12)}px,${(-q.y*.5+.5)*b[1]-(big?34:26)}px)`;const tx=h?m.userData.n+'. '+m.userData.title:big?COURSE[m.userData.c].code:m.userData.n;if(e.textContent!=tx)e.textContent=tx;e.style.zIndex=h?3:1}};requestAnimationFrame(loop);
  return()=>{on=0;ro.disconnect();r.dispose();r.forceContextLoss?.()}};
