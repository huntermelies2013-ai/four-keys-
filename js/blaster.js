// Blaster Arena: top-down shooter with three modes, weapons, pickups and a co-op zombie survival mode.
import {startGame,THREE,COLORS,ZERO,makeCharacter,driveCharacter,addClouds,addParticles,makeTree,canvasTex,steer,collideChars,pushOutCircle,clampBox,avoidPillars,blockedBy,norm,rand} from "./engine3d.js?v=35";
const H=24,SPEED=7.8,CR=.6;
// Obstacles are [x, z, radius, look]. Each map lists one quarter (Q) that is copied around the centre four times, so every side is fair.
const rot4=l=>l.flatMap(p=>[[p[0],p[1]],[-p[1],p[0]],[-p[0],-p[1]],[p[1],-p[0]]].map(([x,z])=>[x,z,...p.slice(2)]));
const MAPS=[
  {name:"Neon Grid",kind:"neon",sky:[0x07091f,0x24124a,0x0a0618],stars:1,moon:0xffe6f2,sun:0xc8d4ff,sunI:1.5,hemi:[0x8a9cff,0x1a1030],hemiI:.55,fog:[60,240],fogColor:0x1a0f38,bloom:[.55,.3,.85],
   C:[[0,0,2.6,"core"]],Q:[[9,0,1.3,"pylon"],[7,7,1.0,"crate"],[14,4,1.05,"block"],[4,14,1.05,"block"],[15,13,1.3,"pylon"],[20,8,.95,"crate"],[8,20,.95,"crate"]],
   PK:[[0,5,"w"],[11,11,"h"],[19,0,"s"],[4,10,"w"]]},
  {name:"Forest",kind:"forest",sky:[0x3a78b8,0xf6cf9a,0x7a6a8a],stars:0,sun:0xffd29a,sunI:2.8,hemi:[0xffe8d0,0x2a4a2a],hemiI:.75,fog:[60,230],fogColor:0xe8c8a0,bloom:[.35,.4,1.7],
   C:[[0,0,1.9,"oak"]],Q:[[7,3,1.0,"pine"],[3,8,1.25,"rock"],[12,10,1.0,"pine"],[16,3,1.3,"rock"],[10,17,1.0,"pine"],[19,14,1.0,"pine"],[6,14,.9,"stump"]],
   PK:[[0,4.5,"w"],[12,5,"h"],[20,7,"s"],[8,11,"w"]]},
  {name:"Ruins",kind:"ruins",sky:[0x2a1650,0xff8a5a,0x6a3a3a],stars:.2,sun:0xffb07a,sunI:2.6,hemi:[0xffd0b0,0x5a3a2a],hemiI:.75,fog:[60,260],fogColor:0xe8906a,bloom:[.35,.4,1.8],
   C:[[0,0,2.2,"statue"]],Q:[[6,6,1.2,"column"],[12,0,1.3,"block"],[14,8,1.1,"column"],[8,14,1.15,"broken"],[19,10,1.0,"broken"],[5,19,1.2,"block"]],
   PK:[[0,6,"w"],[10,9,"h"],[19,3,"s"],[14,14,"w"]]},
  {name:"Frost Base",kind:"frost",sky:[0x5a8ad0,0xdcecff,0x9ab4d8],stars:0,sun:0xfff4e8,sunI:2.1,hemi:[0xdceaff,0x6a84a8],hemiI:.6,fog:[60,230],fogColor:0xc8dcf2,exposure:.82,bloom:[.3,.4,2.2],
   C:[[0,0,2.3,"dish"]],Q:[[8,4,1.1,"crystal"],[4,9,1.0,"crate"],[14,10,1.1,"pine"],[16,2,1.0,"crate"],[9,17,1.15,"crystal"],[20,14,1.0,"pine"]],
   PK:[[0,5.5,"w"],[12,6,"h"],[20,6,"s"],[6,13,"w"]]},
  {name:"Lava Forge",kind:"lava",sky:[0x1a0505,0x7a220c,0x140404],stars:.15,sun:0xffa060,sunI:1.9,hemi:[0xff9a6a,0x2a0808],hemiI:.6,fog:[55,230],fogColor:0x3a0e08,bloom:[.65,.35,.75],
   C:[[0,0,2.5,"forge"]],Q:[[8,3,1.15,"basalt"],[4,9,1.0,"vent"],[13,10,1.2,"basalt"],[17,3,1.0,"crate"],[9,17,1.1,"vent"],[19,14,1.05,"basalt"],[13,15,.9,"crate"]],
   PK:[[0,5,"w"],[11,7,"h"],[20,8,"s"],[6,12,"w"]]},
  {name:"Sky Station",kind:"space",sky:[0x02030c,0x0b1236,0x000004],stars:1,moon:0xcfe0ff,sun:0xe4ecff,sunI:2.0,hemi:[0xa4b8ff,0x0c1028],hemiI:.55,fog:[90,420],fogColor:0x060a1e,bloom:[.5,.3,.85],
   C:[[0,0,2.4,"reactor"]],Q:[[9,2,1.15,"pod"],[4,8,1.0,"crate"],[14,9,1.2,"panel"],[18,2,1.0,"crate"],[8,15,1.15,"pod"],[16,16,1.2,"panel"],[21,10,.9,"crate"]],
   PK:[[0,5,"w"],[12,5,"h"],[19,6,"s"],[5,13,"w"]]}
];
MAPS.forEach(M=>{M.pil=[...M.C,...rot4(M.Q)];M.pk=rot4(M.PK)});
const MODES=[
  {name:"Free-for-all",desc:"Every player for themselves. First to 15 knockouts, or the most when time runs out.",players:4},
  {name:"Team Deathmatch",desc:"2 on 2. Your team is you and the player across from you. First team to 20 knockouts wins.",players:4},
  {name:"Zombies",desc:"Team up against endless waves of zombies. Each wave is bigger and faster. How long can you last?",players:4},
  {name:"Capture the Flag",desc:"2 on 2. Grab the other team's flag and bring it back to your base while your own flag is home. First to 3 captures wins.",players:4},
  {name:"Gun Game",desc:"Every knockout moves you to the next weapon. The first player to get a knockout with all 8 weapons wins.",players:4}
];
const W={
  blaster:{n:"Blaster",dmg:20,cd:.28,sp:26,life:1.0,spread:0,pel:1,col:0xffffff,range:15},
  smg:{n:"SMG",dmg:9,cd:.085,sp:28,life:.75,spread:.13,pel:1,ammo:60,col:0xffd84a,range:12},
  shotgun:{n:"Shotgun",dmg:13,cd:.75,sp:22,life:.42,spread:.34,pel:6,ammo:8,col:0xff9a5a,range:6},
  rail:{n:"Railgun",dmg:75,cd:1.1,sp:70,life:.45,spread:0,pel:1,ammo:5,pierce:true,col:0x7ff3ff,range:22},
  rocket:{n:"Rockets",dmg:60,cd:1.0,sp:15,life:1.6,spread:0,pel:1,ammo:4,splash:2.8,col:0xff6a2a,range:16},
  drone:{n:"Drone",dmg:10,cd:.55,sp:30,life:.7,spread:.06,pel:1,col:0x6fe8ff,range:14},
  strike:{n:"Airstrike",dmg:75,splash:3.4,col:0xff6a2a}
};
const SPECIALS=["smg","shotgun","rail","rocket"];
const ZSP=[[-4.5,-4.5],[4.5,4.5],[-4.5,4.5],[4.5,-4.5]];
const SP=[[-20,-20],[20,20],[-20,20],[20,-20],[0,-21],[0,21],[-21,0],[21,0]];
const DUR=180,FFA_WIN=15,TDM_WIN=20;
const P=s=>(MAPS[s.map]||MAPS[0]).pil;
const fmt=t=>{t=Math.max(0,Math.ceil(t));return Math.floor(t/60)+":"+String(t%60).padStart(2,"0")};
const angDiff=(a,b)=>Math.abs(((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI);
const TEAMS=s=>s.mode===1||s.mode===3;
const teamOf=(s,i)=>TEAMS(s)?i%2:s.mode===2?0:i;
const GG=["smg","shotgun","rocket","rail","smg","shotgun","rail","blaster"];
const CTF_WIN=3,BASE=[[-21.5,0],[21.5,0]];
const STREAK=s=>s.mode===2?[8,15]:[3,5];
const ZMULT={easy:.7,normal:1,hard:1.25,extreme:1.5};

function segDist(ax,az,bx,bz,px,pz){const vx=bx-ax,vz=bz-az,l=vx*vx+vz*vz||1;const t=Math.max(0,Math.min(1,((px-ax)*vx+(pz-az)*vz)/l));return Math.hypot(ax+vx*t-px,az+vz*t-pz)}
function ev(s,type,x,z,extra){s.evn=(s.evn||0)+1;s.ev.push({n:s.evn,type,x,z,...extra});if(s.ev.length>12)s.ev.shift()}
function feed(s,text){s.fn=(s.fn||0)+1;s.feed.push({n:s.fn,text,t:s.t});if(s.feed.length>5)s.feed.shift()}
function assist(s,i,ry){
  const e=s.e[i];let best=ry,bd=.6;
  const look=(x,z)=>{const dx=x-e.x,dz=z-e.z,d=Math.hypot(dx,dz);if(d>22)return;const a=Math.atan2(dx,dz),df=angDiff(ry,a);if(df<bd){bd=df;best=a}};
  s.e.forEach((o,j)=>{if(j!==i&&o.dead<=0&&teamOf(s,j)!==teamOf(s,i))look(o.x,o.z)});
  if(s.mode===2)s.zs.forEach(z=>look(z.x,z.z));
  return best;
}
function spawnPoint(s,e){
  let best=SP[0],bs=-1;const side=s.mode===3?(teamOf(s,s.e.indexOf(e))?1:-1):0;
  for(const p of SP){
    if(side&&Math.sign(p[0])!==side)continue;
    const foes=s.e.filter((o,j)=>o!==e&&o.dead<=0&&(s.mode===2||teamOf(s,j)!==teamOf(s,s.e.indexOf(e))));
    const d=Math.min(99,...foes.map(o=>Math.hypot(o.x-p[0],o.z-p[1])),...(s.mode===2?s.zs.map(z=>Math.hypot(z.x-p[0],z.z-p[1])):[99]));
    if(d>bs){bs=d;best=p}
  }
  return best;
}
function respawn(s,e,hp=100){let p=spawnPoint(s,e);e.streak=0;if(s.mode===2){const m=s.e.find(o=>o!==e&&o.dead<=0);if(m)p=[Math.max(-H+1,Math.min(H-1,m.x+rand(-2,2))),Math.max(-H+1,Math.min(H-1,m.z+rand(-2,2)))]}e.x=p[0];e.z=p[1];e.vx=e.vz=0;e.hp=hp;e.sh=0;e.inv=1.5;e.dead=0;e.w=s.mode===4?GG[e.gg||0]:"blaster";e.ammo=0}
function damage(s,i,amt,by,wname){
  const e=s.e[i];if(e.dead>0||e.inv>0)return;
  if(e.sh>0){const a=Math.min(e.sh,amt);e.sh-=a;amt-=a}
  e.hp-=amt;e.hf=.15;
  if(e.hp<=0){
    e.hp=0;e.deaths++;e.dead=s.mode===2?999:3;e.streak=0;ev(s,"ko",e.x,e.z,{slot:i});
    if(s.flags)s.flags.forEach(f=>{if(f.carrier===i){f.carrier=-1;f.x=e.x;f.z=e.z;f.t=15;feed(s,s.names[i]+" dropped the flag")}});
    if(by>=0&&by!==i){const k=s.e[by];k.kills++;if(s.mode===1)s.ts[teamOf(s,by)]++;feed(s,s.names[by]+" knocked out "+s.names[i]+" ("+W[wname].n+")");
      if(s.mode===4&&k.dead<=0){k.gg++;if(k.gg>=GG.length){s.ggWin=by;s.over=true;feed(s,s.names[by]+" wins Gun Game!")}else{k.w=GG[k.gg];k.ammo=0;feed(s,s.names[by]+" moves up to the "+W[k.w].n+" ("+(k.gg+1)+"/"+GG.length+")")}}
      addStreak(s,by);}
    else if(by===-2)feed(s,s.names[i]+" was caught by zombies");
  }
}
function hitZombie(s,z,amt,by){
  z.hp-=amt;z.hf=.12;
  if(z.hp<=0&&!z.gone){z.gone=true;s.zk++;if(by>=0){s.e[by].zk++;addStreak(s,by)}ev(s,"zko",z.x,z.z,{big:z.k==="brute"||z.k==="boss"})}
}
function explode(s,x,z,owner,w){
  ev(s,"boom",x,z);
  const spec=W[w];
  s.e.forEach((e,j)=>{if(e.dead>0)return;if(j!==owner&&teamOf(s,j)===teamOf(s,owner))return;if(w==="strike"&&j===owner)return;const d=Math.hypot(e.x-x,e.z-z);if(d<spec.splash){const f=1-d/spec.splash;damage(s,j,spec.dmg*(j===owner?.4:1)*(.4+.6*f),owner,w);const n=d||1;e.vx+=(e.x-x)/n*12*f;e.vz+=(e.z-z)/n*12*f;e.stun=.25}});
  s.zs.forEach(zb=>{const d=Math.hypot(zb.x-x,zb.z-z);if(d<spec.splash)hitZombie(s,zb,spec.dmg*(.4+.6*(1-d/spec.splash)),owner)});
}
function addStreak(s,i){
  const e=s.e[i];if(e.dead>0)return;e.streak=(e.streak||0)+1;const[a,b]=STREAK(s);
  if(e.streak===a){s.drones.push({id:s.nid++,o:i,t:15,x:e.x,z:e.z,cd:1,a:Math.random()*6});e.su=(e.su||0)+1;feed(s,s.names[i]+" called in a drone!");ev(s,"drone",e.x,e.z,{slot:i})}
  if(e.streak===b){
    let tx=e.x,tz=e.z,bd=1e9;const foes=s.mode===2?s.zs:s.e.filter((o,j)=>o.dead<=0&&teamOf(s,j)!==teamOf(s,i));
    foes.forEach(o=>{const n=foes.filter(q=>Math.hypot(q.x-o.x,q.z-o.z)<6).length,d=-n*10+Math.hypot(o.x-e.x,o.z-e.z)*.1;if(d<bd){bd=d;tx=o.x;tz=o.z}});
    s.strikes.push({id:s.nid++,o:i,x:tx,z:tz,t:1.8,n:0});e.su=(e.su||0)+1;feed(s,s.names[i]+" called in an airstrike!");ev(s,"strike",tx,tz,{slot:i})}
}
function startWave(s){
  s.wave++;s.brk=0;
  const m=ZMULT[s.diff]||1;
  s.zq=Math.min(42,Math.round((4+s.wave*3)*(.8+m*.2)));
  if(s.wave%5===0)s.boss=true;
  feed(s,"Wave "+s.wave+" is coming");
}
function spawnZombie(s){
  const m=ZMULT[s.diff]||1,sc=Math.min(1.6,1+s.wave*.04),pil=P(s);
  const alive=s.e.filter(e=>e.dead<=0);
  let x=0,z=0,tries=0;
  do{const t=alive[Math.floor(Math.random()*alive.length)]||{x:0,z:0},a=Math.random()*Math.PI*2,d=rand(14,21);x=Math.max(-H+1,Math.min(H-1,t.x+Math.sin(a)*d));z=Math.max(-H+1,Math.min(H-1,t.z+Math.cos(a)*d));tries++}
  while(tries<14&&(alive.some(e=>Math.hypot(e.x-x,e.z-z)<9)||pil.some(p=>Math.hypot(p[0]-x,p[1]-z)<p[2]+1)));
  let k="walker";
  if(s.boss){k="boss";s.boss=false}
  else if(s.wave>=5&&Math.random()<.12)k="brute";
  else if(s.wave>=3&&Math.random()<.3)k="runner";
  const base={walker:[40,3.1,12],runner:[25,5.4,9],brute:[170,2.4,28],boss:[650,2.2,35]}[k];
  s.zs.push({id:s.nid++,k,x,z,vx:0,vz:0,ry:0,hp:base[0]*m*(1+s.wave*.05),max:base[0]*m*(1+s.wave*.05),sp:base[1]*sc,dmg:base[2]*m,cd:0,hf:0});
}

/* ---------- map building (graphics only, no gameplay) ---------- */
const Sm=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.75,...o});
const Glow=(c,i=1.6,o={})=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:i,roughness:.4,...o});
const Add=(c,op=.85)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:op,blending:THREE.AdditiveBlending,depthWrite:false});
function put(g,geo,mat,x=0,y=0,z=0,o={}){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);if(o.r)m.rotation.set(...o.r);if(o.s)typeof o.s==="number"?m.scale.setScalar(o.s):m.scale.set(...o.s);m.castShadow=o.cast??true;m.receiveShadow=o.recv??true;g.add(m);return m}
// many copies of one mesh in a single draw call: items are [x,y,z,ry,sx,sy,sz,color]
function inst(g,geo,mat,items,cast=false){
  const m=new THREE.InstancedMesh(geo,mat,items.length),o=new THREE.Object3D(),c=new THREE.Color();
  items.forEach((it,k)=>{o.position.set(it[0],it[1],it[2]);o.rotation.set(0,it[3]||0,0);o.scale.set(it[4]??1,it[5]??it[4]??1,it[6]??it[4]??1);o.updateMatrix();m.setMatrixAt(k,o.matrix);if(it[7]!=null)m.setColorAt(k,c.setHex(it[7]))});
  m.castShadow=cast;m.receiveShadow=true;g.add(m);return m;
}
const ring=(n,r0,r1,fn)=>{for(let k=0;k<n;k++){const a=Math.random()*Math.PI*2,d=rand(r0,r1);fn(Math.sin(a)*d,Math.cos(a)*d,k,a)}};
const clearOf=(M,x,z,pad)=>M.pil.every(p=>Math.hypot(p[0]-x,p[1]-z)>p[2]+pad)&&M.pk.every(p=>Math.hypot(p[0]-x,p[1]-z)>1.3+pad);
// floor texture: fn(x, S, w2p) where w2p turns metres into pixels
function floorTex(fn,S=2048){return canvasTex((x,S2)=>fn(x,S2,m=>(m+H)/(2*H)*S2),S)}
function noise(x,S,n,cols,w=2,h=2){for(let k=0;k<n;k++){x.fillStyle=cols[k%cols.length];x.fillRect(Math.random()*S,Math.random()*S,w,h)}}
function winTex(){return canvasTex((x,S)=>{x.fillStyle="#090c1c";x.fillRect(0,0,S,S);const c=["#ffd890","#8ad4ff","#ff9ad8","#11152a","#11152a","#11152a"];for(let i=0;i<16;i++)for(let j=0;j<16;j++){x.fillStyle=c[Math.floor(Math.random()*c.length)];x.fillRect(i*S/16+4,j*S/16+5,S/16-8,S/16-10)}},256)}

