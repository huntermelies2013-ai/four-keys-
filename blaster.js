// Blaster Arena: top-down shooter with three modes, weapons, pickups and a co-op zombie survival mode.
import {startGame,THREE,COLORS,ZERO,makeCharacter,driveCharacter,addRocks,addClouds,makeTree,canvasTex,steer,collideChars,pushOutCircle,clampBox,avoidPillars,blockedBy,norm,rand} from "./engine3d.js";
const H=15,SPEED=7.6,CR=.6;
const MAPS=[
  {name:"Grid Arena",sky:[0x0c1238,0x2a3c80,0x140f38],stars:.9,moon:0xfff1cf,sun:0xdfe6ff,sunI:2.2,kind:"grid",
   pil:[[0,0,1.8],[-6.5,0,1.1],[6.5,0,1.1],[0,-7,1.1],[0,7,1.1],[-10,-10,1],[10,10,1],[-10,10,1],[10,-10,1]],
   pk:[[0,-3.6],[0,3.6],[-10,0],[10,0],[-4,-11],[4,11]]},
  {name:"Forest",sky:[0x2a5a8a,0xf0c89a,0x6a5a7a],stars:0,sun:0xffd9a8,sunI:2.6,hemi:[0xffe8d0,0x2a4a2a],hemiI:.7,fog:[45,150],kind:"forest",
   pil:[[-3,-2,1],[3.5,2.5,1],[-8,6,1],[8,-6,1],[-6,-9,1],[6,9,1],[0,-11,1],[0,11,1],[-11,0,1],[11,1,1],[-2,7,1],[2.5,-7,1]],
   pk:[[0,0],[-7,-3],[7,3],[-3,11],[3,-11],[11,-9]]},
  {name:"Ruins",sky:[0x3a1a5a,0xff8a5a,0x5a2a3a],stars:.15,sun:0xffb07a,sunI:2.4,hemi:[0xffd0b0,0x5a3a2a],hemiI:.7,fog:[50,170],kind:"ruins",
   pil:[[-4,-4,1.3],[4,-4,1.3],[-4,4,1.3],[4,4,1.3],[0,-9,1.1],[0,9,1.1],[-9,0,1.1],[9,0,1.1],[-11,-11,.9],[11,11,.9]],
   pk:[[0,0],[-9,-6],[9,6],[-6,9],[6,-9],[0,-12.5]]}
];
const MODES=[
  {name:"Free-for-all",desc:"Every player for themselves. First to 15 knockouts, or the most when time runs out.",players:4},
  {name:"Team Deathmatch",desc:"2 on 2. Your team is you and the player across from you. First team to 20 knockouts wins.",players:4},
  {name:"Zombies",desc:"Team up against endless waves of zombies. Each wave is bigger and faster. How long can you last?",players:4}
];
const W={
  blaster:{n:"Blaster",dmg:20,cd:.28,sp:26,life:1.0,spread:0,pel:1,col:0xffffff,range:15},
  smg:{n:"SMG",dmg:9,cd:.085,sp:28,life:.75,spread:.13,pel:1,ammo:60,col:0xffd84a,range:12},
  shotgun:{n:"Shotgun",dmg:13,cd:.75,sp:22,life:.42,spread:.34,pel:6,ammo:8,col:0xff9a5a,range:6},
  rail:{n:"Railgun",dmg:75,cd:1.1,sp:70,life:.45,spread:0,pel:1,ammo:5,pierce:true,col:0x7ff3ff,range:22},
  rocket:{n:"Rockets",dmg:60,cd:1.0,sp:15,life:1.6,spread:0,pel:1,ammo:4,splash:2.8,col:0xff6a2a,range:16}
};
const SPECIALS=["smg","shotgun","rail","rocket"];
const SP=[[-12.5,-12.5],[12.5,12.5],[-12.5,12.5],[12.5,-12.5]];
const DUR=150,FFA_WIN=15,TDM_WIN=20;
const P=s=>(MAPS[s.map]||MAPS[0]).pil;
const fmt=t=>{t=Math.max(0,Math.ceil(t));return Math.floor(t/60)+":"+String(t%60).padStart(2,"0")};
const angDiff=(a,b)=>Math.abs(((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI);
const teamOf=(s,i)=>s.mode===1?i%2:s.mode===2?0:i;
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
  let best=SP[0],bs=-1;
  for(const p of SP){
    const foes=s.e.filter((o,j)=>o!==e&&o.dead<=0&&(s.mode===2||teamOf(s,j)!==teamOf(s,s.e.indexOf(e))));
    const d=Math.min(99,...foes.map(o=>Math.hypot(o.x-p[0],o.z-p[1])),...(s.mode===2?s.zs.map(z=>Math.hypot(z.x-p[0],z.z-p[1])):[99]));
    if(d>bs){bs=d;best=p}
  }
  return best;
}
function respawn(s,e,hp=100){const p=spawnPoint(s,e);e.x=p[0];e.z=p[1];e.vx=e.vz=0;e.hp=hp;e.sh=0;e.inv=1.5;e.dead=0;e.w="blaster";e.ammo=0}
function damage(s,i,amt,by,wname){
  const e=s.e[i];if(e.dead>0||e.inv>0)return;
  if(e.sh>0){const a=Math.min(e.sh,amt);e.sh-=a;amt-=a}
  e.hp-=amt;e.hf=.15;
  if(e.hp<=0){
    e.hp=0;e.deaths++;e.dead=s.mode===2?999:3;ev(s,"ko",e.x,e.z,{slot:i});
    if(by>=0&&by!==i){s.e[by].kills++;if(s.mode===1)s.ts[teamOf(s,by)]++;feed(s,s.names[by]+" knocked out "+s.names[i]+" ("+W[wname].n+")")}
    else if(by===-2)feed(s,s.names[i]+" was caught by zombies");
  }
}
function hitZombie(s,z,amt,by){
  z.hp-=amt;z.hf=.12;
  if(z.hp<=0&&!z.gone){z.gone=true;s.zk++;if(by>=0)s.e[by].zk++;ev(s,"zko",z.x,z.z,{big:z.k==="brute"||z.k==="boss"})}
}
function explode(s,x,z,owner,w){
  ev(s,"boom",x,z);
  const spec=W[w];
  s.e.forEach((e,j)=>{if(e.dead>0)return;if(j!==owner&&teamOf(s,j)===teamOf(s,owner))return;const d=Math.hypot(e.x-x,e.z-z);if(d<spec.splash){const f=1-d/spec.splash;damage(s,j,spec.dmg*(j===owner?.4:1)*(.4+.6*f),owner,w);const n=d||1;e.vx+=(e.x-x)/n*12*f;e.vz+=(e.z-z)/n*12*f;e.stun=.25}});
  s.zs.forEach(zb=>{const d=Math.hypot(zb.x-x,zb.z-z);if(d<spec.splash)hitZombie(s,zb,spec.dmg*(.4+.6*(1-d/spec.splash)),owner)});
}
function startWave(s){
  s.wave++;s.brk=0;
  const m=ZMULT[s.diff]||1;
  s.zq=Math.min(42,Math.round((4+s.wave*3)*(.8+m*.2)));
  if(s.wave%5===0)s.boss=true;
  feed(s,"Wave "+s.wave+" is coming");
}
function spawnZombie(s){
  const m=ZMULT[s.diff]||1,sc=Math.min(1.6,1+s.wave*.04);
  let x,z,tries=0;
  do{const side=Math.floor(Math.random()*4),t=rand(-H+1,H-1);[x,z]=side===0?[t,-H+.8]:side===1?[t,H-.8]:side===2?[-H+.8,t]:[H-.8,t];tries++}
  while(tries<10&&s.e.some(e=>e.dead<=0&&Math.hypot(e.x-x,e.z-z)<6));
  let k="walker";
  if(s.boss){k="boss";s.boss=false}
  else if(s.wave>=5&&Math.random()<.12)k="brute";
  else if(s.wave>=3&&Math.random()<.3)k="runner";
  const base={walker:[40,3.1,12],runner:[25,5.4,9],brute:[170,2.4,28],boss:[650,2.2,35]}[k];
  s.zs.push({id:s.nid++,k,x,z,vx:0,vz:0,ry:0,hp:base[0]*m*(1+s.wave*.05),max:base[0]*m*(1+s.wave*.05),sp:base[1]*sc,dmg:base[2]*m,cd:0,hf:0});
}

startGame({
  id:"blaster",title:"Blaster Arena",maxPlayers:4,online:true,hasBots:true,actLabel:"Fire",act2Label:"Dash",maps:MAPS,modes:MODES,
  howTo:"A fast top-down shooter. Grab weapon crates, health and shields, dash out of danger, and outplay everyone. Pick a mode below.",
  controls:"Move with W A S D. Space fires, and shots lock onto targets in front of you. Shift or E dashes.",
  keyGuide:[[["W","A","S","D"],"Move around the arena."],[["Space"],"Fire. Your aim snaps to whoever is in front of you."],[["Shift","/","E"],"Dash a short distance. Use it to dodge."]],
  rules:["You have 100 health. Shields soak up damage first.","Crates hold an SMG, Shotgun, Railgun or Rockets with limited ammo. When the ammo runs out you go back to your Blaster.","Green crosses heal you and blue gems give you a shield.","Free-for-all: first to 15 knockouts. Team Deathmatch: first team to 20. Both end after 2:30.","Zombies: survive as many waves as you can. If you go down, you're back when the wave ends. The game ends if everyone is down at once."],
  init(players,map,mode){
    const M=MAPS[map]||MAPS[0];
    const s={t:0,over:false,nid:1,b:[],ev:[],evn:0,feed:[],fn:0,ts:[0,0],zs:[],zk:0,wave:0,zq:0,brk:0,boss:false,spawnT:0,mode,names:players.map(p=>p.name),
      pk:M.pk.map((p,k)=>({id:k,x:p[0],z:p[1],k:k%3===2?"h":k%3===1&&k>2?"s":"w",w:SPECIALS[k%4],t:k%3===2?0:2})),
      e:players.map((p,i)=>({x:SP[i][0],z:SP[i][1],ry:Math.atan2(-SP[i][0],-SP[i][1]),vx:0,vz:0,stun:0,dash:0,cd:0,dcd:0,hp:100,sh:0,w:"blaster",ammo:0,kills:0,deaths:0,zk:0,dead:0,inv:2,ft:0,la:0,hf:0,sd:1,sdT:0,pa2:false}))};
    if(mode===2){s.brk=3.5}
    return s;
  },
  step(s,dt,ins){
    const pil=P(s),zm=s.mode===2;
    s.t+=dt;
    if(!zm&&(s.t>=3+DUR||s.e.some(e=>e.kills>=FFA_WIN)&&s.mode===0||s.ts.some(v=>v>=TDM_WIN))){s.over=true;return}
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
        if(e.w!=="blaster"){e.ammo--;if(e.ammo<=0){e.w="blaster";e.ammo=0}}
      }
    });
    collideChars(s.e.filter(e=>e.dead<=0),CR);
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
    if(goal&&(!t||Math.hypot(goal.x-e.x,goal.z-e.z)<12)){x=goal.x-e.x;z=goal.z-e.z}
    [x,z]=norm(x,z);[x,z]=avoidPillars(e,x,z,pil);
    const act2=(e.hf>0&&Math.random()<sk.aggro*.5)||(goal&&Math.random()<.08);
    return{x,z,act,act2,aim};
  },
  focus(s,me){const e=s.e[me],c=v=>Math.max(-H+6,Math.min(H-6,v));return{x:c(e.x),z:c(e.z)}},
  hud(s,me){
    const e=s.e[me],zm=s.mode===2;
    const rows=s.e.map((o,i)=>({slot:i,text:zm?o.zk+" zombies":o.kills+" KO",dim:o.dead>0}));
    if(s.mode===1)rows.sort((a,b)=>a.slot%2-b.slot%2);else rows.sort((a,b)=>parseInt(b.text)-parseInt(a.text));
    const status=[];
    if(e.dead<=0){status.push("Health "+Math.ceil(e.hp)+(e.sh>0?" + "+Math.ceil(e.sh):""));status.push(W[e.w].n+(e.w!=="blaster"?" "+e.ammo:""));status.push(e.dcd>0?"Dash "+e.dcd.toFixed(1):"Dash ready")}
    let timer=fmt(s.t<3?DUR:3+DUR-s.t);
    if(s.mode===1)timer="Team 1: "+s.ts[0]+"   Team 2: "+s.ts[1]+"   "+timer;
    if(zm)timer="Wave "+Math.max(1,s.wave)+(s.brk>0&&s.wave>0?" cleared":"")+"   "+s.zs.length+(s.zq>0?" + "+s.zq:"")+" zombies";
    let banner=s.t<3?String(Math.ceil(3-s.t)):s.t<3.7?"Go!":"";
    if(!banner&&e.dead>0)banner=zm?"You're down! Back when the wave ends":"Knocked out! Back in "+Math.ceil(e.dead);
    if(!banner&&zm&&s.brk>0&&s.wave>0)banner="Wave "+(s.wave+1)+" in "+Math.ceil(s.brk);
    return{rows,timer,banner,status,feed:s.feed.filter(f=>s.t-f.t<6).map(f=>f.text)};
  },
  results(s){
    const ix=s.e.map((e,i)=>i);
    if(s.mode===2)return ix.sort((a,b)=>s.e[b].zk-s.e[a].zk);
    if(s.mode===1){const w=s.ts[0]>=s.ts[1]?0:1;return ix.sort((a,b)=>(a%2===w?0:1)-(b%2===w?0:1)||s.e[b].kills-s.e[a].kills)}
    return ix.sort((a,b)=>s.e[b].kills-s.e[a].kills||s.e[a].deaths-s.e[b].deaths);
  },
  resultText(s,i){return s.mode===2?s.e[i].zk+" zombies":s.e[i].kills+" KOs"},
  summary(s,me){
    if(s.mode===2){const w=Math.max(0,s.wave-1);return{title:"You survived "+w+" wave"+(w===1?"":"s"),lines:["Your team took down "+s.zk+" zombies. You got "+s.e[me].zk+"."],list:true}}
    if(s.mode===1){const t=me%2,won=s.ts[t]>s.ts[1-t];return{title:won?"Your team wins!":s.ts[0]===s.ts[1]?"It's a tie":"Your team lost",lines:["Final score: "+s.ts[t]+" to "+s.ts[1-t]],list:true}}
    return null;
  },
  reward(s,me,rank){
    const e=s.e[me];
    if(s.mode===2)return Math.min(45,Math.max(0,s.wave-1)*4+Math.floor(e.zk/3));
    if(s.mode===1){const t=me%2;return Math.min(35,e.kills*2+(s.ts[t]>s.ts[1-t]?12:0))}
    return Math.min(35,e.kills*2+(rank===0?12:0));
  },
  xp(s,me,rank){if(s.mode===2)return 15+Math.max(0,s.wave-1)*8;if(s.mode===1){const t=me%2;return s.ts[t]>s.ts[1-t]?50:25}return 20+([30,15,8][rank]||4)},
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
        if(h>2){const cap=new THREE.Mesh(new THREE.BoxGeometry(p[2]*2.1,.3,p[2]*2.1),stone);cap.position.set(p[0],h+.15,p[1]);cap.rotation.y=k;cap.castShadow=true;g.add(cap)}
      }else{
        const m=new THREE.Mesh(new THREE.CylinderGeometry(p[2],p[2],2.2,8),new THREE.MeshStandardMaterial({color:0x2f3c80,roughness:.5}));m.position.set(p[0],1.1,p[1]);m.castShadow=m.receiveShadow=true;
        const b=new THREE.Mesh(new THREE.CylinderGeometry(p[2]*1.04,p[2]*1.04,.18,8),new THREE.MeshStandardMaterial({color:0x3ddc97,emissive:0x1f9e66,emissiveIntensity:1.2}));b.position.set(p[0],1.7,p[1]);g.add(m,b);
      }
    });
    if(M.kind==="forest"){for(let k=0;k<70;k++){const a=Math.random()*Math.PI*2,d=rand(19,55);const tr=makeTree(k%4?"pine":"round",rand(1.2,2.4));tr.position.set(Math.sin(a)*d,rand(-1,0),Math.cos(a)*d);g.add(tr)}
      const gnd=new THREE.Mesh(new THREE.CircleGeometry(80,40),new THREE.MeshStandardMaterial({color:0x2f6a2a,roughness:1}));gnd.rotation.x=-Math.PI/2;gnd.position.y=-1.02;gnd.receiveShadow=true;g.add(gnd)}
    else addRocks(ctx,g,26,{rMin:27,rMax:64,yMin:-20,yMax:3,color:M.kind==="ruins"?0x7a5a3a:0x2a2a5a,top:M.kind==="ruins"?0xd8b888:0x8ab4ff});
    if(M.kind==="ruins")addClouds(g,12,{rMin:50,rMax:100,yMin:10,yMax:25,color:0xffc8b0,opacity:.8});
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
      if(st.mode===1){c.ring.material.color.setHex(i%2?0x6fb4ff:0xe8634a)}
      g.add(c.g);return c;
    });
    const bulletG=new THREE.SphereGeometry(.2,12,8);
    const bulletM={};for(const k in W)bulletM[k]=new THREE.MeshBasicMaterial({color:W[k].col});
    return{chars,bullets:new Map(),zombies:new Map(),bulletG,bulletM,M,pk,mkBar,lastEv:st.evn||0};
  },
  render(ctx,s,dt,v,me){
    const now=performance.now()/1000,cam=ctx.camera;
    const W2=W;
    for(const E of s.ev)if(E.n>v.lastEv){
      v.lastEv=E.n;
      if(E.type==="boom"){ctx.fx.burst(E.x,.8,E.z,0xff8a3a,26,7,.25,.6,1.2);ctx.fx.burst(E.x,.8,E.z,0x555555,12,3,.35,1,1.5)}
      else if(E.type==="ko")ctx.fx.burst(E.x,1,E.z,COLORS[E.slot],22,6,.16,.7,1.2);
      else if(E.type==="zko")ctx.fx.burst(E.x,.8,E.z,0x6b9f4e,E.big?30:12,E.big?6:4,.16,.6,1);
      else if(E.type==="pick")ctx.fx.burst(E.x,1,E.z,E.k==="h"?0x3ddc97:E.k==="s"?0x6fb4ff:0xe9a23b,14,3,.12,.5,1.5);
      else if(E.type==="dash")ctx.fx.burst(E.x,.6,E.z,COLORS[E.slot],10,3,.14,.35,.4);
    }
    s.e.forEach((e,i)=>{
      const c=v.chars[i];
      if(c.lastHp!=null&&e.hp<c.lastHp&&e.dead<=0)ctx.fx.burst(e.x,1.1,e.z,0xffffff,6,4,.1,.25,1);
      if(c.lastCd!=null&&e.cd>c.lastCd+.05)ctx.fx.burst(e.x+Math.sin(e.ry)*1.1,1.05,e.z+Math.cos(e.ry)*1.1,W2[e.w]?W2[e.w].col:0xffffff,3,2,.09,.12,.5);
      c.lastHp=e.hp;c.lastCd=e.cd;
      if(e.dead>0){c.g.visible=false;c.g.position.set(e.x,0,e.z);return}
      c.g.visible=!(e.inv>.2&&Math.floor(now*10)%2);
      driveCharacter(ctx,c,e,dt,{dustColor:v.M.kind==="ruins"?0xe0c090:0xc9d3f0});
      c.inner.scale.set(1,e.dash>0?.85:1,e.dash>0?1.25:1);
      c.mat.emissive.setHex(e.hf>0?0xffffff:0x000000);c.mat.emissiveIntensity=e.hf>0?.7:0;
      if(c.gw!==e.w){c.gw=e.w;const sc={blaster:[1,1,1],smg:[1,1,.8],shotgun:[1.4,1.2,1.25],rail:[.9,.9,1.8],rocket:[1.9,1.9,1.4]}[e.w];c.gun.scale.set(...sc);c.gun.material.color.setHex(e.w==="blaster"?0x1a2040:W2[e.w].col).multiplyScalar(e.w==="blaster"?1:.6)}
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
      if(!m){m=new THREE.Mesh(v.bulletG,v.bulletM[b.w]);const sc={blaster:[1,1,2.4],smg:[.6,.6,2],shotgun:[.55,.55,1.4],rail:[.5,.5,8],rocket:[1.5,1.5,2.4]}[b.w];m.scale.set(...sc);ctx.match.add(m);v.bullets.set(b.id,m);m.position.set(b.x,1.05,b.z)}
      m.position.x+=(b.x-m.position.x)*k;m.position.z+=(b.z-m.position.z)*k;m.position.y=1.05;m.rotation.y=Math.atan2(b.vx,b.vz);
      if(b.w==="rocket"&&Math.random()<.6)ctx.fx.burst(m.position.x,1.05,m.position.z,0x888888,1,.6,.18,.5,.3);
    }
    for(const [id,m] of v.bullets)if(!seen.has(id)){ctx.fx.burst(m.position.x,1.05,m.position.z,0xffffff,3,2.5,.08,.18,.6);ctx.match.remove(m);v.bullets.delete(id)}
  }
});
