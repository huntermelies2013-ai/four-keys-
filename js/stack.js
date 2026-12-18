// Stack Tower: drop sliding blocks onto the tower. Overhangs get sliced off.
import * as THREE from "three";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";

const $=id=>document.getElementById(id);
const BH=.5,BASE=3.2,RANGE=5.2,PERFECT=.12;
const cv=$("c"),sky=$("sky");
const renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();
scene.environment=new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.04).texture;
scene.add(new THREE.HemisphereLight(0xffffff,0x8090b0,.9));
const sun=new THREE.DirectionalLight(0xfff4e0,2.2);sun.position.set(6,12,4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:1,far:40});scene.add(sun,sun.target);
const camera=new THREE.PerspectiveCamera(36,1,.1,300);

// ground: a round plinth the tower stands on
const plinth=new THREE.Mesh(new THREE.CylinderGeometry(4.2,4.6,1.2,48),new THREE.MeshStandardMaterial({color:0x2a2f3a,roughness:.5,metalness:.3}));
plinth.position.y=-BH/2-.6;plinth.receiveShadow=true;scene.add(plinth);
const rim=new THREE.Mesh(new THREE.TorusGeometry(4.2,.06,8,64),new THREE.MeshStandardMaterial({color:0xe9a23b,emissive:0xe9a23b,emissiveIntensity:.8}));
rim.rotation.x=Math.PI/2;rim.position.y=-BH/2;scene.add(rim);

const boxGeo=new THREE.BoxGeometry(1,BH,1);
let hue0,tower,cur,axis,dir,speed,score,combo,perfects,falling,fx,state,demo,camY,camDist,shake,lastT;

function colorFor(n){return new THREE.Color().setHSL(((hue0+n*7)%360)/360,.68,n%2?.5:.58)}
function makeBlock(b,n){
  const m=new THREE.Mesh(boxGeo,new THREE.MeshStandardMaterial({color:colorFor(n),roughness:.35,metalness:.05}));
  m.scale.set(b.w,1,b.d);m.position.set(b.x,b.y,b.z);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m;
}
function clearScene(){for(const b of tower||[])scene.remove(b.m);for(const f of falling||[])scene.remove(f.m);for(const f of fx||[])scene.remove(f.m);if(cur)scene.remove(cur.m)}
function reset(isDemo){
  clearScene();
  hue0=Math.random()*360;tower=[];falling=[];fx=[];score=0;combo=0;perfects=0;demo=isDemo;camY=0;camDist=22;shake=0;
  const base={x:0,y:0,z:0,w:BASE,d:BASE};base.m=makeBlock(base,0);tower.push(base);
  axis="x";speed=3.4;spawn();
  $("score").textContent=isDemo?"":"0";setSky();
}
function spawn(){
  const top=tower[tower.length-1],n=tower.length;
  axis=n%2?"x":"z";dir=1;
  cur={x:top.x,y:top.y+BH,z:top.z,w:top.w,d:top.d};
  cur[axis]=top[axis]-RANGE;
  cur.m=makeBlock(cur,n);
  speed=Math.min(7.5,3.4+n*.08);
}
function setSky(){sky.style.setProperty("--h",Math.round((hue0+tower.length*7+180)%360))}

function piece(b,n,vx,vz){const m=makeBlock(b,n);falling.push({m,vy:0,vx,vz,rx:(Math.random()-.5)*3,rz:(Math.random()-.5)*3,life:3});}
function ring(y,w,d){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.9,depthWrite:false}));
  const edge=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(1,1)),new THREE.LineBasicMaterial({color:0xffffff,transparent:true}));
  const g=new THREE.Group();m.visible=false;g.add(m,edge);g.rotation.x=-Math.PI/2;g.position.set(cur.x,y+.01,cur.z);g.scale.set(w,d,1);scene.add(g);
  fx.push({m:g,t:0,w,d,mat:edge.material});
}
function sparkle(b){
  const n=26,pos=new Float32Array(n*3),vel=[];
  for(let k=0;k<n;k++){const a=Math.random()*Math.PI*2,r=Math.max(b.w,b.d)*.5;pos.set([b.x+Math.cos(a)*r,b.y+.3,b.z+Math.sin(a)*r],k*3);vel.push([Math.cos(a)*2,2+Math.random()*2,Math.sin(a)*2])}
  const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.BufferAttribute(pos,3));
  const p=new THREE.Points(geo,new THREE.PointsMaterial({color:0xfff2c0,size:.14,transparent:true,depthWrite:false}));scene.add(p);fx.push({m:p,t:0,vel,pts:true});
}
function flash(text){const c=$("combo");c.textContent=text;c.classList.add("on");clearTimeout(flash.t);flash.t=setTimeout(()=>c.classList.remove("on"),900)}