function buildMap(ctx,g,M){
  const K=M.kind,anim=[];
  ctx.tick.push((dt,now)=>{for(const f of anim)f(dt,now/1000)});
  // floor
  let tex;
  if(K==="neon")tex=floorTex((x,S,w)=>{
    x.fillStyle="#0b1030";x.fillRect(0,0,S,S);noise(x,S,6000,["rgba(120,140,255,.05)","rgba(0,0,0,.2)"],3,3);
    for(let m=-H;m<=H;m++){const p=w(m),big=m%6===0;x.strokeStyle=big?"rgba(61,230,210,.75)":"rgba(90,140,255,.16)";x.lineWidth=big?4:1.5;x.beginPath();x.moveTo(p,0);x.lineTo(p,S);x.moveTo(0,p);x.lineTo(S,p);x.stroke()}
    x.strokeStyle="rgba(255,80,200,.9)";x.lineWidth=7;[4.6,6.4].forEach(r=>{x.beginPath();x.arc(S/2,S/2,r/(2*H)*S,0,7);x.stroke()});
    x.strokeStyle="rgba(255,80,200,.7)";x.lineWidth=8;x.strokeRect(w(-H+.7),w(-H+.7),w(H-.7)-w(-H+.7),w(H-.7)-w(-H+.7));
    SP.forEach(p=>{x.strokeStyle="rgba(61,230,210,.8)";x.lineWidth=5;x.beginPath();x.arc(w(p[0]),w(p[1]),1.4/(2*H)*S,0,7);x.stroke()});
  });
  else if(K==="forest")tex=floorTex((x,S,w)=>{
    x.fillStyle="#4b8d3a";x.fillRect(0,0,S,S);
    for(let k=0;k<60;k++){x.fillStyle=`rgba(${30+Math.random()*40|0},${80+Math.random()*50|0},30,.25)`;x.beginPath();x.ellipse(Math.random()*S,Math.random()*S,rand(40,160),rand(30,120),Math.random()*3,0,7);x.fill()}
    noise(x,S,45000,["rgba(40,110,40,.55)","rgba(110,170,70,.5)","rgba(70,140,50,.6)","rgba(30,80,30,.5)"],2,7);
    x.lineCap="round";x.lineJoin="round";
    const path=(pts,wd)=>{[[wd*1.25,"rgba(110,85,50,.35)"],[wd,"rgba(150,115,70,.85)"]].forEach(([lw,c])=>{x.strokeStyle=c;x.lineWidth=lw;x.beginPath();pts.forEach((p,i)=>i?x.lineTo(w(p[0]),w(p[1])):x.moveTo(w(p[0]),w(p[1])));x.stroke()})};
    SP.slice(0,4).forEach(p=>path([[p[0],p[1]],[p[0]*.55+rand(-2,2),p[1]*.55+rand(-2,2)],[p[0]*.18,p[1]*.18]],90));
    x.strokeStyle="rgba(150,115,70,.85)";x.lineWidth=90;x.beginPath();x.arc(S/2,S/2,4.6/(2*H)*S,0,7);x.stroke();
    noise(x,S,2500,["#ffffff","#ffe25a","#ff8ac0","#b9a0ff"],5,5);noise(x,S,1500,["rgba(90,70,50,.6)"],4,3);
  });
  else if(K==="ruins")tex=floorTex((x,S,w)=>{
    x.fillStyle="#c9a26a";x.fillRect(0,0,S,S);noise(x,S,30000,["rgba(170,120,70,.35)","rgba(240,210,160,.35)","rgba(150,100,60,.3)"],3,3);
    x.strokeStyle="rgba(150,105,60,.22)";x.lineWidth=5;for(let k=0;k<160;k++){const a=Math.random()*S,b=Math.random()*S;x.beginPath();x.moveTo(a,b);x.quadraticCurveTo(a+60,b+rand(-25,25),a+rand(120,220),b+rand(-10,10));x.stroke()}
    x.save();x.beginPath();x.arc(S/2,S/2,11.5/(2*H)*S,0,7);x.clip();
    const t=2/(2*H)*S;for(let i=-8;i<8;i++)for(let j=-8;j<8;j++){const off=(j%2)*t/2;x.fillStyle=`rgb(${190+Math.random()*30|0},${150+Math.random()*25|0},${100+Math.random()*20|0})`;x.fillRect(S/2+i*t+off+3,S/2+j*t*.7+3,t-6,t*.7-6)}
    x.strokeStyle="rgba(90,60,30,.5)";x.lineWidth=3;for(let k=0;k<26;k++){let a=S/2+rand(-400,400),b=S/2+rand(-400,400);x.beginPath();x.moveTo(a,b);for(let q=0;q<5;q++){a+=rand(-40,40);b+=rand(-40,40);x.lineTo(a,b)}x.stroke()}
    x.restore();x.strokeStyle="rgba(120,80,40,.45)";x.lineWidth=10;x.beginPath();x.arc(S/2,S/2,11.5/(2*H)*S,0,7);x.stroke();
    noise(x,S,700,["rgba(120,90,60,.8)","rgba(200,170,130,.9)"],7,5);
  });
  else if(K==="lava")tex=floorTex((x,S,w)=>{
    x.fillStyle="#2a2224";x.fillRect(0,0,S,S);noise(x,S,40000,["rgba(70,55,55,.5)","rgba(15,10,12,.5)","rgba(110,80,70,.25)"],3,3);
    const t=2.4/(2*H)*S;for(let i=0;i<S/t+1;i++)for(let j=0;j<S/t+1;j++){x.strokeStyle="rgba(10,6,8,.7)";x.lineWidth=5;x.beginPath();const ox=(j%2)*t/2;x.moveTo(i*t+ox,j*t);x.lineTo(i*t+ox+t*.5,j*t+t*.3);x.lineTo(i*t+ox+t*.5,j*t+t*.9);x.stroke()}
    x.lineCap="round";for(let k=0;k<70;k++){let a=Math.random()*S,b=Math.random()*S;const pts=[[a,b]];for(let q=0;q<7;q++){a+=rand(-70,70);b+=rand(-70,70);pts.push([a,b])}
      [[16,"rgba(255,90,20,.25)"],[7,"rgba(255,140,40,.9)"],[2.5,"rgba(255,230,140,1)"]].forEach(([lw,c])=>{x.strokeStyle=c;x.lineWidth=lw;x.beginPath();pts.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.stroke()})}
    x.strokeStyle="rgba(255,120,30,.85)";x.lineWidth=12;x.beginPath();x.arc(S/2,S/2,4.8/(2*H)*S,0,7);x.stroke();
    SP.forEach(p=>{x.strokeStyle="rgba(255,200,80,.8)";x.lineWidth=6;x.beginPath();x.arc(w(p[0]),w(p[1]),1.4/(2*H)*S,0,7);x.stroke()});
  });
  else if(K==="space")tex=floorTex((x,S,w)=>{
    x.fillStyle="#5a6476";x.fillRect(0,0,S,S);const t=3/(2*H)*S;
    for(let i=0;i<S/t;i++)for(let j=0;j<S/t;j++){const v=90+Math.random()*30|0;x.fillStyle=`rgb(${v},${v+8},${v+22})`;x.fillRect(i*t+3,j*t+3,t-6,t-6);x.fillStyle="rgba(30,36,50,.8)";[[8,8],[t-12,8],[8,t-12],[t-12,t-12]].forEach(([a,b])=>{x.beginPath();x.arc(i*t+a,j*t+b,3,0,7);x.fill()})}
    noise(x,S,20000,["rgba(255,255,255,.05)","rgba(0,0,0,.12)"],3,3);
    const stripe=(x0,y0,ww,hh)=>{x.save();x.beginPath();x.rect(x0,y0,ww,hh);x.clip();x.fillStyle="#ffc23d";x.fillRect(x0,y0,ww,hh);x.fillStyle="#1a1a1a";for(let k=-hh;k<ww+hh;k+=40){x.beginPath();x.moveTo(x0+k,y0);x.lineTo(x0+k+20,y0);x.lineTo(x0+k+20-hh,y0+hh);x.lineTo(x0+k-hh,y0+hh);x.fill()}x.restore()};
    const e=w(-H+1.2),f=w(H-1.2);stripe(e,e,f-e,22);stripe(e,f-22,f-e,22);stripe(e,e,22,f-e);stripe(f-22,e,22,f-e);
    x.strokeStyle="rgba(90,200,255,.9)";x.lineWidth=10;x.beginPath();x.arc(S/2,S/2,5/(2*H)*S,0,7);x.stroke();x.lineWidth=4;x.beginPath();x.arc(S/2,S/2,6.2/(2*H)*S,0,7);x.stroke();
    SP.forEach(p=>{x.strokeStyle="rgba(90,200,255,.85)";x.lineWidth=5;x.beginPath();x.arc(w(p[0]),w(p[1]),1.4/(2*H)*S,0,7);x.stroke()});
  });
  else tex=floorTex((x,S,w)=>{
    x.fillStyle="#dde7f2";x.fillRect(0,0,S,S);noise(x,S,30000,["rgba(170,195,225,.35)","rgba(255,255,255,.7)","rgba(190,210,235,.3)"],3,3);
    for(let k=0;k<26;k++){x.fillStyle="rgba(160,205,240,.55)";x.beginPath();x.ellipse(Math.random()*S,Math.random()*S,rand(40,140),rand(25,80),Math.random()*3,0,7);x.fill()}
    x.strokeStyle="rgba(140,160,190,.25)";x.lineWidth=16;x.setLineDash([22,14]);for(let k=0;k<6;k++){x.beginPath();x.moveTo(Math.random()*S,0);x.bezierCurveTo(Math.random()*S,S*.3,Math.random()*S,S*.7,Math.random()*S,S);x.stroke()}x.setLineDash([]);
    x.strokeStyle="rgba(240,190,40,.55)";x.lineWidth=10;x.beginPath();x.arc(S/2,S/2,5.4/(2*H)*S,0,7);x.stroke();
    [[-1,0],[1,0],[0,-1],[0,1]].forEach(([a,b])=>{x.beginPath();x.moveTo(w(a*7),w(b*7));x.lineTo(w(a*20),w(b*20));x.stroke()});
  });
  const top=K==="lava"?Sm(0xffffff,{map:tex,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.55,roughness:.85}):K==="space"?Sm(0xffffff,{map:tex,roughness:.45,metalness:.55}):K==="neon"?Sm(0xffffff,{map:tex,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.45,roughness:.5,metalness:.15}):Sm(0xffffff,{map:tex,roughness:K==="frost"?.55:.9});
  const sideC={neon:0x12183a,forest:0x4a3420,ruins:0xa07848,frost:0xbfd0e4,lava:0x1c1416,space:0x3a4256}[K],side=Sm(sideC);
  const floor=new THREE.Mesh(new THREE.BoxGeometry(H*2,1,H*2),[side,side,top,side,side,side]);floor.position.y=-.5;floor.receiveShadow=true;g.add(floor);
  // ground around the arena
  if(K!=="neon"&&K!=="lava"&&K!=="space"){
    const gc={forest:0x3f7a32,ruins:0xd2a868,frost:0xe6eef7}[K];
    const gt=canvasTex((x,S)=>{const c=new THREE.Color(gc);x.fillStyle="#"+c.getHexString();x.fillRect(0,0,S,S);noise(x,S,9000,["rgba(0,0,0,.08)","rgba(255,255,255,.08)"],3,3)},256,[60,60]);
    put(g,new THREE.CircleGeometry(420,48),Sm(0xffffff,{map:gt,roughness:1}),0,-.03,0,{r:[-Math.PI/2,0,0],cast:false});
  }
  ({neon:buildNeon,forest:buildForest,ruins:buildRuins,frost:buildFrost,lava:buildLava,space:buildSpace})[K](ctx,g,M,anim);
}

