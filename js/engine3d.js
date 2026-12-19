// Shared game engine for Four Keys Games: 3D scenes (or 2D canvas), characters with cosmetics,
// controls, maps, level-based bots, XP and coins, and online rooms.
// Online rooms use PeerJS: the host's browser runs the game, friends join with a 4-letter code,
// and empty spots are played by bots.
import * as THREE from "three";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {SFX} from "./sfx.js?v=35";
import {addCosmetics,animateCosmetics} from "./cosmetics3d.js?v=35";
import {EffectComposer} from "three/addons/postprocessing/EffectComposer.js";
import {RenderPass} from "three/addons/postprocessing/RenderPass.js";
import {UnrealBloomPass} from "three/addons/postprocessing/UnrealBloomPass.js";
import {OutputPass} from "three/addons/postprocessing/OutputPass.js";
export {THREE};

export const COLORS=[0xff7a59,0x8ab4ff,0x3ddc97,0xffc857];
export const ZERO={x:0,z:0,act:false,tp:0,jp:0};
// How bots play at each difficulty. react = seconds between decisions, aim = aiming error,
// speed = how fast they move compared to you, aggro = how often they attack, iq = how often they choose well.
export const SKILL={
  easy:{id:"easy",react:.5,aim:.5,speed:.76,aggro:.35,iq:.35},
  normal:{id:"normal",react:.26,aim:.24,speed:.9,aggro:.6,iq:.65},
  hard:{id:"hard",react:.11,aim:.1,speed:1,aggro:.85,iq:.9},
  extreme:{id:"extreme",react:.04,aim:.03,speed:1.07,aggro:1,iq:1}
};
const DIFF_NAME={easy:"Easy",normal:"Normal",hard:"Hard",extreme:"Extreme"};
const BOT_NAMES=["Bot Nova","Bot Rex","Bot Pixel","Bot Echo"];
const CODE_CHARS="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const PEER_OPTS=window.FK_PEER_OPTS||{};
const hasFK=()=>typeof FK!=="undefined";
// the weekend event for the match being played (set from the match state, so online players all get the host's)
let EVT=null;
const hex=c=>"#"+new THREE.Color(c).getHexString();
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const ord=n=>n+(["th","st","nd","rd"][(n%100-20)%10]||["th","st","nd","rd"][n%100]||"th");

/* ---------- controls ---------- */
// Block double-tap and pinch zoom on phones so quick tapping never zooms the game.
["gesturestart","gesturechange","gestureend"].forEach(t=>document.addEventListener(t,e=>e.preventDefault(),{passive:false}));
document.addEventListener("dblclick",e=>e.preventDefault(),{passive:false});
let lastTouchEnd=0;
document.addEventListener("touchend",e=>{const now=Date.now();if(now-lastTouchEnd<350&&!(e.target.closest&&e.target.closest(".panel")))e.preventDefault();lastTouchEnd=now},{passive:false});
document.addEventListener("touchmove",e=>{if(e.touches.length>1)e.preventDefault()},{passive:false});
const keys={};const touch={x:0,z:0,act:false,act2:false};
let tapSide=0,taps=0,jumps=0;
addEventListener("keydown",e=>{
  if(e.target&&e.target.tagName==="INPUT")return;
  const k=e.key.toLowerCase();keys[k]=true;
  if(!e.repeat){
    if(k==="a"||k==="arrowleft"){if(tapSide!==-1){taps++;tapSide=-1}}
    else if(k==="d"||k==="arrowright"){if(tapSide!==1){taps++;tapSide=1}}
    if(k===" "||k==="w"||k==="arrowup")jumps++;
  }
  if([" ","arrowup","arrowdown","arrowleft","arrowright"].includes(k))e.preventDefault();
});
addEventListener("keyup",e=>{keys[e.key.toLowerCase()]=false});
addEventListener("blur",()=>{for(const k in keys)keys[k]=false});
export function readInput(){
  let x=touch.x,z=touch.z;
  if(keys.w||keys.arrowup)z-=1;if(keys.s||keys.arrowdown)z+=1;
  if(keys.a||keys.arrowleft)x-=1;if(keys.d||keys.arrowright)x+=1;
  const m=Math.hypot(x,z);if(m>1){x/=m;z/=m}
  return{x:Math.round(x*100)/100,z:Math.round(z*100)/100,act:!!(keys[" "]||touch.act),act2:!!(keys.shift||keys.e||keys.f||touch.act2),tp:taps,jp:jumps};
}
// Big on-screen Left / Right / Jump buttons for games where you tap back and forth (phones, tablets, mouse).
function setupTapPad(ui){
  const pad=el("div","tappad");
  const mk=(cls,text,fn)=>{const b=el("button",cls,text);b.type="button";b.addEventListener("pointerdown",e=>{e.preventDefault();fn();b.classList.add("hit");setTimeout(()=>b.classList.remove("hit"),90)});b.addEventListener("contextmenu",e=>e.preventDefault());return b};
  pad.append(
    mk("tl","◀ Left",()=>{if(tapSide!==-1){taps++;tapSide=-1}}),
    mk("tj","Jump",()=>{jumps++}),
    mk("tr","Right ▶",()=>{if(tapSide!==1){taps++;tapSide=1}})
  );
  ui.append(pad);return pad;
}
function setupTouch(ui,label,label2){
  const pad=el("div","joy"),knob=el("div","knob"),btn=el("button","actbtn",label);
  pad.append(knob);ui.append(pad,btn);
  if(label2){const b2=el("button","actbtn actbtn2",label2);ui.append(b2);b2.addEventListener("pointerdown",e=>{e.preventDefault();touch.act2=true});["pointerup","pointercancel","pointerleave"].forEach(t=>b2.addEventListener(t,()=>{touch.act2=false}))}
  let id=null,cx=0,cy=0;
  const move=e=>{
    let dx=(e.clientX-cx)/52,dy=(e.clientY-cy)/52;const m=Math.hypot(dx,dy);if(m>1){dx/=m;dy/=m}
    touch.x=dx;touch.z=dy;knob.style.transform=`translate(${dx*36}px,${dy*36}px)`;
    if(dx<-.6&&tapSide!==-1){taps++;tapSide=-1}else if(dx>.6&&tapSide!==1){taps++;tapSide=1}
  };
  pad.addEventListener("pointerdown",e=>{id=e.pointerId;pad.setPointerCapture(id);const r=pad.getBoundingClientRect();cx=r.left+r.width/2;cy=r.top+r.height/2;move(e)});
  pad.addEventListener("pointermove",e=>{if(e.pointerId===id)move(e)});
  const end=()=>{id=null;touch.x=touch.z=0;knob.style.transform=""};
  pad.addEventListener("pointerup",end);pad.addEventListener("pointercancel",end);
  btn.addEventListener("pointerdown",e=>{e.preventDefault();touch.act=true;jumps++});
  ["pointerup","pointercancel","pointerleave"].forEach(t=>btn.addEventListener(t,()=>{touch.act=false}));
}

