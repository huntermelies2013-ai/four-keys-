// Sky Hopper: flap through the gaps between floating sky pillars. One button.
import * as THREE from "three";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";

const $=id=>document.getElementById(id);
const GRAV=26,FLAP=8.4,GAPX=9,R=.48,PR=1,TOP=9,SEA=-6.2;
const cv=$("c"),sky=$("sky");
const renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();
scene.environment=new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.04).texture;
const camera=new THREE.PerspectiveCamera(40,1,.1,600);
const Sm=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.7,...o});
const tex=(fn,S=256,rep)=>{const c=document.createElement("canvas");c.width=c.height=S;fn(c.getContext("2d"),S);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...rep)}return t};

// sky: sunset gradient with a big sun
scene.background=tex((x,S)=>{const g=x.createLinearGradient(0,0,0,S);g.addColorStop(0,"#3a4ab8");g.addColorStop(.45,"#b884d8");g.addColorStop(.75,"#ffb08a");g.addColorStop(1,"#ffd8a0");x.fillStyle=g;x.fillRect(0,0,S,S)},512);
scene.fog=new THREE.Fog(0xf0b8b0,60,230);
scene.add(new THREE.HemisphereLight(0xffe8f0,0x6a5a9a,1.1));
const sun=new THREE.DirectionalLight(0xfff0d8,2.2);sun.position.set(-8,16,14);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-16,right:16,top:14,bottom:-10,near:1,far:60});scene.add(sun,sun.target);
const sunDisc=new THREE.Mesh(new THREE.CircleGeometry(16,48),new THREE.MeshBasicMaterial({color:0xffe2a8,fog:false}));sunDisc.position.set(30,6,-190);scene.add(sunDisc);

// sea with moving sparkles
const seaTex=tex((x,S)=>{x.fillStyle="#3a6ab8";x.fillRect(0,0,S,S);for(let k=0;k<260;k++){x.fillStyle=k%3?"rgba(255,220,190,.35)":"rgba(255,255,255,.55)";x.fillRect(Math.random()*S,Math.random()*S,Math.random()*18+4,2)}},256,[40,20]);
const sea=new THREE.Mesh(new THREE.PlaneGeometry(800,400),Sm(0xffffff,{map:seaTex,roughness:.25,metalness:.3}));sea.rotation.x=-Math.PI/2;sea.position.set(0,SEA,-120);sea.receiveShadow=true;scene.add(sea);

// far layer: mountains; middle layer: floating islands and clouds (both scroll slower than the pillars)
const far=new THREE.Group(),mid=new THREE.Group();scene.add(far,mid);
for(let k=0;k<26;k++){const h=18+Math.random()*30,m=new THREE.Mesh(new THREE.ConeGeometry(h*.7,h,7),Sm(k%2?0x7a6ab0:0x8a74b8,{flatShading:true,roughness:1}));m.position.set(-160+k*14,SEA+h/2-2,-150-Math.random()*30);far.add(m)}
const cloudM=Sm(0xffffff,{roughness:1,transparent:true,opacity:.92});
function cloud(){const c=new THREE.Group();for(let k=0;k<5;k++){const s=new THREE.Mesh(new THREE.SphereGeometry(1.4+Math.random()*1.6,12,8),cloudM);s.position.set(k*1.8-3.6,Math.random()*1.2,Math.random()*1.5);c.add(s)}c.scale.y=.7;return c}
for(let k=0;k<16;k++){const c=cloud();c.position.set(-80+k*12+Math.random()*6,2+Math.random()*12,-40-Math.random()*40);c.scale.multiplyScalar(1+Math.random());mid.add(c)}
function island(){const g=new THREE.Group();const rock=new THREE.Mesh(new THREE.ConeGeometry(4,7,7),Sm(0x8a6a5a,{flatShading:true,roughness:1}));rock.rotation.x=Math.PI;rock.position.y=-3.5;g.add(rock);
  const top=new THREE.Mesh(new THREE.CylinderGeometry(4.1,4,1,7),Sm(0x6ac85a,{flatShading:true}));g.add(top);
  for(let k=0;k<3;k++){const tr=new THREE.Group(),t=new THREE.Mesh(new THREE.CylinderGeometry(.15,.2,1.4,6),Sm(0x6a4a2a));t.position.y=.7;tr.add(t);const l=new THREE.Mesh(new THREE.IcosahedronGeometry(.9,0),Sm([0xff9ac8,0x5ac85a,0xffd84a][k],{flatShading:true}));l.position.y=1.8;tr.add(l);tr.position.set(k*1.6-1.6,.5,Math.random()-.5);g.add(tr)}
  return g}