function drop(){
  if(state!=="play"&&!demo)return;
  const top=tower[tower.length-1],size=axis==="x"?"w":"d",other=axis==="x"?"z":"x";
  let delta=cur[axis]-top[axis];
  const over=cur[size]-Math.abs(delta);
  if(over<=0){
    // missed completely: the whole block falls
    piece({x:cur.x,y:cur.y,z:cur.z,w:cur.w,d:cur.d},tower.length,axis==="x"?Math.sign(delta)*2:0,axis==="z"?Math.sign(delta)*2:0);
    scene.remove(cur.m);cur=null;return end();
  }
  if(Math.abs(delta)<PERFECT){
    delta=0;cur[axis]=top[axis];combo++;perfects++;
    if(combo>=3){const grow=.18;cur.w=Math.min(BASE,cur.w+(axis==="x"?grow:0));cur.d=Math.min(BASE,cur.d+(axis==="z"?grow:0))}
    ring(cur.y+BH/2,cur.w,cur.d);sparkle(cur);if(!demo)flash(combo>=3?"Perfect ×"+combo+"  Growing!":combo>1?"Perfect ×"+combo:"Perfect!");
  }else{
    combo=0;
    const keep={...cur};keep[size]=over;keep[axis]=top[axis]+delta/2;
    const cut={x:cur.x,y:cur.y,z:cur.z,w:cur.w,d:cur.d};cut[size]=Math.abs(delta);cut[axis]=keep[axis]+Math.sign(delta)*(over/2+Math.abs(delta)/2);
    cut[other]=cur[other];
    piece(cut,tower.length,axis==="x"?Math.sign(delta)*1.5:0,axis==="z"?Math.sign(delta)*1.5:0);
    Object.assign(cur,{w:keep.w,d:keep.d,x:keep.x,z:keep.z});
  }
  cur.m.scale.set(cur.w,1,cur.d);cur.m.position.set(cur.x,cur.y,cur.z);
  tower.push(cur);score++;shake=.12;
  if(!demo){$("score").textContent=score}
  setSky();spawn();
}

function bestVal(){try{return Number(localStorage.getItem("stack-best"))||0}catch(e){return 0}}
function end(){
  state=demo?"demoover":"over";
  if(demo){setTimeout(()=>{if(state==="demoover"){reset(true);state="demo"}},2200);return}
  const best=Math.max(bestVal(),score);try{localStorage.setItem("stack-best",best)}catch(e){}
  $("ofinal").textContent=score;$("obest").textContent=best;$("operf").textContent=perfects;
  $("otitle").textContent=score>0&&score>=best&&score>(end.prevBest||0)?"New best!":"Tower down!";
  const ul=$("oawards");ul.replaceChildren();
  if(FK.name()){
    const coins=Math.min(30,Math.floor(score/2)),xp=5+Math.min(60,score);
    if(coins)FK.add(coins);FK.addXP(xp);
    $("oearn").textContent=(coins?"+"+coins+" coins   ":"")+"+"+xp+" XP";
    if(FK.track)FK.track("stack",{blocks:score,perfects,win:0,xp}).forEach(a=>{const li=document.createElement("li");const sp=document.createElement("span");sp.textContent=a.text;li.append(sp);if(a.coins){const b=document.createElement("b");b.textContent="+"+a.coins;li.append(b)}ul.append(li)});
  }else $("oearn").textContent="Sign in on the home page to earn coins and XP.";
  FK.refresh($("coins"),$("note"));
  setTimeout(()=>{$("over").hidden=false;$("again").focus()},900);
}
function start(){end.prevBest=bestVal();$("start").hidden=true;$("over").hidden=true;reset(false);state="play";cv.focus()}