/* ---------- math and movement helpers ---------- */
export function lerpAngle(a,b,t){const d=((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return a+d*t}
export function norm(x,z){const m=Math.hypot(x,z);return m>1e-6?[x/m,z/m]:[0,0]}
export function steer(e,inp,dt,o){
  const k=e.dash>0?0:(e.stun>0?1.2:(o.control||13));
  const a=Math.min(1,k*dt);
  const sp=o.speed*(EVT==="turbo"?1.3:1);
  e.vx+=(inp.x*sp-e.vx)*a;e.vz+=(inp.z*sp-e.vz)*a;
  e.x+=e.vx*dt;e.z+=e.vz*dt;
  if(Math.abs(inp.x)+Math.abs(inp.z)>.1)e.ry=Math.atan2(inp.x,inp.z);
  if(e.stun>0)e.stun-=dt;if(e.dash>0)e.dash-=dt;if(e.cd>0)e.cd-=dt;
}
export function collideChars(list,r,onHit){
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
    const a=list[i],b=list[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
    if(d<r*2&&d>1e-4){
      const nx=dx/d,nz=dz/d,o=(r*2-d)/2;
      a.x-=nx*o;a.z-=nz*o;b.x+=nx*o;b.z+=nz*o;
      const rv=(b.vx-a.vx)*nx+(b.vz-a.vz)*nz;
      if(rv<0){const j2=-rv*.8;a.vx-=nx*j2;a.vz-=nz*j2;b.vx+=nx*j2;b.vz+=nz*j2}
      if(onHit)onHit(a,b,nx,nz);
    }
  }
}
export function pushOutCircle(e,cx,cz,cr,r){
  const dx=e.x-cx,dz=e.z-cz,d=Math.hypot(dx,dz),m=cr+r;
  if(d<m&&d>1e-4){const nx=dx/d,nz=dz/d;e.x=cx+nx*m;e.z=cz+nz*m;const vn=e.vx*nx+e.vz*nz;if(vn<0){e.vx-=vn*nx;e.vz-=vn*nz}return true}
  return false;
}
export function clampBox(e,h,r){
  const m=h-r;
  if(e.x>m){e.x=m;if(e.vx>0)e.vx*=-.3}if(e.x<-m){e.x=-m;if(e.vx<0)e.vx*=-.3}
  if(e.z>m){e.z=m;if(e.vz>0)e.vz*=-.3}if(e.z<-m){e.z=-m;if(e.vz<0)e.vz*=-.3}
}
export function avoidPillars(e,x,z,pillars){
  for(const p of pillars){
    const dx=e.x-p[0],dz=e.z-p[1],d=Math.hypot(dx,dz);
    if(d<p[2]+1.7&&d>1e-4){const tx=-dz/d,tz=dx/d,side=(tx*x+tz*z)>=0?1:-1;x+=tx*side*1.3+dx/d*.5;z+=tz*side*1.3+dz/d*.5}
  }
  return norm(x,z);
}
export function blockedBy(ax,az,bx,bz,pillars){
  return pillars.some(p=>{
    const vx=bx-ax,vz=bz-az,l=vx*vx+vz*vz||1;
    const t=Math.max(0,Math.min(1,((p[0]-ax)*vx+(p[1]-az)*vz)/l));
    return Math.hypot(ax+vx*t-p[0],az+vz*t-p[1])<p[2];
  });
}
export const rand=(a,b)=>a+Math.random()*(b-a);

/* ---------- characters and cosmetics ---------- */
export function makeLabel(text,color){
  const c=document.createElement("canvas");c.width=256;c.height=64;const g=c.getContext("2d");
  let fs=30;g.font="700 30px 'Archivo',system-ui,sans-serif";while(fs>16&&g.measureText(text).width>236){fs-=2;g.font="700 "+fs+"px 'Archivo',system-ui,sans-serif"}g.textAlign="center";g.textBaseline="middle";
  g.lineWidth=7;g.strokeStyle="rgba(6,9,22,.9)";g.strokeText(text,128,34);
  g.fillStyle=hex(new THREE.Color(color).lerp(new THREE.Color(0xffffff),.35));g.fillText(text,128,34);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthWrite:false}));s.scale.set(2.6,.65,1);return s;
}
const std=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.5,...o});
export function makeCharacter(slotColor,name,cos){
  const g=new THREE.Group(),inner=new THREE.Group();
  const ci=cos&&cos.color&&hasFK()?FK.cosItem(cos.color):null;
  const bodyCol=ci?ci.col:slotColor;
  const mat=std(ci&&ci.glow?new THREE.Color(bodyCol).multiplyScalar(.3):bodyCol,ci&&ci.metal?{metalness:.75,roughness:.22,emissive:bodyCol,emissiveIntensity:.14}:ci&&ci.glow?{roughness:.3,metalness:.1,emissive:bodyCol,emissiveIntensity:.95}:{roughness:.38,metalness:.05});
  const dark=std(0x1a2040,{roughness:.6});
  const body=new THREE.Mesh(new THREE.CapsuleGeometry(.6,.7,10,20),mat);body.position.y=1.05;body.castShadow=true;
  const visor=new THREE.Mesh(new THREE.SphereGeometry(.42,24,16),std(0xf4f7ff,{roughness:.12}));
  visor.scale.set(1,.62,.55);visor.position.set(0,1.38,.4);
  const eyeG=new THREE.SphereGeometry(.075,10,8);
  const e1=new THREE.Mesh(eyeG,dark);e1.position.set(-.14,1.41,.62);const e2=e1.clone();e2.position.x=.14;
  const footG=new THREE.CapsuleGeometry(.14,.2,4,8);
  const f1=new THREE.Mesh(footG,std(0x1a2040,{roughness:.6}));f1.rotation.x=Math.PI/2;f1.position.set(-.26,.15,0);f1.castShadow=true;
  const f2=f1.clone();f2.position.x=.26;
  const armG=new THREE.SphereGeometry(.17,12,10);
  const a1=new THREE.Mesh(armG,mat);a1.position.set(-.69,1.0,0);a1.castShadow=true;const a2=a1.clone();a2.position.x=.69;
  inner.add(body,visor,e1,e2,f1,f2,a1,a2);g.add(inner);
  const extra=addCosmetics(inner,cos,{feet:[f1,f2],arms:[a1,a2]});
  if(EVT==="giants")inner.scale.setScalar(1.45);
  const label=makeLabel(name,slotColor);label.position.y=EVT==="giants"?3.9:2.95;g.add(label);
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(.62,24),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.28,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.02;g.add(shadow);
  const ring=new THREE.Mesh(new THREE.RingGeometry(.66,.78,32),new THREE.MeshBasicMaterial({color:slotColor,transparent:true,opacity:.9,depthWrite:false}));
  ring.rotation.x=-Math.PI/2;ring.position.y=.03;g.add(ring);
  return{g,inner,mat,feet:[f1,f2],arms:[a1,a2],label,shadow,ring,extra,t:0,dust:0,lean:0,prevRy:0};
}
// speed in m/s, air = in the air, turn = how fast the character is turning (for leaning)
export function animateCharacter(c,speed,dt,air,turn=0){
  const s=Math.min(1,speed/5);
  c.t+=dt*(4+speed*1.7);const w=Math.sin(c.t);
  c.lean+=((Math.max(-1,Math.min(1,turn*.12))*s)-c.lean)*Math.min(1,dt*8);
  c.inner.rotation.z=-c.lean*.35;
  animateCosmetics(c,dt,speed,air);
  if(air){c.feet[0].position.z=.22;c.feet[1].position.z=-.12;c.arms[0].position.y=c.arms[1].position.y=1.35;c.inner.position.y=0;c.inner.rotation.x=-.12;return}
  c.arms[0].position.y=c.arms[1].position.y=1.0;
  c.feet[0].position.z=w*.3*s;c.feet[1].position.z=-w*.3*s;
  c.arms[0].position.z=-w*.24*s;c.arms[1].position.z=w*.24*s;
  c.inner.position.y=Math.abs(Math.sin(c.t))*.1*s;c.inner.rotation.x=.16*s;
}
// Moves a character mesh toward its game position, turns it, animates it and kicks up dust.
export function driveCharacter(ctx,c,e,dt,o={}){
  const k=1-Math.exp(-(ctx.client?14:40)*dt),p=c.g.position;
  p.x+=(e.x-p.x)*k;p.z+=(e.z-p.z)*k;if(o.y!=null)p.y+=(o.y-p.y)*k;
  const before=c.g.rotation.y;c.g.rotation.y=lerpAngle(c.g.rotation.y,e.ry,Math.min(1,k*.9));
  const turn=(c.g.rotation.y-before)/Math.max(dt,1e-3);
  const sp=o.speed??Math.hypot(e.vx||0,e.vz||0);
  animateCharacter(c,sp,dt,o.air,turn);
  if(ctx.fx&&!o.air&&sp>4.5){c.dust-=dt;if(c.dust<=0){c.dust=.11;ctx.fx.burst(p.x,.15,p.z,o.dustColor??0xc9d3f0,2,1.2,.11,.45,.6)}}
}
const coinGeo=new THREE.CylinderGeometry(.42,.42,.12,28);
const coinMat=new THREE.MeshStandardMaterial({color:0xffcf5c,metalness:.6,roughness:.25,emissive:0xd08a00,emissiveIntensity:.5});
export function makeCoin(big){
  const g=new THREE.Group(),m=new THREE.Mesh(coinGeo,coinMat);m.rotation.x=Math.PI/2;m.castShadow=true;g.add(m);
  if(big){g.scale.setScalar(1.9);const ring=new THREE.Mesh(new THREE.TorusGeometry(.62,.05,8,32),new THREE.MeshBasicMaterial({color:0xffe39a}));g.add(ring)}
  return g;
}

/* ---------- effects ---------- */
function makeFX(scene){
  const pool=[],geo=new THREE.SphereGeometry(1,6,4);let i=0;
  for(let n=0;n<220;n++){const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({transparent:true,depthWrite:false}));m.visible=false;m.frustumCulled=false;scene.add(m);pool.push({m,life:0})}
  return{
    burst(x,y,z,color,n=8,spd=3,size=.12,life=.5,up=1){
      for(let k=0;k<n;k++){
        const p=pool[i++%pool.length];p.m.visible=true;p.m.position.set(x,y,z);p.m.material.color.set(color);
        p.vx=(Math.random()-.5)*2*spd;p.vy=Math.random()*spd*up;p.vz=(Math.random()-.5)*2*spd;
        p.life=p.max=life*(.7+Math.random()*.6);p.size=size*(.7+Math.random()*.6);p.m.scale.setScalar(p.size);
      }
    },
    update(dt){for(const p of pool)if(p.life>0){p.life-=dt;p.vy-=7*dt;p.m.position.x+=p.vx*dt;p.m.position.y+=p.vy*dt;p.m.position.z+=p.vz*dt;const f=Math.max(0,p.life/p.max);p.m.material.opacity=f;p.m.scale.setScalar(p.size*(.4+f*.6));if(p.life<=0)p.m.visible=false}},
    clear(){for(const p of pool){p.life=0;p.m.visible=false}}
  };
}