for(let k=0;k<7;k++){const i=island();i.position.set(-60+k*22,-1+Math.random()*10,-28-Math.random()*20);i.scale.setScalar(.7+Math.random()*.6);mid.add(i)}

// the hopper: a round bird in your Locker color
const bird=new THREE.Group();scene.add(bird);
let bodyCol=0xffb23d;try{const e=FK.equipped(),it=e.color&&FK.cosItem(e.color);if(it&&it.col)bodyCol=it.col}catch(x){}
const bodyM=Sm(bodyCol,{roughness:.35});
const body=new THREE.Mesh(new THREE.SphereGeometry(R,24,18),bodyM);body.castShadow=true;bird.add(body);
const belly=new THREE.Mesh(new THREE.SphereGeometry(R*.8,18,12),Sm(0xfff2dc,{roughness:.5}));belly.position.set(.06,-.1,.18);bird.add(belly);
const eyeW=Sm(0xffffff,{roughness:.2}),eyeB=Sm(0x14141c);
[.2,-.2].forEach(z=>{const e=new THREE.Mesh(new THREE.SphereGeometry(.15,12,10),eyeW);e.position.set(.28,.16,z+.12);bird.add(e);const p=new THREE.Mesh(new THREE.SphereGeometry(.07,10,8),eyeB);p.position.set(.4,.17,z+.14);bird.add(p)});
const beak=new THREE.Mesh(new THREE.ConeGeometry(.12,.34,10),Sm(0xff7a2a,{roughness:.4}));beak.rotation.z=-Math.PI/2;beak.position.set(.55,0,.1);bird.add(beak);
const wingG=new THREE.SphereGeometry(.32,12,8);const wings=[1,-1].map(sd=>{const w=new THREE.Group(),m=new THREE.Mesh(wingG,bodyM);m.scale.set(1,.25,.7);m.position.set(-.05,0,sd*.28);w.add(m);w.position.set(-.05,.05,sd*.25);bird.add(w);return w});
const tail=new THREE.Mesh(new THREE.ConeGeometry(.16,.4,6),bodyM);tail.rotation.z=Math.PI/2;tail.position.set(-.5,.08,0);bird.add(tail);

// pillars
const stripe=tex((x,S)=>{for(let k=0;k<8;k++){x.fillStyle=k%2?"#f4e8ff":"#b98aff";x.fillRect(0,k*S/8,S,S/8)}x.fillStyle="rgba(255,255,255,.25)";x.fillRect(S*.15,0,S*.12,S)},128);
stripe.wrapS=stripe.wrapT=THREE.RepeatWrapping;stripe.repeat.set(1,4);
const colM=Sm(0xffffff,{map:stripe,roughness:.45}),capM=Sm(0x6ad86a,{roughness:.8,flatShading:true}),ringM=Sm(0xffd84a,{emissive:0xffb23d,emissiveIntensity:.9,metalness:.6,roughness:.25});
const colGeo=new THREE.CylinderGeometry(PR,PR,30,20),capGeo=new THREE.CylinderGeometry(PR*1.35,PR*1.35,.6,20),flower=new THREE.SphereGeometry(.18,8,6);
function makeGate(){
  const g=new THREE.Group(),top=new THREE.Group(),bot=new THREE.Group();g.add(top,bot);
  [[top,1],[bot,-1]].forEach(([p,s])=>{const c=new THREE.Mesh(colGeo,colM);c.position.y=s*15;c.castShadow=true;p.add(c);const cap=new THREE.Mesh(capGeo,capM);cap.position.y=s*.3;cap.castShadow=true;p.add(cap);
    for(let k=0;k<4;k++){const f=new THREE.Mesh(flower,Sm([0xff6aa8,0xffffff,0xffd84a,0x8ad4ff][k]));const a=k/4*Math.PI*2+.4;f.position.set(Math.cos(a)*PR*1.1,s*.68,Math.sin(a)*PR*1.1);p.add(f)}});
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.55,.12,10,26),ringM);ring.castShadow=true;g.add(ring);
  scene.add(g);return{g,top,bot,ring};
}
const POOL=Array.from({length:7},makeGate);

