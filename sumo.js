// Sumo Smash: shove-'em-off party brawler with three modes, power-ups and map hazards.
import {startGame,THREE,COLORS,ZERO,makeCharacter,driveCharacter,addRocks,addClouds,makeTree,canvasTex,steer,collideChars,norm,rand} from "./engine3d.js";
const R0=13,RMIN=5.5,SPEED=7.8,CR=.62;
const MAPS=[
  {name:"Sky Island",hazard:"wind",grip:13,hole:0,sky:[0x1a1650,0x5a4aa8,0x241a50],stars:.9,moon:0xfff1cf,sun:0xffe9d0,sunI:2.4,hemi:[0xc9d6ff,0x3a2a60],plat:0x3550a8,ring:0x4562c0,edge:0xff7a59,rock:0x3a3070,top:0x3ddc97,tree:"round"},
  {name:"Ice Rink",hazard:"snow",grip:3.2,hole:0,sky:[0x2a5a9a,0xbfe2ff,0x6a8cc0],stars:0,sun:0xffffff,sunI:2.6,hemi:[0xe8f4ff,0x7a9cc8],hemiI:.8,fog:[60,200],plat:0xcfeaff,ring:0x8ac4f0,edge:0x8ab4ff,rock:0x6d7fa8,top:0xf4f8ff,tree:"pine",snow:true,exposure:.95},
  {name:"Lava Ring",hazard:"fire",grip:13,hole:3.4,sky:[0x1a0508,0x8a2a10,0x300505],stars:.25,sun:0xffb07a,sunI:2.2,hemi:[0xffc9a0,0x501008],plat:0x3a2c3a,ring:0x52404e,edge:0xff5a1f,rock:0x2a1a20,top:0x5a3a3a,lava:true}
];
const MODES=[
  {name:"Classic",desc:"Last one standing wins the round. Win 2 rounds to take the match.",players:4},
  {name:"King of the Hill",desc:"Stand in the glowing zone to score. Falling off just sends you back in after a moment. First to 30 points wins.",players:4},
  {name:"Teams",desc:"2 on 2. Knock both rivals off to win the round. Win 2 rounds to take the match.",players:4}
];
const PU={mega:{n:"Mega",t:8,col:0xe8634a},speed:{n:"Speed",t:6,col:0xe9c46a},shock:{n:"Shockwave",t:12,col:0x6fb4ff},shield:{n:"Shield",t:6,col:0x7fe0d0}};
const PUK=Object.keys(PU);
const spawn=i=>{const a=Math.PI/4+i*Math.PI/2;return{x:Math.sin(a)*7.5,z:Math.cos(a)*7.5,ry:a+Math.PI}};
const team=(s,i)=>s.mode===2?i%2:i;
const holeR=(s)=>(MAPS[s.map]||MAPS[0]).hole*s.R/R0;
function ev(s,type,x,z,extra){s.evn=(s.evn||0)+1;s.ev.push({n:s.evn,type,x,z,...extra});if(s.ev.length>12)s.ev.shift()}
function resetRound(s){
  s.R=R0;s.rt=0;s.out=[];s.pu=[];s.fb=[];s.puT=5;s.hzT=10;s.wind=null;
  s.e.forEach((e,i)=>Object.assign(e,spawn(i),{y:0,vx:0,vz:0,vy:0,stun:0,dash:0,cd:0,hit:false,alive:true,resp:0,inv:0,p:null,pt:0}));
}
function safeSpot(s){for(let k=0;k<20;k++){const a=Math.random()*Math.PI*2,r=rand(holeR(s)+2,s.R-2.5),x=Math.sin(a)*r,z=Math.cos(a)*r;if(s.e.every(e=>!e.alive||Math.hypot(e.x-x,e.z-z)>2.5))return[x,z]}return[0,s.R*.6]}
function knock(s,a,b,nx,nz,base){
  if(b.p==="shield"&&b.pt>0){ev(s,"block",b.x,b.z);return}
  const f=base*(a.p==="mega"&&a.pt>0?1.5:1)/(b.p==="mega"&&b.pt>0?2:1);
  b.vx+=nx*f;b.vz+=nz*f;b.stun=.55;b.last=s.e.indexOf(a);b.lastT=s.t;
}
function hill(s){const pts=[[0,0],[6,0],[0,6],[-6,0],[0,-6]];const k=Math.floor(Math.max(0,s.t-3)/20)%pts.length;let[x,z]=pts[k];if(holeR(s)&&k===0)[x,z]=[0,6.5];return{x,z,r:3}}

