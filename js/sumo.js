// Sumo Smash: shove-'em-off party brawler with three modes, power-ups and map hazards.
import {startGame,THREE,COLORS,ZERO,makeCharacter,driveCharacter,addRocks,addClouds,addParticles,makeTree,canvasTex,steer,collideChars,norm,rand} from "./engine3d.js?v=35";
const R0=19,RMIN=8,SPEED=8,CR=.62,HR=3.6,SHRINK=.26;
const MAPS=[
  {name:"Sky Island",kind:"sky",hazard:"wind",grip:13,hole:0,sky:[0x2a1a6a,0xff9ab8,0x3a2a70],stars:.6,moon:0xfff1cf,sun:0xffe0c8,sunI:2.3,hemi:[0xffd8e8,0x3a2a60],hemiI:.7,fog:[70,260],fogColor:0xd890b8,plat:0xd8b48a,ring:0x8a6a4a,edge:0xff7a59,rock:0x4a3a7a,top:0x7fd08a,tree:"blossom",bloom:[.45,.4,1.4]},
  {name:"Ice Rink",kind:"ice",hazard:"snow",grip:3.2,hole:0,sky:[0x0a1a40,0x2a5a8a,0x0a1430],stars:1,moon:0xeaf4ff,sun:0xcfe0ff,sunI:1.9,hemi:[0xcfe4ff,0x2a3a60],hemiI:.7,fog:[80,300],fogColor:0x1a3a6a,plat:0xe6f4ff,ring:0x8ac4f0,edge:0x6fd8ff,rock:0x4a5a80,top:0xf4f8ff,tree:"pine",snow:true,bloom:[.45,.4,1.7]},
  {name:"Lava Ring",kind:"lava",hazard:"fire",grip:13,hole:5.2,sky:[0x1a0508,0x8a2a10,0x300505],stars:.25,sun:0xffb07a,sunI:2.0,hemi:[0xffc9a0,0x501008],plat:0x2a2228,ring:0x3a2c34,edge:0xff5a1f,rock:0x22161c,top:0x3a2626,lava:true,fog:[70,260],fogColor:0x5a1a0a,bloom:[.7,.4,1.15]},
  {name:"Disco Spin",kind:"disco",hazard:"spin",grip:13,hole:0,sky:[0x0a0418,0x3a0a5a,0x12041e],stars:.9,sun:0xe0d0ff,sunI:1.6,hemi:[0xb08aff,0x1a0a30],hemiI:.6,fog:[80,300],fogColor:0x1a0830,plat:0x1a1428,ring:0x2a2040,edge:0xff4fc8,rock:0x2a1a4a,top:0x4fe3ff,disco:true,bloom:[.6,.35,1.0]},
  {name:"Jungle Temple",kind:"jungle",hazard:"boulder",grip:13,hole:0,sky:[0x2a6a8a,0xbfe8a0,0x2a4a3a],stars:0,sun:0xfff0c0,sunI:2.6,hemi:[0xe8ffd0,0x1a3a20],hemiI:.75,fog:[60,240],fogColor:0x9ac890,plat:0x9a8a6a,ring:0x6a5a44,edge:0x7fe05a,rock:0x4a5a3a,top:0x4f9a3c,tree:"round",bloom:[.4,.4,1.5]},
  {name:"Candy Clouds",kind:"candy",hazard:"wind",grip:7,hole:0,sky:[0x7ab8ff,0xffc8ea,0xb89aff],stars:.1,moon:0xffffff,sun:0xfff0f8,sunI:2.4,hemi:[0xffe8f6,0x8a7ac8],hemiI:.8,fog:[70,280],fogColor:0xf0c8ec,plat:0xffd6ea,ring:0xff8ac8,edge:0xff5aa8,rock:0xffa8d8,top:0xfff0f8,tree:"blossom",bloom:[.45,.4,1.3]}
];
const MODES=[
  {name:"Classic",desc:"Last one standing wins the round. Win 2 rounds to take the match.",players:4},
  {name:"King of the Hill",desc:"Stand in the glowing zone to score. Falling off just sends you back in after a moment. First to 30 points wins.",players:4},
  {name:"Teams",desc:"2 on 2. Knock both rivals off to win the round. Win 2 rounds to take the match.",players:4},
  {name:"Hot Potato",desc:"Someone holds a bomb. Bump into a player to pass it on before it blows! Whoever holds it when it goes off is out. Last one standing wins the round; win 2 rounds.",players:4}
];
const PU={mega:{n:"Mega",t:8,col:0xe8634a},speed:{n:"Speed",t:6,col:0xe9c46a},shock:{n:"Shockwave",t:12,col:0x6fb4ff},shield:{n:"Shield",t:6,col:0x7fe0d0}};
const PUK=Object.keys(PU);
const spawn=i=>{const a=Math.PI/4+i*Math.PI/2;return{x:Math.sin(a)*11,z:Math.cos(a)*11,ry:a+Math.PI}};
const team=(s,i)=>s.mode===2?i%2:i;
const holeR=(s)=>(MAPS[s.map]||MAPS[0]).hole*s.R/R0;
function ev(s,type,x,z,extra){s.evn=(s.evn||0)+1;s.ev.push({n:s.evn,type,x,z,...extra});if(s.ev.length>12)s.ev.shift()}
const BR=1.05,SUPER=100;
function resetRound(s){
  s.R=R0;s.rt=0;s.out=[];s.pu=[];s.fb=[];s.puT=5;s.hzT=10;s.wind=null;s.bo=null;s.bomb=s.mode===3?{holder:-1,t:0,pass:0,wait:3.5}:null;
  s.e.forEach((e,i)=>Object.assign(e,spawn(i),{y:0,vx:0,vz:0,vy:0,stun:0,dash:0,cd:0,hit:false,alive:true,resp:0,inv:0,p:null,pt:0,hold:-1,held:-1,ht:0,gcd:0,pa2:false,bcd:0}));
}
// moving bumpers: three pinball bumpers that orbit the middle of the platform
function bumpers(s){const r=Math.max(holeR(s)+2.4,s.R*.5),out=[];for(let k=0;k<3;k++){const a=k*Math.PI*2/3+s.t*.22;out.push({x:Math.sin(a)*r,z:Math.cos(a)*r})}return out}
function release(s,i){const e=s.e[i];if(e.hold>=0){const v=s.e[e.hold];v.held=-1;e.hold=-1}if(e.held>=0){s.e[e.held].hold=-1;e.held=-1}}
function addSuper(e,n){e.sp=Math.min(SUPER,(e.sp||0)+n)}
function safeSpot(s){for(let k=0;k<20;k++){const a=Math.random()*Math.PI*2,r=rand(holeR(s)+2,s.R-2.5),x=Math.sin(a)*r,z=Math.cos(a)*r;if(s.e.every(e=>!e.alive||Math.hypot(e.x-x,e.z-z)>2.5))return[x,z]}return[0,s.R*.6]}
function knock(s,a,b,nx,nz,base){
  if(b.p==="shield"&&b.pt>0){ev(s,"block",b.x,b.z);return}
  const f=base*(a.p==="mega"&&a.pt>0?1.5:1)/(b.p==="mega"&&b.pt>0?2:1);
  b.vx+=nx*f;b.vz+=nz*f;b.stun=.55;b.last=s.e.indexOf(a);b.lastT=s.t;
}
function hill(s){const pts=[[0,0],[10,0],[0,10],[-10,0],[0,-10]];const k=Math.floor(Math.max(0,s.t-3)/20)%pts.length;let[x,z]=pts[k];if(holeR(s)&&k===0)[x,z]=[0,10.5];return{x,z,r:HR}}