/* Neon Grid: a glowing rooftop arena above a city at night */
function buildNeon(ctx,g,M,anim){
  const dark=Sm(0x161c44,{roughness:.35,metalness:.6}),cyan=Glow(0x3de6d2,1.3),pink=Glow(0xff4fc8,1.5);
  const bt=winTex();bt.wrapS=bt.wrapT=THREE.RepeatWrapping;bt.repeat.set(6,10);
  put(g,new THREE.BoxGeometry(H*2+3,90,H*2+3),Sm(0x1a2040,{map:bt,emissiveMap:bt,emissive:0xffffff,emissiveIntensity:.7,roughness:.6}),0,-45.6,0,{cast:false});
  put(g,new THREE.BoxGeometry(H*2+3.6,.5,H*2+3.6),Sm(0x20264e,{metalness:.7,roughness:.3}),0,-1.05,0,{cast:false});
  [[0,-H,H*2+.6,.5],[0,H,H*2+.6,.5],[-H,0,.5,H*2],[H,0,.5,H*2]].forEach(([x,z,sx,sz])=>{put(g,new THREE.BoxGeometry(sx,1.1,sz),dark,x,.55,z);put(g,new THREE.BoxGeometry(sx+.06,.1,sz+.06),cyan,x,1.12,z,{cast:false})});
  [[-1,-1],[1,1],[-1,1],[1,-1]].forEach(([a,b])=>{put(g,new THREE.CylinderGeometry(.6,.7,3.4,8),dark,a*H,1.7,b*H);[1,2.2,3.2].forEach(y=>put(g,new THREE.TorusGeometry(.66,.06,6,24),pink,a*H,y,b*H,{r:[Math.PI/2,0,0],cast:false}))});
  // city
  const wt=[winTex(),winTex(),winTex()];
  ring(70,40,160,(x,z,k)=>{const far=Math.hypot(x,z)>80,h=far?rand(40,100):rand(20,62),wd=rand(6,14),t=wt[k%3].clone();t.needsUpdate=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(Math.round(wd/3),Math.round(h/4));
    const m=put(g,new THREE.BoxGeometry(wd,h,rand(6,14)),new THREE.MeshStandardMaterial({color:0x1a2040,map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.75,roughness:.6}),x,-70+h/2,z,{cast:false,recv:false});m.rotation.y=Math.random();
    if(h>70&&k%2)put(g,new THREE.SphereGeometry(.5,8,6),Glow(0xff3030,3),x,-70+h+.6,z,{cast:false})});
  put(g,new THREE.CircleGeometry(400,32),Sm(0x05060f),0,-70,0,{r:[-Math.PI/2,0,0],cast:false});
  // searchlights
  for(let k=0;k<3;k++){const b=new THREE.Group();b.position.set(Math.sin(k*2.1)*70,-70,Math.cos(k*2.1)*70);const c=put(b,new THREE.ConeGeometry(6,140,20,1,true),Add(k%2?0x8ab4ff:0xff8ad8,.07),0,70,0,{cast:false});c.material.side=THREE.DoubleSide;g.add(b);anim.push((dt,t)=>{b.rotation.z=Math.sin(t*.25+k*2)*.35;b.rotation.x=Math.cos(t*.2+k)*.3})}
  // obstacles
  M.pil.forEach(([x,z,r,t],k)=>{
    if(t==="core"){
      put(g,new THREE.CylinderGeometry(r,r+.2,.5,24),dark,x,.25,z);put(g,new THREE.CylinderGeometry(r*.66,r*.72,3,20),Sm(0x10142e,{metalness:.8,roughness:.25}),x,1.75,z);
      for(let q=0;q<6;q++){const a=q/6*Math.PI*2;put(g,new THREE.BoxGeometry(.12,2.6,.12),cyan,x+Math.sin(a)*r*.68,1.75,z+Math.cos(a)*r*.68,{cast:false})}
      const rings=[1,2.1].map(y=>put(g,new THREE.TorusGeometry(r*.85,.08,8,48),cyan,x,y,z,{r:[Math.PI/2,0,0],cast:false}));
      const orb=put(g,new THREE.SphereGeometry(.85,24,16),pink,x,3.9,z,{cast:false});
      anim.push((dt,tt)=>{rings.forEach((m,i)=>{m.position.y=(i?2.1:1)+Math.sin(tt*1.5+i*2)*.35;m.rotation.y+=dt*(i?.8:-.8)});orb.material.emissiveIntensity=1.8+Math.sin(tt*3)*.8;orb.position.y=3.9+Math.sin(tt*1.2)*.15});
    }else if(t==="pylon"){
      put(g,new THREE.CylinderGeometry(r*.8,r,3,6),dark,x,1.5,z);
      for(let q=0;q<6;q++){const a=q/6*Math.PI*2+Math.PI/6;put(g,new THREE.BoxGeometry(.07,2.6,.07),q%2?cyan:pink,x+Math.sin(a)*r*.86,1.5,z+Math.cos(a)*r*.86,{cast:false})}
      put(g,new THREE.CylinderGeometry(r*.84,r*.84,.18,6),cyan,x,3.05,z,{cast:false});
    }else if(t==="block"){
      put(g,new THREE.BoxGeometry(r*1.75,1.5,r*1.75),dark,x,.75,z,{r:[0,k,0]});put(g,new THREE.BoxGeometry(r*1.8,.1,r*1.8),pink,x,1.1,z,{r:[0,k,0],cast:false});
    }else{
      put(g,new THREE.BoxGeometry(1.4,1.1,1.4),Sm(0x1d2450,{metalness:.5,roughness:.35}),x,.55,z,{r:[0,k*.7,0]});put(g,new THREE.BoxGeometry(1.0,.8,1.0),Sm(0x1d2450,{metalness:.5,roughness:.35}),x+.15,1.5,z-.1,{r:[0,k*.7+.6,0]});
      put(g,new THREE.BoxGeometry(1.44,.08,1.44),cyan,x,.75,z,{r:[0,k*.7,0],cast:false});
    }
  });
  addParticles(ctx,g,{n:180,box:[H,0,9,H],mode:"rise",speed:.7,color:0x6fe8ff,size:.22,additive:true,opacity:.8});
}

/* Forest: a clearing in the woods at golden hour */
function buildForest(ctx,g,M,anim){
  const wood=Sm(0x7a5230,{roughness:.9}),posts=[];
  for(let a=-H;a<=H;a+=2.4)[[a,-H],[a,H],[-H,a],[H,a]].forEach(([x,z])=>posts.push([x,.65,z,0,1,1,1]));
  inst(g,new THREE.CylinderGeometry(.15,.17,1.3,8),wood,posts,true);
  [[0,-H,0],[0,H,0],[-H,0,1],[H,0,1]].forEach(([x,z,r])=>[.45,.95].forEach(y=>put(g,new THREE.CylinderGeometry(.08,.08,H*2,8),wood,x,y,z,{r:r?[Math.PI/2,0,0]:[0,0,Math.PI/2]})));
  const rock=Sm(0x8b9096,{flatShading:true,roughness:.95}),moss=Sm(0x4f8f3a,{flatShading:true,roughness:1});
  M.pil.forEach(([x,z,r,t],k)=>{
    if(t==="oak"){const tr=makeTree("round",2.5);tr.position.set(x,0,z);g.add(tr);for(let q=0;q<5;q++){const a=q/5*Math.PI*2;put(g,new THREE.CapsuleGeometry(.14,.8,4,8),Sm(0x6a4520),x+Math.sin(a)*.7,.1,z+Math.cos(a)*.7,{r:[Math.PI/2.4,a,0]})}}
    else if(t==="pine"){const tr=makeTree("pine",1.45+(k%3)*.2);tr.position.set(x,0,z);tr.rotation.y=k;g.add(tr)}
    else if(t==="rock"){put(g,new THREE.DodecahedronGeometry(r*1.1,0),rock,x,r*.45,z,{s:[1,.75,1],r:[0,k,0]});put(g,new THREE.SphereGeometry(r*.75,10,6,0,Math.PI*2,0,Math.PI/2),moss,x+.1,r*.9,z,{s:[1,.4,1],cast:false})}
    else{put(g,new THREE.CylinderGeometry(r*.8,r*.95,.75,14),Sm(0x6a4520,{roughness:.95}),x,.37,z);put(g,new THREE.CircleGeometry(r*.8,20),Sm(0xd8b07a),x,.76,z,{r:[-Math.PI/2,0,0],cast:false});
      [[.9,.3],[-.7,.6],[.3,-1]].forEach(([a,b])=>{put(g,new THREE.CylinderGeometry(.04,.05,.22,6),Sm(0xf4efe0),x+a,.11,z+b,{cast:false});put(g,new THREE.SphereGeometry(.14,10,6,0,Math.PI*2,0,Math.PI/2),Sm(0xd8312b,{roughness:.5}),x+a,.2,z+b,{cast:false})})}
  });
  // grass tufts and flowers
  const tufts=[],flowers=[];
  for(let k=0;k<900;k++){const x=rand(-H+.6,H-.6),z=rand(-H+.6,H-.6);if(!clearOf(M,x,z,.2))continue;tufts.push([x,.16,z,Math.random()*3,rand(.7,1.4),rand(.8,1.6),rand(.7,1.4),[0x3f8a34,0x5aa83c,0x2f7a2c][k%3]])}
  inst(g,new THREE.ConeGeometry(.12,.38,5),Sm(0xffffff,{roughness:1}),tufts);
  for(let k=0;k<260;k++){const x=rand(-H+.6,H-.6),z=rand(-H+.6,H-.6);if(!clearOf(M,x,z,.2))continue;flowers.push([x,.12,z,0,1,1,1,[0xffffff,0xffe25a,0xff8ac0,0xb9a0ff,0xff6a4a][k%5]])}
  inst(g,new THREE.SphereGeometry(.08,8,6),Sm(0xffffff,{roughness:.6}),flowers);
  // outside: bushes, woods, hills, mountains, river
  const bush=[];for(let a=-H-1;a<=H+1;a+=1.7)[[a,-H-1.3],[a,H+1.3],[-H-1.3,a],[H+1.3,a]].forEach(([x,z])=>bush.push([x,.4,z,Math.random()*3,rand(.9,1.5),rand(.7,1.1),rand(.9,1.5),[0x3a7f34,0x2f6f2c,0x4f9a3c][Math.floor(Math.random()*3)]]));
  inst(g,new THREE.IcosahedronGeometry(.8,0),Sm(0xffffff,{flatShading:true,roughness:.9}),bush);
  ring(70,29,85,(x,z,k)=>{if(Math.abs(z-38)<5)return;const tr=makeTree(k%4?"pine":k%8?"round":"autumn",rand(1.6,3));tr.position.set(x,0,z);tr.traverse(m=>m.castShadow=false);g.add(tr)});
  ring(12,100,160,(x,z)=>put(g,new THREE.SphereGeometry(rand(20,35),16,10),Sm(0x4a8a3a,{roughness:1}),x,-6,z,{s:[1,.35,1],cast:false}));
  ring(14,190,240,(x,z)=>{const h=rand(50,90);put(g,new THREE.ConeGeometry(h*.8,h,7),Sm(0x6f84aa,{flatShading:true,roughness:1}),x,h/2-8,z,{cast:false})});
  const wt=canvasTex((x,S)=>{x.fillStyle="#3a86c8";x.fillRect(0,0,S,S);x.strokeStyle="rgba(255,255,255,.35)";x.lineWidth=2;for(let k=0;k<60;k++){const a=Math.random()*S,b=Math.random()*S;x.beginPath();x.moveTo(a,b);x.quadraticCurveTo(a+12,b-4,a+26,b);x.stroke()}},256,[40,2]);
  put(g,new THREE.PlaneGeometry(300,7),Sm(0xffffff,{map:wt,roughness:.15,metalness:.3}),0,.0,38,{r:[-Math.PI/2,0,0],cast:false});
  anim.push((dt)=>{wt.offset.x+=dt*.05});
  addParticles(ctx,g,{n:110,box:[H,.4,3.6,H],mode:"float",speed:1,sway:.6,color:0xe8ff7a,size:.28,additive:true,twinkle:true,opacity:.9});
  addParticles(ctx,g,{n:70,box:[H,0,12,H],mode:"fall",speed:.8,sway:1.2,color:0xf0a040,size:.2,opacity:.85});
}

