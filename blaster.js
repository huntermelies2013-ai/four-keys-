import {startGame,THREE,COLORS,ZERO,makeCharacter,driveCharacter,addRocks,addClouds,makeTree,canvasTex,steer,collideChars,pushOutCircle,clampBox,avoidPillars,blockedBy,norm,rand} from "./engine3d.js";
const H=15,SPEED=7.6,CR=.6,DUR=90,WIN=10,BSP=24;
const MAPS=[
  {name:"Grid Arena",sky:[0x0c1238,0x2a3c80,0x140f38],stars:.9,moon:0xfff1cf,sun:0xdfe6ff,sunI:2.2,kind:"grid",
   pil:[[0,0,1.8],[-6.5,0,1.1],[6.5,0,1.1],[0,-7,1.1],[0,7,1.1],[-10,-10,1],[10,10,1],[-10,10,1],[10,-10,1]]},
  {name:"Forest",sky:[0x2a5a8a,0xf0c89a,0x6a5a7a],stars:0,sun:0xffd9a8,sunI:2.6,hemi:[0xffe8d0,0x2a4a2a],hemiI:.7,fog:[45,150],kind:"forest",
   pil:[[-3,-2,1],[3.5,2.5,1],[-8,6,1],[8,-6,1],[-6,-9,1],[6,9,1],[0,-11,1],[0,11,1],[-11,0,1],[11,1,1],[-2,7,1],[2.5,-7,1]]},
  {name:"Ruins",sky:[0x3a1a5a,0xff8a5a,0x5a2a3a],stars:.15,sun:0xffb07a,sunI:2.4,hemi:[0xffd0b0,0x5a3a2a],hemiI:.7,fog:[50,170],kind:"ruins",
   pil:[[-4,-4,1.3],[4,-4,1.3],[-4,4,1.3],[4,4,1.3],[0,-9,1.1],[0,9,1.1],[-9,0,1.1],[9,0,1.1],[-11,-11,.9],[11,11,.9]]}
];
const SP=[[-12.5,-12.5],[12.5,12.5],[-12.5,12.5],[12.5,-12.5]];
const P=s=>(MAPS[s.map]||MAPS[0]).pil;
const fmt=t=>{t=Math.max(0,Math.ceil(t));return Math.floor(t/60)+":"+String(t%60).padStart(2,"0")};
function angDiff(a,b){return Math.abs(((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI)}
function assist(s,i,ry){
  const e=s.e[i];let best=ry,bd=.6;
  s.e.forEach((o,j)=>{if(j===i||o.dead>0)return;const dx=o.x-e.x,dz=o.z-e.z,d=Math.hypot(dx,dz);if(d>22)return;const a=Math.atan2(dx,dz),df=angDiff(ry,a);if(df<bd){bd=df;best=a}});
  return best;
}
function respawn(s,e){
  let best=SP[0],bs=-1;
  for(const p of SP){const d=Math.min(...s.e.filter(o=>o!==e&&o.dead<=0).map(o=>Math.hypot(o.x-p[0],o.z-p[1])),99);if(d>bs){bs=d;best=p}}
  e.x=best[0];e.z=best[1];e.vx=e.vz=0;e.hp=3;e.inv=1.5;e.dead=0;
}

startGame({
  id:"blaster",title:"Blaster Arena",maxPlayers:4,online:true,hasBots:true,actLabel:"Fire",maps:MAPS,
  howTo:"Run around the arena and blast your rivals. Three hits knocks someone out, and they come back a moment later. Most knockouts after 90 seconds wins, or be the first to 10.",
  controls:"Move with W A S D or the arrow keys. Press Space to fire. Shots lock onto rivals in front of you.",
  init(players){return{t:0,over:false,nid:1,b:[],e:players.map((p,i)=>({x:SP[i][0],z:SP[i][1],ry:Math.atan2(-SP[i][0],-SP[i][1]),vx:0,vz:0,stun:0,dash:0,cd:0,hp:3,kills:0,deaths:0,dead:0,inv:2,ft:0,la:0,hf:0,sd:1,sdT:0}))}},
  step(s,dt,ins){
    const pil=P(s);s.t+=dt;
    if(s.t>=3+DUR||s.e.some(e=>e.kills>=WIN)){s.over=true;return}
    s.e.forEach((e,i)=>{
      if(e.hf>0)e.hf-=dt;
      if(e.dead>0){e.dead-=dt;if(e.dead<=0)respawn(s,e);return}
      const inp=s.t<3?ZERO:ins[i];
      steer(e,inp,dt,{speed:SPEED,control:14});
      if(e.ft>0){e.ft-=dt;e.ry=e.la}
      if(e.inv>0)e.inv-=dt;
      pil.forEach(p=>pushOutCircle(e,p[0],p[1],p[2],CR));clampBox(e,H,CR);
      if(inp.act&&e.cd<=0){
        const a=typeof inp.aim==="number"?inp.aim:assist(s,i,e.ry);
        e.la=a;e.ry=a;e.ft=.35;e.cd=.3;
        const dx=Math.sin(a),dz=Math.cos(a);
        s.b.push({id:s.nid++,x:e.x+dx*.9,z:e.z+dz*.9,vx:dx*BSP,vz:dz*BSP,o:i,l:1.1});
      }
    });
    collideChars(s.e.filter(e=>e.dead<=0),CR);
    s.b=s.b.filter(b=>{
      b.x+=b.vx*dt;b.z+=b.vz*dt;b.l-=dt;
      if(b.l<=0||Math.abs(b.x)>H||Math.abs(b.z)>H)return false;
      if(pil.some(p=>Math.hypot(b.x-p[0],b.z-p[1])<p[2]))return false;
      for(const [j,e] of s.e.entries()){
        if(j===b.o||e.dead>0||Math.hypot(b.x-e.x,b.z-e.z)>.8)continue;
        if(e.inv<=0){
          e.hp--;e.hf=.15;e.stun=.12;e.vx+=b.vx/BSP*7;e.vz+=b.vz/BSP*7;
          if(e.hp<=0){e.dead=2.5;e.deaths++;s.e[b.o].kills++}
        }
        return false;
      }
      return true;
    });
  },
  bot(s,i,sk){
    const e=s.e[i];if(s.t<3||e.dead>0)return ZERO;
    const pil=P(s);
    let t=null,ts=1e9;s.e.forEach((o,j)=>{if(j===i||o.dead>0)return;const sc=Math.hypot(o.x-e.x,o.z-e.z)+(o.inv>0?6:0);if(sc<ts){ts=sc;t=o}});
    if(!t)return ZERO;
    const td=Math.max(.01,Math.hypot(t.x-e.x,t.z-e.z));
    e.sdT-=sk.react;if(e.sdT<=0){e.sdT=rand(1.2,2.8);e.sd=Math.random()<.5?1:-1}
    const dx=(t.x-e.x)/td,dz=(t.z-e.z)/td;let x,z;
    const smart=Math.random()<sk.iq;
    if(smart&&e.hp===1&&td<8){x=-dx;z=-dz}
    else if(td>10||!smart){x=dx;z=dz}
    else if(td<5){x=-dx-dz*e.sd*.5;z=-dz+dx*e.sd*.5}
    else{x=-dz*e.sd+dx*.2;z=dx*e.sd+dz*.2}
    [x,z]=norm(x,z);[x,z]=avoidPillars(e,x,z,pil);
    const lead=sk.iq*.18;
    const aim=Math.atan2(t.x+t.vx*lead-e.x,t.z+t.vz*lead-e.z)+(Math.random()-.5)*sk.aim*1.2;
    const clear=!blockedBy(e.x,e.z,t.x,t.z,pil);
    return{x,z,act:clear&&td<17&&Math.random()<.4+sk.aggro*.6,aim};
  },
  focus(s,me){const e=s.e[me],c=v=>Math.max(-H+6,Math.min(H-6,v));return{x:c(e.x),z:c(e.z)}},
  hud(s,me){
    const e=s.e[me];
    return{rows:s.e.map((o,i)=>({slot:i,text:o.kills+" KO",dim:o.dead>0})).sort((a,b)=>parseInt(b.text)-parseInt(a.text)),
      timer:fmt(s.t<3?DUR:3+DUR-s.t),
      banner:s.t<3?String(Math.ceil(3-s.t)):s.t<3.7?"Go!":e.dead>0?"Knocked out! Back in "+Math.ceil(e.dead):""};
  },
  results(s){return s.e.map((e,i)=>i).sort((a,b)=>s.e[b].kills-s.e[a].kills||s.e[a].deaths-s.e[b].deaths)},
  resultText(s,i){return s.e[i].kills+" KOs"},
  reward(s,me,rank){return Math.min(25,s.e[me].kills*3)+(rank===0?10:0)},
  createView(ctx,players,me,st){
    const M=MAPS[st.map]||MAPS[0],g=ctx.match;
    const tex=canvasTex((x,S)=>{
      if(M.kind==="grid"){x.fillStyle="#1c2b5c";x.fillRect(0,0,S,S);x.strokeStyle="rgba(61,220,151,.3)";x.lineWidth=2;for(let a=0;a<=S;a+=S/16){x.beginPath();x.moveTo(a,0);x.lineTo(a,S);x.moveTo(0,a);x.lineTo(S,a);x.stroke()}x.strokeStyle="rgba(255,122,89,.55)";x.lineWidth=8;x.beginPath();x.arc(S/2,S/2,S*.18,0,7);x.stroke()}
      else if(M.kind==="forest"){x.fillStyle="#3f8a3a";x.fillRect(0,0,S,S);for(let k=0;k<5000;k++){x.fillStyle=`rgba(${20+Math.random()*50|0},${90+Math.random()*70|0},${30+Math.random()*20|0},.6)`;x.fillRect(Math.random()*S,Math.random()*S,2,6)}for(let k=0;k<40;k++){x.fillStyle="rgba(120,90,50,.35)";x.beginPath();x.ellipse(Math.random()*S,Math.random()*S,rand(10,40),rand(6,20),Math.random()*3,0,7);x.fill()}}
      else{x.fillStyle="#c9a06a";x.fillRect(0,0,S,S);for(let k=0;k<4000;k++){x.fillStyle=`rgba(${150+Math.random()*60|0},${110+Math.random()*50|0},70,.4)`;x.fillRect(Math.random()*S,Math.random()*S,3,3)}x.strokeStyle="rgba(90,60,30,.35)";x.lineWidth=3;for(let a=0;a<=S;a+=S/8){x.beginPath();x.moveTo(a,0);x.lineTo(a,S);x.moveTo(0,a);x.lineTo(S,a);x.stroke()}}
    },1024);
    const side=new THREE.MeshStandardMaterial({color:M.kind==="ruins"?0x8a6a44:M.kind==="forest"?0x5a3a1a:0x1a2552});
    const floor=new THREE.Mesh(new THREE.BoxGeometry(H*2,1,H*2),[side,side,new THREE.MeshStandardMaterial({map:tex,roughness:.85}),side,side,side]);
    floor.position.y=-.5;floor.receiveShadow=true;g.add(floor);
    const base=new THREE.Mesh(new THREE.ConeGeometry(H*1.3,16,4),new THREE.MeshStandardMaterial({color:M.kind==="ruins"?0x6a4a30:0x2c2559,flatShading:true}));
    base.rotation.set(Math.PI,Math.PI/4,0);base.position.y=-9;g.add(base);
    const wc=M.kind==="grid"?0x3ddc97:M.kind==="forest"?0x8a5a2b:0xd8b888;
    const wallM=new THREE.MeshStandardMaterial({color:wc,emissive:M.kind==="grid"?0x1f9e66:0,emissiveIntensity:.9,roughness:.8});
    [[0,-H,H*2+.6,.4],[0,H,H*2+.6,.4],[-H,0,.4,H*2],[H,0,.4,H*2]].forEach(([px,pz,sx,sz])=>{const m=new THREE.Mesh(new THREE.BoxGeometry(sx,1,sz),wallM);m.position.set(px,.5,pz);m.castShadow=true;g.add(m)});
    const stone=new THREE.MeshStandardMaterial({color:0xd8c4a0,roughness:.9,flatShading:true});
    M.pil.forEach((p,k)=>{
      if(M.kind==="forest"){const tr=makeTree("pine",1.3+(k%3)*.25);tr.position.set(p[0],0,p[1]);g.add(tr)}
      else if(M.kind==="ruins"){
        const h=k%3===0?1.4:k%3===1?3.2:2.4;
        const col=new THREE.Mesh(new THREE.CylinderGeometry(p[2]*.82,p[2]*.9,h,10),stone);col.position.set(p[0],h/2,p[1]);col.castShadow=col.receiveShadow=true;g.add(col);
        const cap=new THREE.Mesh(new THREE.BoxGeometry(p[2]*2.1,.3,p[2]*2.1),stone);cap.position.set(p[0],h+.15,p[1]);cap.rotation.y=k;cap.castShadow=true;if(h>2)g.add(cap);
        const bit=new THREE.Mesh(new THREE.DodecahedronGeometry(.35,0),stone);bit.position.set(p[0]+p[2]*1.4,.25,p[1]-.4);g.add(bit);
      }else{
        const m=new THREE.Mesh(new THREE.CylinderGeometry(p[2],p[2],2.2,8),new THREE.MeshStandardMaterial({color:0x2f3c80,roughness:.5}));m.position.set(p[0],1.1,p[1]);m.castShadow=m.receiveShadow=true;
        const b=new THREE.Mesh(new THREE.CylinderGeometry(p[2]*1.04,p[2]*1.04,.18,8),new THREE.MeshStandardMaterial({color:0x3ddc97,emissive:0x1f9e66,emissiveIntensity:1.2}));b.position.set(p[0],1.7,p[1]);g.add(m,b);
      }
    });
    if(M.kind==="forest"){for(let k=0;k<70;k++){const a=Math.random()*Math.PI*2,d=rand(19,55);const tr=makeTree(k%4?"pine":"round",rand(1.2,2.4));tr.position.set(Math.sin(a)*d,rand(-1,0),Math.cos(a)*d);g.add(tr)}
      const gnd=new THREE.Mesh(new THREE.CircleGeometry(80,40),new THREE.MeshStandardMaterial({color:0x2f6a2a,roughness:1}));gnd.rotation.x=-Math.PI/2;gnd.position.y=-1.02;gnd.receiveShadow=true;g.add(gnd)}
    else addRocks(ctx,g,26,{rMin:27,rMax:64,yMin:-20,yMax:3,color:M.kind==="ruins"?0x7a5a3a:0x2a2a5a,top:M.kind==="ruins"?0xd8b888:0x8ab4ff});
    if(M.kind==="ruins")addClouds(g,12,{rMin:50,rMax:100,yMin:10,yMax:25,color:0xffc8b0,opacity:.8});
    const gunG=new THREE.BoxGeometry(.16,.18,.62),gunM=new THREE.MeshStandardMaterial({color:0x1a2040,metalness:.6,roughness:.3});
    const pipG=new THREE.SphereGeometry(.1,10,8);
    const chars=players.map((p,i)=>{
      const c=makeCharacter(COLORS[i],p.name,p.cos);
      const gun=new THREE.Mesh(gunG,gunM);gun.position.set(.6,1.05,.45);gun.castShadow=true;c.inner.add(gun);
      const tip=new THREE.Mesh(new THREE.SphereGeometry(.08,8,6),new THREE.MeshBasicMaterial({color:COLORS[i]}));tip.position.set(.6,1.05,.78);c.inner.add(tip);
      c.pips=[0,1,2].map(k=>{const m=new THREE.Mesh(pipG,new THREE.MeshBasicMaterial({color:0x3ddc97}));m.position.set((k-1)*.3,2.6,0);c.g.add(m);return m});
      g.add(c.g);return c;
    });
    const bulletG=new THREE.SphereGeometry(.2,12,8);
    const bulletM=COLORS.map(col=>new THREE.MeshBasicMaterial({color:new THREE.Color(col).lerp(new THREE.Color(0xffffff),.35)}));
    return{chars,bullets:new Map(),bulletG,bulletM,M};
  },
  render(ctx,s,dt,v){
    const now=performance.now()/1000;
    s.e.forEach((e,i)=>{
      const c=v.chars[i];
      if(c.lastHp!=null&&e.hp<c.lastHp&&e.dead<=0)ctx.fx.burst(e.x,1.1,e.z,0xffffff,8,4,.1,.3,1);
      if(e.dead>0&&!c.wasDead)ctx.fx.burst(c.g.position.x,1,c.g.position.z,COLORS[i],22,6,.16,.7,1.2);
      if(c.lastCd!=null&&e.cd>c.lastCd+.1)ctx.fx.burst(e.x+Math.sin(e.ry)*1.1,1.05,e.z+Math.cos(e.ry)*1.1,COLORS[i],4,2,.09,.15,.5);
      c.lastHp=e.hp;c.wasDead=e.dead>0;c.lastCd=e.cd;
      if(e.dead>0){c.g.visible=false;c.g.position.set(e.x,0,e.z);return}
      c.g.visible=!(e.inv>0&&Math.floor(now*10)%2);
      driveCharacter(ctx,c,e,dt,{dustColor:v.M.kind==="ruins"?0xe0c090:0xc9d3f0});
      c.mat.emissive.setHex(e.hf>0?0xffffff:0x000000);c.mat.emissiveIntensity=e.hf>0?.7:0;
      c.pips.forEach((m,n)=>{m.visible=n<e.hp;m.material.color.setHex(e.hp===1?0xff7a59:0x3ddc97)});
    });
    const seen=new Set(),k=1-Math.exp(-(ctx.client?28:80)*dt);
    for(const b of s.b){
      seen.add(b.id);let m=v.bullets.get(b.id);
      if(!m){m=new THREE.Mesh(v.bulletG,v.bulletM[b.o]);m.scale.set(1,1,2.4);ctx.match.add(m);v.bullets.set(b.id,m);m.position.set(b.x,1.05,b.z)}
      m.position.x+=(b.x-m.position.x)*k;m.position.z+=(b.z-m.position.z)*k;m.position.y=1.05;m.rotation.y=Math.atan2(b.vx,b.vz);
    }
    for(const [id,m] of v.bullets)if(!seen.has(id)){ctx.fx.burst(m.position.x,1.05,m.position.z,0xffffff,4,2.5,.08,.2,.6);ctx.match.remove(m);v.bullets.delete(id)}
  }
});