// particles (feathers, sparkles)
let parts=[];
function burst(x,y,col,n,spd,size){for(let k=0;k<n;k++){const m=new THREE.Mesh(new THREE.SphereGeometry(size*(.5+Math.random()*.6),6,4),new THREE.MeshBasicMaterial({color:col,transparent:true}));m.position.set(x,y,0);scene.add(m);const a=Math.random()*Math.PI*2,v=spd*(.4+Math.random()*.8);parts.push({m,vx:Math.cos(a)*v,vy:Math.sin(a)*v+1,life:.8+Math.random()*.5})}}

let st,gates,state="demo",lastT,shake=0,camX=0;
const bestVal=()=>{try{return+localStorage.getItem("hopper-best")||0}catch(e){return 0}};
function reset(demo){
  st={x:0,y:1.5,vy:0,score:0,rings:0,speed:6.4,t:0,dead:false,demo,flapT:0,next:1};
  gates=POOL.map((p,k)=>({p,x:14+k*GAPX,gy:0,gap:4.4,ring:true,passed:false}));
  gates.forEach(newGap);
  $("score").textContent=demo?"":"0";
}
function newGap(gt){const n=st.next++;gt.gap=Math.max(3.3,4.4-n*.03);gt.gy=Math.max(-3,Math.min(4,(gates&&gates.length?lastGy:0)+(Math.random()*2-1)*3.2));lastGy=gt.gy;gt.ring=Math.random()<.55;gt.passed=false;gt.ringY=gt.gy+(Math.random()*2-1)*(gt.gap/2-.8);
  gt.p.top.position.y=gt.gy+gt.gap/2;gt.p.bot.position.y=gt.gy-gt.gap/2;gt.p.ring.visible=gt.ring;gt.p.ring.position.y=gt.ringY;gt.p.ring.scale.setScalar(1)}
let lastGy=0;
function flap(){if(st.dead)return;st.vy=FLAP;st.flapT=.22;if(!st.demo)play("flap")}
function combo(t){const c=$("combo");c.textContent=t;c.classList.add("on");clearTimeout(combo.t);combo.t=setTimeout(()=>c.classList.remove("on"),700)}
function die(){
  if(st.dead)return;st.dead=true;shake=.5;burst(st.x,st.y,bodyCol,18,6,.12);burst(st.x,st.y,0xffffff,10,4,.1);
  if(st.demo){setTimeout(()=>{if(state==="demo")reset(true)},1400);return}
  play("hit");state="over";
  const best=Math.max(bestVal(),st.score);const was=bestVal();try{localStorage.setItem("hopper-best",best)}catch(e){}
  $("ofinal").textContent=st.score;$("obest").textContent=best;$("orings").textContent=st.rings;
  $("otitle").textContent=st.score>0&&st.score>was?"New best!":st.y<=SEA+.6?"Splash!":"Bonk!";
  const ul=$("oawards");ul.replaceChildren();
  if(FK.name()){
    const coins=Math.min(40,Math.floor(st.score*.8)+st.rings),xp=5+Math.min(70,st.score*2);
    if(coins)FK.add(coins);FK.addXP(xp);
    $("oearn").textContent=(coins?"+"+coins+" coins   ":"")+"+"+xp+" XP";
    if(FK.track)FK.track("hopper",{gates:st.score,rings:st.rings,win:0,xp}).forEach(a=>{const li=document.createElement("li");const sp=document.createElement("span");sp.textContent=a.text;li.append(sp);if(a.coins){const b=document.createElement("b");b.textContent="+"+a.coins;li.append(b)}ul.append(li)});
  }else $("oearn").textContent="Sign in on the home page to earn coins and XP.";
  FK.refresh($("coins"),$("note"));
  setTimeout(()=>{$("over").hidden=false;$("again").focus()},900);
}
function start(){$("start").hidden=true;$("over").hidden=true;reset(false);state="play";flap();cv.focus()}

// tiny synthesized sounds
let AC=null;function play(k){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(window.SFX&&SFX.isOn&&!SFX.isOn())return;const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime;o.connect(g);g.connect(AC.destination);
  const P={flap:[520,760,.08,"triangle",.12],gate:[660,990,.12,"sine",.14],ring:[880,1760,.18,"sine",.16],hit:[220,60,.35,"sawtooth",.18]}[k];o.type=P[3];o.frequency.setValueAtTime(P[0],t);o.frequency.exponentialRampToValueAtTime(P[1],t+P[2]);g.gain.setValueAtTime(P[4],t);g.gain.exponentialRampToValueAtTime(.001,t+P[2]+.05);o.start(t);o.stop(t+P[2]+.08)}catch(e){}}