/* Ruins: an old desert temple at sunset */
function buildRuins(ctx,g,M,anim){
  const sand=Sm(0xd8b888,{roughness:.95,flatShading:true}),stone=Sm(0xe0c89c,{roughness:.9,flatShading:true});
  const blocks=[];for(let a=-H;a<H;a+=2.4)[[a+1.2,-H,0],[a+1.2,H,0],[-H,a+1.2,1],[H,a+1.2,1]].forEach(([x,z,r])=>{const h=rand(.8,1.6);blocks.push([x,h/2,z,r?Math.PI/2:0,1,h,1,[0xe0c89c,0xd4b88a,0xc8a878][Math.floor(Math.random()*3)]])});
  inst(g,new THREE.BoxGeometry(2.3,1,.7),Sm(0xffffff,{roughness:.9}),blocks,true);
  // torches
  const flames=[];
  for(let a=-H+4;a<H;a+=10)[[a,-H],[a,H],[-H,a],[H,a]].forEach(([x,z])=>{put(g,new THREE.CylinderGeometry(.08,.12,2.2,6),Sm(0x5a3a20),x,1.1,z,{cast:false});put(g,new THREE.ConeGeometry(.3,.35,10,1,true),Sm(0x3a2a20,{side:THREE.DoubleSide}),x,2.35,z,{r:[Math.PI,0,0],cast:false});const f=put(g,new THREE.ConeGeometry(.22,.7,10),Add(0xffa040,.95),x,2.75,z,{cast:false});const f2=put(g,new THREE.ConeGeometry(.12,.45,8),Add(0xfff0a0,.95),x,2.65,z,{cast:false});flames.push(f,f2)});
  anim.push(()=>flames.forEach(f=>{const k=.8+Math.random()*.45;f.scale.set(1,k,1)}));
  M.pil.forEach(([x,z,r,t],k)=>{
    if(t==="statue"){put(g,new THREE.BoxGeometry(4.6,.4,4.6),stone,x,.2,z);put(g,new THREE.BoxGeometry(3.6,1,3.6),stone,x,.9,z);put(g,new THREE.CylinderGeometry(.5,.95,5.6,4),Sm(0xd6bc90,{roughness:.8,flatShading:true}),x,4.2,z,{r:[0,Math.PI/4,0]});put(g,new THREE.ConeGeometry(.7,1,4),Sm(0xffc23d,{metalness:.9,roughness:.2,emissive:0x8a5a00,emissiveIntensity:.5}),x,7.5,z,{r:[0,Math.PI/4,0]})}
    else if(t==="column"){put(g,new THREE.BoxGeometry(r*2.2,.4,r*2.2),stone,x,.2,z);put(g,new THREE.CylinderGeometry(r*.72,r*.8,3.8,12),stone,x,2.3,z);put(g,new THREE.BoxGeometry(r*2.3,.4,r*2.3),stone,x,4.4,z)}
    else if(t==="broken"){const h=rand(1.3,2.2);put(g,new THREE.BoxGeometry(r*2.2,.4,r*2.2),stone,x,.2,z);put(g,new THREE.CylinderGeometry(r*.72,r*.8,h,12),stone,x,.4+h/2,z);put(g,new THREE.ConeGeometry(r*.72,.6,12),stone,x+.1,.4+h+.2,z,{r:[.4,0,.3]});put(g,new THREE.CylinderGeometry(r*.7,r*.7,1.1,12),stone,x+r*.6,r*.5,z-r*.5,{r:[0,k,Math.PI/2]})}
    else{put(g,new THREE.BoxGeometry(r*1.9,1.1,r*1.5),stone,x,.55,z,{r:[0,k*.4,0]});put(g,new THREE.BoxGeometry(r*1.4,.9,r*1.2),stone,x-.1,1.55,z+.1,{r:[0,k*.4+.3,0]})}
  });
  // outside: dunes, palms, pyramids, obelisks
  ring(26,34,170,(x,z)=>put(g,new THREE.SphereGeometry(rand(10,26),18,10),Sm(0xdcae6a,{roughness:1}),x,-3,z,{s:[1,.3,1.4],r:[0,Math.random()*3,0],cast:false}));
  ring(18,27,45,(x,z)=>{const p=makeTree("palm",rand(1.2,1.8));p.position.set(x,0,z);p.rotation.y=Math.random()*6;p.traverse(m=>m.castShadow=false);g.add(p)});
  [[0,-200,70],[150,-150,50],[-170,-60,40]].forEach(([x,z,h])=>put(g,new THREE.ConeGeometry(h*1.05,h,4),Sm(0xd9a866,{roughness:.95,flatShading:true}),x,h/2-4,z,{r:[0,Math.PI/4,0],cast:false}));
  [[-1,-1],[1,1],[-1,1],[1,-1]].forEach(([a,b])=>{const x=a*(H+5),z=b*(H+5);put(g,new THREE.CylinderGeometry(.35,.7,7,4),stone,x,3.5,z,{r:[0,Math.PI/4,0],cast:false});put(g,new THREE.ConeGeometry(.5,.8,4),Sm(0xffc23d,{metalness:.9,roughness:.25}),x,7.4,z,{r:[0,Math.PI/4,0],cast:false})});
  addParticles(ctx,g,{n:160,box:[H+6,.2,6,H+6],mode:"float",speed:1,sway:1.4,color:0xf6d8a8,size:.14,opacity:.55});
  addParticles(ctx,g,{n:60,box:[H,1,8,H],mode:"rise",speed:1.2,color:0xffa040,size:.12,additive:true,opacity:.8});
}

/* Frost Base: a snowy outpost in the mountains */
function snowPine(s){const t=new THREE.Group();put(t,new THREE.CylinderGeometry(.14*s,.2*s,1*s,8),Sm(0x5a3a20),0,.5*s,0);[[1.15,1.5,1.4],[.9,1.25,2.3],[.58,1,3.05]].forEach(([r,h,y])=>{put(t,new THREE.ConeGeometry(r*s,h*s,8),Sm(0x24624a,{flatShading:true,roughness:.85}),0,y*s,0);put(t,new THREE.ConeGeometry(r*s*.62,h*s*.45,8),Sm(0xf4f8fc,{flatShading:true,roughness:.7}),0,(y+h*.29)*s,0)});return t}
function buildFrost(ctx,g,M,anim){
  const bt=canvasTex((x,S)=>{x.fillStyle="#e8ecf0";x.fillRect(0,0,S,S);x.fillStyle="#d8312b";for(let k=-2;k<6;k++){x.beginPath();x.moveTo(k*S/4,S);x.lineTo(k*S/4+S/8,S);x.lineTo(k*S/4+S/8+S/2,0);x.lineTo(k*S/4+S/2,0);x.closePath();x.fill()}},128,[4,1]);
  const bm=Sm(0xffffff,{map:bt,roughness:.7});
  [[0,-H,H*2+.6,.55],[0,H,H*2+.6,.55],[-H,0,.55,H*2],[H,0,.55,H*2]].forEach(([x,z,sx,sz])=>{put(g,new THREE.BoxGeometry(sx,1,sz),bm,x,.5,z);put(g,new THREE.BoxGeometry(sx+.1,.15,sz+.1),Sm(0xffffff,{roughness:.6}),x,1.06,z,{cast:false})});
  const ice=Sm(0x9fe6ff,{roughness:.05,metalness:.2,transparent:true,opacity:.88,emissive:0x2a9ae0,emissiveIntensity:.65,flatShading:true});
  const crate=Sm(0x4a5a3a,{roughness:.8}),snow=Sm(0xf6f9fc,{roughness:.7});
  M.pil.forEach(([x,z,r,t],k)=>{
    if(t==="dish"){put(g,new THREE.BoxGeometry(3.6,.7,3.6),Sm(0x8a94a4,{roughness:.6,metalness:.4}),x,.35,z);put(g,new THREE.BoxGeometry(3.7,.12,3.7),snow,x,.76,z,{cast:false});put(g,new THREE.CylinderGeometry(.25,.35,2.8,10),Sm(0xb8c0cc,{metalness:.6,roughness:.3}),x,2.1,z);
      const d=new THREE.Group();d.position.set(x,3.6,z);g.add(d);const dish=put(d,new THREE.SphereGeometry(2,28,12,0,Math.PI*2,0,Math.PI/2.8),Sm(0xf2f4f8,{side:THREE.DoubleSide,roughness:.4,metalness:.2}),0,1.2,0,{r:[Math.PI,0,0]});dish.parent.rotation.x=-.5;put(d,new THREE.CylinderGeometry(.05,.05,1.5,6),Sm(0x8a94a4),0,.5,0);const bl=put(d,new THREE.SphereGeometry(.14,8,6),Glow(0xff3030,3),0,1.3,0,{cast:false});
      anim.push((dt,tt)=>{d.rotation.y+=dt*.3;bl.visible=Math.floor(tt*1.5)%2===0})}
    else if(t==="crystal"){put(g,new THREE.SphereGeometry(r*1.1,12,8,0,Math.PI*2,0,Math.PI/2),snow,x,0,z,{s:[1,.35,1],cast:false});[[0,0,1.9,.5],[.45,.2,1.3,.35],[-.4,-.25,1.1,.3],[.1,-.5,.9,.28]].forEach(([a,b,h,w],q)=>put(g,new THREE.ConeGeometry(w,h,5),ice,x+a,h/2+.1,z+b,{r:[(a)*.4,q,(b)*-.4]}))}
    else if(t==="crate"){put(g,new THREE.BoxGeometry(1.5,1.1,1.5),crate,x,.55,z,{r:[0,k*.5,0]});put(g,new THREE.BoxGeometry(1.1,.9,1.1),crate,x+.1,1.55,z-.1,{r:[0,k*.5+.5,0]});put(g,new THREE.BoxGeometry(1.12,.12,1.12),snow,x+.1,2.06,z-.1,{r:[0,k*.5+.5,0],cast:false})}
    else{const p=snowPine(1.5+(k%3)*.15);p.position.set(x,0,z);p.rotation.y=k;g.add(p)}
  });
  // outside: snow banks, pines, mountains, frozen lake
  const banks=[];for(let a=-H-1;a<=H+1;a+=2.2)[[a,-H-1.4],[a,H+1.4],[-H-1.4,a],[H+1.4,a]].forEach(([x,z])=>banks.push([x,0,z,Math.random()*3,rand(1.2,2.2),rand(.5,.9),rand(1.2,2)]));
  inst(g,new THREE.SphereGeometry(1,12,8),Sm(0xf4f8fc,{roughness:.8}),banks);
  ring(55,30,95,(x,z)=>{if(x>20&&x<70&&Math.abs(z)<30)return;const p=snowPine(rand(1.5,3));p.position.set(x,0,z);g.add(p)});
  ring(16,130,230,(x,z)=>{const h=rand(60,110);put(g,new THREE.ConeGeometry(h*.75,h,8),Sm(0x8494ac,{flatShading:true,roughness:1}),x,h/2-6,z,{cast:false});put(g,new THREE.ConeGeometry(h*.32,h*.43,8),Sm(0xf6f9fc,{flatShading:true,roughness:.8}),x,h-6-h*.215+.5,z,{cast:false})});
  put(g,new THREE.CircleGeometry(22,40),Sm(0xbfe6ff,{roughness:.05,metalness:.3}),46,.01,0,{r:[-Math.PI/2,0,0],cast:false});
  addParticles(ctx,g,{n:700,box:[34,0,26,34],mode:"fall",speed:2.2,sway:.8,color:0xffffff,size:.2,opacity:.9});
}

