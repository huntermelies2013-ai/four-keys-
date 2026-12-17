// Shared 3D engine for Four Keys Games: scene, characters, controls, bots, and online rooms.
// Online rooms use PeerJS: the host's browser runs the game, friends connect with a 4-letter code,
// and any empty spots are played by bots.
import * as THREE from "three";
export {THREE};

export const COLORS=[0xff7a59,0x8ab4ff,0x3ddc97,0xffc857];
export const ZERO={x:0,z:0,act:false};
const BOT_NAMES=["Bot Nova","Bot Rex","Bot Pixel","Bot Echo"];
const CODE_CHARS="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const PEER_OPTS=window.FK_PEER_OPTS||{};
const hasFK=()=>typeof FK!=="undefined";
const hex=c=>"#"+new THREE.Color(c).getHexString();
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const ord=n=>n+(["th","st","nd","rd"][(n%100-20)%10]||["th","st","nd","rd"][n%100]||"th");

/* ---------- controls ---------- */
const keys={};const touch={x:0,z:0,act:false};
addEventListener("keydown",e=>{
  if(e.target&&e.target.tagName==="INPUT")return;
  const k=e.key.toLowerCase();keys[k]=true;
  if([" ","arrowup","arrowdown","arrowleft","arrowright"].includes(k))e.preventDefault();
});
addEventListener("keyup",e=>{keys[e.key.toLowerCase()]=false});
addEventListener("blur",()=>{for(const k in keys)keys[k]=false});
export function readInput(){
  let x=touch.x,z=touch.z;
  if(keys.w||keys.arrowup)z-=1;if(keys.s||keys.arrowdown)z+=1;
  if(keys.a||keys.arrowleft)x-=1;if(keys.d||keys.arrowright)x+=1;
  const m=Math.hypot(x,z);if(m>1){x/=m;z/=m}
  return{x:Math.round(x*100)/100,z:Math.round(z*100)/100,act:!!(keys[" "]||touch.act)};
}
function setupTouch(ui,label){
  const pad=el("div","joy"),knob=el("div","knob"),btn=el("button","actbtn",label);
  pad.append(knob);ui.append(pad,btn);
  let id=null,cx=0,cy=0;
  const move=e=>{let dx=(e.clientX-cx)/52,dy=(e.clientY-cy)/52;const m=Math.hypot(dx,dy);if(m>1){dx/=m;dy/=m}touch.x=dx;touch.z=dy;knob.style.transform=`translate(${dx*36}px,${dy*36}px)`};
  pad.addEventListener("pointerdown",e=>{id=e.pointerId;pad.setPointerCapture(id);const r=pad.getBoundingClientRect();cx=r.left+r.width/2;cy=r.top+r.height/2;move(e)});
  pad.addEventListener("pointermove",e=>{if(e.pointerId===id)move(e)});
  const end=()=>{id=null;touch.x=touch.z=0;knob.style.transform=""};
  pad.addEventListener("pointerup",end);pad.addEventListener("pointercancel",end);
  btn.addEventListener("pointerdown",e=>{e.preventDefault();touch.act=true});
  ["pointerup","pointercancel","pointerleave"].forEach(t=>btn.addEventListener(t,()=>{touch.act=false}));
}