/* ---------- world: sky, light, decorations ---------- */
function makeWorld(ctx){
  const{scene,renderer}=ctx;
  const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;
  const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
    uniforms:{top:{value:new THREE.Color()},mid:{value:new THREE.Color()},bot:{value:new THREE.Color()}},
    vertexShader:"varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
    fragmentShader:"uniform vec3 top;uniform vec3 mid;uniform vec3 bot;varying vec3 vP;void main(){float h=vP.y;vec3 c=h>0.0?mix(mid,top,pow(h,0.55)):mix(mid,bot,pow(-h,0.45));gl_FragColor=vec4(c,1.0);\n#include <colorspace_fragment>\n}"});
  const sky=new THREE.Mesh(new THREE.SphereGeometry(420,32,16),skyMat);sky.renderOrder=-1;scene.add(sky);
  const hemi=new THREE.HemisphereLight(0xd4e2ff,0x2b2152,.6);scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xfff4e6,2.2);sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);const sc=sun.shadow.camera;sc.left=-26;sc.right=26;sc.top=26;sc.bottom=-26;sc.near=1;sc.far=90;sun.shadow.bias=-.0004;sun.shadow.normalBias=.02;
  scene.add(sun,sun.target);
  const n=800,pos=new Float32Array(n*3);
  for(let k=0;k<n;k++){const a=Math.random()*Math.PI*2,y=Math.random()*.92+.06,r=380,h=Math.sqrt(1-y*y);pos[k*3]=Math.cos(a)*h*r;pos[k*3+1]=y*r;pos[k*3+2]=Math.sin(a)*h*r}
  const sg=new THREE.BufferGeometry();sg.setAttribute("position",new THREE.BufferAttribute(pos,3));
  const stars=new THREE.Points(sg,new THREE.PointsMaterial({color:0xe2eaff,size:1.6,fog:false,transparent:true}));scene.add(stars);
  const moon=new THREE.Mesh(new THREE.SphereGeometry(14,32,20),new THREE.MeshBasicMaterial({color:0xfff1cf,fog:false}));scene.add(moon);
  scene.fog=new THREE.Fog(0x000000,50,160);
  ctx.onFrame.push(()=>{const p=ctx.camera.position;sky.position.copy(p);stars.position.copy(p);moon.position.set(p.x+ctx.moonDir.x,p.y+ctx.moonDir.y,p.z+ctx.moonDir.z)});
  ctx.moonDir=new THREE.Vector3(-150,110,-260);
  ctx.applyMap=m=>{
    const[t,mi,b]=m.sky||[0x0e1640,0x2b3a7a,0x1a1440];
    skyMat.uniforms.top.value.setHex(t);skyMat.uniforms.mid.value.setHex(mi);skyMat.uniforms.bot.value.setHex(b);
    scene.fog.color.setHex(m.fogColor??mi);scene.fog.near=m.fog?m.fog[0]:50;scene.fog.far=m.fog?m.fog[1]:160;
    stars.material.opacity=m.stars??.8;stars.visible=(m.stars??.8)>0;
    moon.visible=!!m.moon;if(m.moon)moon.material.color.setHex(m.moon);
    sun.color.setHex(m.sun??0xfff4e6);sun.intensity=m.sunI??2.2;
    hemi.color.setHex((m.hemi||[])[0]??0xd4e2ff);hemi.groundColor.setHex((m.hemi||[])[1]??0x2b2152);hemi.intensity=m.hemiI??.6;
    renderer.toneMappingExposure=m.exposure??1;
    ctx.bloomCfg=m.bloom||[.4,.4,1.5];if(ctx.bloom){ctx.bloom.strength=ctx.bloomCfg[0];ctx.bloom.radius=ctx.bloomCfg[1];ctx.bloom.threshold=ctx.bloomCfg[2]}
  };
  return{sun};
}
// Floating islands around an arena.
export function addRocks(ctx,group,n,o){
  const mat=std(o.color??0x37306e,{roughness:.95,flatShading:true}),top=std(o.top??0x3ddc97,{roughness:.85,flatShading:true});
  const rocks=new THREE.Group();
  for(let k=0;k<n;k++){
    const r=.8+Math.random()*2.8,rock=new THREE.Group();
    const m=new THREE.Mesh(new THREE.ConeGeometry(r,r*2.2,6),mat);m.rotation.x=Math.PI;m.position.y=-r*1.1;
    const cap=new THREE.Mesh(new THREE.CylinderGeometry(r*1.02,r*1.02,r*.3,6),top);cap.position.y=r*.15;
    rock.add(m,cap);
    if(o.tree&&Math.random()<.6){const tr=makeTree(o.tree,.5+r*.25);tr.position.y=r*.3;rock.add(tr)}
    const a=Math.random()*Math.PI*2,d=o.rMin+Math.random()*(o.rMax-o.rMin);
    rock.position.set(Math.sin(a)*d,o.yMin+Math.random()*(o.yMax-o.yMin),Math.cos(a)*d);rock.rotation.y=Math.random()*6;
    rock.userData.p=Math.random()*6;rock.userData.y=rock.position.y;rocks.add(rock);
  }
  group.add(rocks);
  ctx.tick.push((dt,now)=>{for(const r of rocks.children)r.position.y=r.userData.y+Math.sin(now/1600+r.userData.p)*.6});
  return rocks;
}
export function makeTree(kind,s=1){
  const t=new THREE.Group();
  if(kind==="palm"){
    const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.12*s,.2*s,3.2*s,8),std(0x8a5a2b,{roughness:.9}));trunk.position.y=1.6*s;trunk.rotation.z=.12;t.add(trunk);
    for(let k=0;k<6;k++){const l=new THREE.Mesh(new THREE.ConeGeometry(.35*s,1.9*s,4),std(0x2fae5c,{roughness:.8,flatShading:true}));const a=k/6*Math.PI*2;l.position.set(Math.sin(a)*.7*s+.2*s,3.1*s,Math.cos(a)*.7*s);l.rotation.set(Math.cos(a)*1.25,0,-Math.sin(a)*1.25);t.add(l)}
  }else if(kind==="pine"){
    const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.14*s,.2*s,1*s,8),std(0x6e4520));trunk.position.y=.5*s;t.add(trunk);
    [[1.1,1.6,1.4],[.85,1.3,2.3],[.55,1,3.05]].forEach(([r,h,y])=>{const c=new THREE.Mesh(new THREE.ConeGeometry(r*s,h*s,8),std(0x1f8a54,{flatShading:true,roughness:.8}));c.position.y=y*s;c.castShadow=true;t.add(c)});
  }else{
    const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.15*s,.22*s,1.4*s,8),std(0x7a4f28));trunk.position.y=.7*s;t.add(trunk);
    const col=kind==="blossom"?0xff9ccf:kind==="autumn"?0xf08a2c:0x3fbf6a;
    [[0,2,0,1],[.5,1.8,.2,.7],[-.45,1.9,-.2,.75],[0,2.5,.1,.7]].forEach(([x,y,z,r])=>{const b=new THREE.Mesh(new THREE.IcosahedronGeometry(r*s,0),std(col,{flatShading:true,roughness:.8}));b.position.set(x*s,y*s,z*s);b.castShadow=true;t.add(b)});
  }
  t.traverse(m=>{if(m.isMesh)m.castShadow=true});
  return t;
}
export function addClouds(group,n,o){
  const mat=std(o.color??0xeef3ff,{roughness:1,transparent:true,opacity:o.opacity??.9});
  for(let k=0;k<n;k++){
    const c=new THREE.Group();
    for(let j=0;j<4;j++){const m=new THREE.Mesh(new THREE.SphereGeometry(rand(1.6,3.2),16,10),mat);m.position.set(j*2.4-3.6,rand(-.3,.8),rand(-1,1));m.scale.y=.6;c.add(m)}
    const a=Math.random()*Math.PI*2,d=rand(o.rMin,o.rMax);c.position.set(Math.sin(a)*d,rand(o.yMin,o.yMax),Math.cos(a)*d);c.rotation.y=Math.random()*3;
    group.add(c);
  }
}
// Soft glowing dots that fall (snow, petals), rise (embers) or float (fireflies, dust) inside a box.
let softTex=null;
export function addParticles(ctx,group,o){
  if(!softTex){const c=document.createElement("canvas");c.width=c.height=64;const g=c.getContext("2d");const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(.35,"rgba(255,255,255,.75)");gr.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=gr;g.fillRect(0,0,64,64);softTex=new THREE.CanvasTexture(c)}
  const n=o.n||300,[hx,y0,y1,hz]=o.box,cx=o.cx||0,cz=o.cz||0,pos=new Float32Array(n*3),ph=new Float32Array(n);
  for(let k=0;k<n;k++){pos[k*3]=cx+rand(-hx,hx);pos[k*3+1]=rand(y0,y1);pos[k*3+2]=cz+rand(-hz,hz);ph[k]=Math.random()*6.3}
  const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.BufferAttribute(pos,3));
  const mat=new THREE.PointsMaterial({color:o.color??0xffffff,size:o.size||.25,map:softTex,transparent:true,opacity:o.opacity??.9,depthWrite:false,blending:o.additive?THREE.AdditiveBlending:THREE.NormalBlending,fog:true});
  const pts=new THREE.Points(geo,mat);pts.frustumCulled=false;group.add(pts);
  const mode=o.mode||"fall",sp=o.speed||1.5,sw=o.sway??.4;
  ctx.tick.push((dt,now)=>{
    const p=geo.attributes.position.array,t=now/1000;
    for(let k=0;k<n;k++){
      const i=k*3;
      if(mode==="fall"){p[i+1]-=sp*dt;if(p[i+1]<y0)p[i+1]=y1;p[i]+=Math.sin(t+ph[k])*sw*dt;p[i+2]+=Math.cos(t*.8+ph[k])*sw*dt}
      else if(mode==="rise"){p[i+1]+=sp*dt*(.6+(ph[k]%1));if(p[i+1]>y1){p[i+1]=y0;p[i]=cx+rand(-hx,hx);p[i+2]=cz+rand(-hz,hz)}p[i]+=Math.sin(t*2+ph[k])*sw*dt}
      else{p[i]+=Math.sin(t*.7+ph[k])*sw*dt;p[i+1]+=Math.sin(t*1.3+ph[k]*2)*sw*.5*dt;p[i+2]+=Math.cos(t*.6+ph[k])*sw*dt}
    }
    geo.attributes.position.needsUpdate=true;
    if(o.twinkle)mat.opacity=(o.opacity??.9)*(.65+Math.sin(t*3)*.35);
  });
  return pts;
}
// A 512px canvas texture drawn by fn(g).
export function canvasTex(fn,size=512,repeat){
  const c=document.createElement("canvas");c.width=c.height=size;fn(c.getContext("2d"),size);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
  if(repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeat[0],repeat[1])}
  return t;
}