// input
const press=e=>{if(state==="play"){e.preventDefault();drop()}};
cv.addEventListener("pointerdown",press);
addEventListener("keydown",e=>{if(e.repeat)return;if(e.code==="Space"||e.key==="w"||e.key==="W"||e.key==="ArrowUp"){if(state==="play"){e.preventDefault();drop()}else if(!$("start").hidden&&e.code==="Space"){e.preventDefault();start()}else if(!$("over").hidden&&e.code==="Space"){e.preventDefault();start()}}});
$("go").onclick=start;$("again").onclick=start;

function resize(){const w=sky.clientWidth,h=sky.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
addEventListener("resize",resize);

function frame(t){
  requestAnimationFrame(frame);
  if(document.hidden)return;
  const dt=Math.min(.05,(t-(lastT||t))/1000);lastT=t;
  if(cur&&(state==="play"||state==="demo")){
    const top=tower[tower.length-1];
    cur[axis]+=dir*speed*dt;
    if(cur[axis]>top[axis]+RANGE){cur[axis]=top[axis]+RANGE;dir=-1}
    if(cur[axis]<top[axis]-RANGE){cur[axis]=top[axis]-RANGE;dir=1}
    cur.m.position.set(cur.x,cur.y,cur.z);
    if(state==="demo"){const d=cur[axis]-top[axis];if(Math.abs(d)<.3||Math.sign(d)!==Math.sign(cur.pd??d)){if(tower.length<22||Math.random()<.6)cur[axis]=top[axis]+(tower.length<22?0:(Math.random()-.5)*1.2);drop()}else if(cur)cur.pd=d}
  }
  for(const f of falling){f.vy-=22*dt;f.m.position.x+=f.vx*dt;f.m.position.z+=f.vz*dt;f.m.position.y+=f.vy*dt;f.m.rotation.x+=f.rx*dt;f.m.rotation.z+=f.rz*dt;f.life-=dt}
  falling=falling.filter(f=>{if(f.life>0)return true;scene.remove(f.m);return false});
  for(const f of fx){f.t+=dt;
    if(f.pts){const p=f.m.geometry.attributes.position;for(let k=0;k<f.vel.length;k++){f.vel[k][1]-=6*dt;p.setXYZ(k,p.getX(k)+f.vel[k][0]*dt,p.getY(k)+f.vel[k][1]*dt,p.getZ(k)+f.vel[k][2]*dt)}p.needsUpdate=true;f.m.material.opacity=Math.max(0,1-f.t/.9)}
    else{const s=1+f.t*1.6;f.m.scale.set(f.w*s,f.d*s,1);f.mat.opacity=Math.max(0,1-f.t/.6)}}
  fx=fx.filter(f=>{if(f.t<1)return true;scene.remove(f.m);return false});
  // camera follows the top of the tower; after a game over it pulls back to show the whole tower
  const topY=tower.length*BH;
  const showAll=state==="over"||state==="demoover";
  const wantY=showAll?topY*.5:Math.max(0,topY-2),wantD=showAll?Math.max(22,topY*1.7+10):22;
  camY+=(wantY-camY)*Math.min(1,dt*3);camDist+=(wantD-camDist)*Math.min(1,dt*2);
  shake=Math.max(0,shake-dt);const sh=shake>0?(Math.random()-.5)*shake*.4:0;
  camera.position.set(camDist*.62+sh,camY+camDist*.62,camDist*.62);camera.lookAt(0,camY,0);
  sun.position.set(6,camY+12,4);sun.target.position.set(0,camY,0);
  renderer.render(scene,camera);
}
resize();reset(true);state="demo";for(let k=0;k<8;k++){cur[axis]=tower[tower.length-1][axis];drop()}
const b=bestVal();$("bestline").textContent=b?"Your best: "+b:"";
FK.refresh($("coins"),$("note"));
requestAnimationFrame(frame);