/* ---------- math and movement helpers ---------- */
export function lerpAngle(a,b,t){const d=((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return a+d*t}
export function norm(x,z){const m=Math.hypot(x,z);return m>1e-6?[x/m,z/m]:[0,0]}
// Smooth top-down movement with stun and dash support.
export function steer(e,inp,dt,o){
  const k=e.dash>0?0:(e.stun>0?1.2:(o.control||10));
  const a=Math.min(1,k*dt);
  e.vx+=(inp.x*o.speed-e.vx)*a;e.vz+=(inp.z*o.speed-e.vz)*a;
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
  if(d<m&&d>1e-4){const nx=dx/d,nz=dz/d;e.x=cx+nx*m;e.z=cz+nz*m;const vn=e.vx*nx+e.vz*nz;if(vn<0){e.vx-=vn*nx;e.vz-=vn*nz}}
}
export function clampBox(e,h,r){
  const m=h-r;
  if(e.x>m){e.x=m;if(e.vx>0)e.vx*=-.3}if(e.x<-m){e.x=-m;if(e.vx<0)e.vx*=-.3}
  if(e.z>m){e.z=m;if(e.vz>0)e.vz*=-.3}if(e.z<-m){e.z=-m;if(e.vz<0)e.vz*=-.3}
}
// Nudges a bot's direction around round pillars [x,z,radius].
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

/* ---------- visuals ---------- */
export function makeLabel(text,color){
  const c=document.createElement("canvas");c.width=256;c.height=64;const g=c.getContext("2d");
  g.font="700 30px 'Space Grotesk',system-ui,sans-serif";g.textAlign="center";g.textBaseline="middle";
  g.lineWidth=7;g.strokeStyle="rgba(6,9,22,.9)";g.strokeText(text,128,34);
  g.fillStyle=hex(new THREE.Color(color).lerp(new THREE.Color(0xffffff),.35));g.fillText(text,128,34);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthWrite:false}));s.scale.set(2.6,.65,1);return s;
}
export function makeCharacter(color,name){
  const g=new THREE.Group(),inner=new THREE.Group();
  const mat=new THREE.MeshStandardMaterial({color,roughness:.42,metalness:.05});
  const dark=new THREE.MeshStandardMaterial({color:0x1a2040,roughness:.6});
  const body=new THREE.Mesh(new THREE.CapsuleGeometry(.6,.7,8,18),mat);body.position.y=1.05;body.castShadow=true;
  const visor=new THREE.Mesh(new THREE.SphereGeometry(.42,22,14),new THREE.MeshStandardMaterial({color:0xf4f7ff,roughness:.2}));
  visor.scale.set(1,.62,.55);visor.position.set(0,1.38,.4);
  const eyeG=new THREE.SphereGeometry(.075,10,8);
  const e1=new THREE.Mesh(eyeG,dark);e1.position.set(-.14,1.41,.62);const e2=e1.clone();e2.position.x=.14;
  const footG=new THREE.CapsuleGeometry(.14,.2,4,8);
  const f1=new THREE.Mesh(footG,dark);f1.rotation.x=Math.PI/2;f1.position.set(-.26,.15,0);f1.castShadow=true;
  const f2=f1.clone();f2.position.x=.26;
  const armG=new THREE.SphereGeometry(.17,12,10);
  const a1=new THREE.Mesh(armG,mat);a1.position.set(-.69,1.0,0);a1.castShadow=true;const a2=a1.clone();a2.position.x=.69;
  inner.add(body,visor,e1,e2,f1,f2,a1,a2);g.add(inner);
  const label=makeLabel(name,color);label.position.y=2.6;g.add(label);
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(.6,20),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.25,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.02;g.add(shadow);
  return{g,inner,mat,feet:[f1,f2],arms:[a1,a2],label,shadow,t:0};
}
export function animateCharacter(c,speed,dt,air){
  const s=Math.min(1,speed/5);
  c.t+=dt*(4+speed*1.6);const w=Math.sin(c.t);
  if(air){c.feet[0].position.z=.2;c.feet[1].position.z=-.1;c.arms[0].position.y=c.arms[1].position.y=1.3;c.inner.position.y=0;c.inner.rotation.x=-.1;return}
  c.arms[0].position.y=c.arms[1].position.y=1.0;
  c.feet[0].position.z=w*.28*s;c.feet[1].position.z=-w*.28*s;
  c.arms[0].position.z=-w*.22*s;c.arms[1].position.z=w*.22*s;
  c.inner.position.y=Math.abs(Math.sin(c.t))*.1*s;c.inner.rotation.x=.14*s;
}
const coinGeo=new THREE.CylinderGeometry(.42,.42,.12,26);
const coinMat=new THREE.MeshStandardMaterial({color:0xffcf5c,metalness:.45,roughness:.3,emissive:0xd08a00,emissiveIntensity:.55});
export function makeCoin(big){
  const g=new THREE.Group(),m=new THREE.Mesh(coinGeo,coinMat);m.rotation.x=Math.PI/2;m.castShadow=true;g.add(m);
  if(big){g.scale.setScalar(1.9);const ring=new THREE.Mesh(new THREE.TorusGeometry(.62,.05,8,32),new THREE.MeshBasicMaterial({color:0xffe39a}));g.add(ring)}
  return g;
}
export function makeEnvironment(ctx,o={}){
  const{scene}=ctx;const sky=o.sky??0x1a2150;
  scene.background=new THREE.Color(sky);scene.fog=new THREE.Fog(sky,o.fogNear??40,o.fogFar??110);
  scene.add(new THREE.HemisphereLight(0xd4e2ff,0x2b2152,1.15));
  const sun=new THREE.DirectionalLight(0xfff4e6,2.4);sun.position.set(10,22,8);sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);const sc=sun.shadow.camera;sc.left=-24;sc.right=24;sc.top=24;sc.bottom=-24;sc.near=1;sc.far=80;sun.shadow.bias=-.0005;
  scene.add(sun,sun.target);
  const n=700,pos=new Float32Array(n*3);
  for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,y=Math.random()*.9+.05,r=170;const h=Math.sqrt(1-y*y);pos[i*3]=Math.cos(a)*h*r;pos[i*3+1]=y*r;pos[i*3+2]=Math.sin(a)*h*r}
  const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.BufferAttribute(pos,3));
  const stars=new THREE.Points(geo,new THREE.PointsMaterial({color:0xdbe6ff,size:.9,fog:false,sizeAttenuation:true}));scene.add(stars);
  const moon=new THREE.Mesh(new THREE.SphereGeometry(9,32,20),new THREE.MeshBasicMaterial({color:0xfff1cf,fog:false}));moon.position.set(-70,55,-120);scene.add(moon);
  ctx.onFrame.push(()=>{stars.position.copy(ctx.camera.position);moon.position.set(ctx.camera.position.x-70,55,ctx.camera.position.z-120)});
  return{sun};
}
export function addRocks(ctx,n,o){
  const mat=new THREE.MeshStandardMaterial({color:o.color??0x37306e,roughness:.9,flatShading:true});
  const top=new THREE.MeshStandardMaterial({color:o.top??0x3ddc97,roughness:.8,flatShading:true});
  const grp=new THREE.Group();
  for(let i=0;i<n;i++){
    const r=.8+Math.random()*2.8,rock=new THREE.Group();
    const m=new THREE.Mesh(new THREE.ConeGeometry(r,r*2.2,6),mat);m.rotation.x=Math.PI;m.position.y=-r*1.1;
    const cap=new THREE.Mesh(new THREE.CylinderGeometry(r*1.02,r*1.02,r*.3,6),top);cap.position.y=r*.15;
    rock.add(m,cap);
    const a=Math.random()*Math.PI*2,d=o.rMin+Math.random()*(o.rMax-o.rMin);
    rock.position.set(Math.sin(a)*d,o.yMin+Math.random()*(o.yMax-o.yMin),Math.cos(a)*d);rock.rotation.y=Math.random()*6;
    rock.userData.p=Math.random()*6;rock.userData.y=rock.position.y;grp.add(rock);
  }
  ctx.scene.add(grp);
  ctx.onFrame.push((dt,now)=>{for(const r of grp.children)r.position.y=r.userData.y+Math.sin(now/1600+r.userData.p)*.6});
  return grp;
}