startGame({
  id:"sumo",title:"Sumo Smash",maxPlayers:4,online:true,hasBots:true,actLabel:"Dash",maps:MAPS,modes:MODES,
  howTo:"Shove everyone off the floating platform. Grab power-ups, watch out for each map's hazards, and pick a mode below.",
  controls:"Move with W A S D or the arrow keys. Press Space to dash into people.",
  keyGuide:[[["W","A","S","D"],"Move."],[["Space"],"Dash forward. Hitting someone mid-dash sends them flying."]],
  rules:["Power-ups float above the platform. Mega makes you huge and heavy, Speed makes you fast, Shockwave turns your next dash into a blast that hits everyone near you, and Shield makes you impossible to push for a few seconds.",
    "Sky Island has wind gusts that push everyone the same way. Lava Ring has fireballs; get out of the red circles. Ice Rink is slippery.",
    "Classic and Teams: the platform starts shrinking after 15 seconds. Win 2 rounds to win the match.",
    "King of the Hill: only you in the zone scores. If someone else is in it with you, nobody scores. The zone moves every 20 seconds."],
  init(players,map,mode){
    const s={t:0,mode,names:players.map(p=>p.name),R:R0,over:false,out:[],ev:[],evn:0,round:1,inter:0,wins:mode===2?[0,0]:players.map(()=>0),score:players.map(()=>0),last:-1,
      e:players.map((p,i)=>({...spawn(i)}))};
    resetRound(s);s.map=map;return s;
  },
  step(s,dt,ins){
    const M=MAPS[s.map]||MAPS[0],koth=s.mode===1;
    s.t+=dt;
    if(s.inter>0){s.inter-=dt;if(s.inter<=0){s.round++;resetRound(s);s.t=Math.min(s.t,1e9);s.rs=s.t}return}
    const rt=s.t-(s.rs||0);s.rt=rt;
    const live=rt>=3;
    if(!koth&&rt>15)s.R=Math.max(RMIN,R0-(rt-15)*.17);
    const hole=holeR(s);
    // power-ups
    if(live){s.puT-=dt;if(s.puT<=0&&s.pu.length<2){const[x,z]=safeSpot(s);s.nid=(s.nid||0)+1;s.pu.push({id:s.nid,x,z,k:PUK[Math.floor(Math.random()*PUK.length)]});s.puT=rand(6,9)}}
    // hazards
    if(live&&M.hazard==="wind"){
      s.hzT-=dt;
      if(!s.wind&&s.hzT<=2){const a=Math.random()*Math.PI*2;s.wind={dx:Math.sin(a),dz:Math.cos(a),warn:2,on:3}}
      if(s.wind){if(s.wind.warn>0)s.wind.warn-=dt;else{s.wind.on-=dt;s.e.forEach(e=>{if(e.alive&&!(e.p==="shield"&&e.pt>0)){e.vx+=s.wind.dx*9*dt;e.vz+=s.wind.dz*9*dt}});if(s.wind.on<=0){s.wind=null;s.hzT=rand(10,14)}}}
    }
    if(live&&M.hazard==="fire"&&rt>8){
      s.hzT-=dt;
      if(s.hzT<=0){s.hzT=rand(2,3.2);s.nid=(s.nid||0)+1;const tgt=s.e.filter(e=>e.alive);const e=tgt[Math.floor(Math.random()*tgt.length)];let x,z;if(e&&Math.random()<.6){x=e.x+rand(-1.5,1.5);z=e.z+rand(-1.5,1.5)}else{[x,z]=safeSpot(s)}s.fb.push({id:s.nid,x,z,t:1.6})}
      s.fb=s.fb.filter(f=>{f.t-=dt;if(f.t>0)return true;ev(s,"fire",f.x,f.z);s.e.forEach(e=>{if(!e.alive)return;const d=Math.hypot(e.x-f.x,e.z-f.z);if(d<2.3){if(e.p==="shield"&&e.pt>0)return;const n=d||1;e.vx+=(e.x-f.x)/n*17;e.vz+=(e.z-f.z)/n*17;e.stun=.5;e.last=-1}});return false});
    }
    // players
    s.e.forEach((e,i)=>{
      if(e.pt>0){e.pt-=dt;if(e.pt<=0)e.p=null}
      if(e.inv>0)e.inv-=dt;
      if(!e.alive){
        e.vy-=30*dt;e.y+=e.vy*dt;e.x+=e.vx*dt;e.z+=e.vz*dt;
        if(koth){e.resp-=dt;if(e.resp<=0){const[x,z]=safeSpot(s);Object.assign(e,{x,z,y:0,vx:0,vz:0,vy:0,alive:true,inv:1.5,stun:0,dash:0,p:null,pt:0});ev(s,"spawn",x,z,{slot:i})}}
        return;
      }
      const inp=live?ins[i]:ZERO;
      const fast=e.p==="speed"&&e.pt>0;
      if(inp.act&&e.cd<=0&&e.stun<=0){
        e.dash=.22;e.cd=fast?.55:1.1;e.hit=false;e.vx=Math.sin(e.ry)*19;e.vz=Math.cos(e.ry)*19;
        if(e.p==="shock"&&e.pt>0){e.p=null;e.pt=0;ev(s,"shock",e.x,e.z,{slot:i});s.e.forEach((o,j)=>{if(j===i||!o.alive||team(s,j)===team(s,i))return;const d=Math.hypot(o.x-e.x,o.z-e.z);if(d<4.5){const n=d||1;knock(s,e,o,(o.x-e.x)/n,(o.z-e.z)/n,20*(1-d/6))}})}
      }
      steer(e,inp,dt,{speed:SPEED*(fast?1.45:1),control:M.grip});
      for(const p of s.pu)if(!p.got&&Math.hypot(p.x-e.x,p.z-e.z)<1.3){p.got=true;e.p=p.k;e.pt=PU[p.k].t;ev(s,"pu",p.x,p.z,{k:p.k})}
    });
    s.pu=s.pu.filter(p=>!p.got);
    const rad=e=>CR*(e.p==="mega"&&e.pt>0?1.5:1);
    const alive=s.e.filter(e=>e.alive);
    for(let i=0;i<alive.length;i++)for(let j=i+1;j<alive.length;j++){
      const a=alive[i],b=alive[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),r=rad(a)+rad(b);
      if(d<r&&d>1e-4){
        const nx=dx/d,nz=dz/d,o=(r-d)/2,ma=a.p==="mega"&&a.pt>0?2:1,mb=b.p==="mega"&&b.pt>0?2:1;
        a.x-=nx*o*2*mb/(ma+mb);a.z-=nz*o*2*mb/(ma+mb);b.x+=nx*o*2*ma/(ma+mb);b.z+=nz*o*2*ma/(ma+mb);
        const rv=(b.vx-a.vx)*nx+(b.vz-a.vz)*nz;if(rv<0){const j2=-rv*.8;a.vx-=nx*j2*mb/(ma+mb)*2;a.vz-=nz*j2*mb/(ma+mb)*2;b.vx+=nx*j2*ma/(ma+mb)*2;b.vz+=nz*j2*ma/(ma+mb)*2}
        const ia=s.e.indexOf(a),ib=s.e.indexOf(b),mates=team(s,ia)===team(s,ib);
        if(a.dash>0&&!a.hit&&!mates){knock(s,a,b,nx,nz,16);a.hit=true;a.dash=0;a.vx*=.25;a.vz*=.25;ev(s,"hit",(a.x+b.x)/2,(a.z+b.z)/2)}
        if(b.dash>0&&!b.hit&&!mates){knock(s,b,a,-nx,-nz,16);b.hit=true;b.dash=0;b.vx*=.25;b.vz*=.25;ev(s,"hit",(a.x+b.x)/2,(a.z+b.z)/2)}
      }
    }
    s.e.forEach((e,i)=>{const r=Math.hypot(e.x,e.z);if(e.alive&&(r>s.R+.35||(hole&&r<hole-.35))){
      e.alive=false;e.vy=hole&&r<hole?0:3;e.resp=2.5;ev(s,"fall",e.x,e.z,{slot:i});
      if(!koth)s.out.push(i);
      else if(e.last>=0&&e.last!==i&&s.t-(e.lastT||0)<4)s.score[e.last]+=3;
    }});
    if(koth){
      const h=hill(s);s.hill=h;
      if(live){const inside=s.e.map((e,i)=>e.alive&&Math.hypot(e.x-h.x,e.z-h.z)<h.r?i:-1).filter(i=>i>=0);s.holder=inside.length===1?inside[0]:inside.length>1?-2:-1;if(inside.length===1){s.acc=(s.acc||0)+dt;if(s.acc>=1){s.acc-=1;s.score[inside[0]]++}}else s.acc=0}
      if(s.score.some(v=>v>=30)||rt>150)s.over=true;
      return;
    }
    // round end
    const teamsLeft=new Set(s.e.map((e,i)=>e.alive?team(s,i):null).filter(v=>v!=null));
    if(live&&(teamsLeft.size<=1||rt>150)){
      const w=[...teamsLeft][0];
      if(w!=null){s.wins[w]++;s.last=w}else s.last=-1;
      ev(s,"round",0,0,{w});
      if(s.wins.some(v=>v>=2))s.over=true;else s.inter=3.2;
    }
  },
  bot(s,i,sk){
    const M=MAPS[s.map]||MAPS[0],e=s.e[i];if(!e.alive||s.inter>0||s.rt<3)return ZERO;
    const hole=holeR(s),koth=s.mode===1;
    let goal=null;
    if(Math.random()<sk.iq){const p=s.pu.sort((a,b)=>Math.hypot(a.x-e.x,a.z-e.z)-Math.hypot(b.x-e.x,b.z-e.z))[0];if(p&&Math.hypot(p.x-e.x,p.z-e.z)<7)goal=p}
    if(koth&&s.hill&&!goal&&Math.random()<.5+sk.iq*.5)goal=s.hill;
    let best=null,bs=-1e9;
    s.e.forEach((o,j)=>{if(j===i||!o.alive||team(s,j)===team(s,i))return;const d=Math.hypot(o.x-e.x,o.z-e.z);const edge=Math.hypot(o.x,o.z)/s.R;let sc=-d+(Math.random()<sk.iq?edge*6:0);if(koth&&s.hill&&Math.hypot(o.x-s.hill.x,o.z-s.hill.z)<s.hill.r)sc+=6;if(sc>bs){bs=sc;best=o}});
    let x=0,z=0,bd=1e9;
    if(best){bd=Math.hypot(best.x-e.x,best.z-e.z);x=(best.x-e.x)/bd;z=(best.z-e.z)/bd}
    if(goal&&(!best||bd>3||koth)){const gd=Math.hypot(goal.x-e.x,goal.z-e.z)||1;if(!koth||gd>1.5||!best){x=(goal.x-e.x)/gd;z=(goal.z-e.z)/gd}}
    if(Math.random()>sk.iq){x+=rand(-.8,.8);z+=rand(-.8,.8)}
    const r=Math.hypot(e.x,e.z)||1e-3,safe=s.R-(1.8+sk.iq*1.6);
    if(r>safe){const w=(r-safe)*(1+sk.iq*2);x-=e.x/r*w;z-=e.z/r*w}
    if(hole&&r<hole+2.2){const w=(hole+2.2-r)*(1+sk.iq*2);x+=e.x/r*w;z+=e.z/r*w}
    if(s.wind&&s.wind.warn<=0&&Math.random()<sk.iq){x-=s.wind.dx*1.2;z-=s.wind.dz*1.2}
    for(const f of s.fb){const d=Math.hypot(e.x-f.x,e.z-f.z);if(d<3&&Math.random()<sk.iq){x+=(e.x-f.x)/(d||1)*2;z+=(e.z-f.z)/(d||1)*2}}
    if(M.grip<6&&Math.hypot(e.vx,e.vz)>6&&r>s.R-4){x-=e.vx*.15;z-=e.vz*.15}
    [x,z]=norm(x,z);
    let act=false;
    if(best&&bd<4.4&&e.cd<=0){const dot=(Math.sin(e.ry)*(best.x-e.x)+Math.cos(e.ry)*(best.z-e.z))/bd;if(dot>.8&&Math.random()<sk.aggro)act=true}
    return{x,z,act};
  },
  focus(s,me){const e=s.e[me];return e.alive?{x:e.x*.85,z:e.z*.85}:{x:0,z:0}},
  hud(s,me){
    const e=s.e[me],koth=s.mode===1,rt=s.rt||0;
    let rows,timer;
    if(koth){rows=s.e.map((o,i)=>({slot:i,text:s.score[i]+" pts",dim:!o.alive})).sort((a,b)=>parseInt(b.text)-parseInt(a.text));timer=Math.max(0,Math.ceil(153-rt))+" s left"}
    else if(s.mode===2){rows=s.e.map((o,i)=>({slot:i,text:(o.alive?"In":"Out")+"   Team "+(i%2+1),dim:!o.alive}));timer="Round "+s.round+"   Team 1: "+s.wins[0]+"   Team 2: "+s.wins[1]}
    else{rows=s.e.map((o,i)=>({slot:i,text:(o.alive?"In":"Out")+"   "+s.wins[i]+(s.wins[i]===1?" win":" wins"),dim:!o.alive}));timer="Round "+s.round+(rt<15?"   Shrinks in "+Math.ceil(15-rt):"   Shrinking!")}
    let banner="";
    if(s.inter>0){const w=s.last;banner=w==null||w<0?"Nobody wins the round":s.mode===2?(w===me%2?"Your team wins":"Team "+(w+1)+" wins")+" the round!":(w===me?"You win the round!":s.names[w]+" wins the round!")}
    else if(rt<3)banner=(s.round>1?"Round "+s.round+"   ":"")+Math.ceil(3-rt);
    else if(rt<3.7)banner="Go!";
    else if(!e.alive)banner=koth?"Back in "+Math.max(1,Math.ceil(e.resp)):"You're out! Watching the rest";
    else if(s.wind&&s.wind.warn>0)banner="Wind incoming!";
    const status=[];
    if(e.p&&e.pt>0)status.push(PU[e.p].n+(e.p==="shock"?" ready":" "+Math.ceil(e.pt)+"s"));
    if(koth&&s.holder===me)status.push("Scoring!");else if(koth&&s.holder===-2&&s.hill&&Math.hypot(e.x-s.hill.x,e.z-s.hill.z)<s.hill.r)status.push("Contested");
    return{rows,timer,banner,status:status.length?status:null};
  },
  results(s){
    const ix=s.e.map((e,i)=>i);
    if(s.mode===1)return ix.sort((a,b)=>s.score[b]-s.score[a]);
    if(s.mode===2){const w=s.wins[0]>=s.wins[1]?0:1;return ix.sort((a,b)=>(a%2===w?0:1)-(b%2===w?0:1))}
    return ix.sort((a,b)=>s.wins[b]-s.wins[a]||(s.e[b].alive?1:0)-(s.e[a].alive?1:0));
  },
  resultText(s,i){return s.mode===1?s.score[i]+" pts":s.mode===2?"Team "+(i%2+1):s.wins[i]+(s.wins[i]===1?" round":" rounds")},
  summary(s,me){if(s.mode!==2)return null;const t=me%2,won=s.wins[t]>s.wins[1-t];return{title:won?"Your team wins!":"Your team lost",lines:["Rounds: "+s.wins[t]+" to "+s.wins[1-t]],list:true}},
  reward(s,me,rank){if(s.mode===2){const t=me%2;return s.wins[t]>s.wins[1-t]?25:5}return[30,12,6,0][rank]||0},
  xp(s,me,rank){if(s.mode===2){const t=me%2;return s.wins[t]>s.wins[1-t]?55:25}return 25+([35,18,10][rank]||5)},
  createView(ctx,players,me,st){
    const M=MAPS[st.map]||MAPS[0],g=ctx.match,plat=new THREE.Group();
    const tex=canvasTex((x,S)=>{
      const c=new THREE.Color(M.plat),c2=new THREE.Color(M.ring);
      x.fillStyle="#"+c.getHexString();x.fillRect(0,0,S,S);
      x.strokeStyle="#"+c2.getHexString();
      [.17,.42,.68].forEach((r,k)=>{x.lineWidth=S*(.035-k*.006);x.beginPath();x.arc(S/2,S/2,r*S/2,0,7);x.stroke()});
      for(let k=0;k<900;k++){x.fillStyle=`rgba(255,255,255,${Math.random()*.05})`;x.fillRect(Math.random()*S,Math.random()*S,3,3)}
      if(M.snow){x.strokeStyle="rgba(255,255,255,.5)";x.lineWidth=2;for(let k=0;k<40;k++){x.beginPath();const a=Math.random()*S,b=Math.random()*S;x.moveTo(a,b);x.quadraticCurveTo(a+rand(-60,60),b+rand(-60,60),a+rand(-90,90),b+rand(-90,90));x.stroke()}}
    },1024);
    let topGeo;
    if(M.hole){
      const sh=new THREE.Shape();sh.absarc(0,0,R0,0,Math.PI*2);const h=new THREE.Path();h.absarc(0,0,M.hole,0,Math.PI*2,true);sh.holes.push(h);
      topGeo=new THREE.ExtrudeGeometry(sh,{depth:1.2,bevelEnabled:false,curveSegments:64});topGeo.rotateX(-Math.PI/2);topGeo.translate(0,-1.2,0);
      const uv=topGeo.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)/(R0*2)+.5,uv.getY(k)/(R0*2)+.5);
    }else{topGeo=new THREE.CylinderGeometry(R0,R0*.94,1.2,96);topGeo.translate(0,-.6,0)}
    const top=new THREE.Mesh(topGeo,M.hole?new THREE.MeshStandardMaterial({map:tex,roughness:.7}):[new THREE.MeshStandardMaterial({color:M.ring,roughness:.8}),new THREE.MeshStandardMaterial({map:tex,roughness:M.snow?.15:.7,metalness:M.snow?.1:0}),new THREE.MeshStandardMaterial({color:M.ring})]);
    top.receiveShadow=true;plat.add(top);
    const edge=new THREE.Mesh(new THREE.TorusGeometry(R0,.2,12,160),new THREE.MeshStandardMaterial({color:M.edge,emissive:M.edge,emissiveIntensity:1.6}));
    edge.rotation.x=Math.PI/2;edge.position.y=.04;plat.add(edge);
    if(M.hole){const e2=new THREE.Mesh(new THREE.TorusGeometry(M.hole,.16,10,80),edge.material);e2.rotation.x=Math.PI/2;e2.position.y=.04;plat.add(e2)}
    const rock=new THREE.Mesh(new THREE.ConeGeometry(R0*.92,15,12),new THREE.MeshStandardMaterial({color:M.rock,roughness:.95,flatShading:true}));
    rock.rotation.x=Math.PI;rock.position.y=-8.7;if(!M.hole)plat.add(rock);
    g.add(plat);
    const glow=new THREE.PointLight(M.edge,60,40);glow.position.set(0,-5,0);g.add(glow);
    addRocks(ctx,g,24,{rMin:24,rMax:62,yMin:-20,yMax:3,color:M.rock,top:M.top,tree:M.tree});
    if(M.lava){
      const lavaTex=canvasTex((x,S)=>{const gr=x.createRadialGradient(S/2,S/2,10,S/2,S/2,S/2);gr.addColorStop(0,"#ffd24a");gr.addColorStop(.4,"#ff6a1a");gr.addColorStop(1,"#5a0a02");x.fillStyle=gr;x.fillRect(0,0,S,S);for(let k=0;k<120;k++){x.fillStyle=`rgba(255,${180+Math.random()*70|0},60,${Math.random()*.5})`;x.beginPath();x.arc(Math.random()*S,Math.random()*S,rand(3,22),0,7);x.fill()}});
      const lava=new THREE.Mesh(new THREE.CircleGeometry(120,48),new THREE.MeshBasicMaterial({map:lavaTex}));lava.rotation.x=-Math.PI/2;lava.position.y=-16;g.add(lava);
      ctx.tick.push((dt,now)=>{lava.rotation.z=now/20000;if(Math.random()<.3)ctx.fx.burst(rand(-14,14),-15,rand(-14,14),0xff8a3a,1,2,.18,1.6,4)});
    }else addClouds(g,14,{rMin:30,rMax:80,yMin:-14,yMax:-4,color:M.snow?0xffffff:0xd6dcff,opacity:.85});
    if(M.snow){
      const n=600,pos=new Float32Array(n*3);for(let k=0;k<n;k++){pos[k*3]=rand(-30,30);pos[k*3+1]=rand(0,25);pos[k*3+2]=rand(-30,30)}
      const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.BufferAttribute(pos,3));
      const snow=new THREE.Points(geo,new THREE.PointsMaterial({color:0xffffff,size:.18,transparent:true,opacity:.85}));g.add(snow);
      ctx.tick.push(dt=>{const p=geo.attributes.position;for(let k=0;k<n;k++){let y=p.getY(k)-dt*2.2;if(y<0)y=25;p.setY(k,y);p.setX(k,p.getX(k)+Math.sin(y)*dt*.3)}p.needsUpdate=true});
    }
    const chars=players.map((p,i)=>{
      const c=makeCharacter(COLORS[i],p.name,p.cos);g.add(c.g);
      if(st.mode===2)c.ring.material.color.setHex(i%2?0x6fb4ff:0xe8634a);
      const bubble=new THREE.Mesh(new THREE.SphereGeometry(1.15,24,16),new THREE.MeshStandardMaterial({color:0x7fe0d0,transparent:true,opacity:.25,emissive:0x3fa090,emissiveIntensity:.6,depthWrite:false}));bubble.position.y=1.1;bubble.visible=false;c.g.add(bubble);c.bubble=bubble;
      const aura=new THREE.Mesh(new THREE.TorusGeometry(.95,.05,8,32),new THREE.MeshBasicMaterial({color:0x6fb4ff}));aura.rotation.x=Math.PI/2;aura.position.y=.25;aura.visible=false;c.g.add(aura);c.aura=aura;
      return c;
    });
    const puG={mega:new THREE.BoxGeometry(.6,.6,.6),speed:new THREE.ConeGeometry(.32,.8,6),shock:new THREE.TorusGeometry(.36,.12,10,24),shield:new THREE.IcosahedronGeometry(.4,0)};
    const hillM=new THREE.MeshBasicMaterial({color:0xe9a23b,transparent:true,opacity:.22,depthWrite:false,side:THREE.DoubleSide});
    const hillG=new THREE.Group();const hcyl=new THREE.Mesh(new THREE.CylinderGeometry(3,3,2.4,48,1,true),hillM);hcyl.position.y=1.2;const hring=new THREE.Mesh(new THREE.RingGeometry(2.85,3,64),new THREE.MeshBasicMaterial({color:0xe9a23b,side:THREE.DoubleSide}));hring.rotation.x=-Math.PI/2;hring.position.y=.05;hillG.add(hcyl,hring);hillG.visible=st.mode===1;g.add(hillG);
    const windG=new THREE.Group();const wm=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.5});
    for(let k=0;k<60;k++){const m=new THREE.Mesh(new THREE.BoxGeometry(.04,.04,1.4),wm);m.position.set(rand(-16,16),rand(.3,3),rand(-16,16));windG.add(m)}windG.visible=false;g.add(windG);
    const warnArrow=new THREE.Group();const cone=new THREE.Mesh(new THREE.ConeGeometry(1.2,3,3),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.6}));cone.rotation.x=Math.PI/2;warnArrow.add(cone);warnArrow.position.y=.3;warnArrow.visible=false;g.add(warnArrow);
    return{plat,chars,M,pu:new Map(),puG,hillG,hillM,windG,warnArrow,fb:new Map(),lastEv:st.evn||0};
  },
  render(ctx,s,dt,v){
    const sc=s.R/R0;v.plat.scale.set(sc,1,sc);const now=performance.now()/1000;
    for(const E of s.ev)if(E.n>v.lastEv){
      v.lastEv=E.n;
      if(E.type==="hit")ctx.fx.burst(E.x,1.2,E.z,0xfff2a8,14,5,.12,.45,1.2);
      else if(E.type==="fall")ctx.fx.burst(E.x,0,E.z,v.M.lava?0xff8a3a:0xd6e2ff,18,4,.18,.7,1.5);
      else if(E.type==="shock"){ctx.fx.burst(E.x,.6,E.z,0x6fb4ff,40,9,.14,.5,.4)}
      else if(E.type==="fire"){ctx.fx.burst(E.x,.4,E.z,0xff6a1a,34,7,.22,.7,1.4);ctx.fx.burst(E.x,.4,E.z,0xffd24a,16,4,.16,.5,2)}
      else if(E.type==="pu")ctx.fx.burst(E.x,1,E.z,PU[E.k].col,16,3,.12,.5,1.5);
      else if(E.type==="block")ctx.fx.burst(E.x,1.1,E.z,0x7fe0d0,12,4,.1,.3,1);
      else if(E.type==="spawn")ctx.fx.burst(E.x,.4,E.z,COLORS[E.slot],14,3,.12,.5,1.5);
    }
    s.e.forEach((e,i)=>{
      const c=v.chars[i];
      if(e.dash>0&&!c.wd)ctx.fx.burst(e.x,.8,e.z,COLORS[i],10,4,.14,.35,.6);
      c.wd=e.dash>0;
      if(c.wa===false&&e.alive){c.g.position.set(e.x,0,e.z)}
      c.wa=e.alive;
      driveCharacter(ctx,c,e,dt,{y:e.y,speed:e.alive?Math.hypot(e.vx,e.vz):0,air:!e.alive,dustColor:v.M.snow?0xffffff:0xc9d3f0});
      if(e.stun>0)c.inner.rotation.z=Math.sin(now*22)*.35;
      const mega=e.p==="mega"&&e.pt>0,big=mega?1.5:1;
      const cur=c.g.scale.x;c.g.scale.setScalar(cur+(big-cur)*Math.min(1,dt*8));
      c.inner.scale.set(1,e.dash>0?.82:1,e.dash>0?1.3:1);
      c.bubble.visible=e.p==="shield"&&e.pt>0;if(c.bubble.visible)c.bubble.material.opacity=.18+Math.sin(now*8)*.06;
      c.aura.visible=e.p==="shock"&&e.pt>0;c.aura.rotation.z=now*3;
      if(e.p==="speed"&&e.pt>0&&Math.random()<.4)ctx.fx.burst(e.x,.5,e.z,0xe9c46a,1,.5,.12,.3,.2);
      c.shadow.visible=c.ring.visible=e.alive;c.g.visible=e.y>-45&&!(e.inv>0&&Math.floor(now*10)%2);
    });
    const seen=new Set();
    for(const p of s.pu){seen.add(p.id);let m=v.pu.get(p.id);if(!m){m=new THREE.Group();const core=new THREE.Mesh(v.puG[p.k],new THREE.MeshStandardMaterial({color:PU[p.k].col,emissive:PU[p.k].col,emissiveIntensity:.8,metalness:.3,roughness:.3}));core.castShadow=true;const halo=new THREE.Mesh(new THREE.RingGeometry(.7,.82,32),new THREE.MeshBasicMaterial({color:PU[p.k].col,transparent:true,opacity:.7,side:THREE.DoubleSide}));halo.rotation.x=-Math.PI/2;halo.position.y=-.95;m.add(core,halo);ctx.match.add(m);v.pu.set(p.id,m)}m.position.set(p.x,1.1+Math.sin(now*3+p.id)*.15,p.z);m.children[0].rotation.set(now,now*1.3,0)}
    for(const [id,m] of v.pu)if(!seen.has(id)){ctx.match.remove(m);v.pu.delete(id)}
    if(s.mode===1&&s.hill){v.hillG.visible=true;v.hillG.position.x+=(s.hill.x-v.hillG.position.x)*Math.min(1,dt*4);v.hillG.position.z+=(s.hill.z-v.hillG.position.z)*Math.min(1,dt*4);v.hillM.color.setHex(s.holder>=0?COLORS[s.holder]:s.holder===-2?0xffffff:0xe9a23b);v.hillM.opacity=.18+Math.sin(now*4)*.05}
    const fs=new Set();
    for(const f of (s.fb||[])){fs.add(f.id);let m=v.fb.get(f.id);if(!m){m=new THREE.Group();const ring=new THREE.Mesh(new THREE.RingGeometry(2.1,2.3,48),new THREE.MeshBasicMaterial({color:0xff3a1a,transparent:true,opacity:.85,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.06;const fill=new THREE.Mesh(new THREE.CircleGeometry(2.3,48),new THREE.MeshBasicMaterial({color:0xff3a1a,transparent:true,opacity:.15,side:THREE.DoubleSide}));fill.rotation.x=-Math.PI/2;fill.position.y=.05;const ball=new THREE.Mesh(new THREE.SphereGeometry(.7,16,12),new THREE.MeshBasicMaterial({color:0xffa040}));m.add(ring,fill,ball);ctx.match.add(m);v.fb.set(f.id,m)}m.position.set(f.x,0,f.z);m.children[2].position.y=f.t*14;m.children[1].scale.setScalar(1-f.t/1.6+.05);if(Math.random()<.5)ctx.fx.burst(f.x,f.t*14+.5,f.z,0xff8a3a,1,1,.2,.4,1)}
    for(const [id,m] of v.fb)if(!fs.has(id)){ctx.match.remove(m);v.fb.delete(id)}
    v.windG.visible=!!(s.wind&&s.wind.warn<=0);v.warnArrow.visible=!!(s.wind&&s.wind.warn>0);
    if(s.wind){const a=Math.atan2(s.wind.dx,s.wind.dz);v.warnArrow.rotation.y=a;v.windG.rotation.y=a;for(const m of v.windG.children){m.position.z+=dt*22;if(m.position.z>16)m.position.z=-16}}
  }
});