/* Lava Forge: a stone platform in the middle of a volcano */
function buildLava(ctx,g,M,anim){
  const basalt=Sm(0x2c2428,{roughness:.9,flatShading:true}),iron=Sm(0x3a3438,{metalness:.7,roughness:.4}),hot=Glow(0xff6a1a,2.2),ember=Glow(0xffb040,2.6);
  // walls: basalt blocks with glowing seams
  const blocks=[];for(let a=-H;a<H;a+=2.4)[[a+1.2,-H,0],[a+1.2,H,0],[-H,a+1.2,1],[H,a+1.2,1]].forEach(([x,z,r])=>{const h=rand(.9,1.5);blocks.push([x,h/2,z,r?Math.PI/2:0,1,h,1,[0x2c2428,0x342a2c,0x241e22][Math.floor(Math.random()*3)]])});
  inst(g,new THREE.BoxGeometry(2.3,1,.8),Sm(0xffffff,{roughness:.9,flatShading:true}),blocks,true);
  [[0,-H,H*2,.1],[0,H,H*2,.1],[-H,0,.1,H*2],[H,0,.1,H*2]].forEach(([x,z,sx,sz])=>put(g,new THREE.BoxGeometry(sx+.9,.08,sz+.9),hot,x,.05,z,{cast:false}));
  // lava sea all around
  const lt=canvasTex((x,S)=>{const gr=x.createRadialGradient(S/2,S/2,10,S/2,S/2,S*.7);gr.addColorStop(0,"#ffb040");gr.addColorStop(1,"#c22a08");x.fillStyle=gr;x.fillRect(0,0,S,S);
    for(let k=0;k<90;k++){x.fillStyle=k%3?"rgba(60,10,5,.5)":"rgba(255,230,140,.55)";x.beginPath();x.ellipse(Math.random()*S,Math.random()*S,rand(10,50),rand(6,26),Math.random()*3,0,7);x.fill()}},256,[30,30]);
  const sea=put(g,new THREE.CircleGeometry(420,48),Sm(0xffffff,{map:lt,emissiveMap:lt,emissive:0xffffff,emissiveIntensity:.9,roughness:.6}),0,-2.2,0,{r:[-Math.PI/2,0,0],cast:false});
  put(g,new THREE.BoxGeometry(H*2+3,6,H*2+3),basalt,0,-4,0,{cast:false});
  anim.push(dt=>{lt.offset.x+=dt*.012;lt.offset.y+=dt*.008});
  // volcano cones with glowing tops
  ring(9,110,200,(x,z)=>{const h=rand(50,95);put(g,new THREE.ConeGeometry(h*.9,h,9,1,true),Sm(0x2a1e1e,{flatShading:true,roughness:1}),x,h/2-4,z,{cast:false});put(g,new THREE.SphereGeometry(h*.12,10,8),ember,x,h-4,z,{cast:false})});
  ring(22,32,70,(x,z)=>put(g,new THREE.DodecahedronGeometry(rand(2,6),0),basalt,x,-1.5,z,{s:[1,rand(.5,1.4),1],r:[0,Math.random()*3,0],cast:false}));
  M.pil.forEach(([x,z,r,t],k)=>{
    if(t==="forge"){
      put(g,new THREE.CylinderGeometry(r+.3,r+.5,.6,10),basalt,x,.3,z);
      const pool=put(g,new THREE.CylinderGeometry(r-.2,r-.2,.1,24),hot,x,.62,z,{cast:false});
      put(g,new THREE.BoxGeometry(1.6,.9,.8),iron,x,1.15,z);put(g,new THREE.BoxGeometry(2.2,.35,1),iron,x,1.75,z);
      [[-1,-1],[1,1],[-1,1],[1,-1]].forEach(([a,b])=>{put(g,new THREE.CylinderGeometry(.18,.24,3.2,8),iron,x+a*r*.9,1.6,z+b*r*.9);put(g,new THREE.SphereGeometry(.28,10,8),ember,x+a*r*.9,3.35,z+b*r*.9,{cast:false})});
      anim.push((dt,tt)=>{pool.material.emissiveIntensity=2+Math.sin(tt*2.3)*.6});
    }else if(t==="basalt"){
      [[0,0,3.2],[.55,.35,2.3],[-.5,.3,2.7],[.1,-.6,1.8]].forEach(([a,b,h])=>put(g,new THREE.CylinderGeometry(r*.45,r*.5,h,6),basalt,x+a,h/2,z+b,{r:[0,k,0]}));
      put(g,new THREE.CylinderGeometry(r*.46,r*.46,.06,6),hot,x,3.22,z,{cast:false});
    }else if(t==="vent"){
      put(g,new THREE.CylinderGeometry(r*.9,r*1.2,1.2,9),basalt,x,.6,z);const v=put(g,new THREE.CylinderGeometry(r*.55,r*.55,.08,16),hot,x,1.22,z,{cast:false});
      const sm=put(g,new THREE.ConeGeometry(r*.6,3,12,1,true),Add(0xff7a2a,.18),x,2.8,z,{cast:false});sm.material.side=THREE.DoubleSide;
      anim.push((dt,tt)=>{const f=.5+.5*Math.sin(tt*3+k);v.material.emissiveIntensity=1.5+f;sm.scale.set(1,.7+f*.5,1)});
    }else{
      put(g,new THREE.BoxGeometry(1.4,1.1,1.4),iron,x,.55,z,{r:[0,k*.6,0]});put(g,new THREE.BoxGeometry(1.46,.14,1.46),hot,x,.55,z,{r:[0,k*.6,0],cast:false});
    }
  });
  addParticles(ctx,g,{n:220,box:[H+8,0,14,H+8],mode:"rise",speed:1.6,sway:.8,color:0xff8a2a,size:.18,additive:true,twinkle:true,opacity:.9});
  addParticles(ctx,g,{n:90,box:[H,2,12,H],mode:"fall",speed:.5,sway:1,color:0x4a4040,size:.22,opacity:.6});
}

/* Sky Station: a metal deck on a space station above a ringed planet */
function buildSpace(ctx,g,M,anim){
  const hull=Sm(0x8a94a8,{metalness:.75,roughness:.3}),dark=Sm(0x2a3040,{metalness:.6,roughness:.4}),blue=Glow(0x4ac8ff,1.6),white=Glow(0xffffff,1.2);
  [[0,-H,H*2+.6,.5],[0,H,H*2+.6,.5],[-H,0,.5,H*2],[H,0,.5,H*2]].forEach(([x,z,sx,sz])=>{put(g,new THREE.BoxGeometry(sx,.9,sz),dark,x,.45,z);put(g,new THREE.BoxGeometry(sx+.06,.08,sz+.06),blue,x,.95,z,{cast:false})});
  // glass rail posts
  for(let a=-H;a<=H;a+=4)[[a,-H],[a,H],[-H,a],[H,a]].forEach(([x,z])=>put(g,new THREE.CylinderGeometry(.08,.08,1.6,6),hull,x,1.6,z,{cast:false}));
  // trusses under the deck
  put(g,new THREE.BoxGeometry(H*2,2.5,H*2),dark,0,-1.8,0,{cast:false});
  [[-1,0],[1,0],[0,-1],[0,1]].forEach(([a,b])=>{const arm=put(g,new THREE.BoxGeometry(a?60:3,2,b?60:3),hull,a*(H+30),-2,b*(H+30),{cast:false});const tip=put(g,new THREE.SphereGeometry(1.2,12,8),Glow(0xff4040,3),a*(H+60),-1,b*(H+60),{cast:false});anim.push((dt,tt)=>{tip.visible=Math.floor(tt*1.2+a+b)%2===0})});
  // planet with rings, and a moon
  const pt=canvasTex((x,S)=>{const c=["#3a6ad8","#4a8af0","#7ab4ff","#2a4aa8","#9ad0ff"];for(let y=0;y<S;y+=6){x.fillStyle=c[Math.floor(Math.random()*c.length)];x.fillRect(0,y,S,6+Math.random()*10)}x.fillStyle="rgba(255,255,255,.2)";for(let k=0;k<20;k++){x.beginPath();x.ellipse(Math.random()*S,Math.random()*S,rand(20,80),rand(4,10),0,0,7);x.fill()}},512);
  const planet=put(g,new THREE.SphereGeometry(95,48,32),Sm(0xffffff,{map:pt,roughness:.8,emissive:0x1a3a8a,emissiveIntensity:.35}),-170,-120,-260,{cast:false,recv:false});
  const rg=put(g,new THREE.RingGeometry(120,175,96),Add(0xbfd8ff,.25),-170,-120,-260,{r:[-1.2,.2,0],cast:false});rg.material.side=THREE.DoubleSide;
  put(g,new THREE.SphereGeometry(14,24,16),Sm(0xcfd4dc,{roughness:1}),180,40,-200,{cast:false,recv:false});
  anim.push(dt=>{planet.rotation.y+=dt*.01});
  ring(30,60,190,(x,z)=>{const a=put(g,new THREE.DodecahedronGeometry(rand(1,5),0),Sm(0x6a6470,{flatShading:true,roughness:1}),x,rand(-30,30),z,{cast:false,recv:false});anim.push(dt=>{a.rotation.x+=dt*.2;a.rotation.y+=dt*.15})});
  M.pil.forEach(([x,z,r,t],k)=>{
    if(t==="reactor"){
      put(g,new THREE.CylinderGeometry(r+.2,r+.4,.7,16),dark,x,.35,z);put(g,new THREE.CylinderGeometry(r*.55,r*.55,3.6,16),Sm(0x9fe6ff,{transparent:true,opacity:.35,roughness:.05}),x,2.5,z,{cast:false});
      const core=put(g,new THREE.SphereGeometry(r*.38,20,14),blue,x,2.5,z,{cast:false});
      const rings=[1.3,2.5,3.7].map(y=>put(g,new THREE.TorusGeometry(r*.75,.1,8,40),hull,x,y,z,{r:[Math.PI/2,0,0]}));
      put(g,new THREE.CylinderGeometry(r*.7,r*.6,.4,16),dark,x,4.4,z);
      anim.push((dt,tt)=>{core.scale.setScalar(1+Math.sin(tt*4)*.12);core.material.emissiveIntensity=1.8+Math.sin(tt*4)*.7;rings.forEach((m,i)=>m.rotation.z+=dt*(i%2?.6:-.6))});
    }else if(t==="pod"){
      put(g,new THREE.CapsuleGeometry(r*.75,1.4,8,16),hull,x,1.5,z,{r:[0,0,0]});put(g,new THREE.SphereGeometry(r*.5,16,10,0,Math.PI*2,0,Math.PI/2),Sm(0x9fe6ff,{transparent:true,opacity:.6,roughness:.05,emissive:0x2a7ab0,emissiveIntensity:.6}),x,2.7,z,{cast:false});
      put(g,new THREE.TorusGeometry(r*.78,.07,6,24),blue,x,1.2,z,{r:[Math.PI/2,0,0],cast:false});
    }else if(t==="panel"){
      const pg=new THREE.Group();pg.position.set(x,0,z);pg.rotation.y=k*.8;g.add(pg);
      put(pg,new THREE.CylinderGeometry(.18,.25,2.2,8),hull,0,1.1,0);
      const st=canvasTex((x2,S)=>{x2.fillStyle="#0c1a3a";x2.fillRect(0,0,S,S);x2.strokeStyle="#5a8ad8";x2.lineWidth=3;for(let i=0;i<=8;i++){x2.beginPath();x2.moveTo(i*S/8,0);x2.lineTo(i*S/8,S);x2.moveTo(0,i*S/8);x2.lineTo(S,i*S/8);x2.stroke()}},128);
      put(pg,new THREE.BoxGeometry(r*2.6,.08,r*1.6),Sm(0xffffff,{map:st,metalness:.6,roughness:.25,emissive:0x1a3a8a,emissiveIntensity:.4}),0,2.3,0,{r:[.5,0,0]});
    }else{
      put(g,new THREE.BoxGeometry(1.4,1.1,1.4),dark,x,.55,z,{r:[0,k*.6,0]});put(g,new THREE.BoxGeometry(1.0,.8,1.0),hull,x+.1,1.5,z-.1,{r:[0,k*.6+.5,0]});
      put(g,new THREE.BoxGeometry(1.44,.08,1.44),white,x,.8,z,{r:[0,k*.6,0],cast:false});
    }
  });
  addParticles(ctx,g,{n:240,box:[120,-40,60,120],mode:"float",speed:.3,sway:.2,color:0xffffff,size:.35,additive:true,twinkle:true,opacity:.9});
}