/* ---------- the game runner ---------- */
export function startGame(G){
  const root=document.getElementById("game");
  const renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  root.append(renderer.domElement);
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(55,1,.1,500);camera.position.set(0,20,24);
  const ctx={THREE,scene,camera,renderer,onFrame:[],match:null,client:false,look:new THREE.Vector3()};
  ctx.env=G.setup(ctx)||{};
  const resize=()=>{const w=root.clientWidth,h=root.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()};
  addEventListener("resize",resize);resize();

  const ui=el("div","ui");root.append(ui);
  const top=el("div","top"),col=el("div","col"),back=el("a","back","Back to games");back.href="index.html";
  const board=el("ul","board hidden"),timer=el("div","timer hidden"),coinsTag=el("div","coins");
  col.append(back,board);top.append(col,timer,coinsTag);
  const banner=el("div","banner hidden"),panel=el("div","panel");
  ui.append(top,banner,panel);
  if(matchMedia("(pointer: coarse)").matches)setupTouch(ui,G.actLabel||"Go");

  const myName=()=>((hasFK()&&FK.name())||"Player").slice(0,16);
  const updCoins=()=>{const n=hasFK()&&FK.name();coinsTag.textContent=n?"Your coins: "+FK.coins():"Not signed in"};
  let net=null,session=null,errMsg="",preview=null;
  function showPreview(){
    if(ctx.match)scene.remove(ctx.match);
    ctx.match=new THREE.Group();scene.add(ctx.match);ctx.client=false;
    const players=Array.from({length:G.maxPlayers},(_,i)=>({name:i===0?myName():BOT_NAMES[i],human:false}));
    preview={st:G.init(players),view:G.createView(ctx,players,0)};
  }
  const btn=(t,c,f)=>{const b=el("button",c,t);b.onclick=f;return b};
  const dot=i=>{const d=el("span","dot");d.style.background=hex(COLORS[i]);return d};
  function show(build){panel.replaceChildren();panel.classList.remove("hidden");build(panel)}
  function setErr(m){errMsg=m;const e=panel.querySelector(".err");if(e)e.textContent=m}

  function menu(){
    if(!session&&!preview)showPreview();
    show(p=>{
      p.append(el("h1",null,G.title),el("p",null,G.howTo),el("p","keys",G.controls));
      const row=el("div","btns");row.append(btn(G.online?"Play vs bots":"Play","solid",startSolo));p.append(row);
      if(G.online){
        p.append(el("h2",null,"Play online with friends"),el("p","muted","Create a room and share the code. Any empty spots are filled with bots."));
        const r2=el("div","btns");r2.append(btn("Create room","",()=>createRoom(0)));
        const inp=el("input");inp.placeholder="CODE";inp.maxLength=4;inp.setAttribute("aria-label","Room code");inp.autocomplete="off";
        const jb=btn("Join","",()=>{const c=inp.value.trim().toUpperCase();if(c.length!==4){setErr("Enter the 4-letter room code.");return}joinRoom(c)});
        inp.addEventListener("keydown",e=>{if(e.key==="Enter")jb.click()});
        const jr=el("div","join");jr.append(inp,jb);p.append(r2,jr);
      }
      p.append(el("p","err",errMsg));errMsg="";
    });
  }
  function roomView(){
    if(!net)return;
    if(!session&&!preview)showPreview();
    show(p=>{
      p.append(el("h1",null,G.title),el("p","muted","Room code"),el("div","code",net.code));
      p.append(el("p","muted","Friends open "+G.title+" on this site, choose Join, and type this code."));
      const names=net.role==="host"?net.lobby.map(l=>l.name):(net.names||[]);
      const ul=el("ul","slots");
      for(let i=0;i<G.maxPlayers;i++){
        const li=el("li",names[i]?null:"empty");li.append(dot(i),document.createTextNode(names[i]?names[i]+(i===0?" (host)":""):"Open spot, a bot will play here"));
        if(net.role==="client"&&i===net.mySlot)li.classList.add("me");ul.append(li);
      }
      p.append(ul);
      if(net.role!=="host")p.append(el("p",null,"Waiting for the host to start the game."));
      const row=el("div","btns");if(net.role==="host")row.append(btn("Start game","solid",hostStart));
      row.append(btn("Leave room","",leave));p.append(row,el("p","err",errMsg));errMsg="";
    });
  }
  function endSession(){
    session=null;preview=null;if(ctx.match){scene.remove(ctx.match);ctx.match=null}
    board.classList.add("hidden");timer.classList.add("hidden");banner.classList.add("hidden");ui.classList.remove("playing");
  }
  function leave(){
    const n=net;net=null;if(n&&n.peer){try{n.peer.destroy()}catch(e){}}
    endSession();menu();
  }
  function beginMatch(players,me,st,role){
    if(ctx.match)scene.remove(ctx.match);preview=null;
    ctx.match=new THREE.Group();scene.add(ctx.match);ctx.client=role==="client";
    const view=G.createView(ctx,players,me);
    session={players,me,state:st,role,view,acc:0,sendT:0,hudT:0,done:false};
    panel.classList.add("hidden");ui.classList.add("playing");board.classList.remove("hidden");timer.classList.remove("hidden");
    if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
    const f=G.focus(st,me);ctx.look.set(f.x,f.y||0,f.z);
  }
  function startSolo(){
    const players=[{name:myName(),human:true}];
    for(let i=1;i<G.maxPlayers;i++)players.push({name:BOT_NAMES[i],human:false});
    beginMatch(players,0,G.init(players),"solo");
  }
  function showResults(){
    const s=session;s.done=true;ui.classList.remove("playing");
    const order=G.results(s.state),rank=order.indexOf(s.me),coins=G.reward(s.state,s.me,rank);
    const sum=G.summary?G.summary(s.state,s.me):null;
    let earned="No coins this time.";
    if(coins>0)earned=hasFK()&&FK.add(coins)?"+"+coins+" coins":"Sign in on the home page to earn coins.";
    updCoins();
    show(p=>{
      p.append(el("h1",null,sum?sum.title:(rank===0?"You win!":"You placed "+ord(rank+1))));
      if(sum)sum.lines.forEach(l=>p.append(el("p",null,l)));
      else{
        const ol=el("ul","slots");
        order.forEach((i,r)=>{const li=el("li",i===s.me?"me":null);li.append(el("span",null,ord(r+1)),dot(i),document.createTextNode(s.players[i].name),el("span","val",G.resultText?G.resultText(s.state,i):""));ol.append(li)});
        p.append(ol);
      }
      p.append(el("p","earn",earned));
      const row=el("div","btns");
      if(s.role==="solo")row.append(btn("Play again","solid",startSolo),btn("Menu","",()=>{endSession();menu()}));
      else if(s.role==="host")row.append(btn("Play again","solid",hostStart),btn("Back to room","",()=>{endSession();cleanLobby();sendLobby();roomView()}));
      else{p.append(el("p","muted","Waiting for the host to start another round."));row.append(btn("Leave room","",leave))}
      p.append(row);
    });
  }
  function drawHud(){
    const s=session,h=G.hud(s.state,s.me,s.players);
    board.replaceChildren(...h.rows.map(r=>{
      const li=el("li",r.slot===s.me?"me":null);if(r.dim)li.classList.add("dim");
      li.append(dot(r.slot),el("span","nm",s.players[r.slot].name),el("span","val",r.text));return li;
    }));
    timer.textContent=h.timer||"";timer.classList.toggle("hidden",!h.timer);
    banner.textContent=h.banner||"";banner.classList.toggle("hidden",!h.banner);
  }

  /* ----- online rooms ----- */
  const peerId=code=>"fourkeys-"+G.id+"-"+code;
  const broadcast=m=>{if(net&&net.lobby)net.lobby.forEach(l=>{if(l.conn&&l.conn.open)l.conn.send(m)})};
  const sendLobby=()=>{const names=net.lobby.map(l=>l.name);net.lobby.forEach((l,i)=>{if(l.conn&&l.conn.open)l.conn.send({t:"lobby",names,you:i})})};
  const cleanLobby=()=>{net.lobby=net.lobby.filter(l=>!l.conn||l.conn.open)};
  function createRoom(tries){
    if(!window.Peer){setErr("Online play couldn't load. Check your internet connection and refresh the page.");return}
    const code=Array.from({length:4},()=>CODE_CHARS[Math.floor(Math.random()*CODE_CHARS.length)]).join("");
    const peer=new Peer(peerId(code),PEER_OPTS);
    net={peer,role:"host",code,lobby:[{name:myName(),conn:null}],inputs:{},slotConn:new Map()};
    show(p=>p.append(el("h1",null,G.title),el("p",null,"Creating your room…")));
    peer.on("open",()=>{if(net&&net.peer===peer)roomView()});
    peer.on("disconnected",()=>{if(net&&net.peer===peer&&!peer.destroyed)peer.reconnect()});
    peer.on("error",e=>{
      if(!net||net.peer!==peer)return;
      if(e.type==="unavailable-id"&&tries<4){net=null;peer.destroy();createRoom(tries+1);return}
      if(!session){setErr("Online play isn't working right now ("+e.type+"). Try again in a moment.");leave()}
    });
    peer.on("connection",conn=>{
      conn.on("data",m=>hostData(conn,m));
      conn.on("close",()=>{if(net&&net.peer===peer)hostDrop(conn)});
    });
  }
  function hostData(conn,m){
    if(!net||!m)return;
    if(m.t==="hello"){
      if(net.lobby.some(l=>l.conn===conn))return;
      if(session){conn.send({t:"busy"});return}
      cleanLobby();
      if(net.lobby.length>=G.maxPlayers){conn.send({t:"full"});return}
      net.lobby.push({name:String(m.name||"Player").slice(0,16),conn});sendLobby();roomView();
    }else if(m.t==="i"&&m.in){
      const i=net.slotConn.get(conn),c=v=>Math.max(-1,Math.min(1,+v||0));
      if(i!=null)net.inputs[i]={x:c(m.in.x),z:c(m.in.z),act:!!m.in.act};
    }
  }
  function hostDrop(conn){
    if(session&&net.slotConn.has(conn)){const i=net.slotConn.get(conn);session.players[i].human=false;session.players[i].name+=" (bot)";net.slotConn.delete(conn)}
    net.lobby=net.lobby.filter(l=>l.conn!==conn);
    if(!session){sendLobby();roomView()}
  }
  function hostStart(){
    if(!net)return;cleanLobby();
    const players=[];
    for(let i=0;i<G.maxPlayers;i++){const L=net.lobby[i];players.push(L?{name:L.name,human:true}:{name:BOT_NAMES[i],human:false})}
    net.slotConn=new Map();net.inputs={};
    net.lobby.forEach((L,i)=>{if(L.conn)net.slotConn.set(L.conn,i)});
    const st=G.init(players);
    net.lobby.forEach((L,i)=>{if(L.conn&&L.conn.open)L.conn.send({t:"start",players,slot:i,st})});
    beginMatch(players,0,st,"host");
  }
  function joinRoom(code){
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
      conn.on("open",()=>{opened=true;clearTimeout(to);conn.send({t:"hello",name:myName()})});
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
    if(m.t==="lobby"){net.names=m.names;net.mySlot=m.you;if(session)endSession();roomView()}
    else if(m.t==="full"){setErr("That room is full.");leave()}
    else if(m.t==="busy"){setErr("That room is in the middle of a game. Try again when the round ends.");leave()}
    else if(m.t==="start"){net.mySlot=m.slot;beginMatch(m.players,m.slot,m.st,"client")}
    else if(m.t==="s"&&session&&session.role==="client")session.state=m.st;
  }
  addEventListener("pagehide",()=>{if(net&&net.peer)net.peer.destroy()});

  /* ----- main loop ----- */
  let last=performance.now(),idle=0;
  function frame(now){
    requestAnimationFrame(frame);
    const dt=Math.min(.05,(now-last)/1000);last=now;
    const s=session;
    if(s){
      if(s.role!=="client"&&!s.state.over){
        s.acc+=dt;let n=0;
        while(s.acc>=1/60&&n<5){
          s.acc-=1/60;n++;
          const ins=s.players.map((p,i)=>i===s.me?readInput():p.human?((net&&net.inputs[i])||ZERO):G.bot(s.state,i));
          G.step(s.state,1/60,ins);
        }
      }
      s.sendT+=dt;
      if(s.sendT>=.05){
        s.sendT=0;
        if(s.role==="host")broadcast({t:"s",st:s.state});
        else if(s.role==="client"&&net&&net.conn&&net.conn.open)net.conn.send({t:"i",in:readInput()});
      }
      G.render(ctx,s.state,dt,s.view,s.me);
      if(G.camera)G.camera(ctx,s.state,s.me,dt);
      else{
        const f=G.focus(s.state,s.me),k=1-Math.exp(-5*dt),o=G.camOffset||{y:16,z:12.5};
        ctx.look.x+=(f.x-ctx.look.x)*k;ctx.look.y+=((f.y||0)-ctx.look.y)*k;ctx.look.z+=(f.z-ctx.look.z)*k;
        camera.position.set(ctx.look.x,ctx.look.y+o.y,ctx.look.z+o.z);camera.lookAt(ctx.look);
      }
      s.hudT-=dt;if(s.hudT<=0){s.hudT=.1;drawHud()}
      if(s.state.over&&!s.done)showResults();
    }else{
      idle+=dt*.07;const c=G.idleCam||{r:27,y:15};
      camera.position.set(Math.sin(idle)*c.r,c.y,Math.cos(idle)*c.r+(c.z||0));ctx.look.set(0,0,c.z||0);camera.lookAt(ctx.look);
      if(preview)G.render(ctx,preview.st,dt,preview.view,0);
    }
    if(ctx.env.sun){ctx.env.sun.position.set(ctx.look.x+10,ctx.look.y+22,ctx.look.z+8);ctx.env.sun.target.position.copy(ctx.look)}
    for(const f of ctx.onFrame)f(dt,now);
    renderer.render(scene,camera);
  }
  updCoins();menu();requestAnimationFrame(frame);
}