const press=e=>{if(state==="play"){e.preventDefault();flap()}};
cv.addEventListener("pointerdown",press);
addEventListener("keydown",e=>{if(e.repeat)return;if(e.code==="Space"||e.key==="w"||e.key==="W"||e.key==="ArrowUp"){e.preventDefault();if(state==="play")flap();else if(!$("start").hidden||!$("over").hidden)start()}});
$("go").onclick=start;$("again").onclick=start;
function resize(){const w=sky.clientWidth,h=sky.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
addEventListener("resize",resize);

function frame(t){
  requestAnimationFrame(frame);
  if(document.hidden)return;
  const dt=Math.min(.04,(t-(lastT||t))/1000);lastT=t;
  st.t+=dt;
  if(!st.dead||st.y>SEA){
    // demo autopilot flaps to stay near the middle of the next gap
    if(st.demo&&!st.dead){const g=gates.find(g=>g.x+PR>st.x-.5)||gates[0];const aim=g.gy-.4;if(st.y<aim&&st.vy<1)flap()}
    st.vy-=GRAV*dt;st.y+=st.vy*dt;if(st.y>TOP){st.y=TOP;st.vy=Math.min(0,st.vy)}
  }
  if(!st.dead){
    st.speed=Math.min(10,6.4+st.score*.08);
    const dx=st.speed*dt;
    for(const g of gates){g.x-=dx;
      if(!g.passed&&g.x<st.x){g.passed=true;st.score++;if(!st.demo){$("score").textContent=st.score;play("gate");if(st.score%10===0)combo(st.score+" gates!")}}
      if(Math.abs(g.x-st.x)<PR+R*.85&&(st.y>g.gy+g.gap/2-R*.85||st.y<g.gy-g.gap/2+R*.85))die();
      if(g.ring&&g.p.ring.visible&&Math.abs(g.x-st.x)<.7&&Math.abs(g.ringY-st.y)<.75){g.p.ring.visible=false;st.rings++;burst(g.x,g.ringY,0xffd84a,14,4,.08);if(!st.demo){play("ring");combo("+1 ring")}}
      if(g.x<-14){const far=Math.max(...gates.map(o=>o.x));g.x=far+GAPX;newGap(g)}
    }
    far.position.x-=dx*.05;mid.position.x-=dx*.3;if(mid.position.x<-60)mid.position.x+=60;if(far.position.x<-40)far.position.x+=28;
    seaTex.offset.x+=dx*.004;
    if(st.y<=SEA+.35)die();
  }
  gates.forEach(g=>{g.p.g.position.x=g.x;g.p.ring.rotation.y+=dt*2.5});
  // bird pose
  bird.position.set(st.x,st.y,0);
  bird.rotation.z+=((st.dead?-1.4:Math.max(-1,Math.min(.6,st.vy*.08)))-bird.rotation.z)*Math.min(1,dt*10);
  st.flapT=Math.max(0,st.flapT-dt);const fl=st.flapT>0?Math.sin((1-st.flapT/.22)*Math.PI*2)*1.1:Math.sin(st.t*10)*.25;
  wings[0].rotation.x=fl;wings[1].rotation.x=-fl;
  for(const p of parts){p.vy-=9*dt;p.m.position.x+=p.vx*dt;p.m.position.y+=p.vy*dt;p.life-=dt;p.m.material.opacity=Math.max(0,p.life)}
  parts=parts.filter(p=>{if(p.life>0)return true;scene.remove(p.m);return false});
  // camera: side view a little ahead of the bird
  shake=Math.max(0,shake-dt);const sh=shake>0?(Math.random()-.5)*shake:0;
  camX+=(st.x+4-camX)*Math.min(1,dt*3);
  camera.position.set(camX-3+sh,1.6+sh*.5,19);camera.lookAt(camX,.8,0);
  renderer.render(scene,camera);
}
resize();reset(true);requestAnimationFrame(frame);
const b0=bestVal();$("bestline").textContent=b0?"Your best: "+b0+" gates":"";
FK.refresh($("coins"),$("note"));