startGame({
  id:"blaster",title:"Blaster Arena",maxPlayers:4,online:true,hasBots:true,actLabel:"Fire",act2Label:"Dash",maps:MAPS,modes:MODES,camOffset:{y:17,z:13.5},idleCam:{r:40,y:24},
  howTo:"A fast top-down shooter. Grab weapon crates, health and shields, dash out of danger, and outplay everyone. Pick a mode below.",
  controls:"Move with W A S D. Space fires, and shots lock onto targets in front of you. Shift or E dashes.",
  keyGuide:[[["W","A","S","D"],"Move around the arena."],[["Space"],"Fire. Your aim snaps to whoever is in front of you."],[["Shift","/","E"],"Dash a short distance. Use it to dodge."]],
  rules:["You have 100 health. Shields soak up damage first.","Crates hold an SMG, Shotgun, Railgun or Rockets with limited ammo. When the ammo runs out you go back to your Blaster.","Green crosses heal you and blue gems give you a shield.","Free-for-all: first to 15 knockouts. Team Deathmatch: first team to 20. Capture the Flag: first team to 3 captures. All of them end after 3:00.","Gun Game: every knockout moves you to the next weapon, with unlimited ammo. Get a knockout with all 8 to win.","Kill streaks: 3 knockouts in a row without going down calls a drone that fights next to you for 15 seconds. 5 in a row calls an airstrike on the biggest group of enemies. In Zombies it takes 8 and 15 zombies.","Zombies: survive as many waves as you can. If you go down, you're back when the wave ends. The game ends if everyone is down at once."],
  init(players,map,mode){
    const M=MAPS[map]||MAPS[0];
    const s={t:0,over:false,nid:1,b:[],ev:[],evn:0,feed:[],fn:0,ts:[0,0],zs:[],zk:0,wave:0,zq:0,brk:0,boss:false,spawnT:0,mode,names:players.map(p=>p.name),
      pk:M.pk.map((p,k)=>({id:k,x:p[0],z:p[1],k:p[2],w:SPECIALS[k%4],t:p[2]==="h"?0:2})),
      drones:[],strikes:[],
      e:players.map((p,i)=>{const sp=mode===2?ZSP[i]:mode===3?[BASE[i%2][0]*.9,i<2?-4:4]:SP[i];return{x:sp[0],z:sp[1],ry:Math.atan2(-sp[0],-sp[1]),vx:0,vz:0,stun:0,dash:0,cd:0,dcd:0,hp:100,sh:0,w:mode===4?GG[0]:"blaster",ammo:0,kills:0,deaths:0,zk:0,dead:0,gg:0,caps:0,streak:0,su:0,inv:2,ft:0,la:0,hf:0,sd:1,sdT:0,pa2:false}})};
    if(mode===2){s.brk=3.5}
    if(mode===4)s.pk=s.pk.filter(p=>p.k!=="w");
    if(mode===3){s.flags=BASE.map(b=>({x:b[0],z:b[1],home:true,carrier:-1,t:0}));s.caps=[0,0]}
    return s;
  },
  step(s,dt,ins){
    const pil=P(s),zm=s.mode===2;
    s.t+=dt;
    if(!zm&&(s.t>=3+DUR||s.e.some(e=>e.kills>=FFA_WIN)&&s.mode===0||s.ts.some(v=>v>=TDM_WIN)||s.caps&&s.caps.some(v=>v>=CTF_WIN))){s.over=true;return}
    if(zm&&(s.t>1200||s.t>4&&s.e.every(e=>e.dead>0))){s.over=true;return}
    // pickups
    s.pk.forEach(p=>{if(p.t>0){p.t-=dt;if(p.t<=0&&p.k==="w")p.w=SPECIALS[Math.floor(Math.random()*SPECIALS.length)]}});
    // players
    s.e.forEach((e,i)=>{
      if(e.hf>0)e.hf-=dt;if(e.dcd>0)e.dcd-=dt;
      if(e.dead>0){if(!zm){e.dead-=dt;if(e.dead<=0)respawn(s,e)}return}
      const inp=s.t<3?ZERO:ins[i];
      if(inp.act2&&!e.pa2&&e.dcd<=0&&e.stun<=0){const[dx,dz]=Math.abs(inp.x)+Math.abs(inp.z)>.1?norm(inp.x,inp.z):[Math.sin(e.ry),Math.cos(e.ry)];e.vx=dx*21;e.vz=dz*21;e.dash=.17;e.dcd=1.6;e.inv=Math.max(e.inv,.15);ev(s,"dash",e.x,e.z,{slot:i})}
      e.pa2=!!inp.act2;
      steer(e,inp,dt,{speed:SPEED,control:14});
      if(e.ft>0){e.ft-=dt;e.ry=e.la}
      if(e.inv>0)e.inv-=dt;
      pil.forEach(p=>pushOutCircle(e,p[0],p[1],p[2],CR));clampBox(e,H,CR);
      for(const p of s.pk){
        if(p.t>0||Math.hypot(p.x-e.x,p.z-e.z)>1.1)continue;
        if(p.k==="h"){if(e.hp>=100)continue;e.hp=Math.min(100,e.hp+45);p.t=12}
        else if(p.k==="s"){if(e.sh>=50)continue;e.sh=50;p.t=15}
        else{e.w=p.w;e.ammo=W[p.w].ammo;p.t=10}
        ev(s,"pick",p.x,p.z,{k:p.k});
      }
      if(inp.act&&e.cd<=0){
        const spec=W[e.w];
        const a=typeof inp.aim==="number"?inp.aim:assist(s,i,e.ry);
        e.la=a;e.ry=a;e.ft=.35;e.cd=spec.cd;
        for(let k=0;k<spec.pel;k++){
          const aa=a+(spec.pel>1?(k/(spec.pel-1)-.5)*spec.spread:(Math.random()-.5)*spec.spread);
          const dx=Math.sin(aa),dz=Math.cos(aa);
          s.b.push({id:s.nid++,x:e.x+dx*.9,z:e.z+dz*.9,vx:dx*spec.sp,vz:dz*spec.sp,o:i,w:e.w,l:spec.life,hit:[]});
        }
        if(e.w!=="blaster"&&s.mode!==4){e.ammo--;if(e.ammo<=0){e.w="blaster";e.ammo=0}}
      }
    });
    collideChars(s.e.filter(e=>e.dead<=0),CR);
    // capture the flag
    if(s.flags&&s.t>=3)s.flags.forEach((f,ft)=>{
      if(f.carrier>=0){const c=s.e[f.carrier];f.x=c.x;f.z=c.z;const ct=teamOf(s,f.carrier),hb=BASE[ct];
        if(Math.hypot(c.x-hb[0],c.z-hb[1])<2.2&&s.flags[ct].home){s.caps[ct]++;c.caps++;f.carrier=-1;f.home=true;f.x=BASE[ft][0];f.z=BASE[ft][1];feed(s,s.names[s.e.indexOf(c)]+" captured the flag!");ev(s,"cap",c.x,c.z,{team:ct})}
        return}
      if(!f.home){f.t-=dt;if(f.t<=0){f.home=true;f.x=BASE[ft][0];f.z=BASE[ft][1];feed(s,"A flag went back to its base")}}
      s.e.forEach((e,j)=>{if(e.dead>0||f.carrier>=0||Math.hypot(e.x-f.x,e.z-f.z)>1.4)return;
        if(teamOf(s,j)!==ft){f.carrier=j;f.home=false;feed(s,s.names[j]+" took the "+(ft?"blue":"red")+" flag!");ev(s,"grab",f.x,f.z,{team:ft})}
        else if(!f.home){f.home=true;f.x=BASE[ft][0];f.z=BASE[ft][1];feed(s,s.names[j]+" returned their flag");ev(s,"pick",e.x,e.z,{k:"s"})}});
    });
    // kill streak drones
    s.drones=s.drones.filter(d=>{
      const o=s.e[d.o];d.t-=dt;if(d.t<=0||o.dead>0)return false;
      d.a+=dt*1.6;const tx=o.x+Math.sin(d.a)*1.8,tz=o.z+Math.cos(d.a)*1.8;d.x+=(tx-d.x)*Math.min(1,dt*5);d.z+=(tz-d.z)*Math.min(1,dt*5);
      d.cd-=dt;if(d.cd<=0){
        let t=null,td=W.drone.range;const look=(q,j)=>{const dd=Math.hypot(q.x-d.x,q.z-d.z);if(dd<td&&!blockedBy(d.x,d.z,q.x,q.z,pil)){td=dd;t=q}};
        if(zm)s.zs.forEach(z=>look(z));else s.e.forEach((q,j)=>{if(q.dead<=0&&teamOf(s,j)!==teamOf(s,d.o))look(q,j)});
        if(t){d.cd=W.drone.cd;const a=Math.atan2(t.x-d.x,t.z-d.z)+(Math.random()-.5)*W.drone.spread;s.b.push({id:s.nid++,x:d.x,z:d.z,vx:Math.sin(a)*W.drone.sp,vz:Math.cos(a)*W.drone.sp,o:d.o,w:"drone",l:W.drone.life,hit:[]})}else d.cd=.2;
      }
      return true;
    });
    // airstrikes
    s.strikes=s.strikes.filter(k=>{k.t-=dt;if(k.t<=0){k.n++;k.t=.22;explode(s,k.x+rand(-3,3),k.z+rand(-3,3),k.o,"strike")}return k.n<5});
    // zombies
    if(zm){
      if(s.brk>0){s.brk-=dt;if(s.brk<=0){if(s.wave>0)s.e.forEach(e=>{if(e.dead>0)respawn(s,e,60)});startWave(s)}}
      else{
        s.spawnT-=dt;if(s.zq>0&&s.spawnT<=0&&s.zs.length<20){spawnZombie(s);s.zq--;s.spawnT=Math.max(.25,.8-s.wave*.03)}
        if(s.zq<=0&&s.zs.length===0){s.brk=6;feed(s,"Wave "+s.wave+" cleared!")}
      }
      s.zs.forEach(z=>{
        if(z.hf>0)z.hf-=dt;if(z.cd>0)z.cd-=dt;
        let t=null,td=1e9;s.e.forEach(e=>{if(e.dead>0)return;const d=Math.hypot(e.x-z.x,e.z-z.z);if(d<td){td=d;t=e}});
        if(!t)return;
        let[x,zz]=norm(t.x-z.x,t.z-z.z);[x,zz]=avoidPillars(z,x,zz,pil);
        const a=Math.min(1,6*dt);z.vx+=(x*z.sp-z.vx)*a;z.vz+=(zz*z.sp-z.vz)*a;z.x+=z.vx*dt;z.z+=z.vz*dt;z.ry=Math.atan2(z.vx,z.vz);
        const r=z.k==="boss"?1.3:z.k==="brute"?.9:.6;
        pil.forEach(p=>pushOutCircle(z,p[0],p[1],p[2],r));clampBox(z,H,r);
        if(td<r+.7&&z.cd<=0){z.cd=z.k==="runner"?.6:.9;damage(s,s.e.indexOf(t),z.dmg,-2,"blaster");const n=td||1;t.vx+=(t.x-z.x)/n*5;t.vz+=(t.z-z.z)/n*5;t.stun=.15}
      });
      for(let i=0;i<s.zs.length;i++)for(let j=i+1;j<s.zs.length;j++){const a=s.zs[i],b=s.zs[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d<1.1&&d>1e-4){const o=(1.1-d)/2;a.x-=dx/d*o;a.z-=dz/d*o;b.x+=dx/d*o;b.z+=dz/d*o}}
    }
    // bullets
    s.b=s.b.filter(b=>{
      const spec=W[b.w],px=b.x,pz=b.z;
      b.x+=b.vx*dt;b.z+=b.vz*dt;b.l-=dt;
      const end=()=>{if(spec.splash)explode(s,b.x,b.z,b.o,b.w);return false};
      if(b.l<=0||Math.abs(b.x)>H||Math.abs(b.z)>H)return end();
      if(pil.some(p=>Math.hypot(b.x-p[0],b.z-p[1])<p[2]))return end();
      for(const [j,e] of s.e.entries()){
        if(j===b.o||e.dead>0||teamOf(s,j)===teamOf(s,b.o)||b.hit.includes(j))continue;
        if(segDist(px,pz,b.x,b.z,e.x,e.z)>.8)continue;
        if(spec.splash)return end();
        damage(s,j,spec.dmg,b.o,b.w);e.vx+=b.vx/spec.sp*(spec.pel>1?2:5);e.vz+=b.vz/spec.sp*(spec.pel>1?2:5);e.stun=.1;
        if(spec.pierce){b.hit.push(j);continue}
        return false;
      }
      if(zm)for(const z of s.zs){
        if(z.gone||b.hit.includes(-z.id))continue;
        const r=z.k==="boss"?1.4:z.k==="brute"?1.0:.75;
        if(segDist(px,pz,b.x,b.z,z.x,z.z)>r)continue;
        if(spec.splash)return end();
        hitZombie(s,z,spec.dmg,b.o);z.vx+=b.vx/spec.sp*2;z.vz+=b.vz/spec.sp*2;
        if(spec.pierce){b.hit.push(-z.id);continue}
        return false;
      }
      return true;
    });
    if(zm)s.zs=s.zs.filter(z=>!z.gone);
  },
  bot(s,i,sk){
    const e=s.e[i],zm=s.mode===2;if(s.t<3||e.dead>0)return ZERO;
    const pil=P(s),spec=W[e.w];
    const smart=Math.random()<sk.iq;
    // what to chase
    let goal=null;
    if(smart&&e.hp+e.sh<55){goal=s.pk.filter(p=>p.t<=0&&(p.k==="h"&&e.hp<100||p.k==="s"&&e.sh<50)).sort((a,b)=>Math.hypot(a.x-e.x,a.z-e.z)-Math.hypot(b.x-e.x,b.z-e.z))[0]}
    if(!goal&&e.w==="blaster"&&Math.random()<sk.iq*.7){const c=s.pk.filter(p=>p.t<=0&&p.k==="w"&&Math.hypot(p.x-e.x,p.z-e.z)<9).sort((a,b)=>Math.hypot(a.x-e.x,a.z-e.z)-Math.hypot(b.x-e.x,b.z-e.z))[0];if(c)goal=c}
    // pick a target
    let t=null,ts=1e9;
    const consider=(o,extra)=>{const sc=Math.hypot(o.x-e.x,o.z-e.z)+extra;if(sc<ts){ts=sc;t=o}};
    if(zm)s.zs.forEach(z=>consider(z,0));
    else s.e.forEach((o,j)=>{if(j===i||o.dead>0||teamOf(s,j)===teamOf(s,i))return;consider(o,(o.inv>0?6:0)-(smart?(100-o.hp)*.04:0))});
    let x=0,z=0,act=false,aim;
    if(t){
      const td=Math.max(.01,Math.hypot(t.x-e.x,t.z-e.z)),dx=(t.x-e.x)/td,dz=(t.z-e.z)/td;
      e.sdT-=sk.react;if(e.sdT<=0){e.sdT=rand(1.2,2.8);e.sd=Math.random()<.5?1:-1}
      const want=zm?7.5:{shotgun:3.5,smg:6,blaster:8,rail:13,rocket:9}[e.w];
      if(td>want+3||!smart){x=dx;z=dz}
      else if(td<want-2.5){x=-dx-dz*e.sd*.5;z=-dz+dx*e.sd*.5}
      else{x=-dz*e.sd+dx*.15;z=dx*e.sd+dz*.15}
      const lead=sk.iq*(td/spec.sp);
      aim=Math.atan2(t.x+(t.vx||0)*lead-e.x,t.z+(t.vz||0)*lead-e.z)+(Math.random()-.5)*sk.aim*1.2;
      act=!blockedBy(e.x,e.z,t.x,t.z,pil)&&td<spec.range&&Math.random()<.4+sk.aggro*.6;
    }
    if(s.flags){
      const tm=teamOf(s,i),my=s.flags[tm],th=s.flags[1-tm],B=BASE[tm];let cg=null;
      if(th.carrier===i)cg={x:B[0],z:B[1]};
      else if(my.carrier>=0)cg=s.e[my.carrier];
      else if(!my.home)cg=my;
      else if(i<2)cg=th.carrier>=0?s.e[th.carrier]:th;
      else cg={x:B[0]*.8,z:B[1]+(Math.sin(s.t*.4+i)*6)};
      if(cg&&(th.carrier===i||!t||Math.hypot(t.x-e.x,t.z-e.z)>6||my.carrier>=0))goal=cg;
    }
    if(goal&&(s.flags||!t||Math.hypot(goal.x-e.x,goal.z-e.z)<12)){x=goal.x-e.x;z=goal.z-e.z}
    [x,z]=norm(x,z);[x,z]=avoidPillars(e,x,z,pil);
    const act2=(e.hf>0&&Math.random()<sk.aggro*.5)||(goal&&Math.random()<.08);
    return{x,z,act,act2,aim};
  },
  introBeeps:true,
  minimap(s,me){
    const M=MAPS[s.map]||MAPS[0],dots=[];
    for(const p of M.pil)dots.push({x:p[0],z:p[1],r:p[2],c:"rgba(160,170,190,.55)"});
    for(const p of s.pk)if(p.t<=0)dots.push({x:p.x,z:p.z,r:.6,px:2.5,c:p.k==="h"?"#3ddc97":p.k==="s"?"#6fb4ff":"#e9a23b"});
    for(const k of s.strikes||[])dots.push({x:k.x,z:k.z,r:3.5,c:"rgba(255,58,26,.35)"});
    if(s.flags){BASE.forEach((b,t)=>dots.push({x:b[0],z:b[1],r:2.2,ring:t?"#6fb4ff":"#e8634a",lw:1.5}));s.flags.forEach((f,t)=>dots.push({x:f.x,z:f.z,r:.8,px:4,sq:true,c:t?"#6fb4ff":"#e8634a"}))}
    for(const z of s.zs)dots.push({x:z.x,z:z.z,r:.5,px:z.k==="boss"?4:2.2,c:"#7fc24e"});
    for(const d of s.drones||[])dots.push({x:d.x,z:d.z,r:.4,px:2,c:"#6fe8ff"});
    s.e.forEach((e,i)=>{if(e.dead>0)return;const col=TEAMS(s)?(i%2?"#6fb4ff":"#e8634a"):"#"+COLORS[i].toString(16).padStart(6,"0");dots.push({x:e.x,z:e.z,r:.6,px:i===me?4.5:3.5,c:col,me:i===me,dir:i===me?e.ry:null})});
    return{size:H,area:{fill:"rgba(235,231,222,.05)"},dots};
  },
  focus(s,me){const e=s.e[me],c=v=>Math.max(-H+7,Math.min(H-7,v));return{x:c(e.x),z:c(e.z)}},
  hud(s,me){
    const e=s.e[me],zm=s.mode===2;
    const rows=s.e.map((o,i)=>({slot:i,text:zm?o.zk+" zombies":s.mode===4?(o.gg+1)+"/"+GG.length+" "+W[GG[o.gg]].n:s.mode===3?o.caps+" caps  "+o.kills+" KO":o.kills+" KO",dim:o.dead>0}));
    if(s.mode===4)rows.sort((a,b)=>s.e[b.slot].gg-s.e[a.slot].gg);else if(TEAMS(s))rows.sort((a,b)=>a.slot%2-b.slot%2);else rows.sort((a,b)=>parseInt(b.text)-parseInt(a.text));
    const status=[];
    if(e.dead<=0){status.push("Health "+Math.ceil(e.hp)+(e.sh>0?" + "+Math.ceil(e.sh):""));status.push(W[e.w].n+(s.mode===4?" ("+(e.gg+1)+"/"+GG.length+")":e.w!=="blaster"?" "+e.ammo:""));
      const[sa,sb]=STREAK(s);if(e.streak>0&&e.streak<sb)status.push("Streak "+e.streak+(e.streak<sa?" (drone at "+sa+")":" (airstrike at "+sb+")"));
      if(s.flags){const tm=teamOf(s,me);if(s.flags[1-tm].carrier===me)status.push("You have the flag! Bring it home");else if(s.flags[tm].carrier>=0)status.push("Your flag was taken!")}status.push(e.dcd>0?"Dash "+e.dcd.toFixed(1):"Dash ready")}
    let timer=fmt(s.t<3?DUR:3+DUR-s.t);
    if(s.mode===1)timer="Team 1: "+s.ts[0]+"   Team 2: "+s.ts[1]+"   "+timer;
    if(s.mode===3)timer="Red "+s.caps[0]+"   Blue "+s.caps[1]+"   "+timer;
    if(zm)timer="Wave "+Math.max(1,s.wave)+(s.brk>0&&s.wave>0?" cleared":"")+"   "+s.zs.length+(s.zq>0?" + "+s.zq:"")+" zombies";
    let banner=s.t<3?String(Math.ceil(3-s.t)):s.t<3.7?"Go!":"";
    if(!banner&&e.dead>0)banner=zm?"You're down! Back when the wave ends":"Knocked out! Back in "+Math.ceil(e.dead);
    if(!banner&&zm&&s.brk>0&&s.wave>0)banner="Wave "+(s.wave+1)+" in "+Math.ceil(s.brk);
    return{rows,timer,banner,status,feed:s.feed.filter(f=>s.t-f.t<6).map(f=>f.text)};
  },
  highlight(s,me){const e=s.e[me];return(e.kills||0)*2+(e.caps||0)*3+(e.zk||0)+(e.gg||0)},
  results(s){
    const ix=s.e.map((e,i)=>i);
    if(s.mode===3){const w=s.caps[0]>=s.caps[1]?0:1;return ix.sort((a,b)=>(a%2===w?0:1)-(b%2===w?0:1)||s.e[b].caps-s.e[a].caps||s.e[b].kills-s.e[a].kills)}
    if(s.mode===4)return ix.sort((a,b)=>(b===s.ggWin)-(a===s.ggWin)||s.e[b].gg-s.e[a].gg||s.e[b].kills-s.e[a].kills);
    if(s.mode===2)return ix.sort((a,b)=>s.e[b].zk-s.e[a].zk);
    if(s.mode===1){const w=s.ts[0]>=s.ts[1]?0:1;return ix.sort((a,b)=>(a%2===w?0:1)-(b%2===w?0:1)||s.e[b].kills-s.e[a].kills)}
    return ix.sort((a,b)=>s.e[b].kills-s.e[a].kills||s.e[a].deaths-s.e[b].deaths);
  },
  resultText(s,i){if(s.mode===3)return s.e[i].caps+" caps, "+s.e[i].kills+" KOs";if(s.mode===4)return"Weapon "+Math.min(GG.length,s.e[i].gg+1)+"/"+GG.length;return s.mode===2?s.e[i].zk+" zombies":s.e[i].kills+" KOs"},
  summary(s,me){
    if(s.mode===2){const w=Math.max(0,s.wave-1);return{title:"You survived "+w+" wave"+(w===1?"":"s"),lines:["Your team took down "+s.zk+" zombies. You got "+s.e[me].zk+"."],list:true}}
    if(s.mode===3){const t=me%2,won=s.caps[t]>s.caps[1-t];return{title:won?"Your team wins!":s.caps[0]===s.caps[1]?"It's a tie":"Your team lost",lines:["Captures: "+s.caps[t]+" to "+s.caps[1-t]+". You captured "+s.e[me].caps+"."],list:true}}
    if(s.mode===1){const t=me%2,won=s.ts[t]>s.ts[1-t];return{title:won?"Your team wins!":s.ts[0]===s.ts[1]?"It's a tie":"Your team lost",lines:["Final score: "+s.ts[t]+" to "+s.ts[1-t]],list:true}}
    return null;
  },
  reward(s,me,rank){
    const e=s.e[me];
    if(s.mode===2)return Math.min(45,Math.max(0,s.wave-1)*4+Math.floor(e.zk/3));
    if(s.mode===1){const t=me%2;return Math.min(35,e.kills*2+(s.ts[t]>s.ts[1-t]?12:0))}
    if(s.mode===3){const t=me%2;return Math.min(40,e.caps*8+e.kills+(s.caps[t]>s.caps[1-t]?12:0))}
    return Math.min(35,e.kills*2+(rank===0?12:0));
  },
  stats(s,me,rank){const e=s.e[me],t=me%2;
    const win=s.mode===2?0:s.mode===1?(s.ts[t]>s.ts[1-t]?1:0):s.mode===3?(s.caps[t]>s.caps[1-t]?1:0):rank===0?1:0;
    return{win,kos:e.kills,zombies:e.zk,caps:e.caps||0,streaks:e.su||0,ggwin:s.mode===4&&s.ggWin===me?1:0}},
  xp(s,me,rank){if(s.mode===2)return 15+Math.max(0,s.wave-1)*8;if(s.mode===3){const t=me%2;return s.caps[t]>s.caps[1-t]?55:25}if(s.mode===1){const t=me%2;return s.ts[t]>s.ts[1-t]?50:25}return 20+([30,15,8][rank]||4)},
  createView(ctx,players,me,st){
    const M=MAPS[st.map]||MAPS[0],g=ctx.match,K=M.kind;
    buildMap(ctx,g,M);
    const v0={dust:{neon:0x8ab4ff,forest:0xa08a5a,ruins:0xe0c090,frost:0xffffff}[K]};
    // pickup pads
    const padM=new THREE.MeshStandardMaterial({color:0x2a2f3a,roughness:.5,metalness:.3});
    const pk=st.pk.map(p=>{
      const pad=new THREE.Mesh(new THREE.CylinderGeometry(.7,.8,.12,24),padM);pad.position.set(p.x,.06,p.z);pad.receiveShadow=true;g.add(pad);
      const ring=new THREE.Mesh(new THREE.TorusGeometry(.72,.04,8,32),new THREE.MeshBasicMaterial({color:p.k==="h"?0x3ddc97:p.k==="s"?0x6fb4ff:0xe9a23b}));ring.rotation.x=Math.PI/2;ring.position.set(p.x,.14,p.z);g.add(ring);
      const item=new THREE.Group();item.position.set(p.x,1,p.z);g.add(item);
      return{pad,ring,item,kind:null};
    });
    const pipBg=new THREE.MeshBasicMaterial({color:0x111318,transparent:true,opacity:.8,depthTest:false});
    const mkBar=()=>{const b=new THREE.Group();const bg=new THREE.Mesh(new THREE.PlaneGeometry(1.1,.14),pipBg);const hp=new THREE.Mesh(new THREE.PlaneGeometry(1,.09),new THREE.MeshBasicMaterial({color:0x7fdf8a,depthTest:false}));hp.position.z=.001;const sh=new THREE.Mesh(new THREE.PlaneGeometry(1,.09),new THREE.MeshBasicMaterial({color:0x6fb4ff,depthTest:false,transparent:true,opacity:.9}));sh.position.z=.002;b.add(bg,hp,sh);b.renderOrder=10;[bg,hp,sh].forEach(m=>m.renderOrder=10);b.userData={hp,sh};return b};
    const gunG=new THREE.BoxGeometry(.16,.18,.62);
    const chars=players.map((p,i)=>{
      const c=makeCharacter(COLORS[i],p.name,p.cos);
      const gun=new THREE.Mesh(gunG,new THREE.MeshStandardMaterial({color:0x1a2040,metalness:.6,roughness:.3}));gun.position.set(.6,1.05,.45);gun.castShadow=true;c.inner.add(gun);c.gun=gun;
      c.bar=mkBar();c.bar.position.y=2.45;c.g.add(c.bar);
      if(TEAMS(st)){c.ring.material.color.setHex(i%2?0x6fb4ff:0xe8634a)}
      g.add(c.g);return c;
    });
    const bulletG=new THREE.SphereGeometry(.2,12,8);
    const bulletM={};for(const k in W)bulletM[k]=new THREE.MeshBasicMaterial({color:W[k].col});
    // CTF bases and flags
    let flags=null;
    if(st.flags){flags=st.flags.map((f,t)=>{
      const col=t?0x6fb4ff:0xe8634a,B=BASE[t];
      const pad=new THREE.Mesh(new THREE.CylinderGeometry(2.2,2.3,.1,32),new THREE.MeshStandardMaterial({color:0x2a2f3a,roughness:.5}));pad.position.set(B[0],.05,B[1]);pad.receiveShadow=true;g.add(pad);
      const ring=new THREE.Mesh(new THREE.TorusGeometry(2.2,.08,8,48),new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:1.6}));ring.rotation.x=Math.PI/2;ring.position.set(B[0],.12,B[1]);g.add(ring);
      const fg=new THREE.Group();const pole=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,2.6,8),new THREE.MeshStandardMaterial({color:0xdfe6f0,metalness:.6,roughness:.3}));pole.position.y=1.3;pole.castShadow=true;
      const cloth=new THREE.Mesh(new THREE.PlaneGeometry(1.1,.7,8,1),new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:.5,side:THREE.DoubleSide}));cloth.position.set(.58,2.2,0);cloth.castShadow=true;
      const knob=new THREE.Mesh(new THREE.SphereGeometry(.1,10,8),new THREE.MeshStandardMaterial({color:0xffd84a,metalness:.7,roughness:.3}));knob.position.y=2.65;
      fg.add(pole,cloth,knob);g.add(fg);return{fg,cloth}})}
    const droneM=new THREE.MeshStandardMaterial({color:0x2a3040,metalness:.6,roughness:.3}),rotorM=new THREE.MeshBasicMaterial({color:0xcfe6ff,transparent:true,opacity:.35,depthWrite:false});
    const mkDrone=slot=>{const d=new THREE.Group();const b=new THREE.Mesh(new THREE.BoxGeometry(.5,.16,.5),droneM);b.castShadow=true;d.add(b);
      const eye=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),new THREE.MeshStandardMaterial({color:COLORS[slot],emissive:COLORS[slot],emissiveIntensity:2}));eye.position.set(0,-.05,.26);d.add(eye);
      [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([a,c])=>{const arm=new THREE.Mesh(new THREE.BoxGeometry(.06,.04,.5),droneM);arm.position.set(a*.22,.02,c*.22);arm.rotation.y=a*c*Math.PI/4;d.add(arm);const r=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.01,16),rotorM);r.position.set(a*.38,.1,c*.38);d.add(r)});
      return d};
    return{...v0,flags,mkDrone,drones:new Map(),strikes:new Map(),chars,bullets:new Map(),zombies:new Map(),bulletG,bulletM,M,pk,mkBar,lastEv:st.evn||0};
  },
  render(ctx,s,dt,v,me){
    const now=performance.now()/1000,cam=ctx.camera;
    const W2=W;
    if(s.wave&&s.wave!==v.wave){if(v.wave!=null)ctx.sfx("wave");v.wave=s.wave}
    for(const E of s.ev)if(E.n>v.lastEv){
      v.lastEv=E.n;
      const at={x:E.x,z:E.z},myE=s.e[me];
      if(E.type==="boom"){ctx.fx.burst(E.x,.8,E.z,0xff8a3a,26,7,.25,.6,1.2);ctx.fx.burst(E.x,.8,E.z,0x555555,12,3,.35,1,1.5);ctx.sfx("boom",at);const d=Math.hypot(E.x-myE.x,E.z-myE.z);if(d<12)ctx.shake(.7*(1-d/12))}
      else if(E.type==="ko"){ctx.fx.burst(E.x,1,E.z,COLORS[E.slot],22,6,.16,.7,1.2);ctx.sfx("ko",at);ctx.popText(E.x,2.4,E.z,E.slot===me?"Knocked out!":"KO!",E.slot===me?"#ff5a4a":"#ffd84a",true)}
      else if(E.type==="zko"){ctx.fx.burst(E.x,.8,E.z,0x6b9f4e,E.big?30:12,E.big?6:4,.16,.6,1);ctx.sfx("zko",at)}
      else if(E.type==="pick"){ctx.fx.burst(E.x,1,E.z,E.k==="h"?0x3ddc97:E.k==="s"?0x6fb4ff:0xe9a23b,14,3,.12,.5,1.5);ctx.sfx("pick",at)}
      else if(E.type==="drone"){ctx.fx.burst(E.x,2.6,E.z,0x6fe8ff,24,4,.14,.6,1.2);ctx.sfx("streak",{vol:E.slot===me?1.2:.5});if(E.slot===me)ctx.popText(E.x,3,E.z,"Drone!","#6fe8ff",true)}
      else if(E.type==="strike"){ctx.fx.burst(E.x,.3,E.z,0xff3a1a,30,5,.14,.5,.4);ctx.sfx("warn");if(E.slot===me)ctx.sfx("streak",{vol:1.2})}
      else if(E.type==="cap"){ctx.fx.burst(E.x,1.2,E.z,E.team?0x6fb4ff:0xe8634a,50,8,.18,1,2);ctx.fx.burst(E.x,1.2,E.z,0xffd84a,30,6,.14,.9,2);ctx.sfx("flag",{vol:1.2})}
      else if(E.type==="grab"){ctx.fx.burst(E.x,1.5,E.z,E.team?0x6fb4ff:0xe8634a,20,4,.14,.6,1.5);ctx.sfx("power")}
      else if(E.type==="dash"){ctx.fx.burst(E.x,.6,E.z,COLORS[E.slot],10,3,.14,.35,.4);ctx.sfx("dash",at)}
    }
    s.e.forEach((e,i)=>{
      const c=v.chars[i];
      const lost=c.lastHp!=null?(c.lastHp-e.hp)+((c.lastSh||0)-e.sh):0;
      if(lost>.5&&c.lastHp>0){if(e.dead<=0)ctx.fx.burst(e.x,1.1,e.z,0xffffff,6,4,.1,.25,1);ctx.popText(e.x,2.3,e.z,"-"+Math.round(lost),i===me?"#ff5a4a":"#ffffff");
        if(i===me){ctx.sfx("hurt");ctx.shake(Math.min(.5,.12+lost/120))}else ctx.sfx("hit",{x:e.x,z:e.z})}
      if(i===me)ctx.vignette(e.dead>0?0:e.hp<35?(35-e.hp)/35*.75+.15+Math.sin(now*6)*.1:0);
      c.lastSh=e.sh;
      if(c.lastCd!=null&&e.cd>c.lastCd+.05)ctx.fx.burst(e.x+Math.sin(e.ry)*1.1,1.05,e.z+Math.cos(e.ry)*1.1,W2[e.w]?W2[e.w].col:0xffffff,3,2,.09,.12,.5);
      c.lastHp=e.hp;c.lastCd=e.cd;
      if(e.dead>0){c.g.visible=false;c.g.position.set(e.x,0,e.z);return}
      c.g.visible=!(e.inv>.2&&Math.floor(now*10)%2);
      driveCharacter(ctx,c,e,dt,{dustColor:v.dust});
      c.inner.scale.set(1,e.dash>0?.85:1,e.dash>0?1.25:1);
      c.mat.emissive.setHex(e.hf>0?0xffffff:0x000000);c.mat.emissiveIntensity=e.hf>0?.7:0;
      if(c.gw!==e.w){c.gw=e.w;const sc={blaster:[1,1,1],smg:[1,1,.8],shotgun:[1.4,1.2,1.25],rail:[.9,.9,1.8],rocket:[1.9,1.9,1.4]}[e.w]||[1,1,1];c.gun.scale.set(...sc);c.gun.material.color.setHex(e.w==="blaster"?0x1a2040:W2[e.w].col).multiplyScalar(e.w==="blaster"?1:.6)}
      c.bar.quaternion.copy(cam.quaternion);
      const hpf=Math.max(0,e.hp)/100,shf=e.sh/50;
      c.bar.userData.hp.scale.x=Math.max(.001,hpf);c.bar.userData.hp.position.x=-(1-hpf)/2;
      c.bar.userData.hp.material.color.setHex(hpf<.3?0xe8634a:hpf<.6?0xe9c46a:0x7fdf8a);
      c.bar.userData.sh.visible=shf>0;c.bar.userData.sh.scale.x=Math.max(.001,shf);c.bar.userData.sh.position.set(-(1-shf)/2,.11,.002);
    });
    // pickups
    s.pk.forEach((p,k)=>{
      const vp=v.pk[k],avail=p.t<=0,kind=p.k==="w"?p.w:p.k;
      vp.item.visible=avail;vp.ring.material.opacity=1;
      if(vp.kind!==kind){
        vp.kind=kind;vp.item.clear();
        if(p.k==="h"){const m=new THREE.MeshStandardMaterial({color:0x3ddc97,emissive:0x1f9e66,emissiveIntensity:.9});vp.item.add(new THREE.Mesh(new THREE.BoxGeometry(.7,.22,.22),m),new THREE.Mesh(new THREE.BoxGeometry(.22,.7,.22),m))}
        else if(p.k==="s"){vp.item.add(new THREE.Mesh(new THREE.OctahedronGeometry(.42,0),new THREE.MeshStandardMaterial({color:0x6fb4ff,emissive:0x3a74d0,emissiveIntensity:1,metalness:.3,roughness:.2})))}
        else{const crate=new THREE.Mesh(new THREE.BoxGeometry(.7,.5,.7),new THREE.MeshStandardMaterial({color:0x3a3f4a,roughness:.5,metalness:.4}));const stripe=new THREE.Mesh(new THREE.BoxGeometry(.72,.12,.72),new THREE.MeshStandardMaterial({color:W2[p.w].col,emissive:W2[p.w].col,emissiveIntensity:.9}));crate.castShadow=true;vp.item.add(crate,stripe)}
      }
      vp.item.position.y=1+Math.sin(now*2.5+k)*.12;vp.item.rotation.y=now*1.5+k;
    });
    // flags
    if(v.flags&&s.flags)s.flags.forEach((f,t)=>{const V=v.flags[t];V.fg.position.set(f.x,f.carrier>=0?.9:0,f.z);V.fg.rotation.y=now*.6+t;const p=V.cloth.geometry.attributes.position;for(let k=0;k<p.count;k++){const x=p.getX(k);p.setZ(k,Math.sin(x*5-now*7)*.08*(x+.55))}p.needsUpdate=true});
    // drones
    const ds=new Set();
    for(const d of s.drones||[]){ds.add(d.id);let m=v.drones.get(d.id);if(!m){m=v.mkDrone(d.o);m.position.set(d.x,2.6,d.z);ctx.match.add(m);v.drones.set(d.id,m)}
      m.position.x+=(d.x-m.position.x)*Math.min(1,dt*10);m.position.z+=(d.z-m.position.z)*Math.min(1,dt*10);m.position.y=2.6+Math.sin(now*3+d.id)*.15;m.rotation.y=now*1.5;m.children.forEach(c=>{if(c.geometry&&c.geometry.type==="CylinderGeometry")c.rotation.y+=dt*30})}
    for(const [id,m] of v.drones)if(!ds.has(id)){ctx.fx.burst(m.position.x,m.position.y,m.position.z,0x9aa3b5,10,3,.12,.4,1);ctx.match.remove(m);v.drones.delete(id)}
    // airstrike markers
    const ks=new Set();
    for(const k of s.strikes||[]){ks.add(k.id);let m=v.strikes.get(k.id);if(!m){m=new THREE.Group();const r=new THREE.Mesh(new THREE.RingGeometry(3.2,3.5,48),new THREE.MeshBasicMaterial({color:0xff3a1a,transparent:true,opacity:.85,side:THREE.DoubleSide,depthWrite:false}));r.rotation.x=-Math.PI/2;r.position.y=.08;const fill=new THREE.Mesh(new THREE.CircleGeometry(3.5,48),new THREE.MeshBasicMaterial({color:0xff3a1a,transparent:true,opacity:.14,side:THREE.DoubleSide,depthWrite:false}));fill.rotation.x=-Math.PI/2;fill.position.y=.07;m.add(r,fill);m.position.set(k.x,0,k.z);ctx.match.add(m);v.strikes.set(k.id,m)}
      m.children[0].material.opacity=.5+Math.sin(now*14)*.35;if(Math.random()<.5)ctx.fx.burst(k.x+rand(-3,3),12,k.z+rand(-3,3),0xffa040,1,1,.2,.5,-6)}
    for(const [id,m] of v.strikes)if(!ks.has(id)){ctx.match.remove(m);v.strikes.delete(id)}
    // zombies
    const zs=new Set();
    for(const z of s.zs){
      zs.add(z.id);let c=v.zombies.get(z.id);
      if(!c){
        c=makeCharacter(z.k==="brute"||z.k==="boss"?0x5a7a3e:z.k==="runner"?0x8aa860:0x6b8f4e,"",{});c.label.visible=false;c.ring.visible=false;
        const sc=z.k==="boss"?2.3:z.k==="brute"?1.6:z.k==="runner"?.85:1;c.g.scale.setScalar(sc);c.arms.forEach(a=>a.position.z=.45);
        c.g.position.set(z.x,0,z.z);ctx.match.add(c.g);v.zombies.set(z.id,c);
        if(z.k==="boss"||z.k==="brute"){c.bar=v.mkBar();c.bar.position.y=2.3;c.g.add(c.bar)}
      }
      if(c.lastHp!=null&&z.hp<c.lastHp)ctx.popText(z.x,(z.k==="boss"?4.6:z.k==="brute"?3.4:2.3),z.z,"-"+Math.round(c.lastHp-z.hp),"#ffd84a");
      c.lastHp=z.hp;
      driveCharacter(ctx,c,{x:z.x,z:z.z,ry:z.ry,vx:z.vx,vz:z.vz},dt,{dustColor:0x7a8a6a});
      c.arms.forEach(a=>{a.position.y=1.15;a.position.z=.45});
      c.mat.emissive.setHex(z.hf>0?0xffffff:0x000000);c.mat.emissiveIntensity=z.hf>0?.6:0;
      if(c.bar){c.bar.quaternion.copy(cam.quaternion);const f=Math.max(0,z.hp)/z.max;c.bar.userData.hp.scale.x=Math.max(.001,f);c.bar.userData.hp.position.x=-(1-f)/2;c.bar.userData.hp.material.color.setHex(0xe8634a);c.bar.userData.sh.visible=false}
    }
    for(const [id,c] of v.zombies)if(!zs.has(id)){ctx.match.remove(c.g);v.zombies.delete(id)}
    // bullets
    const seen=new Set(),k=1-Math.exp(-(ctx.client?28:80)*dt);
    for(const b of s.b){
      seen.add(b.id);let m=v.bullets.get(b.id);
      if(!m){ctx.sfx(b.w,{x:b.x,z:b.z,vol:b.o===me?1:.7});m=new THREE.Mesh(v.bulletG,v.bulletM[b.w]);const sc={blaster:[1,1,2.4],smg:[.6,.6,2],shotgun:[.55,.55,1.4],rail:[.5,.5,8],rocket:[1.5,1.5,2.4],drone:[.5,.5,2]}[b.w]||[1,1,1];m.scale.set(...sc);ctx.match.add(m);v.bullets.set(b.id,m);m.position.set(b.x,1.05,b.z)}
      m.position.x+=(b.x-m.position.x)*k;m.position.z+=(b.z-m.position.z)*k;m.position.y=1.05;m.rotation.y=Math.atan2(b.vx,b.vz);
      if(b.w==="rocket"&&Math.random()<.6)ctx.fx.burst(m.position.x,1.05,m.position.z,0x888888,1,.6,.18,.5,.3);
    }
    for(const [id,m] of v.bullets)if(!seen.has(id)){ctx.fx.burst(m.position.x,1.05,m.position.z,0xffffff,3,2.5,.08,.18,.6);ctx.match.remove(m);v.bullets.delete(id)}
  }
});