startGame({
  id:"sumo",title:"Sumo Smash",maxPlayers:4,online:true,hasBots:true,actLabel:"Dash",maps:MAPS,modes:MODES,camOffset:{y:17,z:14},idleCam:{r:36,y:20},
  howTo:"Shove everyone off the floating platform. Grab power-ups, watch out for each map's hazards, and pick a mode below.",
  controls:"Move with W A S D or the arrow keys. Space dashes into people. Shift or E grabs someone next to you; press it again to throw them.",
  act2Label:"Grab",
  keyGuide:[[["W","A","S","D"],"Move."],[["Space"],"Dash forward. Hitting someone mid-dash sends them flying. When your super meter is full, Space does a Super Slam instead."],[["Shift","/","E"],"Grab the player in front of you. Press again to throw them (or wait and you throw automatically)."]],
  rules:["Power-ups float above the platform. Mega makes you huge and heavy, Speed makes you fast, Shockwave turns your next dash into a blast that hits everyone near you, and Shield makes you impossible to push for a few seconds.",
    "Jungle Temple sends a giant boulder rolling across the floor; watch for the warning line and get out of its way. Candy Clouds is a little slippery and has wind gusts too. Sky Island has wind gusts that push everyone the same way. Lava Ring has fireballs; get out of the red circles. Ice Rink is slippery. Disco Spin's floor turns and carries you around, and it switches direction every 20 seconds.",
    "Classic and Teams: the platform starts shrinking after 15 seconds. Win 2 rounds to win the match.",
    "King of the Hill: only you in the zone scores. If someone else is in it with you, nobody scores. The zone moves every 20 seconds.",
    "Hot Potato: whoever holds the bomb has to bump into someone to pass it on. When the fuse runs out, the holder is out. The platform doesn't shrink in this mode.",
    "Three bumpers orbit the middle of every map. Touch one and it bounces you away hard.",
    "Super meter: landing dash hits and throws fills it. When it's full, your next Space is a Super Slam that blasts everyone around you."],
  init(players,map,mode){
    const s={t:0,mode,names:players.map(p=>p.name),R:R0,over:false,out:[],ev:[],evn:0,round:1,inter:0,wins:mode===2?[0,0]:players.map(()=>0),score:players.map(()=>0),last:-1,
      e:players.map((p,i)=>({...spawn(i),sp:0,kos:0,throws:0,supers:0}))};
    resetRound(s);s.map=map;return s;
  },
  step(s,dt,ins){
    const M=MAPS[s.map]||MAPS[0],koth=s.mode===1;
    s.t+=dt;
    if(s.inter>0){s.inter-=dt;if(s.inter<=0){s.round++;resetRound(s);s.t=Math.min(s.t,1e9);s.rs=s.t}return}
    const rt=s.t-(s.rs||0);s.rt=rt;
    const live=rt>=3;
    if(!koth&&s.mode!==3&&rt>15)s.R=Math.max(RMIN,R0-(rt-15)*SHRINK);
    const hole=holeR(s);
    // power-ups
    if(live){s.puT-=dt;if(s.puT<=0&&s.pu.length<3){const[x,z]=safeSpot(s);s.nid=(s.nid||0)+1;s.pu.push({id:s.nid,x,z,k:PUK[Math.floor(Math.random()*PUK.length)]});s.puT=rand(6,9)}}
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
    if(live&&M.hazard==="boulder"){
      s.hzT-=dt;
      if(!s.bo&&s.hzT<=0){const a=Math.random()*Math.PI*2,off=rand(-.5,.5)*s.R,sx=Math.sin(a),sz=Math.cos(a);s.nid=(s.nid||0)+1;
        s.bo={id:s.nid,x:sx*(s.R+5)+sz*off,z:sz*(s.R+5)-sx*off,dx:-sx,dz:-sz,warn:1.6,trav:0}}
      if(s.bo){const b=s.bo;if(b.warn>0)b.warn-=dt;else{const sp=12;b.x+=b.dx*sp*dt;b.z+=b.dz*sp*dt;b.trav+=sp*dt;
        s.e.forEach(e=>{if(!e.alive)return;const dx=e.x-b.x,dz=e.z-b.z,d=Math.hypot(dx,dz);if(d<1.7+CR&&!(e.hitB===b.id)){e.hitB=b.id;if(e.p==="shield"&&e.pt>0)return;const n=d||1;const side=(dx*b.dz-dz*b.dx)>0?1:-1;
          e.vx+=b.dx*14+(-b.dz)*side*-8+dx/n*4;e.vz+=b.dz*14+(b.dx)*side*-8+dz/n*4;e.stun=.6;e.last=-1;ev(s,"fire",e.x,e.z)}});
        if(b.trav>s.R*2+12){s.bo=null;s.hzT=rand(6,9)}}}
    }
    if(live&&M.hazard==="spin"){s.spin=(Math.floor(rt/20)%2?-1:1)*.36;for(const e of s.e)if(e.alive){const x=e.x,z=e.z;e.x+=-z*s.spin*dt;e.z+=x*s.spin*dt}}else s.spin=0;
    // players
    s.e.forEach((e,i)=>{
      if(e.pt>0){e.pt-=dt;if(e.pt<=0)e.p=null}
      if(e.inv>0)e.inv-=dt;
      if(!e.alive){
        e.vy-=30*(s.wev==="lowgrav"?.35:1)*dt;e.y+=e.vy*dt;e.x+=e.vx*dt;e.z+=e.vz*dt;
        if(koth){e.resp-=dt;if(e.resp<=0){const[x,z]=safeSpot(s);Object.assign(e,{x,z,y:0,vx:0,vz:0,vy:0,alive:true,inv:1.5,stun:0,dash:0,p:null,pt:0});ev(s,"spawn",x,z,{slot:i})}}
        return;
      }
      const inp=live&&e.held<0?ins[i]:ZERO;
      const fast=e.p==="speed"&&e.pt>0;
      if(e.gcd>0)e.gcd-=dt;if(e.bcd>0)e.bcd-=dt;
      // grab and throw
      const press2=inp.act2&&!e.pa2;e.pa2=!!inp.act2;
      if(e.hold>=0){
        const v=s.e[e.hold];e.ht-=dt;
        if(!v.alive){release(s,i)}
        else{const fx=Math.sin(e.ry),fz=Math.cos(e.ry);v.x=e.x+fx*1.3;v.z=e.z+fz*1.3;v.vx=e.vx;v.vz=e.vz;v.stun=.3;
          if(press2||e.ht<=0){const f=24*(e.p==="mega"&&e.pt>0?1.3:1)*(v.p==="mega"&&v.pt>0?.6:1);release(s,i);v.vx=fx*f;v.vz=fz*f;v.stun=.75;v.last=i;v.lastT=s.t;e.throws++;addSuper(e,15);e.gcd=2.5;ev(s,"throw",v.x,v.z,{slot:i})}}
      }else if(press2&&e.gcd<=0&&e.stun<=0&&e.held<0){
        let best=-1,bd=1.9;s.e.forEach((o,j)=>{if(j===i||!o.alive||o.held>=0||o.hold>=0||team(s,j)===team(s,i))return;const d=Math.hypot(o.x-e.x,o.z-e.z);const dot=(Math.sin(e.ry)*(o.x-e.x)+Math.cos(e.ry)*(o.z-e.z))/(d||1);if(d<bd&&dot>.2){bd=d;best=j}});
        if(best>=0){const v=s.e[best];if(v.p==="shield"&&v.pt>0){ev(s,"block",v.x,v.z);e.gcd=1}else{e.hold=best;v.held=i;e.ht=.9;v.dash=0;ev(s,"grab",v.x,v.z,{slot:i})}}
        else e.gcd=.4;
      }
      if(inp.act&&e.cd<=0&&e.stun<=0&&e.hold<0&&e.sp>=SUPER){
        e.sp=0;e.supers++;e.cd=1.1;ev(s,"super",e.x,e.z,{slot:i});
        s.e.forEach((o,j)=>{if(j===i||!o.alive||team(s,j)===team(s,i))return;const d=Math.hypot(o.x-e.x,o.z-e.z);if(d<7){if(o.held>=0)release(s,o.held);const n=d||1;knock(s,e,o,(o.x-e.x)/n,(o.z-e.z)/n,28*(1-d/9))}});
      }
      if(inp.act&&e.cd<=0&&e.stun<=0&&e.hold<0){
        e.dash=.22;e.cd=fast?.55:1.1;e.hit=false;e.vx=Math.sin(e.ry)*19;e.vz=Math.cos(e.ry)*19;
        if(e.p==="shock"&&e.pt>0){e.p=null;e.pt=0;ev(s,"shock",e.x,e.z,{slot:i});s.e.forEach((o,j)=>{if(j===i||!o.alive||team(s,j)===team(s,i))return;const d=Math.hypot(o.x-e.x,o.z-e.z);if(d<4.5){const n=d||1;knock(s,e,o,(o.x-e.x)/n,(o.z-e.z)/n,20*(1-d/6))}})}
      }
      if(e.held>=0)return;
      steer(e,inp,dt,{speed:SPEED*(fast?1.45:1)*(e.hold>=0?.7:1),control:M.grip});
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
        if(a.dash>0&&!a.hit&&!mates){knock(s,a,b,nx,nz,16);a.hit=true;a.dash=0;a.vx*=.25;a.vz*=.25;addSuper(a,25);addSuper(b,8);ev(s,"hit",(a.x+b.x)/2,(a.z+b.z)/2)}
        if(b.dash>0&&!b.hit&&!mates){knock(s,b,a,-nx,-nz,16);b.hit=true;b.dash=0;b.vx*=.25;b.vz*=.25;addSuper(b,25);addSuper(a,8);ev(s,"hit",(a.x+b.x)/2,(a.z+b.z)/2)}
        if(s.bomb&&s.bomb.holder>=0&&s.bomb.pass<=0&&(s.bomb.holder===ia||s.bomb.holder===ib)){s.bomb.holder=s.bomb.holder===ia?ib:ia;s.bomb.pass=.7;ev(s,"pass",(a.x+b.x)/2,(a.z+b.z)/2)}
      }
    }
    s.e.forEach((e,i)=>{const r=Math.hypot(e.x,e.z);if(e.alive&&e.held<0&&(r>s.R+.35||(hole&&r<hole-.35))){
      e.alive=false;release(s,i);if(e.last>=0&&e.last!==i&&s.t-(e.lastT||0)<4)s.e[e.last].kos++;if(s.bomb&&s.bomb.holder===i){s.bomb.holder=-1;s.bomb.wait=1.5}e.vy=hole&&r<hole?0:3;e.resp=2.5;ev(s,"fall",e.x,e.z,{slot:i});
      if(!koth)s.out.push(i);
      else if(e.last>=0&&e.last!==i&&s.t-(e.lastT||0)<4)s.score[e.last]+=3;
    }});
    // bumpers
    s.bump=bumpers(s);
    s.e.forEach(e=>{if(!e.alive||e.held>=0)return;for(const b of s.bump){const dx=e.x-b.x,dz=e.z-b.z,d=Math.hypot(dx,dz);if(d<BR+CR&&d>1e-4){const nx=dx/d,nz=dz/d;e.x=b.x+nx*(BR+CR);e.z=b.z+nz*(BR+CR);if(e.bcd<=0){const f=(e.p==="mega"&&e.pt>0?9:15);e.vx=nx*f;e.vz=nz*f;e.stun=.35;e.bcd=.3;ev(s,"bump",b.x+nx*BR,b.z+nz*BR)}}}});
    // hot potato bomb
    if(s.bomb&&live){
      const B=s.bomb;if(B.pass>0)B.pass-=dt;
      if(B.holder<0){B.wait-=dt;if(B.wait<=0){const al=s.e.map((e,i)=>e.alive?i:-1).filter(i=>i>=0);if(al.length>1){B.holder=al[Math.floor(Math.random()*al.length)];B.t=rand(11,16);B.pass=1;ev(s,"newbomb",s.e[B.holder].x,s.e[B.holder].z,{slot:B.holder})}}}
      else{B.t-=dt;if(B.t<=0){const h=B.holder,e=s.e[h];ev(s,"boom",e.x,e.z,{slot:h});release(s,h);e.alive=false;e.vy=9;e.vx*=.3;e.vz*=.3;s.out.push(h);
        s.e.forEach((o,j)=>{if(j===h||!o.alive)return;const d=Math.hypot(o.x-e.x,o.z-e.z);if(d<4.5){const n=d||1;o.vx+=(o.x-e.x)/n*14*(1-d/6);o.vz+=(o.z-e.z)/n*14*(1-d/6);o.stun=.4}});
        B.holder=-1;B.wait=2}}
    }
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
    // hot potato: carry the bomb to someone, or run from it
    if(s.bomb&&s.bomb.holder>=0){const h=s.e[s.bomb.holder];
      if(s.bomb.holder===i){let n=null,nd=1e9;s.e.forEach((o,j)=>{if(j===i||!o.alive)return;const d=Math.hypot(o.x-e.x,o.z-e.z);if(d<nd){nd=d;n=o}});if(n){best=n;bd=nd;x=(n.x-e.x)/nd;z=(n.z-e.z)/nd}}
      else{const d=Math.hypot(e.x-h.x,e.z-h.z)||1;if(d<9){x=(e.x-h.x)/d*1.4+x*.2;z=(e.z-h.z)/d*1.4+z*.2}}}
    if(Math.random()>sk.iq){x+=rand(-.8,.8);z+=rand(-.8,.8)}
    for(const b of s.bump||[]){const d=Math.hypot(e.x-b.x,e.z-b.z);if(d<3.2&&Math.random()<.4+sk.iq*.6){x+=(e.x-b.x)/(d||1)*1.5;z+=(e.z-b.z)/(d||1)*1.5}}
    const r=Math.hypot(e.x,e.z)||1e-3,safe=s.R-(1.8+sk.iq*1.6);
    if(r>safe){const w=(r-safe)*(1+sk.iq*2);x-=e.x/r*w;z-=e.z/r*w}
    if(hole&&r<hole+2.2){const w=(hole+2.2-r)*(1+sk.iq*2);x+=e.x/r*w;z+=e.z/r*w}
    if(s.wind&&s.wind.warn<=0&&Math.random()<sk.iq){x-=s.wind.dx*1.2;z-=s.wind.dz*1.2}
    if(s.bo&&Math.random()<sk.iq){const b=s.bo,px=e.x-b.x,pz=e.z-b.z,along=px*b.dx+pz*b.dz,side=px*(-b.dz)+pz*b.dx;if(along>-2&&Math.abs(side)<3){const sg=side>=0?1:-1;x+=-b.dz*sg*2.2;z+=b.dx*sg*2.2}}
    for(const f of s.fb){const d=Math.hypot(e.x-f.x,e.z-f.z);if(d<3&&Math.random()<sk.iq){x+=(e.x-f.x)/(d||1)*2;z+=(e.z-f.z)/(d||1)*2}}
    if(M.grip<6&&Math.hypot(e.vx,e.vz)>6&&r>s.R-4){x-=e.vx*.15;z-=e.vz*.15}
    [x,z]=norm(x,z);
    let act=false;
    if(best&&bd<4.4&&e.cd<=0&&!(s.bomb&&s.bomb.holder!==i&&best===s.e[s.bomb.holder])){const dot=(Math.sin(e.ry)*(best.x-e.x)+Math.cos(e.ry)*(best.z-e.z))/bd;if(dot>.8&&Math.random()<sk.aggro)act=true}
    if(e.sp>=SUPER&&s.e.some((o,j)=>j!==i&&o.alive&&team(s,j)!==team(s,i)&&Math.hypot(o.x-e.x,o.z-e.z)<5))act=true;
    let act2=false;
    if(e.hold>=0){const out=Math.sin(e.ry)*e.x+Math.cos(e.ry)*e.z;act2=(out>0&&Math.random()<sk.iq)||Math.random()<.25;if(act2&&!e.botLet){e.botLet=1;act2=false}else e.botLet=0}
    else if(best&&bd<1.8&&e.gcd<=0&&!s.bomb&&Math.random()<sk.aggro*.35)act2=true;
    return{x,z,act,act2};
  },
  focus(s,me){const e=s.e[me];return e.alive?{x:e.x*.85,z:e.z*.85}:{x:0,z:0}},
  hud(s,me){
    const e=s.e[me],koth=s.mode===1,rt=s.rt||0;
    let rows,timer;
    if(koth){rows=s.e.map((o,i)=>({slot:i,text:s.score[i]+" pts",dim:!o.alive})).sort((a,b)=>parseInt(b.text)-parseInt(a.text));timer=Math.max(0,Math.ceil(153-rt))+" s left"}
    else if(s.mode===2){rows=s.e.map((o,i)=>({slot:i,text:(o.alive?"In":"Out")+"   Team "+(i%2+1),dim:!o.alive}));timer="Round "+s.round+"   Team 1: "+s.wins[0]+"   Team 2: "+s.wins[1]}
    else{rows=s.e.map((o,i)=>({slot:i,text:(o.alive?"In":"Out")+"   "+s.wins[i]+(s.wins[i]===1?" win":" wins"),dim:!o.alive}));timer="Round "+s.round+(s.mode===3?(s.bomb&&s.bomb.holder>=0?"   Bomb "+Math.ceil(s.bomb.t)+"s":"   New bomb soon"):rt<15?"   Shrinks in "+Math.ceil(15-rt):"   Shrinking!")}
    let banner="";
    if(s.inter>0){const w=s.last;banner=w==null||w<0?"Nobody wins the round":s.mode===2?(w===me%2?"Your team wins":"Team "+(w+1)+" wins")+" the round!":(w===me?"You win the round!":s.names[w]+" wins the round!")}
    else if(rt<3)banner=(s.round>1?"Round "+s.round+"   ":"")+Math.ceil(3-rt);
    else if(rt<3.7)banner="Go!";
    else if(s.bomb&&s.bomb.holder===me&&s.bomb.t<4)banner="Pass it! "+Math.ceil(s.bomb.t);
    else if(!e.alive)banner=koth?"Back in "+Math.max(1,Math.ceil(e.resp)):"You're out! Watching the rest";
    else if(s.wind&&s.wind.warn>0)banner="Wind incoming!";
    else if(s.bo&&s.bo.warn>0)banner="Boulder!";
    else if(s.spin&&rt%20>18)banner="Spin reverses!";
    const status=[];
    if(e.p&&e.pt>0)status.push(PU[e.p].n+(e.p==="shock"?" ready":" "+Math.ceil(e.pt)+"s"));
    status.push(e.sp>=SUPER?"SUPER READY! Press Space":"Super "+Math.floor(e.sp||0)+"%");
    if(e.hold>=0)status.push("Press Shift / E to throw!");else if(e.held>=0)status.push("You got grabbed!");
    if(s.bomb&&s.bomb.holder===me)status.push("You have the bomb! Bump someone!");
    if(koth&&s.holder===me)status.push("Scoring!");else if(koth&&s.holder===-2&&s.hill&&Math.hypot(e.x-s.hill.x,e.z-s.hill.z)<s.hill.r)status.push("Contested");
    return{rows,timer,banner,status:status.length?status:null};
  },
  highlight(s,me){const e=s.e[me];return(s.wins?s.wins[me]:0)*3+(s.mode===1&&s.score?s.score[me]:0)+(e.alive?s.e.filter(o=>!o.alive).length:0)},
  results(s){
    const ix=s.e.map((e,i)=>i);
    if(s.mode===1)return ix.sort((a,b)=>s.score[b]-s.score[a]);
    if(s.mode===2){const w=s.wins[0]>=s.wins[1]?0:1;return ix.sort((a,b)=>(a%2===w?0:1)-(b%2===w?0:1))}
    return ix.sort((a,b)=>s.wins[b]-s.wins[a]||(s.e[b].alive?1:0)-(s.e[a].alive?1:0));
  },
  resultText(s,i){return s.mode===1?s.score[i]+" pts":s.mode===2?"Team "+(i%2+1):s.wins[i]+(s.wins[i]===1?" round":" rounds")},
  summary(s,me){if(s.mode!==2)return null;const t=me%2,won=s.wins[t]>s.wins[1-t];return{title:won?"Your team wins!":"Your team lost",lines:["Rounds: "+s.wins[t]+" to "+s.wins[1-t]],list:true}},
  introBeeps:true,
  minimap(s,me){
    const dots=[];
    for(const b of s.bump||[])dots.push({x:b.x,z:b.z,r:BR,c:"#4fe3ff"});
    if(s.hill)dots.push({x:s.hill.x,z:s.hill.z,r:s.hill.r,ring:"#ffd84a",lw:2});
    for(const p of s.pu||[])if(!p.got)dots.push({x:p.x,z:p.z,r:.6,px:3,sq:true,c:"#"+PU[p.k].col.toString(16).padStart(6,"0")});
    for(const f of s.fb||[])dots.push({x:f.x,z:f.z,r:2.3,c:"rgba(255,90,31,.45)"});
    if(s.bo)dots.push({x:s.bo.x,z:s.bo.z,r:1.7,c:s.bo.warn>0?"rgba(255,216,74,.6)":"#8a6a4a"});
    s.e.forEach((e,i)=>{if(!e.alive)return;const col=s.mode===2?(i%2?"#6fb4ff":"#e8634a"):"#"+COLORS[i].toString(16).padStart(6,"0");dots.push({x:e.x,z:e.z,r:.6,px:i===me?5:4,c:col,me:i===me,dir:i===me?e.ry:null});
      if(s.bomb&&s.bomb.holder===i)dots.push({x:e.x,z:e.z,r:1,px:8,ring:"#ff3a1a",lw:2})});
    return{size:R0+1,round:true,area:{r:s.R,hole:holeR(s)||0,fill:"rgba(235,231,222,.1)"},dots};
  },
  stats(s,me,rank){const e=s.e[me];const win=s.mode===2?(s.wins[me%2]>s.wins[1-me%2]?1:0):rank===0?1:0;return{win,kos:e.kos||0,throws:e.throws||0,supers:e.supers||0,potatowin:s.mode===3&&win?1:0}},
  reward(s,me,rank){if(s.mode===2){const t=me%2;return s.wins[t]>s.wins[1-t]?25:5}return[30,12,6,0][rank]||0},
  xp(s,me,rank){if(s.mode===2){const t=me%2;return s.wins[t]>s.wins[1-t]?55:25}return 25+([35,18,10][rank]||5)},
  createView(ctx,players,me,st){
    const M=MAPS[st.map]||MAPS[0],g=ctx.match,plat=new THREE.Group(),K=M.kind,anim=[];
    ctx.tick.push((dt,now)=>{for(const f of anim)f(dt,now/1000)});
    const Sm=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.75,...o});
    const Glow=(c,i=1.6)=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:i,roughness:.4});
    const Add=(c,op=.85)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:op,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
    const put=(par,geo,mat,x=0,y=0,z=0,r)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);if(r)m.rotation.set(...r);m.castShadow=true;m.receiveShadow=true;par.add(m);return m};
    const ringPts=(n,r0,r1,fn)=>{for(let k=0;k<n;k++){const a=k/n*Math.PI*2+rand(-.2,.2),d=rand(r0,r1);fn(Math.sin(a)*d,Math.cos(a)*d,k,a)}};
    // platform top texture, drawn per map; px(r) converts metres from the centre into pixels
    let glowTex=null;
    const tex=canvasTex((x,S)=>{
      const C=S/2,px=r=>r/(R0*2)*S;
      if(K==="sky"){
        x.fillStyle="#d4ae84";x.fillRect(0,0,S,S);for(let k=0;k<14000;k++){x.fillStyle=`rgba(${150+Math.random()*60|0},${110+Math.random()*40|0},70,.25)`;x.fillRect(Math.random()*S,Math.random()*S,3,3)}
        const gr=x.createRadialGradient(C,C,px(2),C,C,px(R0));gr.addColorStop(0,"rgba(255,240,210,.25)");gr.addColorStop(1,"rgba(120,80,40,.35)");x.fillStyle=gr;x.fillRect(0,0,S,S);
        x.strokeStyle="rgba(255,255,255,.9)";x.lineWidth=px(.35);[-1,1].forEach(sg=>{x.beginPath();x.moveTo(C+sg*px(1.4),C-px(1.6));x.lineTo(C+sg*px(1.4),C+px(1.6));x.stroke()});
        x.strokeStyle="rgba(120,80,40,.45)";x.lineWidth=px(.15);[R0*.5,R0*.72].forEach(r=>{x.beginPath();x.arc(C,C,px(r),0,7);x.stroke()});
      }else if(K==="ice"){
        x.fillStyle="#e2f2ff";x.fillRect(0,0,S,S);x.strokeStyle="rgba(140,180,220,.35)";x.lineWidth=2;for(let k=0;k<220;k++){const a=Math.random()*S,b=Math.random()*S;x.beginPath();x.moveTo(a,b);x.quadraticCurveTo(a+rand(-80,80),b+rand(-80,80),a+rand(-160,160),b+rand(-160,160));x.stroke()}
        x.strokeStyle="rgba(220,40,50,.8)";x.lineWidth=px(.3);x.beginPath();x.moveTo(0,C);x.lineTo(S,C);x.stroke();x.strokeStyle="rgba(40,90,220,.75)";[-1,1].forEach(sg=>{x.beginPath();x.moveTo(0,C+sg*px(7));x.lineTo(S,C+sg*px(7));x.stroke()});
        x.strokeStyle="rgba(40,90,220,.8)";x.lineWidth=px(.25);x.beginPath();x.arc(C,C,px(3.2),0,7);x.stroke();x.fillStyle="rgba(40,90,220,.85)";x.beginPath();x.arc(C,C,px(.6),0,7);x.fill();
        [[1,1],[-1,1],[1,-1],[-1,-1]].forEach(([a,b])=>{x.strokeStyle="rgba(220,40,50,.7)";x.beginPath();x.arc(C+a*px(10),C+b*px(9),px(2.6),0,7);x.stroke()});
      }else if(K==="lava"){
        x.fillStyle="#241c22";x.fillRect(0,0,S,S);for(let k=0;k<14000;k++){x.fillStyle=`rgba(${60+Math.random()*40|0},${40+Math.random()*30|0},${50+Math.random()*30|0},.35)`;x.fillRect(Math.random()*S,Math.random()*S,3,3)}
        const cr=document.createElement("canvas");cr.width=cr.height=S;const q=cr.getContext("2d");q.fillStyle="#000";q.fillRect(0,0,S,S);
        q.lineCap="round";for(let k=0;k<46;k++){let a=Math.random()*Math.PI*2,r=px(rand(4,R0)),cx=C+Math.cos(a)*r,cy=C+Math.sin(a)*r;q.beginPath();q.moveTo(cx,cy);for(let j=0;j<7;j++){cx+=rand(-50,50);cy+=rand(-50,50);q.lineTo(cx,cy)}q.strokeStyle="#ff6a1a";q.lineWidth=rand(3,8);q.shadowColor="#ff8a2a";q.shadowBlur=14;q.stroke()}
        x.globalCompositeOperation="lighter";x.drawImage(cr,0,0);x.globalCompositeOperation="source-over";
        glowTex=new THREE.CanvasTexture(cr);glowTex.colorSpace=THREE.SRGBColorSpace;
      }else if(K==="jungle"){
        x.fillStyle="#8f8466";x.fillRect(0,0,S,S);
        const t=px(2.2);for(let i=-1;i<S/t+1;i++)for(let j=-1;j<S/t+1;j++){const off=(j%2)*t/2;const v=120+Math.random()*40|0;x.fillStyle=`rgb(${v+10},${v},${v-30})`;x.fillRect(i*t+off+4,j*t+4,t-8,t-8)}
        for(let k=0;k<9000;k++){x.fillStyle=k%2?"rgba(60,110,40,.35)":"rgba(40,30,20,.2)";x.fillRect(Math.random()*S,Math.random()*S,4,4)}
        for(let k=0;k<70;k++){x.fillStyle="rgba(70,130,50,.45)";x.beginPath();x.ellipse(Math.random()*S,Math.random()*S,rand(20,70),rand(12,40),Math.random()*3,0,7);x.fill()}
        x.strokeStyle="rgba(240,200,80,.85)";x.lineWidth=px(.3);x.beginPath();x.arc(C,C,px(4),0,7);x.stroke();
        x.save();x.translate(C,C);x.fillStyle="rgba(240,200,80,.8)";for(let k=0;k<8;k++){x.rotate(Math.PI/4);x.beginPath();x.moveTo(0,-px(2.2));x.lineTo(px(.5),-px(3.4));x.lineTo(-px(.5),-px(3.4));x.fill()}x.restore();
      }else if(K==="candy"){
        const gr=x.createRadialGradient(C,C,0,C,C,S/2);gr.addColorStop(0,"#fff6fb");gr.addColorStop(1,"#ffd0e6");x.fillStyle=gr;x.fillRect(0,0,S,S);
        x.save();x.translate(C,C);for(let k=0;k<24;k++){x.rotate(Math.PI/12);x.fillStyle=k%2?"rgba(255,120,190,.35)":"rgba(140,220,255,.3)";x.beginPath();x.moveTo(0,0);x.arc(0,0,px(R0),0,Math.PI/12);x.fill()}x.restore();
        const sp=["#ff4f8a","#ffd84a","#5ad8ff","#7fe05a","#b88aff","#ffffff"];for(let k=0;k<2600;k++){x.fillStyle=sp[k%sp.length];x.save();x.translate(Math.random()*S,Math.random()*S);x.rotate(Math.random()*3);x.fillRect(-7,-2.5,14,5);x.restore()}
        x.fillStyle="#ff5aa8";x.beginPath();x.arc(C,C,px(2.6),0,7);x.fill();x.fillStyle="#fff";x.beginPath();x.arc(C,C,px(1.8),0,7);x.fill();
      }else{
        x.fillStyle="#120c1e";x.fillRect(0,0,S,S);const n=16,t=S/n,cols=["#ff4fc8","#4fe3ff","#ffd84a","#8a5aff","#3dffa0","#ff8a3a"];
        const cr=document.createElement("canvas");cr.width=cr.height=S;const q=cr.getContext("2d");q.fillStyle="#000";q.fillRect(0,0,S,S);
        for(let i=0;i<n;i++)for(let j=0;j<n;j++){const c=cols[(i*3+j*5)%cols.length];[x,q].forEach((h,w)=>{h.fillStyle=c;h.globalAlpha=w?.9:.55;h.fillRect(i*t+5,j*t+5,t-10,t-10);h.globalAlpha=1})}
        glowTex=new THREE.CanvasTexture(cr);glowTex.colorSpace=THREE.SRGBColorSpace;
      }
    },2048);
    let topGeo;
    if(M.hole){
      const sh=new THREE.Shape();sh.absarc(0,0,R0,0,Math.PI*2);const h=new THREE.Path();h.absarc(0,0,M.hole,0,Math.PI*2,true);sh.holes.push(h);
      topGeo=new THREE.ExtrudeGeometry(sh,{depth:1.4,bevelEnabled:false,curveSegments:80});topGeo.rotateX(-Math.PI/2);topGeo.translate(0,-1.4,0);
      const uv=topGeo.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)/(R0*2)+.5,uv.getY(k)/(R0*2)+.5);
    }else{topGeo=new THREE.CylinderGeometry(R0,R0*.95,1.4,128);topGeo.translate(0,-.7,0)}
    const topMat=new THREE.MeshStandardMaterial({map:tex,roughness:K==="ice"?.08:K==="disco"?.25:K==="candy"?.45:.85,metalness:K==="ice"?.15:K==="disco"?.3:0,...(glowTex?{emissiveMap:glowTex,emissive:0xffffff,emissiveIntensity:K==="lava"?4:.5}:{})});
    const sideMat=Sm(M.ring,{roughness:.8});
    const top=new THREE.Mesh(topGeo,M.hole?topMat:[sideMat,topMat,sideMat]);top.receiveShadow=true;plat.add(top);
    const edge=new THREE.Mesh(new THREE.TorusGeometry(R0,.22,12,200),Glow(M.edge,1.3));edge.rotation.x=Math.PI/2;edge.position.y=.04;plat.add(edge);
    if(M.hole){const e2=new THREE.Mesh(new THREE.TorusGeometry(M.hole,.18,10,100),edge.material);e2.rotation.x=Math.PI/2;e2.position.y=.04;plat.add(e2)}
    if(K==="sky"){const rope=put(plat,new THREE.TorusGeometry(R0*.93,.2,10,160),Sm(0xd8c48a,{roughness:1}),0,.08,0,[Math.PI/2,0,0]);rope.castShadow=false}
    const rock=new THREE.Mesh(new THREE.ConeGeometry(R0*.93,20,14),Sm(M.rock,{roughness:.95,flatShading:true}));
    rock.rotation.x=Math.PI;rock.position.y=-11.4;if(!M.hole)plat.add(rock);
    if(K==="sky")for(let k=0;k<18;k++){const a=k/18*Math.PI*2;put(plat,new THREE.ConeGeometry(rand(.4,.9),rand(2,5),5),Sm(M.rock,{flatShading:true}),Math.sin(a)*R0*.8,-3,Math.cos(a)*R0*.8,[Math.PI,0,0]).castShadow=false}
    g.add(plat);
    const glow=new THREE.PointLight(M.edge,80,50);glow.position.set(0,-6,0);g.add(glow);
    addRocks(ctx,g,26,{rMin:32,rMax:80,yMin:-24,yMax:4,color:M.rock,top:M.top,tree:M.tree});
    if(K==="sky"){
      // torii gates on big islands, floating lanterns, falling petals
      [[0,-44],[38,22],[-40,18]].forEach(([x,z],k)=>{const isl=new THREE.Group();isl.position.set(x,-3,z);isl.lookAt(0,-3,0);put(isl,new THREE.ConeGeometry(7,14,8),Sm(M.rock,{flatShading:true}),0,-7,0,[Math.PI,0,0]);put(isl,new THREE.CylinderGeometry(7.1,7.1,1,8),Sm(M.top,{flatShading:true}),0,.5,0);
        const red=Sm(0xd8302a,{roughness:.6});[-2.2,2.2].forEach(px=>put(isl,new THREE.CylinderGeometry(.32,.36,6,10),red,px,4,0));put(isl,new THREE.BoxGeometry(6.6,.5,.7),red,0,6.6,0);put(isl,new THREE.BoxGeometry(7.6,.45,.9),Sm(0x2a1a1a),0,7.2,0,[0,0,0]);put(isl,new THREE.BoxGeometry(5.4,.35,.5),red,0,5.4,0);
        const tr=makeTree("blossom",2.2);tr.position.set(3.5,1,2.5);isl.add(tr);g.add(isl);const y0=isl.position.y;anim.push((dt,t)=>isl.position.y=y0+Math.sin(t*.5+k)*.8)});
      const lanterns=[];ringPts(26,25,48,(x,z,k)=>{const l=new THREE.Group();l.position.set(x,rand(-3,7),z);put(l,new THREE.CylinderGeometry(.45,.45,.9,12),Glow(0xffa24a,1.4),0,0,0).castShadow=false;put(l,new THREE.CylinderGeometry(.5,.5,.12,12),Sm(0x3a1a10),0,.5,0);put(l,new THREE.CylinderGeometry(.5,.5,.12,12),Sm(0x3a1a10),0,-.5,0);g.add(l);lanterns.push([l,l.position.y,k])});
      anim.push((dt,t)=>lanterns.forEach(([l,y,k])=>{l.position.y=y+Math.sin(t*.7+k)*.5;l.rotation.y+=dt*.2}));
      addClouds(g,16,{rMin:35,rMax:90,yMin:-16,yMax:-6,color:0xffd8ea,opacity:.85});
      addParticles(ctx,g,{n:220,box:[32,-4,18,32],mode:"fall",speed:1.1,sway:1.3,color:0xffb3d6,size:.24,opacity:.95});
    }else if(K==="ice"){
      // aurora ribbons, icebergs, snow
      const aur=[];[[0,-170,0x3dffa0],[90,-150,0x6f8aff],[-100,-140,0x3dffd0]].forEach(([x,z,c],k)=>{const geo=new THREE.PlaneGeometry(220,50,40,1);const t=canvasTex((q,S)=>{const gr=q.createLinearGradient(0,0,0,S);gr.addColorStop(0,"rgba(255,255,255,0)");gr.addColorStop(.6,"rgba(255,255,255,.9)");gr.addColorStop(1,"rgba(255,255,255,0)");q.fillStyle=gr;q.fillRect(0,0,S,S)},128);
        const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:c,map:t,transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));m.position.set(x,70+k*10,z);m.lookAt(0,40,0);g.add(m);aur.push([geo,k])});
      anim.push((dt,t)=>aur.forEach(([geo,k])=>{const p=geo.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i);p.setZ(i,Math.sin(x*.04+t*.6+k)*10)}p.needsUpdate=true}));
      ringPts(16,30,70,(x,z,k)=>{const b=new THREE.Group();b.position.set(x,rand(-20,-8),z);[[0,0,2.5,7],[1.5,.5,1.6,4.5],[-1.2,-.8,1.4,4]].forEach(([a,c,w,h])=>put(b,new THREE.ConeGeometry(w,h,5),Sm(0xbfe8ff,{roughness:.1,metalness:.1,transparent:true,opacity:.92,emissive:0x2a8ac0,emissiveIntensity:.4,flatShading:true}),a,h/2,c));g.add(b)});
      addParticles(ctx,g,{n:700,box:[34,-2,24,34],mode:"fall",speed:2,sway:.8,color:0xffffff,size:.2,opacity:.9});
    }else if(K==="lava"){
      const lavaTex=canvasTex((x,S)=>{const gr=x.createRadialGradient(S/2,S/2,10,S/2,S/2,S/2);gr.addColorStop(0,"#ffd24a");gr.addColorStop(.4,"#ff6a1a");gr.addColorStop(1,"#5a0a02");x.fillStyle=gr;x.fillRect(0,0,S,S);for(let k=0;k<140;k++){x.fillStyle=`rgba(255,${180+Math.random()*70|0},60,${Math.random()*.5})`;x.beginPath();x.arc(Math.random()*S,Math.random()*S,rand(3,22),0,7);x.fill()}});
      const lava=new THREE.Mesh(new THREE.CircleGeometry(160,48),new THREE.MeshStandardMaterial({map:lavaTex,emissiveMap:lavaTex,emissive:0xffffff,emissiveIntensity:.75,color:0x000000}));lava.rotation.x=-Math.PI/2;lava.position.y=-20;g.add(lava);
      anim.push((dt,t)=>{lava.rotation.z=t/20});
      [[-90,-120,45],[110,-90,35],[20,-160,55]].forEach(([x,z,h])=>{put(g,new THREE.ConeGeometry(h*.9,h,9,1,true),Sm(0x2a1a1a,{flatShading:true}),x,h/2-20,z).castShadow=false;put(g,new THREE.CircleGeometry(h*.16,16),Glow(0xff6a1a,2.5),x,h-20-.5,z,[-Math.PI/2,0,0]);addParticles(ctx,g,{n:60,box:[h*.12,h-22,h+25,h*.12],cx:x,cz:z,mode:"rise",speed:6,sway:2,color:0x6a5050,size:3.5,opacity:.35})});
      addParticles(ctx,g,{n:200,box:[34,-18,14,34],mode:"rise",speed:2.2,sway:1,color:0xffa040,size:.2,additive:true,opacity:.9});
    }else if(K==="jungle"){
      // stepped temples, vines, waterfall, birds
      [[0,-46,1],[44,-18,.8],[-42,-24,.9]].forEach(([x,z,sc])=>{const tp=new THREE.Group();tp.position.set(x,-10,z);tp.scale.setScalar(sc);tp.lookAt(0,-10,0);
        const st=Sm(0x8a8a6a,{flatShading:true,roughness:.95}),moss=Sm(0x4f8a3a,{flatShading:true});
        for(let k=0;k<5;k++){put(tp,new THREE.BoxGeometry(18-k*3.2,3,18-k*3.2),k%2?moss:st,0,1.5+k*3,0)}put(tp,new THREE.BoxGeometry(3,3.6,3),st,0,17,0);put(tp,new THREE.BoxGeometry(1.4,2,.3),Sm(0x1a1a12),0,16.6,1.55);
        put(tp,new THREE.BoxGeometry(2.4,15,1),Sm(0x9a9a7a),0,7.5,8.6,[-.55,0,0]);g.add(tp)});
      const wt=canvasTex((q,S2)=>{q.fillStyle="#bfe8ff";q.fillRect(0,0,S2,S2);q.strokeStyle="rgba(255,255,255,.8)";q.lineWidth=3;for(let k=0;k<50;k++){const a=Math.random()*S2;q.beginPath();q.moveTo(a,0);q.lineTo(a+rand(-6,6),S2);q.stroke()}},128,[2,3]);
      const fall=put(g,new THREE.PlaneGeometry(10,46),new THREE.MeshStandardMaterial({map:wt,transparent:true,opacity:.85,emissive:0x5aa8d8,emissiveIntensity:.4}),30,-14,-44,[0,-.6,0]);fall.castShadow=false;
      anim.push(dt=>{wt.offset.y+=dt*.9});
      const vines=[];ringPts(22,R0+1,R0+6,(x,z,k)=>{const v=put(g,new THREE.CylinderGeometry(.08,.08,rand(6,14),5),Sm(0x3f7a2a),x,-4,z);v.castShadow=false;vines.push([v,k])});
      anim.push((dt,t)=>vines.forEach(([v,k])=>{v.rotation.z=Math.sin(t*.8+k)*.08}));
      ringPts(14,30,70,(x,z,k)=>{const tr=makeTree(k%3?"round":"palm",rand(2,3.4));tr.position.set(x,rand(-14,-6),z);g.add(tr)});
      addClouds(g,10,{rMin:40,rMax:90,yMin:-20,yMax:-10,color:0xe8fff0,opacity:.7});
      addParticles(ctx,g,{n:120,box:[30,-2,10,30],mode:"float",speed:.8,sway:1,color:0xe8ff7a,size:.22,additive:true,twinkle:true,opacity:.9});
      addParticles(ctx,g,{n:60,box:[30,-2,14,30],mode:"fall",speed:.7,sway:1.4,color:0x5aa83c,size:.24,opacity:.9});
    }else if(K==="candy"){
      // lollipops, gumdrops, candy-cane posts, cotton-candy clouds, sprinkles
      ringPts(20,R0+2,R0+4,(x,z,k)=>{const cc=new THREE.Group();cc.position.set(x,-1,z);const cm=canvasTex((q,S2)=>{q.fillStyle="#fff";q.fillRect(0,0,S2,S2);q.fillStyle="#ff3a6a";for(let i=-2;i<8;i++){q.beginPath();q.moveTo(0,i*S2/6);q.lineTo(S2,i*S2/6+S2/3);q.lineTo(S2,i*S2/6+S2/3+S2/12);q.lineTo(0,i*S2/6+S2/12);q.fill()}},64,[1,3]);
        put(cc,new THREE.CylinderGeometry(.22,.22,5,10),Sm(0xffffff,{map:cm,roughness:.3}),0,2.5,0);put(cc,new THREE.TorusGeometry(.6,.22,8,16,Math.PI),Sm(0xffffff,{map:cm,roughness:.3}),.6,5,0);g.add(cc)});
      [[0,-48,0xff4f8a],[42,-22,0x5ad8ff],[-44,-18,0xffd84a],[30,36,0x7fe05a],[-30,38,0xb88aff]].forEach(([x,z,c],k)=>{const lp=new THREE.Group();lp.position.set(x,-14,z);put(lp,new THREE.CylinderGeometry(.6,.6,26,10),Sm(0xffffff,{roughness:.4}),0,13,0);
        const sw=canvasTex((q,S2)=>{q.fillStyle="#ffffff";q.fillRect(0,0,S2,S2);q.translate(S2/2,S2/2);for(let i=0;i<12;i++){q.rotate(Math.PI/6);q.fillStyle=i%2?"#"+c.toString(16).padStart(6,"0"):"#ffffff";q.beginPath();q.moveTo(0,0);q.arc(0,0,S2/2,0,Math.PI/6);q.fill()}},256);
        const disc=put(lp,new THREE.CylinderGeometry(7,7,1.6,40),Sm(0xffffff,{map:sw,roughness:.25,emissive:c,emissiveIntensity:.15}),0,30,0,[Math.PI/2,0,0]);lp.lookAt(0,-14,0);g.add(lp);anim.push((dt,t)=>{disc.rotation.y=Math.sin(t*.5+k)*.2})});
      ringPts(18,30,60,(x,z,k)=>{put(g,new THREE.SphereGeometry(rand(2,4),16,10,0,Math.PI*2,0,Math.PI/2),Sm([0xff4f8a,0x5ad8ff,0xffd84a,0x7fe05a,0xb88aff][k%5],{roughness:.2,transparent:true,opacity:.9}),x,rand(-12,-4),z).castShadow=false});
      addClouds(g,22,{rMin:30,rMax:90,yMin:-14,yMax:-2,color:0xffc8ea,opacity:.95});
      [0xff4f8a,0xffd84a,0x5ad8ff,0x7fe05a].forEach(c=>addParticles(ctx,g,{n:50,box:[30,-2,18,30],mode:"fall",speed:1.2,sway:1.4,color:c,size:.2,opacity:.95}));
    }else{
      // disco: mirror ball, sweeping light beams, speakers, neon rings, confetti
      const ball=new THREE.Group();ball.position.set(0,16,-34);g.add(ball);put(ball,new THREE.IcosahedronGeometry(3.2,2),new THREE.MeshStandardMaterial({color:0xdfe6f0,metalness:1,roughness:.15,flatShading:true}),0,0,0);put(ball,new THREE.CylinderGeometry(.08,.08,30,6),Sm(0x888888),0,15,0);
      const beams=[];[0xff4fc8,0x4fe3ff,0xffd84a,0x8a5aff,0x3dffa0].forEach((c,k)=>{const b=new THREE.Group();b.position.copy(ball.position);const cone=new THREE.Mesh(new THREE.ConeGeometry(2.2,46,16,1,true),Add(c,.12));cone.position.y=-23;b.add(cone);g.add(b);beams.push([b,k])});
      anim.push((dt,t)=>{ball.rotation.y+=dt*.5;beams.forEach(([b,k])=>{b.rotation.x=.7+Math.sin(t*.6+k*1.3)*.35;b.rotation.z=Math.sin(t*.45+k*2)*.7;b.rotation.y=k*1.2})});
      ringPts(10,27,40,(x,z,k)=>{const sp=new THREE.Group();sp.position.set(x,rand(-4,3),z);sp.lookAt(0,sp.position.y,0);put(sp,new THREE.BoxGeometry(3,4.4,2),Sm(0x15121e,{roughness:.5}),0,0,0);[[.9,1.1],[1.4,-.8]].forEach(([r,y])=>{put(sp,new THREE.CylinderGeometry(r*.9,r,.2,20),Sm(0x2a2a34,{metalness:.5,roughness:.3}),0,y,1.05,[Math.PI/2,0,0]);put(sp,new THREE.TorusGeometry(r,.06,6,24),Glow([0xff4fc8,0x4fe3ff][k%2],1.6),0,y,1.1)});g.add(sp);const y0=sp.position.y;anim.push((dt,t)=>{const p=1+Math.max(0,Math.sin(t*8.4))*.05;sp.scale.set(p,p,p);sp.position.y=y0+Math.sin(t*.6+k)*.4})});
      const rings=[];for(let k=0;k<5;k++){const r=put(g,new THREE.TorusGeometry(28+k*6,.18,8,120),Glow([0xff4fc8,0x4fe3ff,0x8a5aff][k%3],1.6),0,-6-k*3,0,[Math.PI/2,0,0]);r.castShadow=false;rings.push(r)}
      anim.push((dt,t)=>rings.forEach((r,k)=>{r.rotation.x=Math.PI/2+Math.sin(t*.4+k)*.12;r.rotation.y=Math.cos(t*.3+k)*.12}));
      [0xff4fc8,0x4fe3ff,0xffd84a].forEach(c=>addParticles(ctx,g,{n:70,box:[30,-2,20,30],mode:"fall",speed:1.4,sway:1.5,color:c,size:.22,additive:true,opacity:.9}));
      anim.push((dt,t)=>{topMat.emissiveIntensity=.3+Math.max(0,Math.sin(t*8.4))*.45});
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
    const hillG=new THREE.Group();const hcyl=new THREE.Mesh(new THREE.CylinderGeometry(HR,HR,2.4,48,1,true),hillM);hcyl.position.y=1.2;const hring=new THREE.Mesh(new THREE.RingGeometry(HR-.15,HR,64),new THREE.MeshBasicMaterial({color:0xe9a23b,side:THREE.DoubleSide}));hring.rotation.x=-Math.PI/2;hring.position.y=.05;hillG.add(hcyl,hring);hillG.visible=st.mode===1;g.add(hillG);
    const windG=new THREE.Group();const wm=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.5});
    for(let k=0;k<110;k++){const m=new THREE.Mesh(new THREE.BoxGeometry(.04,.04,1.4),wm);m.position.set(rand(-24,24),rand(.3,3),rand(-24,24));windG.add(m)}windG.visible=false;g.add(windG);
    const warnArrow=new THREE.Group();const cone=new THREE.Mesh(new THREE.ConeGeometry(1.2,3,3),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.6}));cone.rotation.x=Math.PI/2;warnArrow.add(cone);warnArrow.position.y=.3;warnArrow.visible=false;g.add(warnArrow);
    const bumpG=[0,1,2].map(k=>{const b=new THREE.Group();const col=[0xff4fc8,0x4fe3ff,0xffd84a][k];
      const base=new THREE.Mesh(new THREE.CylinderGeometry(1.05,1.15,.9,28),new THREE.MeshStandardMaterial({color:0x22252e,metalness:.5,roughness:.3}));base.position.y=.45;base.castShadow=true;
      const top=new THREE.Mesh(new THREE.CylinderGeometry(.85,1.0,.25,28),new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:.55,roughness:.3}));top.position.y=1.0;
      const ring=new THREE.Mesh(new THREE.TorusGeometry(1.1,.09,8,32),new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:1.0}));ring.rotation.x=Math.PI/2;ring.position.y=.55;
      b.add(base,top,ring);g.add(b);return b});
    const bomb=new THREE.Group();const bball=new THREE.Mesh(new THREE.SphereGeometry(.48,20,14),new THREE.MeshStandardMaterial({color:0x15161c,roughness:.3,metalness:.4,emissive:0xff2a1a,emissiveIntensity:0}));bball.castShadow=true;
    const cap=new THREE.Mesh(new THREE.CylinderGeometry(.14,.16,.16,12),new THREE.MeshStandardMaterial({color:0x5a5f6a,metalness:.6}));cap.position.y=.5;
    const spark=new THREE.Mesh(new THREE.SphereGeometry(.13,8,6),new THREE.MeshBasicMaterial({color:0xffd84a}));spark.position.y=.72;bomb.add(bball,cap,spark);bomb.visible=false;g.add(bomb);
    chars.forEach(c=>{const r=new THREE.Mesh(new THREE.TorusGeometry(.9,.07,8,32),new THREE.MeshStandardMaterial({color:0xffc23d,emissive:0xffb000,emissiveIntensity:2}));r.rotation.x=Math.PI/2;r.position.y=.15;r.visible=false;c.g.add(r);c.superRing=r});
    let boulder=null,boWarn=null;
    if(M.hazard==="boulder"){
      boulder=new THREE.Group();const bm=new THREE.Mesh(new THREE.IcosahedronGeometry(1.7,1),Sm(0x8a8270,{flatShading:true,roughness:.95}));bm.castShadow=true;boulder.add(bm);
      [[0,0,1.72],[0,1.72,0],[1.72,0,0]].forEach(([a,b,c2])=>{const fc=new THREE.Mesh(new THREE.CircleGeometry(.5,6),Glow(0x7fe05a,1.6));fc.position.set(a,b,c2);fc.lookAt(a*2,b*2,c2*2);bm.add(fc)});
      boulder.visible=false;g.add(boulder);
      boWarn=new THREE.Mesh(new THREE.PlaneGeometry(3.4,1),new THREE.MeshBasicMaterial({color:0xffd84a,transparent:true,opacity:.35,depthWrite:false,side:THREE.DoubleSide}));boWarn.rotation.x=-Math.PI/2;boWarn.position.y=.06;boWarn.visible=false;g.add(boWarn);
    }
    return{boulder,boWarn,plat,chars,M,bumpG,bomb,bball,spark,pu:new Map(),puG,hillG,hillM,windG,warnArrow,fb:new Map(),lastEv:st.evn||0};
  },
  render(ctx,s,dt,v,me){
    const sc=s.R/R0;v.plat.scale.set(sc,1,sc);if(s.spin)v.plat.rotation.y+=s.spin*dt;const now=performance.now()/1000;
    const myE=s.e[me]||s.e[0],near=E=>Math.hypot(E.x-myE.x,E.z-myE.z);
    for(const E of s.ev)if(E.n>v.lastEv){
      v.lastEv=E.n;const at={x:E.x,z:E.z};
      if(E.type==="hit"){ctx.fx.burst(E.x,1.2,E.z,0xfff2a8,14,5,.12,.45,1.2);ctx.sfx("smack",at);if(near(E)<2.5)ctx.shake(.4)}
      else if(E.type==="fall"){ctx.fx.burst(E.x,0,E.z,v.M.lava?0xff8a3a:0xd6e2ff,18,4,.18,.7,1.5);ctx.sfx("fall",{vol:E.slot===me?1.2:.6});ctx.popText(E.x,1.5,E.z,E.slot===me?"You're out!":"Out!",E.slot===me?"#ff5a4a":"#ffd84a",true)}
      else if(E.type==="shock"){ctx.fx.burst(E.x,.6,E.z,0x6fb4ff,40,9,.14,.5,.4);ctx.sfx("super",{...at,vol:.7});if(near(E)<6)ctx.shake(.4)}
      else if(E.type==="fire"){ctx.fx.burst(E.x,.4,E.z,0xff6a1a,34,7,.22,.7,1.4);ctx.fx.burst(E.x,.4,E.z,0xffd24a,16,4,.16,.5,2);ctx.sfx("boom",{...at,vol:.6});if(near(E)<5)ctx.shake(.35)}
      else if(E.type==="pu"){ctx.fx.burst(E.x,1,E.z,PU[E.k].col,16,3,.12,.5,1.5);ctx.sfx("power",at);ctx.popText(E.x,2.4,E.z,PU[E.k].n+"!","#"+PU[E.k].col.toString(16).padStart(6,"0"))}
      else if(E.type==="block"){ctx.fx.burst(E.x,1.1,E.z,0x7fe0d0,12,4,.1,.3,1);ctx.sfx("rim",at)}
      else if(E.type==="round")ctx.sfx("go");
      else if(E.type==="bump"){ctx.fx.burst(E.x,.9,E.z,0x6fe8ff,14,5,.12,.35,1);const b=v.bumpG.reduce((a,m)=>Math.hypot(m.position.x-E.x,m.position.z-E.z)<Math.hypot(a.position.x-E.x,a.position.z-E.z)?m:a);b.userData.pop=.25}
      else if(E.type==="grab"){ctx.fx.burst(E.x,1.4,E.z,0xffffff,10,3,.1,.3,1);ctx.sfx("grab",at)}
      else if(E.type==="throw"){ctx.fx.burst(E.x,1.2,E.z,COLORS[E.slot],18,6,.14,.5,1);ctx.sfx("throw",at);ctx.popText(E.x,2.4,E.z,"Thrown!","#ffffff")}
      else if(E.type==="super"){ctx.fx.burst(E.x,.3,E.z,0xffc23d,60,12,.18,.55,.3);ctx.fx.burst(E.x,.6,E.z,0xffffff,24,8,.14,.4,1);ctx.sfx("super",at);if(near(E)<8)ctx.shake(.8);ctx.popText(E.x,2.8,E.z,"SUPER SLAM!","#ffc23d",true)}
      else if(E.type==="pass"){ctx.fx.burst(E.x,1.5,E.z,0xffa040,16,4,.12,.4,1.5);ctx.sfx("grab",at);ctx.popText(E.x,2.6,E.z,"Passed!","#ffa040")}
      else if(E.type==="boom"){ctx.fx.burst(E.x,1,E.z,0xff6a1a,60,10,.25,.8,1.5);ctx.fx.burst(E.x,1,E.z,0x444444,24,4,.4,1.2,1.5);ctx.sfx("boom",{vol:1.2});ctx.shake(near(E)<8?1:.35)}
      else if(E.type==="newbomb"){ctx.fx.burst(E.x,2.6,E.z,0xff3a1a,14,3,.12,.5,1);ctx.sfx("warn")}
      else if(E.type==="spawn")ctx.fx.burst(E.x,.4,E.z,COLORS[E.slot],14,3,.12,.5,1.5);
    }
    s.e.forEach((e,i)=>{
      const c=v.chars[i];
      if(e.dash>0&&!c.wd){ctx.fx.burst(e.x,.8,e.z,COLORS[i],10,4,.14,.35,.6);ctx.sfx("dash",{x:e.x,z:e.z,vol:i===me?1:.6})}
      c.wd=e.dash>0;
      if(c.wa===false&&e.alive){c.g.position.set(e.x,0,e.z)}
      c.wa=e.alive;
      c.superRing.visible=e.alive&&(e.sp||0)>=SUPER;if(c.superRing.visible)c.superRing.rotation.z=now*3;
      driveCharacter(ctx,c,e,dt,{y:e.held>=0?.9:e.y,speed:e.alive?Math.hypot(e.vx,e.vz):0,air:!e.alive,dustColor:v.M.snow?0xffffff:v.M.kind==="sky"?0xe8c8a0:0xc9d3f0});
      if(e.stun>0)c.inner.rotation.z=Math.sin(now*22)*.35;
      const mega=e.p==="mega"&&e.pt>0,big=mega?1.5:1;
      const cur=c.g.scale.x;c.g.scale.setScalar(cur+(big-cur)*Math.min(1,dt*8));
      c.inner.scale.set(1,e.dash>0?.82:1,e.dash>0?1.3:1);
      c.bubble.visible=e.p==="shield"&&e.pt>0;if(c.bubble.visible)c.bubble.material.opacity=.18+Math.sin(now*8)*.06;
      c.aura.visible=e.p==="shock"&&e.pt>0;c.aura.rotation.z=now*3;
      if(e.p==="speed"&&e.pt>0&&Math.random()<.4)ctx.fx.burst(e.x,.5,e.z,0xe9c46a,1,.5,.12,.3,.2);
      c.shadow.visible=c.ring.visible=e.alive;c.g.visible=e.y>-45&&!(e.inv>0&&Math.floor(now*10)%2);
    });
    (s.bump||[]).forEach((b,k)=>{const m=v.bumpG[k];m.position.set(b.x,0,b.z);m.visible=true;const p=m.userData.pop||0;if(p>0)m.userData.pop=p-dt;const sc=1+Math.max(0,p)*1.2;m.scale.set(sc,1,sc);m.children[1].rotation.y=now*2});
    if(s.wind&&s.wind.warn>0&&!v.windWarned){v.windWarned=true;ctx.sfx("warn")}if(!s.wind||s.wind.warn<=0)v.windWarned=false;
    const B=s.bomb;if(B&&B.holder>=0&&s.e[B.holder].alive){v.tickT=(v.tickT||0)-dt;if(v.tickT<=0){v.tickT=B.t<4?.16:B.t<8?.38:.75;ctx.sfx("tick",{vol:B.holder===me?1.4:.8})}const h=s.e[B.holder],hc=v.chars[B.holder];v.bomb.visible=true;v.bomb.position.set(hc.g.position.x,hc.g.position.y+2.75,hc.g.position.z);const fast=B.t<4?14:B.t<8?7:3;v.bball.material.emissiveIntensity=Math.max(0,Math.sin(now*fast))*1.4;v.spark.scale.setScalar(.7+Math.random()*.6);if(Math.random()<.5)ctx.fx.burst(v.bomb.position.x,v.bomb.position.y+.75,v.bomb.position.z,0xffc040,1,1.5,.06,.25,1)}else v.bomb.visible=false;
    const seen=new Set();
    for(const p of s.pu){seen.add(p.id);let m=v.pu.get(p.id);if(!m){m=new THREE.Group();const core=new THREE.Mesh(v.puG[p.k],new THREE.MeshStandardMaterial({color:PU[p.k].col,emissive:PU[p.k].col,emissiveIntensity:.8,metalness:.3,roughness:.3}));core.castShadow=true;const halo=new THREE.Mesh(new THREE.RingGeometry(.7,.82,32),new THREE.MeshBasicMaterial({color:PU[p.k].col,transparent:true,opacity:.7,side:THREE.DoubleSide}));halo.rotation.x=-Math.PI/2;halo.position.y=-.95;m.add(core,halo);ctx.match.add(m);v.pu.set(p.id,m)}m.position.set(p.x,1.1+Math.sin(now*3+p.id)*.15,p.z);m.children[0].rotation.set(now,now*1.3,0)}
    for(const [id,m] of v.pu)if(!seen.has(id)){ctx.match.remove(m);v.pu.delete(id)}
    if(s.mode===1&&s.hill){v.hillG.visible=true;v.hillG.position.x+=(s.hill.x-v.hillG.position.x)*Math.min(1,dt*4);v.hillG.position.z+=(s.hill.z-v.hillG.position.z)*Math.min(1,dt*4);v.hillM.color.setHex(s.holder>=0?COLORS[s.holder]:s.holder===-2?0xffffff:0xe9a23b);v.hillM.opacity=.18+Math.sin(now*4)*.05}
    const fs=new Set();
    for(const f of (s.fb||[])){fs.add(f.id);let m=v.fb.get(f.id);if(!m){m=new THREE.Group();const ring=new THREE.Mesh(new THREE.RingGeometry(2.1,2.3,48),new THREE.MeshBasicMaterial({color:0xff3a1a,transparent:true,opacity:.85,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.06;const fill=new THREE.Mesh(new THREE.CircleGeometry(2.3,48),new THREE.MeshBasicMaterial({color:0xff3a1a,transparent:true,opacity:.15,side:THREE.DoubleSide}));fill.rotation.x=-Math.PI/2;fill.position.y=.05;const ball=new THREE.Mesh(new THREE.SphereGeometry(.7,16,12),new THREE.MeshBasicMaterial({color:0xffa040}));m.add(ring,fill,ball);ctx.match.add(m);v.fb.set(f.id,m)}m.position.set(f.x,0,f.z);m.children[2].position.y=f.t*14;m.children[1].scale.setScalar(1-f.t/1.6+.05);if(Math.random()<.5)ctx.fx.burst(f.x,f.t*14+.5,f.z,0xff8a3a,1,1,.2,.4,1)}
    for(const [id,m] of v.fb)if(!fs.has(id)){ctx.match.remove(m);v.fb.delete(id)}
    if(v.boulder){const b=s.bo;v.boulder.visible=!!b&&b.warn<=0;v.boWarn.visible=!!b&&b.warn>0;
      if(b){const a=Math.atan2(b.dx,b.dz);if(b.warn>0){const L=s.R*2+10;v.boWarn.scale.set(1,L,1);v.boWarn.position.set(b.x+b.dx*L/2,.06,b.z+b.dz*L/2);v.boWarn.rotation.z=a;v.boWarn.material.opacity=.25+.2*Math.sin(performance.now()/90);if(!v.boSaid){v.boSaid=b.id;ctx.sfx("warn")}}
        else{v.boulder.position.set(b.x,1.7,b.z);v.boulder.rotation.y=a;v.boulder.children[0].rotation.x+=dt*7;if(v.boRoll!==b.id){v.boRoll=b.id;ctx.sfx("boom",{vol:.4});ctx.shake(.2)}}}}
    v.windG.visible=!!(s.wind&&s.wind.warn<=0);v.warnArrow.visible=!!(s.wind&&s.wind.warn>0);
    if(s.wind){const a=Math.atan2(s.wind.dx,s.wind.dz);v.warnArrow.rotation.y=a;v.windG.rotation.y=a;for(const m of v.windG.children){m.position.z+=dt*22;if(m.position.z>24)m.position.z=-24}}
  }
});