/* ---------- the game runner ---------- */
export function startGame(G){
  const root=document.getElementById("game");
  let renderer=null,scene=null,camera=null;
  const viewKey="fk-view-"+G.id;
  const ctx={onFrame:[],tick:[],match:null,client:false,twoD:!!G.twoD,dual:!!G.dual};
  ctx.view=G.dual?(localStorage.getItem(viewKey)||"2D"):(G.twoD?"2D":"3D");
  ctx.has2D=!!(G.twoD||G.dual);ctx.has3D=!G.twoD||!!G.dual;
  const is2D=()=>ctx.view==="2D";
  if(ctx.has2D){
    const cv=document.createElement("canvas");root.append(cv);
    ctx.canvas=cv;ctx.g=cv.getContext("2d");
  }
  if(ctx.has3D){
    renderer=new THREE.WebGLRenderer({antialias:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
    root.append(renderer.domElement);
    scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(52,1,.1,900);camera.position.set(0,20,24);
    Object.assign(ctx,{THREE,scene,camera,renderer,look:new THREE.Vector3()});
    ctx.env=makeWorld(ctx);ctx.fx=makeFX(scene);
  }
  // Graphics quality: High has glow (bloom), sharper pixels and sharper shadows. Low is for slower computers.
  const gfxKey="fk-gfx";
  const gfxPref=()=>{try{return localStorage.getItem(gfxKey)||"auto"}catch(e){return"auto"}};
  const gfxAutoLow=()=>{try{return localStorage.getItem(gfxKey+"-autolow")==="1"}catch(e){return false}};
  ctx.gfxHigh=()=>{const p=gfxPref();return p==="high"||(p==="auto"&&!gfxAutoLow())};
  function applyGfx(){
    if(!ctx.has3D)return;
    const hi=ctx.gfxHigh();
    renderer.setPixelRatio(hi?Math.min(devicePixelRatio,2):1);
    const sz=hi?2048:1024,sh=ctx.env.sun.shadow;if(sh.mapSize.x!==sz){sh.mapSize.set(sz,sz);if(sh.map){sh.map.dispose();sh.map=null}}
    if(hi&&!ctx.composer){
      const w=root.clientWidth||800,h=root.clientHeight||600;
      ctx.composer=new EffectComposer(renderer);ctx.composer.addPass(new RenderPass(scene,camera));
      const c=ctx.bloomCfg||[.4,.4,1.5];ctx.bloom=new UnrealBloomPass(new THREE.Vector2(w/2,h/2),c[0],c[1],c[2]);ctx.composer.addPass(ctx.bloom);ctx.composer.addPass(new OutputPass());
    }
    if(!hi&&ctx.composer){ctx.composer.dispose();ctx.composer=null;ctx.bloom=null}
    resize();
  }
  ctx.setGfx=v=>{try{localStorage.setItem(gfxKey,v);if(v!=="auto")localStorage.removeItem(gfxKey+"-autolow")}catch(e){}applyGfx()};
  let perfT=0,perfN=0;
  const resize=()=>{
    const w=root.clientWidth,h=root.clientHeight;
    if(ctx.has2D){const d=Math.min(devicePixelRatio,2);ctx.canvas.width=w*d;ctx.canvas.height=h*d;ctx.canvas.style.width=w+"px";ctx.canvas.style.height=h+"px";ctx.W=w;ctx.H=h;ctx.dpr=d;ctx.bg=null}
    if(ctx.has3D){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(ctx.composer){ctx.composer.setPixelRatio(renderer.getPixelRatio());ctx.composer.setSize(w,h)}}
  };
  const showView=()=>{if(ctx.has2D)ctx.canvas.style.display=is2D()?"block":"none";if(ctx.has3D)renderer.domElement.style.display=is2D()?"none":"block"};
  const setView=v=>{ctx.view=v;try{localStorage.setItem(viewKey,v)}catch(e){}showView()};
  showView();
  if(G.dual)addEventListener("keydown",e=>{if(e.key.toLowerCase()==="v"&&!(e.target&&e.target.tagName==="INPUT"))setView(is2D()?"3D":"2D")});
  addEventListener("resize",resize);resize();applyGfx();

  const ui=el("div","ui");root.append(ui);
  const top=el("div","top"),col=el("div","col"),back=el("a","back","Back to games");back.href="../index.html";
  const board=el("ul","board hidden"),timer=el("div","timer hidden"),coinsTag=el("div","coins");
  col.append(back,board);const rightBox=el("div","rightbox");rightBox.append(coinsTag);top.append(col,timer,rightBox);
  const banner=el("div","banner hidden"),panel=el("div","panel");
  ui.append(top,banner,panel);
  const coarse=matchMedia("(pointer: coarse)").matches;
  let tapPad=null;
  const tapWanted=()=>{try{const v=localStorage.getItem("fk-tapbtns");return v==null?coarse:v==="1"}catch(e){return coarse}};
  const setTapPad=on=>{try{localStorage.setItem("fk-tapbtns",on?"1":"0")}catch(e){}if(on&&!tapPad)tapPad=setupTapPad(ui);if(!on&&tapPad){tapPad.remove();tapPad=null}};
  if(G.tapPad){if(tapWanted())tapPad=setupTapPad(ui)}
  else if(coarse)setupTouch(ui,G.actLabel||"Go",G.act2Label);
  const keyHint=el("div","keyhint hidden");ui.append(keyHint);
  const feedEl=el("div","feed hidden"),statusEl=el("div","status hidden");ui.append(feedEl,statusEl);
  // sound on/off, floating text, low-health glow, screen shake and minimap (shared by every game)
  const soundBtn=el("button","soundbtn");soundBtn.type="button";
  const setSoundLabel=()=>{const on=SFX.isOn();soundBtn.textContent=on?"🔊":"🔇";soundBtn.title=on?"Sound is on (click to mute)":"Sound is off (click to turn on)";soundBtn.setAttribute("aria-label",soundBtn.title)};
  soundBtn.onclick=e=>{e.stopPropagation();SFX.set(!SFX.isOn());setSoundLabel();soundBtn.blur()};setSoundLabel();rightBox.append(soundBtn);
  const popLayer=el("div","pops");const vig=el("div","vignette");root.append(vig);ui.append(popLayer);
  let pops=[];
  ctx.sfx=(name,o={})=>{let v=o.vol??1;if(o.x!=null&&ctx.has3D&&!is2D()){const d=Math.hypot(o.x-ctx.look.x,(o.z||0)-ctx.look.z);v*=Math.max(.12,1/(1+d/14))}SFX.play(name,v)};
  ctx.shake=a=>{ctx.shakeAmt=Math.max(ctx.shakeAmt||0,a)};
  ctx.vignette=a=>{vig.style.opacity=String(Math.max(0,Math.min(1,a)))};
  ctx.popText=(x,y,z,text,color="#fff",big=false)=>{if(!ctx.has3D||is2D()||pops.length>40)return;const d=el("div","ptxt"+(big?" big":""),text);d.style.color=color;popLayer.append(d);pops.push({d,x:x+(Math.random()-.5)*.6,y,z,t:0})};
  const _v=new THREE.Vector3();
  function updatePops(dt){pops=pops.filter(p=>{p.t+=dt;if(p.t>.9){p.d.remove();return false}_v.set(p.x,p.y+p.t*1.6,p.z).project(camera);const w=root.clientWidth,h=root.clientHeight;p.d.style.transform="translate("+((_v.x*.5+.5)*w)+"px,"+((-_v.y*.5+.5)*h)+"px) translate(-50%,-50%)";p.d.style.opacity=String(Math.min(1,(.9-p.t)*3));return true})}
  const mini=G.minimap?el("canvas","minimap hidden"):null;if(mini){ui.append(mini);ui.classList.add("hasmini")}
  function drawMinimap(){
    if(!mini)return;const show=session&&!session.done&&ctx.has3D&&!is2D();mini.classList.toggle("hidden",!show);if(!show)return;
    const m=G.minimap(session.state,session.me);if(!m)return;
    const S=mini.clientWidth||150,dpr=Math.min(2,devicePixelRatio||1);if(mini.width!==S*dpr){mini.width=mini.height=S*dpr}
    const g=mini.getContext("2d");g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,S,S);
    const pad=8,sc=(S/2-pad)/m.size,cx=m.center?m.center.x:0,cz=m.center?m.center.z:0,X=x=>S/2+(x-cx)*sc,Y=z=>S/2+(z-cz)*sc;
    g.fillStyle="rgba(15,18,23,.72)";g.strokeStyle="rgba(235,231,222,.25)";g.lineWidth=1.5;
    g.beginPath();if(m.round)g.arc(S/2,S/2,S/2-2,0,7);else g.roundRect(2,2,S-4,S-4,10);g.fill();g.stroke();
    if(m.area){g.fillStyle=m.area.fill||"rgba(235,231,222,.08)";g.strokeStyle=m.area.stroke||"rgba(235,231,222,.35)";g.beginPath();if(m.area.r!=null)g.arc(S/2,S/2,m.area.r*sc,0,7);else g.rect(X(-m.size),Y(-m.size),m.size*2*sc,m.size*2*sc);g.fill();g.stroke();
      if(m.area.hole){g.fillStyle="rgba(255,90,31,.5)";g.beginPath();g.arc(S/2,S/2,m.area.hole*sc,0,7);g.fill()}}
    for(const d of m.dots||[]){g.globalAlpha=d.a??1;g.fillStyle=d.c;g.beginPath();
      if(d.sq)g.rect(X(d.x)-d.r*sc,Y(d.z)-d.r*sc,d.r*2*sc,d.r*2*sc);else g.arc(X(d.x),Y(d.z),d.px??Math.max(1.5,d.r*sc),0,7);
      if(d.ring){g.lineWidth=d.lw||2;g.strokeStyle=d.ring;g.stroke()}else g.fill();
      if(d.me){g.fill();g.lineWidth=2;g.strokeStyle="#fff";g.stroke();if(d.dir!=null){g.beginPath();g.moveTo(X(d.x)+Math.sin(d.dir)*9,Y(d.z)+Math.cos(d.dir)*9);g.lineTo(X(d.x)+Math.sin(d.dir+2.5)*5,Y(d.z)+Math.cos(d.dir+2.5)*5);g.lineTo(X(d.x)+Math.sin(d.dir-2.5)*5,Y(d.z)+Math.cos(d.dir-2.5)*5);g.closePath();g.fillStyle="#fff";g.fill()}}}
    g.globalAlpha=1;
  }

  const myName=()=>(hasFK()&&FK.name()?(FK.displayName?FK.displayName():FK.name()):"Player").slice(0,26);
  const myCos=()=>hasFK()?FK.equipped():{};
  const myDiff=()=>hasFK()?FK.botDiff():"easy";
  const updCoins=()=>{const n=hasFK()&&FK.name();coinsTag.textContent=n?"Lv "+FK.levelLabel()+"   "+FK.coinsLabel()+" coins":"Not signed in"};
  const mapKey="fk-map-"+G.id;
  let mapIdx=Math.min(G.maps.length-1,Math.max(0,+(localStorage.getItem(mapKey)||0)||0));
  const modeKey="fk-mode-"+G.id;
  let modeIdx=G.modes?Math.min(G.modes.length-1,Math.max(0,+(localStorage.getItem(modeKey)||0)||0)):0;
  const maxP=()=>(G.modes&&G.modes[modeIdx].players)||G.maxPlayers;
  let net=null,session=null,errMsg="",preview=null,hl=null,replay=null;
  const btn=(t,c,f)=>{const b=el("button",c,t);b.onclick=f;return b};
  const dot=i=>{const d=el("span","dot");d.style.background=hex(COLORS[i]);return d};
  function show(build){panel.replaceChildren();panel.classList.remove("hidden");build(panel)}
  function setErr(m){errMsg=m;const e=panel.querySelector(".err");if(e)e.textContent=m}

  function botCos(diff,i){
    const pick=a=>a[(i*7+diff.length*3+Math.floor(Date.now()/86400000))%a.length];
    if(diff==="easy")return i%2?{hat:"cap",outfit:"o_tee"}:{shoes:"s_sneakers",outfit:pick(["o_scarf","o_tee"])};
    if(diff==="normal")return{hat:pick(["beanie","party","cap","h_chef","h_bunny","h_cat","h_headphones"]),face:i%2?pick(["shades","f_blush","f_clown"]):null,outfit:pick(["o_hoodie","o_overalls","o_jersey","o_tee"]),shoes:pick(["s_sneakers","s_hightops","s_rain"]),hands:i%2?"g_mitts":null};
    if(diff==="hard")return{hat:pick(["tophat","cowboy","horns","propeller","h_pirate","h_viking","h_wizard"]),face:pick(["shades","ninja","retro","f_mask","f_goggles"]),color:i%2?pick(["c_midnight","c_charcoal","c_grape"]):null,outfit:pick(["o_suit","o_lab","o_cape","o_armor"]),hands:pick(["g_boxing","g_claws","g_robot"]),shoes:pick(["s_boots","s_cowboy","s_skates"])};
    return{hat:pick(["crown","halo","h_astro"]),face:"cyber",color:pick(["c_gold","c_chrome","c_neon","c_rose"]),outfit:pick(["o_jetpack","o_wings","o_cape"]),hands:pick(["g_flame","g_magic","g_gold"]),shoes:pick(["s_rocket","s_gold"])};
  }
  function clearMatch(){
    if(ctx.has3D){if(ctx.match)scene.remove(ctx.match);ctx.fx.clear()}
    pops.forEach(p=>p.d.remove());pops=[];ctx.vignette&&ctx.vignette(0);ctx.shakeAmt=0;
    ctx.match=null;ctx.tick=[];
  }
  function newMatchView(players,me,st){
    clearMatch();
    if(ctx.has3D){ctx.match=new THREE.Group();scene.add(ctx.match);ctx.applyMap(G.maps[st.map]||G.maps[0])}
    return G.createView(ctx,players,me,st);
  }
  function makeState(players,map,diff){const e=hasFK()&&FK.event?FK.event():null;EVT=e?e.id:null;const st=G.init(players,map,modeIdx);st.wev=EVT;st.map=map;st.mode=modeIdx;st.diff=G.diffFor?G.diffFor(st,diff):diff;return st}
  function showPreview(){
    const players=Array.from({length:maxP()},(_,i)=>({name:i===0?myName():BOT_NAMES[i],human:i===0,cos:i===0?myCos():botCos(myDiff(),i)}));
    const st=makeState(players,mapIdx,myDiff());ctx.client=false;
    preview={st,view:newMatchView(players,0,st)};
  }
  function setMap(i){mapIdx=i;try{localStorage.setItem(mapKey,i)}catch(e){}preview=null;showPreview()}
  function mapPicker(p,onPick){
    if(G.maps.length<2)return;
    p.append(el("h2",null,"Map"));
    const row=el("div","seg");
    G.maps.forEach((m,i)=>row.append(btn(m.name,i===mapIdx?"on":"",()=>{setMap(i);onPick()})));
    p.append(row);
  }
  function modePicker(p,onPick){
    if(!G.modes||G.modes.length<2)return;
    p.append(el("h2",null,"Mode"));
    const row=el("div","seg");
    G.modes.forEach((m,i)=>row.append(btn(m.name,i===modeIdx?"on":"",()=>{modeIdx=i;try{localStorage.setItem(modeKey,i)}catch(e){}preview=null;showPreview();onPick()})));
    p.append(row,el("p","muted",G.modes[modeIdx].desc||""));
  }
  function gfxPicker(p,onPick){
    if(!ctx.has3D)return;
    p.append(el("h2",null,"Graphics"));
    const row=el("div","seg"),hi=ctx.gfxHigh();
    [["High",true],["Low",false]].forEach(([n,v])=>row.append(btn(n,v===hi?"on":"",()=>{ctx.setGfx(v?"high":"low");onPick()})));
    p.append(row,el("p","muted",hi?"Glow effects and sharp shadows. Pick Low if the game feels choppy.":"Faster on older computers. Pick High for glow effects."));
  }
  function viewPicker(p,onPick){
    if(!G.dual)return;
    p.append(el("h2",null,"View"));
    const row=el("div","seg");
    ["2D","3D"].forEach(v=>row.append(btn(v,v===ctx.view?"on":"",()=>{setView(v);onPick()})));
    p.append(row,el("p","muted","You can switch anytime during a game with the V key."));
  }
  function botInfo(p,onPick){
    if(!G.hasBots)return;
    const lvl=hasFK()&&FK.name()?FK.levelLabel():1;
    if(hasFK()&&FK.canPickBots()){
      p.append(el("p","muted","Level "+lvl+". "+(hasFK()&&FK.isOwner()?"You choose the bots.":"You've passed level 100, so you choose the bots.")));
      const row=el("div","seg");
      ["easy","normal","hard","extreme"].forEach(d=>row.append(btn(DIFF_NAME[d],d===FK.botDiff()?"on":"",()=>{FK.setBotPref(d);preview=null;onPick()})));
      p.append(row);
    }else{
      const d=myDiff();
      p.append(el("p","muted","Level "+lvl+". Bots: "+DIFF_NAME[d]+(hasFK()&&FK.name()?". They get tougher as you level up.":". Sign in to level up.")));
    }
  }
  function menu(){
    if(!session&&!preview)showPreview();
    show(p=>{
      p.append(el("h1",null,G.title),el("p",null,G.howTo),el("p","keys",G.controls));
      {const e=hasFK()&&FK.event?FK.event():null;if(e)p.append(el("p","evline",e.icon+" Weekend event: "+e.name+". "+e.desc))}
      if(G.keyGuide||G.rules){
        const how=el("details","how");how.open=!!G.openHow;how.append(el("summary",null,"How to play"));
        if(G.keyGuide){const kg=el("div","kguide");G.keyGuide.forEach(([ks,label])=>{const row=el("div","krow"),caps=el("span","caps");ks.forEach((k,i)=>{if(k==="/")caps.append(el("span","or","or"));else if(k==="then")caps.append(el("span","or","then"));else caps.append(el("kbd",null,k))});row.append(caps,el("span",null,label));kg.append(row)});how.append(el("p","sub2","With a keyboard"),kg)}
        if(G.tapPad)how.append(el("p","sub2","With a touch screen or mouse"),el("p",null,"Turn on the big buttons below. Tap ◀ Left, then Right ▶, then Left again, back and forth as fast as you can to run. Tap Jump to hop over hurdles."));
        if(G.rules){const ul=el("ul","rules");G.rules.forEach(r=>ul.append(el("li",null,r)));how.append(el("p","sub2","Rules"),ul)}
        p.append(how);
      }
      if(G.tapPad){
        const lab=el("label","tapopt"),cb=el("input");cb.type="checkbox";cb.checked=!!tapPad;cb.onchange=()=>setTapPad(cb.checked);
        lab.append(cb,document.createTextNode(" Show big on-screen buttons (for phones, tablets, or a mouse)"));p.append(lab);
      }
      modePicker(p,menu);botInfo(p,menu);mapPicker(p,menu);viewPicker(p,menu);gfxPicker(p,menu);
      const row=el("div","btns");row.append(btn(G.online?"Play vs bots":"Play","solid",startSolo));p.append(row);
      if(G.online){
        p.append(el("h2",null,"Play online"),el("p","muted","Browse open servers and jump in, or create your own room. Empty spots are filled with bots."));
        const r2=el("div","btns");r2.append(btn("Browse servers","",serversView),btn("Quick join","",quickJoin),btn("Create room","",()=>createRoom(0)));
        const pl=el("label","tapopt"),pc=el("input");pc.type="checkbox";pc.checked=isPublic();pc.onchange=()=>{try{localStorage.setItem("fk-public",pc.checked?"1":"0")}catch(e){}};
        pl.append(pc,document.createTextNode(" Show rooms I create on the server list (anyone can join)"));p.append(r2,pl);
        const inp=el("input");inp.placeholder="CODE";inp.maxLength=4;inp.setAttribute("aria-label","Room code");inp.autocomplete="off";
        const jb=btn("Join","",()=>{const c=inp.value.trim().toUpperCase();if(c.length!==4){setErr("Enter the 4-letter room code.");return}joinRoom(c)});
        inp.addEventListener("keydown",e=>{if(e.key==="Enter")jb.click()});
        const jr=el("div","join");jr.append(el("span","muted","Have a code?"),inp,jb);p.append(jr);
      }
      p.append(el("p","err",errMsg));errMsg="";
    });
  }
  function roomView(){
    if(!net)return;
    if(!session&&!preview)showPreview();
    show(p=>{
      p.append(el("h1",null,G.title),el("p","muted","Room code"),el("div","code",net.code));
      p.append(el("p","muted",net.role==="host"&&net.pub?"Your room is on the server list, so anyone can join. Friends can also type this code under Join.":"Friends open "+G.title+" on this site, choose Join, and type this code."));
      if(net.role==="host")pushInfo();
      const names=net.role==="host"?net.lobby.map(l=>l.name):(net.names||[]);
      const ul=el("ul","slots");
      for(let i=0;i<maxP();i++){
        const li=el("li",names[i]?null:"empty");li.append(dot(i),document.createTextNode(names[i]?names[i]+(i===0?" (host)":""):"Open spot, a bot will play here"));
        if(net.role==="client"&&i===net.mySlot)li.classList.add("me");ul.append(li);
      }
      p.append(ul);
      if(net.role==="host"){modePicker(p,()=>{cleanLobby();sendLobby();roomView()});botInfo(p,roomView);mapPicker(p,()=>{sendLobby();roomView()})}
      else{
        if(net.map!=null&&G.maps[net.map])p.append(el("p","muted",(G.modes&&net.mode!=null&&G.modes[net.mode]?"Mode: "+G.modes[net.mode].name+". ":"")+"Map: "+G.maps[net.map].name+(G.hasBots&&net.diff?". Bots: "+DIFF_NAME[net.diff]+" (the host's level sets this).":"")));
        p.append(el("p",null,"Waiting for the host to start the game."));
      }
      if(window.FKCloud&&FKCloud.on&&FKCloud.isLinked&&FKCloud.isLinked()){
        const box=el("div","invite");const ib=btn("👥 Invite friends","",async()=>{
          box.replaceChildren(el("p","muted","Looking for friends who are online…"));
          let list=[];try{list=await FKCloud.onlineFriends()}catch(e){}
          box.replaceChildren();if(!list.length){box.append(el("p","muted","None of your friends are online right now. Add friends on your Profile page."));return}
          list.forEach(f=>{const r=el("div","frow");const b=btn("Invite","",async()=>{b.disabled=true;b.textContent=await FKCloud.invite(f.uid,{game:G.id,title:G.title,code:net.code,page:location.pathname})?"Invited ✓":"Couldn't send"});r.append(el("span",null,f.name+(f.title?" · in "+f.title:"")),b);box.append(r)});
        });box.append(ib);p.append(box);
      }
      viewPicker(p,roomView);gfxPicker(p,roomView);
      const row=el("div","btns");if(net.role==="host")row.append(btn("Start game","solid",hostStart));
      row.append(btn("Leave room","",leave));p.append(row,el("p","err",errMsg));errMsg="";
    });
  }
  function endSession(){
    if(replay)endReplay();hl=null;
    session=null;preview=null;clearMatch();
    board.classList.add("hidden");timer.classList.add("hidden");banner.classList.add("hidden");keyHint.classList.add("hidden");feedEl.classList.add("hidden");statusEl.classList.add("hidden");ui.classList.remove("playing");
  }
  function leave(){
    stopRegistry();stopBrowse();
    const n=net;net=null;if(n&&n.peer){try{n.peer.destroy()}catch(e){}}
    endSession();menu();
  }
  function beginMatch(players,me,st,role){
    preview=null;ctx.client=role==="client";EVT=st.wev||null;hl={buf:[],t:0,best:null,last:null,pend:null};
    const view=newMatchView(players,me,st);
    session={players,me,state:st,role,view,acc:0,sendT:0,hudT:0,done:false,bots:{}};
    panel.classList.add("hidden");ui.classList.add("playing");board.classList.remove("hidden");timer.classList.remove("hidden");
    if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
    if(ctx.has3D){const f=G.focus(st,me);ctx.look.set(f.x,f.y||0,f.z)}
  }
  function startSolo(){
    const diff=myDiff();
    const players=[{name:myName(),human:true,cos:myCos()}];
    for(let i=1;i<maxP();i++)players.push({name:BOT_NAMES[i],human:false,cos:botCos(diff,i)});
    beginMatch(players,0,makeState(players,mapIdx,diff),"solo");
  }
  function showResults(){
    const s=session;s.done=true;ui.classList.remove("playing");keyHint.classList.add("hidden");feedEl.classList.add("hidden");statusEl.classList.add("hidden");
    const order=G.results(s.state),rank=order.indexOf(s.me),coins=G.reward(s.state,s.me,rank);
    ctx.vignette(0);
    {let w=rank===0;try{if(G.stats){const st=G.stats(s.state,s.me,rank);if(st&&st.win!=null)w=!!st.win||(G.id==="runner")}}catch(e){}
     if(G.endSound)ctx.sfx(G.endSound);setTimeout(()=>{ctx.sfx(w?"win":"lose");if(coins>0)setTimeout(()=>ctx.sfx("coin"),500)},G.endSound?700:150)}
    const sum=G.summary?G.summary(s.state,s.me):null;
    let earned="No coins this time.";
    if(coins>0)earned=hasFK()&&FK.add(coins)?"+"+coins+" coins":"Sign in on the home page to earn coins and XP.";
    const xp=G.xp?G.xp(s.state,s.me,rank):20+([30,15,8][rank]||4);
    const lv=hasFK()?FK.addXP(xp):null;
    let awards=[];
    if(hasFK()&&FK.name()&&FK.track){try{const ev=Object.assign({win:rank===0?1:0},G.stats?G.stats(s.state,s.me,rank):{});ev.xp=xp;awards=FK.track(G.id,ev)}catch(e){console.warn(e)}}
    // ranked: online matches with at least 2 real players
    const humans=s.players.filter(pl=>pl.human).length;let rk=null;
    if(s.role!=="solo"&&humans>=2&&hasFK()&&FK.rankResult){try{rk=FK.rankResult(rank,humans)}catch(e){console.warn(e)}}
    if(hl&&hl.pend)finishHighlight();
    updCoins();
    show(s.resultsBuild=p=>{
      p.append(el("h1",null,sum?sum.title:(rank===0?"You win!":"You placed "+ord(rank+1))));
      if(sum)sum.lines.forEach(l=>p.append(el("p",null,l)));
      if(!sum||sum.list){
        const ol=el("ul","slots");
        order.forEach((i,r)=>{const li=el("li",i===s.me?"me":null);li.append(el("span",null,ord(r+1)),dot(i),document.createTextNode(s.players[i].name),el("span","val",G.resultText?G.resultText(s.state,i):""));ol.append(li)});
        p.append(ol);
      }
      p.append(el("p","earn",earned+(lv?"   +"+lv.gained+" XP":"")));
      if(awards.length){const ul=el("ul","awards");awards.forEach(a=>{const li=el("li",a.kind);li.append(el("span",null,a.text));if(a.coins)li.append(el("span","val","+"+a.coins+" coins"));ul.append(li)});p.append(ul)}
      if(rk){const line=el("p","rankline");line.append(el("span","rkb",rk.after.icon+" "+rk.after.name),document.createTextNode(" Ranked "+(rk.delta>0?"+":"")+rk.delta+" RP ("+rk.rp+" RP)"));line.style.setProperty("--rk",rk.after.col);p.append(line);if(rk.up)p.append(el("p","lvlup","Rank up! You're now "+rk.after.name+"."))}
      if(G.after){const extra=G.after(s.state,s.me,rank);if(extra)p.append(el("p","muted",extra))}
      if(lv&&lv.after>lv.before){
        p.append(el("p","lvlup","Level up! You're now level "+lv.after+"."));
        const d0=FK.diffForLevel(lv.before),d1=FK.diffForLevel(lv.after);
        if(lv.after>100&&lv.before<=100)p.append(el("p","muted","You passed level 100. You can now choose Easy, Normal, Hard, or Extreme bots."));
        else if(d0!==d1&&G.hasBots)p.append(el("p","muted","Bots will now play on "+DIFF_NAME[d1]+"."));
      }
      const row=el("div","btns");
      if(hl&&hl.best)p.append(btn("▶ Watch your highlight","hlbtn",playHighlight));
      if(s.role==="solo")row.append(btn((G.againLabel&&G.againLabel(s.state,s.me,rank))||"Play again","solid",startSolo),btn("Menu","",()=>{endSession();menu()}));
      else if(s.role==="host")row.append(btn("Play again","solid",hostStart),btn("Back to room","",()=>{endSession();cleanLobby();sendLobby();roomView()}));
      else{p.append(el("p","muted","Waiting for the host to start another round."));row.append(btn("Leave room","",leave))}
      p.append(row);
    });
  }
  /* ---------- replay highlights: keeps the last few seconds of the match and saves your best moment ---------- */
  const snap=st=>{try{return structuredClone(st)}catch(e){return JSON.parse(JSON.stringify(st))}};
  function recordHighlight(s,dt){
    if(!G.highlight||!hl)return;
    hl.t+=dt;if(hl.t<.05)return;hl.t=0;
    hl.buf.push(snap(s.state));if(hl.buf.length>150)hl.buf.shift();
    let v=0;try{v=+G.highlight(s.state,s.me)||0}catch(e){}
    if(hl.last!=null&&v>hl.last){const gain=v-hl.last;if(!hl.pend||gain>=hl.pend.gain)hl.pend={gain,need:30}}
    hl.last=v;
    if(hl.pend&&--hl.pend.need<=0)finishHighlight();
  }
  function finishHighlight(){const P=hl.pend;hl.pend=null;if(!P||hl.buf.length<10)return;if(!hl.best||P.gain>=hl.best.gain)hl.best={gain:P.gain,frames:hl.buf.slice(-140)}}
  function playHighlight(){
    if(!session||!hl||!hl.best)return;
    replay={frames:hl.best.frames,t0:performance.now()};panel.classList.add("hidden");
    banner.textContent="▶ HIGHLIGHT · tap or press any key to skip";banner.classList.remove("hidden");banner.classList.add("replay");
    const stop=()=>endReplay();setTimeout(()=>{addEventListener("keydown",stop,{once:true});root.addEventListener("pointerdown",stop,{once:true})},300);replay.stop=stop;
  }
  function endReplay(){
    if(!replay)return;const r=replay;replay=null;removeEventListener("keydown",r.stop);root.removeEventListener("pointerdown",r.stop);
    banner.classList.add("hidden");banner.classList.remove("replay");
    if(session&&session.resultsBuild)show(session.resultsBuild);
  }

  function drawHud(){
    const s=session,h=G.hud(s.state,s.me,s.players);
    board.replaceChildren(...h.rows.map(r=>{
      const li=el("li",r.slot===s.me?"me":null);if(r.dim)li.classList.add("dim");
      li.append(dot(r.slot),el("span","nm",s.players[r.slot].name),el("span","val",r.text));return li;
    }));
    timer.textContent=h.timer||"";timer.classList.toggle("hidden",!h.timer);
    banner.textContent=h.banner||"";banner.classList.toggle("hidden",!h.banner);
    if(h.feed&&h.feed.length){feedEl.replaceChildren(...h.feed.map(t=>el("div",null,t)));feedEl.classList.remove("hidden")}else feedEl.classList.add("hidden");
    if(h.status){statusEl.replaceChildren(...[].concat(h.status).map(t=>el("span",null,t)));statusEl.classList.remove("hidden")}else statusEl.classList.add("hidden");
    const hk=tapPad?h.tapHint:h.keys;
    if(hk){
      if(typeof hk==="string"){keyHint.replaceChildren(el("span","hk",hk))}
      else{keyHint.replaceChildren(...hk.keys.map((k,i)=>{const kb=el("kbd",i===hk.on?"lit":null,k);return kb}),el("span","hk",hk.label||""))}
      keyHint.classList.remove("hidden");
    }else keyHint.classList.add("hidden");
  }
  function botInput(s,i,dt){
    const sk=SKILL[s.diff]||SKILL.normal;
    if(G.rawBots)return G.bot(s,i,sk,dt)||ZERO;
    const b=session.bots[i]||(session.bots[i]={t:0,inp:ZERO,pulse:false});
    b.t-=dt;
    if(b.t<=0){b.inp=G.bot(s,i,sk)||ZERO;b.t=sk.react*(.6+Math.random()*.8);b.pulse=true}
    const out={x:b.inp.x*sk.speed,z:b.inp.z*sk.speed,act:b.pulse&&!!b.inp.act,act2:!!b.inp.act2,aim:b.inp.aim,tp:0,jp:0};
    b.pulse=false;return out;
  }

  /* ----- online rooms ----- */
  const peerId=code=>"fourkeys-"+G.id+"-"+code;
  const broadcast=m=>{if(net&&net.lobby)net.lobby.forEach(l=>{if(l.conn&&l.conn.open)l.conn.send(m)})};
  const sendLobby=()=>{if(!net||!net.lobby)return;const names=net.lobby.map(l=>l.name);net.lobby.forEach((l,i)=>{if(l.conn&&l.conn.open)l.conn.send({t:"lobby",names,you:i,map:mapIdx,mode:modeIdx,diff:myDiff()})})};
  const cleanLobby=()=>{net.lobby=net.lobby.filter(l=>!l.conn||l.conn.open);while(net.lobby.length>maxP()){const l=net.lobby.pop();if(l.conn&&l.conn.open){l.conn.send({t:"full"})}}};
  function createRoom(tries,pub){
    if(!window.Peer){setErr("Online play couldn't load. Check your internet connection and refresh the page.");return}
    const code=Array.from({length:4},()=>CODE_CHARS[Math.floor(Math.random()*CODE_CHARS.length)]).join("");
    stopBrowse();
    const peer=new Peer(peerId(code),PEER_OPTS);
    net={peer,role:"host",code,pub:pub??isPublic(),lobby:[{name:myName(),conn:null,cos:myCos()}],inputs:{},slotConn:new Map()};
    show(p=>p.append(el("h1",null,G.title),el("p",null,"Creating your room…")));
    peer.on("open",()=>{if(net&&net.peer===peer){if(net.pub)startRegistry();roomView()}});
    peer.on("disconnected",()=>{if(net&&net.peer===peer&&!peer.destroyed)peer.reconnect()});
    peer.on("error",e=>{
      if(!net||net.peer!==peer)return;
      if(e.type==="unavailable-id"&&tries<4){const pb=net.pub;net=null;peer.destroy();createRoom(tries+1,pb);return}
      if(!session){setErr("Online play isn't working right now ("+e.type+"). Try again in a moment.");leave()}
    });
    peer.on("connection",conn=>{
      conn.on("data",m=>hostData(conn,m));
      conn.on("close",()=>{if(net&&net.peer===peer)hostDrop(conn)});
    });
  }
  function cleanCos(c){const o={};if(c&&typeof c==="object"&&hasFK())for(const t of(FK.SLOTS||["hat","face","color"])){const it=FK.cosItem(c[t]);if(it&&it.type===t)o[t]=it.id}return o}
  function hostData(conn,m){
    if(!net||!m)return;
    if(m.t==="hello"){
      if(net.lobby.some(l=>l.conn===conn))return;
      if(session){conn.send({t:"busy"});return}
      cleanLobby();
      if(net.lobby.length>=maxP()){conn.send({t:"full"});return}
      net.lobby.push({name:String(m.name||"Player").slice(0,26),conn,cos:cleanCos(m.cos)});sendLobby();roomView();
    }else if(m.t==="i"&&m.in){
      const i=net.slotConn.get(conn),c=v=>Math.max(-1,Math.min(1,+v||0));
      if(i!=null)net.inputs[i]={x:c(m.in.x),z:c(m.in.z),act:!!m.in.act,act2:!!m.in.act2,tp:Math.max(0,+m.in.tp||0),jp:Math.max(0,+m.in.jp||0)};
    }
  }
  function hostDrop(conn){
    if(session&&net.slotConn.has(conn)){const i=net.slotConn.get(conn);session.players[i].human=false;session.players[i].name+=" (bot)";net.slotConn.delete(conn)}
    net.lobby=net.lobby.filter(l=>l.conn!==conn);
    if(!session){sendLobby();roomView()}
  }
  function hostStart(){
    if(!net)return;cleanLobby();
    const diff=myDiff(),players=[];
    for(let i=0;i<maxP();i++){const L=net.lobby[i];players.push(L?{name:L.name,human:true,cos:L.cos||{}}:{name:BOT_NAMES[i],human:false,cos:botCos(diff,i)})}
    net.slotConn=new Map();net.inputs={};
    net.lobby.forEach((L,i)=>{if(L.conn)net.slotConn.set(L.conn,i)});
    const st=makeState(players,mapIdx,diff);
    net.lobby.forEach((L,i)=>{if(L.conn&&L.conn.open)L.conn.send({t:"start",players,slot:i,st})});
    beginMatch(players,0,st,"host");pushInfo();
  }
  function joinRoom(code){
    stopBrowse();
    if(!window.Peer){setErr("Online play couldn't load. Check your internet connection and refresh the page.");return}
    const peer=new Peer(PEER_OPTS);
    net={peer,role:"client",code,names:[]};
    show(p=>p.append(el("h1",null,G.title),el("p",null,"Joining room "+code+"…")));
    let opened=false;
    const fail=m=>{if(net&&net.peer===peer){setErr(m);leave()}};
    const to=setTimeout(()=>{if(!opened)fail("Couldn't reach that room. Check the code and try again.")},15000);
    peer.on("open",()=>{
      if(!net||net.peer!==peer)return;
      const conn=peer.connect(peerId(code),{reliable:true});net.conn=conn;
      conn.on("open",()=>{opened=true;clearTimeout(to);conn.send({t:"hello",name:myName(),cos:myCos()})});
      conn.on("data",clientData);
      conn.on("close",()=>{if(net&&net.conn===conn)fail("The host left the room.")});
    });
    peer.on("error",e=>{
      if(e.type==="peer-unavailable")fail("No room with that code. Check it and try again.");
      else if(!session)fail("Online play isn't working right now ("+e.type+"). Try again in a moment.");
    });
  }
  function clientData(m){
    if(!net||!m)return;
    if(m.t==="lobby"){
      net.names=m.names;net.mySlot=m.you;net.diff=m.diff;
      if(G.modes&&m.mode!=null&&net.mode!==m.mode&&!session){net.mode=m.mode;modeIdx=Math.min(G.modes.length-1,m.mode|0);preview=null}
      if(net.map!==m.map&&!session){net.map=m.map;mapIdx=Math.min(G.maps.length-1,m.map|0);preview=null}
      if(session)endSession();roomView();
    }
    else if(m.t==="full"){setErr("That room is full.");leave()}
    else if(m.t==="busy"){setErr("That room is in the middle of a game. Try again when the round ends.");leave()}
    else if(m.t==="start"){net.mySlot=m.slot;beginMatch(m.players,m.slot,m.st,"client")}
    else if(m.t==="s"&&session&&session.role==="client")session.state=m.st;
  }
  /* ----- server list -----
     There is no always-on server: rooms are hosted by players. The first public host takes a shared
     "server list" address for this game and keeps the list; other public hosts report their room to it.
     If that host leaves, another host takes over the list. Players browsing connect to it to see the rooms. */
  const regId=()=>"fourkeys-"+G.id+"-servers";
  const isPublic=()=>{try{return localStorage.getItem("fk-public")!=="0"}catch(e){return true}};
  let reg=null,browse=null;
  function roomInfo(){if(!net||net.role!=="host"||!net.pub)return null;return{code:net.code,host:myName(),mode:G.modes?modeIdx:0,map:mapIdx,n:net.lobby.length,max:maxP(),playing:!!session&&!session.done}}
  function cleanRoom(r){if(!r||typeof r!=="object"||!/^[A-Z0-9]{4}$/.test(String(r.code)))return null;return{code:String(r.code),host:String(r.host||"Player").slice(0,20),mode:Math.max(0,r.mode|0),map:Math.max(0,r.map|0),n:Math.max(0,Math.min(8,r.n|0)),max:Math.max(1,Math.min(8,r.max|0)),playing:!!r.playing,ts:Date.now()}}
  function pushInfo(){if(!reg)return;const info=roomInfo();if(!info)return;if(reg.isReg)reg.rooms.set(info.code,{...info,ts:Date.now()});else if(reg.conn&&reg.conn.open)reg.conn.send({t:"reg",room:info})}
  function startRegistry(){
    stopRegistry();if(!window.Peer)return;
    const A={peer:null,isReg:false,conn:null,rooms:new Map(),timer:null};reg=A;
    const become=()=>{
      if(reg!==A)return;const p=new Peer(regId(),PEER_OPTS);A.peer=p;
      p.on("open",()=>{if(reg!==A){p.destroy();return}A.isReg=true;pushInfo()});
      p.on("connection",c=>{c.on("data",m=>{
        if(!m)return;
        if(m.t==="reg"){const r=cleanRoom(m.room);if(r){A.rooms.set(r.code,r);c.roomCode=r.code}}
        else if(m.t==="unreg")A.rooms.delete(String(m.code));
        else if(m.t==="list"){pushInfo();const now=Date.now();for(const [k,r] of A.rooms)if(now-r.ts>13000)A.rooms.delete(k);c.send({t:"rooms",list:[...A.rooms.values()]})}
      });c.on("close",()=>{if(c.roomCode)A.rooms.delete(c.roomCode)})});
      p.on("disconnected",()=>{if(!p.destroyed)p.reconnect()});
      p.on("error",e=>{if(reg!==A)return;if(e.type==="unavailable-id"){p.destroy();member()}});
    };
    const member=()=>{
      if(reg!==A)return;A.isReg=false;const p=new Peer(PEER_OPTS);A.peer=p;
      p.on("open",()=>{if(reg!==A){p.destroy();return}const c=p.connect(regId(),{reliable:true});A.conn=c;
        c.on("open",pushInfo);c.on("close",()=>{if(reg!==A)return;A.conn=null;p.destroy();setTimeout(become,400+Math.random()*1600)})});
      p.on("error",e=>{if(reg!==A)return;if(e.type==="peer-unavailable"){p.destroy();setTimeout(become,300+Math.random()*1200)}});
    };
    become();A.timer=setInterval(pushInfo,4000);
  }
  function stopRegistry(){const A=reg;reg=null;if(!A)return;clearInterval(A.timer);try{if(A.conn&&A.conn.open&&net)A.conn.send({t:"unreg",code:net.code})}catch(e){}setTimeout(()=>{try{A.peer&&A.peer.destroy()}catch(e){}},200)}
  function fetchRooms(cb){
    // asks the server list once; cb(list) or cb(null) if nobody is hosting it right now
    if(!window.Peer){cb(null);return}
    if(!browse){const B={peer:new Peer(PEER_OPTS),conn:null,ready:false,waiting:[]};browse=B;
      B.peer.on("open",()=>{if(browse!==B)return;const c=B.peer.connect(regId(),{reliable:true});B.conn=c;
        c.on("open",()=>{B.ready=true;B.waiting.splice(0).forEach(f=>f())});
        c.on("data",m=>{if(m&&m.t==="rooms"&&B.cb){const f=B.cb;B.cb=null;f((m.list||[]).map(cleanRoom).filter(Boolean))}});
        c.on("close",()=>{if(browse===B){browse=null;try{B.peer.destroy()}catch(e){}}})});
      B.peer.on("error",e=>{if(browse!==B)return;browse=null;try{B.peer.destroy()}catch(x){}const f=B.cb;B.cb=null;B.waiting.splice(0);if(f)f(e.type==="peer-unavailable"?[]:null)})}
    const B=browse;B.cb=cb;
    const ask=()=>{if(B.conn&&B.conn.open)B.conn.send({t:"list"})};
    if(B.ready)ask();else B.waiting.push(ask);
    setTimeout(()=>{if(B.cb===cb){B.cb=null;cb(browse===B&&B.ready?null:[])}},8000);
  }
  function stopBrowse(){clearInterval(stopBrowse.t);const B=browse;browse=null;if(B)try{B.peer.destroy()}catch(e){}}
  function serversView(){
    if(!session&&!preview)showPreview();
    let listEl,info;
    show(p=>{
      p.append(el("h1",null,G.title+" servers"),el("p","muted","Open rooms hosted by other players right now. Pick one to join."));
      info=el("p","muted","Looking for servers…");listEl=el("ul","servers");
      const row=el("div","btns");row.append(btn("Quick join","solid",quickJoin),btn("Create a room","",()=>createRoom(0,true)),btn("Back","",()=>{stopBrowse();menu()}));
      p.append(info,listEl,row,el("p","err",errMsg));errMsg="";
    });
    let lastKey="";
    const draw=list=>{
      if(!listEl||!listEl.isConnected)return;
      if(list===null){if(!lastKey)info.textContent="Couldn't reach the server list. Check your internet and try again.";return}
      const key=JSON.stringify(list.map(r=>[r.code,r.n,r.max,r.playing,r.mode,r.map]));if(key===lastKey)return;lastKey=key;
      listEl.replaceChildren();
      if(!list.length){info.textContent="No open servers right now. Create a room and others will see it here.";return}
      info.textContent=list.length+(list.length===1?" server":" servers")+" open.";
      list.sort((a,b)=>(a.playing-b.playing)||(b.n-a.n)).forEach(r=>{
        const li=el("li",r.playing?"busy":null),full=r.n>=r.max;
        const t=el("div","sv");t.append(el("b",null,r.host+"'s room"),el("span","muted",(G.modes&&G.modes[r.mode]?G.modes[r.mode].name+" · ":"")+(G.maps[r.map]?G.maps[r.map].name:"")));
        li.append(t,el("span","cnt",r.playing?"In a game":r.n+" / "+r.max));
        const b=btn(r.playing?"Wait":full?"Full":"Join",r.playing||full?"":"solid",()=>joinRoom(r.code));if(r.playing||full)b.disabled=true;li.append(b);listEl.append(li);
      });
    };
    const tick=()=>{if(!listEl||!listEl.isConnected){stopBrowse();return}fetchRooms(draw)};
    tick();clearInterval(stopBrowse.t);stopBrowse.t=setInterval(tick,3000);
  }
  function quickJoin(){
    show(p=>p.append(el("h1",null,G.title),el("p",null,"Finding a server…")));
    fetchRooms(list=>{const open=(list||[]).filter(r=>!r.playing&&r.n<r.max).sort((a,b)=>b.n-a.n);
      setTimeout(()=>{if(open.length)joinRoom(open[0].code);else{stopBrowse();createRoom(0,true)}},0)});
  }
  addEventListener("pagehide",()=>{stopRegistry();stopBrowse();if(net&&net.peer)net.peer.destroy()});

  /* ----- main loop ----- */
  let last=performance.now(),idle=0,presT=0;
  function frame(now){
    requestAnimationFrame(frame);
    const dt=Math.min(.05,(now-last)/1000);last=now;
    const s=session;
    if(s){
      if(s.role!=="client"&&!s.state.over){
        s.acc+=dt;let n=0;
        while(s.acc>=1/60&&n<5){
          s.acc-=1/60;n++;
          const ins=s.players.map((p,i)=>i===s.me?readInput():p.human?((net&&net.inputs[i])||ZERO):botInput(s.state,i,1/60));
          G.step(s.state,1/60,ins);
        }
      }
      s.sendT+=dt;
      if(s.sendT>=.05){
        s.sendT=0;
        if(s.role==="host")broadcast({t:"s",st:s.state});
        else if(s.role==="client"&&net&&net.conn&&net.conn.open)net.conn.send({t:"i",in:readInput()});
      }
      let rs=s.state;
      if(replay){const i=Math.max(0,Math.floor((now-replay.t0)/50));if(i>=replay.frames.length){rs=replay.frames[replay.frames.length-1];endReplay()}else rs=replay.frames[i]}
      else{
        if(G.introBeeps){const t=s.state.t,pt=s.prevT??t;for(const k of [1,2,3])if(pt<k&&t>=k)ctx.sfx(k<3?"beep":"go");s.prevT=t}
        if(!s.done)recordHighlight(s,dt);
      }
      G.render(ctx,rs,dt,s.view,s.me);
      if(ctx.has3D&&!is2D()){
        if(G.camera)G.camera(ctx,rs,s.me,dt);
        else{
          const f=G.focus(rs,s.me),k=1-Math.exp(-4.5*dt),o=G.camOffset||{y:15,z:12};
          ctx.look.x+=(f.x-ctx.look.x)*k;ctx.look.y+=((f.y||0)-ctx.look.y)*k;ctx.look.z+=(f.z-ctx.look.z)*k;
          camera.position.set(ctx.look.x,ctx.look.y+o.y,ctx.look.z+o.z);camera.lookAt(ctx.look.x,ctx.look.y+.6,ctx.look.z);
        }
        if(ctx.shakeAmt>0){const a=ctx.shakeAmt;camera.position.x+=(Math.random()-.5)*a;camera.position.y+=(Math.random()-.5)*a*.6;camera.position.z+=(Math.random()-.5)*a;ctx.shakeAmt=Math.max(0,a-dt*a*6-dt*.4)}
        updatePops(dt);drawMinimap();
      }
      s.hudT-=dt;if(s.hudT<=0&&!replay){s.hudT=.1;drawHud()}
      if(s.state.over&&!s.done)showResults();
    }else if(preview){
      if(ctx.has3D&&!is2D()){
        idle+=dt*.07;const c=G.idleCam||{r:27,y:15};
        camera.position.set(Math.sin(idle)*c.r,c.y,Math.cos(idle)*c.r+(c.z||0));ctx.look.set(0,0,c.z||0);camera.lookAt(ctx.look);
      }
      G.render(ctx,preview.st,dt,preview.view,0);
    }
    for(const f of ctx.tick)f(dt,now);
    presT-=dt;if(presT<=0){presT=1;const old=JSON.stringify(window.FKPresence||{});window.FKPresence={game:G.id,title:G.title,page:location.pathname,code:net&&net.code||null,host:!!(net&&net.role==="host"),open:!!(net&&net.role==="host"&&!(session&&!session.done)&&net.lobby.length<maxP()),playing:!!(session&&!session.done)};if(JSON.stringify(window.FKPresence)!==old)dispatchEvent(new Event("fk-presence"))}
    if(ctx.has3D&&!is2D()){
      ctx.env.sun.position.set(ctx.look.x+12,ctx.look.y+26,ctx.look.z+10);ctx.env.sun.target.position.copy(ctx.look);
      for(const f of ctx.onFrame)f(dt,now);
      ctx.fx.update(dt);
      if(ctx.composer)ctx.composer.render(dt);else renderer.render(scene,camera);
      if(session&&ctx.composer&&gfxPref()==="auto"){perfT+=dt;perfN++;if(perfT>5){if(perfN/perfT<26){try{localStorage.setItem(gfxKey+"-autolow","1")}catch(e){}applyGfx()}perfT=0;perfN=0}}
    }
  }
  updCoins();menu();requestAnimationFrame(frame);
  // links from a friend's invite or the friends list: games/x.html?room=CODE
  {const q=new URLSearchParams(location.search).get("room");if(q&&/^[A-Z0-9]{4}$/i.test(q)&&G.online)setTimeout(()=>joinRoom(q.toUpperCase()),300)}
}
