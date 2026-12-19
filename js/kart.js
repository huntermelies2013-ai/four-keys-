// Kart Racer 3D: arcade kart racing with drifting, boosts and item boxes. Bots, online rooms, 3 tracks.
import {startGame,THREE,COLORS,ZERO,makeCharacter,animateCharacter,addClouds,addParticles,makeTree,canvasTex,rand} from "./engine3d.js?v=35";

const LAPS=3,W=7.5,N=480,VMAX=23,ACC=13,KR=1.15;
const ITEMS={boost:{n:"Boost",icon:"🚀"},shell:{n:"Shell",icon:"🐚"},banana:{n:"Banana",icon:"🍌"},shield:{n:"Shield",icon:"🛡️"},bolt:{n:"Lightning",icon:"⚡"}};
const MAPS=[
  {name:"Sunny Speedway",kind:"sunny",sky:[0x3a8ad8,0xd8f0ff,0x8ab0d8],stars:0,sun:0xfff2d8,sunI:2.6,hemi:[0xeaf6ff,0x4a7a3a],hemiI:.85,fog:[90,330],exposure:.95,
   ground:0x5aae4a,road:"#4a4e58",curb:["#e8453c","#ffffff"],
   pts:[[0,0],[45,-6],[82,10],[96,44],[80,78],[44,86],[22,62],[-6,58],[-34,82],[-70,74],[-86,40],[-70,10],[-38,-4]]},
  {name:"Desert Canyon",kind:"desert",sky:[0x4a6ab8,0xffd0a0,0xc89a70],stars:0,sun:0xffd8a8,sunI:2.8,hemi:[0xffe8c8,0x8a6040],hemiI:.8,fog:[90,320],exposure:.92,
   ground:0xd8a868,road:"#7a5a44",curb:["#ffd84a","#5a3a2a"],
   pts:[[0,0],[40,8],[70,-14],[100,-4],[106,32],[80,52],[86,84],[54,100],[20,82],[-10,96],[-46,86],[-58,52],[-36,30],[-54,6],[-30,-12]]},
  {name:"Neon City",kind:"neon",sky:[0x05061a,0x1a1250,0x05040f],stars:1,moon:0xffe6f2,sun:0xc8d4ff,sunI:1.4,hemi:[0x8a9cff,0x1a1030],hemiI:.55,fog:[80,300],fogColor:0x140c34,bloom:[.6,.32,.8],
   ground:0x0c0e22,road:"#191c34",curb:["#ff4fc8","#3de6d2"],
   pts:[[0,0],[55,-5],[90,15],[96,52],[72,74],[86,108],[52,128],[8,114],[-30,128],[-70,110],[-82,70],[-52,50],[-66,20],[-40,0]]}
];
const MODES=[
  {name:"Grand Prix",desc:"3 laps against 3 other racers. Grab item boxes, drift for boosts, and finish first.",players:4},
  {name:"Time Trial",desc:"Just you, no items. Race 3 laps and beat your best time on each track.",players:1}
];

/* ---------- track: a smooth closed loop through the map's points ---------- */
const TRACKS=[];
function track(map){
  if(TRACKS[map])return TRACKS[map];
  const pts=(MAPS[map]||MAPS[0]).pts,n=pts.length,P=[];
  const cr=(p0,p1,p2,p3,t)=>{const t2=t*t,t3=t2*t;return .5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t2+(-p0+3*p1-3*p2+p3)*t3)};
  for(let k=0;k<N;k++){const u=k/N*n,i=Math.floor(u),t=u-i,a=pts[(i-1+n)%n],b=pts[i],c=pts[(i+1)%n],d=pts[(i+2)%n];P.push({x:cr(a[0],b[0],c[0],d[0],t),z:cr(a[1],b[1],c[1],d[1],t)})}
  // even out the spacing
  const L=[0];for(let k=1;k<=N;k++){const a=P[k-1],b=P[k%N];L.push(L[k-1]+Math.hypot(b.x-a.x,b.z-a.z))}
  const total=L[N],Q=[];let j=0;
  for(let k=0;k<N;k++){const want=k/N*total;while(L[j+1]<want)j++;const f=(want-L[j])/((L[j+1]-L[j])||1),a=P[j],b=P[(j+1)%N];Q.push({x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f})}
  Q.forEach((p,k)=>{const a=Q[(k-1+N)%N],b=Q[(k+1)%N];const tx=b.x-a.x,tz=b.z-a.z,m=Math.hypot(tx,tz)||1;p.tx=tx/m;p.tz=tz/m;p.nx=p.tz;p.nz=-p.tx});
  // how sharp the track bends ahead (for bots)
  Q.forEach((p,k)=>{const b=Q[(k+18)%N];p.bend=Math.abs(Math.atan2(p.tx*b.tz-p.tz*b.tx,p.tx*b.tx+p.tz*b.tz))});
  const T={P:Q,len:total,step:total/N,boxes:[Math.round(N*.22),Math.round(N*.52),Math.round(N*.8)]};
  TRACKS[map]=T;return T;
}
function nearest(T,x,z,guess){let best=guess,bd=1e9;for(let o=-14;o<=14;o++){const k=(guess+o+N)%N,p=T.P[k],d=(p.x-x)**2+(p.z-z)**2;if(d<bd){bd=d;best=k}}return best}
function nearestAll(T,x,z){let best=0,bd=1e9;T.P.forEach((p,k)=>{const d=(p.x-x)**2+(p.z-z)**2;if(d<bd){bd=d;best=k}});return best}
const lateral=(T,k,x,z)=>{const p=T.P[k];return(x-p.x)*p.nx+(z-p.z)*p.nz};
const boxPos=(T,b)=>{const p=T.P[T.boxes[Math.floor(b/4)]],o=((b%4)-1.5)*3.2;return{x:p.x+p.nx*o,z:p.z+p.nz*o}};
const progOf=e=>e.lap*N+e.k;
function order(s){return s.e.map((e,i)=>i).sort((a,b)=>{const A=s.e[a],B=s.e[b];if(A.fin&&B.fin)return A.fin-B.fin;if(A.fin)return-1;if(B.fin)return 1;return progOf(B)-progOf(A)})}
function ev(s,type,x,z,o){s.evn=(s.evn||0)+1;s.ev.push({n:s.evn,type,x,z,...o});if(s.ev.length>24)s.ev.shift()}
function pickItem(place,n){const r=Math.random(),late=n>1?place/(n-1):0;
  if(late>.7)return r<.35?"boost":r<.6?"shell":r<.8?"bolt":"shield";
  if(late>.3)return r<.35?"boost":r<.65?"shell":r<.85?"banana":"shield";
  return r<.45?"banana":r<.7?"shell":r<.85?"shield":"boost"}
function spinOut(s,e,i,why){if(e.shield>0){e.shield=0;ev(s,"block",e.x,e.z,{slot:i});return false}e.spin=1.1;e.v*=.25;e.drift=0;e.charge=0;ev(s,"hit",e.x,e.z,{slot:i,why});return true}

const GAME={
  id:"kart",title:"Kart Racer",maxPlayers:4,online:true,hasBots:true,rawBots:true,actLabel:"Item",act2Label:"Drift",maps:MAPS,modes:MODES,introBeeps:true,endSound:"buzzer",
  howTo:"Race 3 laps around the track. Your kart drives itself forward: steer, drift around corners for a speed boost, and grab item boxes to slow down everyone else.",
  controls:"Keyboard: A / D or ← / → to steer, S or ↓ to brake, hold Shift (or E) to drift, Space to use your item.",
  keyGuide:[[["A","/","D"],"Steer left and right. Your kart speeds up by itself."],[["S"],"Brake or back up."],[["Shift","/","E"],"Hold while turning to drift. Hold it longer for a bigger boost when you let go (blue sparks, then orange)."],[["Space"],"Use your item."]],
  rules:["3 laps. First across the line after lap 3 wins.","Driving on the grass or sand slows you down a lot.","Drift: hold Shift while turning. Let go after blue sparks for a small boost, or after orange sparks for a big one.","Item boxes give you one item. Racers in the back get better items.","🚀 Boost: a burst of speed. 🐚 Shell: flies down the track and spins out the first racer it hits. 🍌 Banana: drop it behind you. 🛡️ Shield: blocks one hit. ⚡ Lightning: spins out everyone ahead of you.","Prizes: 1st 30 coins, 2nd 15, 3rd 8, 4th 3."],
  idleCam:{r:70,y:42},
  init(players,map,mode){
    const T=track(map),p0=T.P[0],grid=[[-1.6,-6],[1.6,-6],[-1.6,-12],[1.6,-12]];
    const s={t:0,over:false,mode,ev:[],evn:0,fin1:0,p:[],pid:0,bx:Array.from({length:12},()=>0),
      e:players.map((pl,i)=>{const g=grid[i]||[0,-18],x=p0.x+p0.tx*g[1]+p0.nx*g[0]*2.4,z=p0.z+p0.tz*g[1]+p0.nz*g[0]*2.4;
        return{h:!!pl.human,x,z,a:Math.atan2(p0.tx,p0.tz),v:0,k:nearestAll(T,x,z),lap:-1,fin:0,drift:0,charge:0,boost:0,spin:0,shield:0,item:null,pa:false,steer:0,hits:0,best:0,lapT:0,lastLap:0,off:false,bl:rand(-2.5,2.5)}})};
    s.e.forEach(e=>{if(e.k>N/2)e.lap=-1;else e.lap=0});
    return s;
  },
  step(s,dt,ins){
    const T=track(s.map),go=s.t>=3,trial=s.mode===1;
    s.t+=dt;
    s.bx=s.bx.map(t=>Math.max(0,t-dt));
    const ord=order(s),placeOf=i=>ord.indexOf(i);
    s.e.forEach((e,i)=>{
      const inp=ins[i]||ZERO;
      if(e.fin){e.v*=Math.pow(.4,dt);e.x+=Math.sin(e.a)*e.v*dt;e.z+=Math.cos(e.a)*e.v*dt;e.k=nearest(T,e.x,e.z,e.k);return}
      if(e.boost>0)e.boost-=dt;if(e.shield>0)e.shield-=dt;
      const lat=lateral(T,e.k,e.x,e.z);e.off=Math.abs(lat)>W;
      let max=VMAX*(s.wev==="turbo"?1.15:1)*(e.off?.5:1);
      if(e.boost>0)max=VMAX*1.45;
      const brake=inp.z>.4;
      if(e.spin>0){e.spin-=dt;e.v*=Math.pow(.15,dt);e.a+=dt*9}
      else if(go){
        const target=brake?(e.v>1?0:-6):max;
        e.v+=(target-e.v)*Math.min(1,(target>e.v?(e.boost>0?3:ACC/ Math.max(8,max)):3.2)*dt);
        // steering and drifting
        const sx=Math.max(-1,Math.min(1,inp.x));e.steer+=(sx-e.steer)*Math.min(1,dt*10);
        if(inp.act2&&!e.drift&&Math.abs(sx)>.3&&e.v>9&&!e.off){e.drift=Math.sign(sx);e.charge=0}
        if(e.drift&&(!inp.act2||e.v<6)){if(e.charge>1.8){e.boost=1.3;ev(s,"boost",e.x,e.z,{slot:i,big:1})}else if(e.charge>.8){e.boost=.7;ev(s,"boost",e.x,e.z,{slot:i})}e.drift=0;e.charge=0}
        const grip=Math.min(1,Math.abs(e.v)/7)*(e.v<0?-1:1);
        let turn=e.drift?(e.drift*.72+e.steer*.5)*2.3:e.steer*2.15;
        if(e.drift)e.charge+=dt*(.7+Math.abs(e.steer+e.drift)*.5);
        e.a-=turn*grip*dt;
        // items
        const press=!!inp.act&&!e.pa;e.pa=!!inp.act;
        if(press&&e.item){useItem(s,T,e,i,ord);e.item=null}
      }
      const fx=Math.sin(e.a),fz=Math.cos(e.a);
      e.x+=fx*e.v*dt;e.z+=fz*e.v*dt;
      // soft walls far off the road
      const k=nearest(T,e.x,e.z,e.k),l2=lateral(T,k,e.x,e.z);
      if(Math.abs(l2)>W+7){const p=T.P[k],push=Math.abs(l2)-(W+7);e.x-=p.nx*Math.sign(l2)*push;e.z-=p.nz*Math.sign(l2)*push;e.v*=Math.pow(.3,dt)}
      // laps: crossing the start line forwards
      if(e.k>N*.85&&k<N*.15){e.lap++;if(e.lap>=1){const lt=s.t-3-e.lastLap;e.lastLap=s.t-3;if(!e.best||lt<e.best)e.best=lt;if(e.lap<LAPS)ev(s,"lap",e.x,e.z,{slot:i,lap:e.lap})}}
      else if(e.k<N*.15&&k>N*.85)e.lap--;
      e.k=k;
      if(e.lap>=LAPS&&!e.fin){e.fin=Math.max(.01,s.t-3);if(!s.fin1)s.fin1=s.t;if(e.h&&!s.fh)s.fh=s.t;ev(s,"finish",e.x,e.z,{slot:i,place:placeOf(i)})}
      // item boxes
      if(!trial)for(let b=0;b<12;b++){if(s.bx[b]>0)continue;const q=boxPos(T,b);if((e.x-q.x)**2+(e.z-q.z)**2<2.6){s.bx[b]=3;if(!e.item){e.item=pickItem(placeOf(i),s.e.length);ev(s,"box",q.x,q.z,{slot:i})}}}
    });
    // kart bumps
    for(let a=0;a<s.e.length;a++)for(let b=a+1;b<s.e.length;b++){const A=s.e[a],B=s.e[b],dx=B.x-A.x,dz=B.z-A.z,d=Math.hypot(dx,dz);if(d<KR*2&&d>1e-4){const o=(KR*2-d)/2,nx=dx/d,nz=dz/d;A.x-=nx*o;A.z-=nz*o;B.x+=nx*o;B.z+=nz*o;A.v*=.97;B.v*=.97}}
    // shells and bananas
    s.p=s.p.filter(p=>{
      p.t-=dt;if(p.t<=0)return false;
      if(p.k==="shell"){
        p.i=(p.i+Math.max(1,Math.round(34*dt/T.step)))%N;const q=T.P[p.i];p.x=q.x+q.nx*p.o;p.z=q.z+q.nz*p.o;p.o*=Math.pow(.2,dt);
      }
      for(let i=0;i<s.e.length;i++){const e=s.e[i];if(e.fin||(p.owner===i&&p.age<.5))continue;if((e.x-p.x)**2+(e.z-p.z)**2<2.2){if(spinOut(s,e,i,p.k)&&p.owner!==i)s.e[p.owner].hits++;return false}}
      p.age+=dt;return true;
    });
    // the race goes on until every real player has crossed the line (bots that are still racing get placed by how far they got)
    const hum=s.e.filter(e=>e.h),done=hum.length?hum.every(e=>e.fin):s.e.every(e=>e.fin);
    if(done||(hum.length>1&&s.fh&&s.t>s.fh+60)||s.t>3+420)s.over=true;
  },
  bot(s,i,sk,dt){
    const T=track(s.map),e=s.e[i];
    if(s.t<3||e.fin)return ZERO;
    const speed={easy:.8,normal:.9,hard:.98,extreme:1.04}[sk.id]||.9;
    const look=Math.round(10+e.v*.55),p=T.P[(e.k+look)%N],tgt={x:p.x+p.nx*e.bl,z:p.z+p.nz*e.bl};
    const want=Math.atan2(tgt.x-e.x,tgt.z-e.z);let d=want-e.a;d=Math.atan2(Math.sin(d),Math.cos(d));
    const x=Math.max(-1,Math.min(1,-d*3));
    const bend=Math.max(T.P[e.k].bend,T.P[(e.k+8)%N].bend),lat=lateral(T,e.k,e.x,e.z);
    const vt=VMAX*speed*(bend>.45?Math.max(.55,1-(bend-.45)*.55):1)*(e.off?.5:1);
    const brake=e.v>vt+1.5;
    // drift on long bends (better bots more often), but not when sliding wide
    const wide=Math.abs(lat)>W*.55;
    const act2=!wide&&bend>.55&&e.v>12&&Math.random()<sk.iq*1.2&&(e.drift?e.charge<(sk.iq>.7?2:1.1):true);
    let act=false;
    if(e.item){
      const ord=order(s),pl=ord.indexOf(i);
      if(e.item==="boost"||e.item==="shield"||e.item==="bolt")act=Math.random()<.02+sk.iq*.03;
      else if(e.item==="shell")act=pl>0&&s.e.some((o,j)=>j!==i&&!o.fin&&progOf(o)>progOf(e)&&progOf(o)-progOf(e)<60);
      else if(e.item==="banana")act=s.e.some((o,j)=>j!==i&&progOf(e)>progOf(o)&&progOf(e)-progOf(o)<25)||Math.random()<.004;
      if(e.botPress){act=false;e.botPress=false}else if(act)e.botPress=true;
    }
    return{x,z:brake?.6:0,act,act2};
  },
  focus(s,me){const e=s.e[me];return{x:e.x,y:0,z:e.z}},
  camera(ctx,s,me,dt){
    const e=s.e[me],c=ctx.camera,k=1-Math.exp(-6*dt),fx=Math.sin(e.a),fz=Math.cos(e.a);
    const back=e.boost>0?8.2:7,tx=e.x-fx*back,tz=e.z-fz*back,ty=3.6;
    c.position.x+=(tx-c.position.x)*k;c.position.y+=(ty-c.position.y)*k;c.position.z+=(tz-c.position.z)*k;
    c.lookAt(e.x+fx*6,1.1,e.z+fz*6);ctx.look.set(e.x,0,e.z);
    const fov=e.boost>0?68:60;c.fov+=(fov-c.fov)*k;c.updateProjectionMatrix();
  },
  hud(s,me){
    const ord=order(s),e=s.e[me],trial=s.mode===1;
    const rows=ord.map(i=>{const o=s.e[i];return{slot:i,text:o.fin?o.fin.toFixed(2)+" s":"Lap "+Math.min(LAPS,Math.max(1,o.lap+1))+"/"+LAPS}});
    const t=Math.max(0,(e.fin||s.t-3));
    let banner="";if(s.t<1)banner="3";else if(s.t<2)banner="2";else if(s.t<3)banner="1";else if(s.t<4)banner="GO!";
    else if(e.fin)banner=trial?"Finished!":"Finished "+["1st","2nd","3rd","4th"][ord.indexOf(me)]+"!";
    else if(e.spin>0)banner="Spun out!";
    else if(e.lap===LAPS-1&&e.k<N*.06)banner="Final lap!";
    const status=[];if(!trial)status.push(e.item?ITEMS[e.item].icon+" "+ITEMS[e.item].n+" (Space)":"No item");
    if(e.shield>0)status.push("🛡️ Shield on");if(e.drift)status.push(e.charge>1.8?"🔥 Big boost ready":e.charge>.8?"💨 Boost ready":"Drifting…");
    if(trial&&e.best)status.push("Best lap "+e.best.toFixed(2)+" s");
    return{rows,timer:t.toFixed(2)+" s",banner,status,
      keys:s.t>3&&s.t<9&&!e.fin?{keys:["A","D","Shift","Space"],on:Math.floor(s.t*2)%4,label:"Steer, drift, use item"}:null,
      tapHint:s.t>3&&s.t<9?"Steer with the stick. Drift and Item buttons on the right.":null};
  },
  highlight(s,me){const e=s.e[me];return s.e.filter((o,j)=>j!==me&&progOf(o)<progOf(e)).length+e.hits*2},
  minimap(s,me){
    const T=track(s.map),dots=[];
    for(let k=0;k<N;k+=6)dots.push({x:T.P[k].x,z:T.P[k].z,r:.5,px:2,c:"rgba(255,255,255,.35)"});
    dots.push({x:T.P[0].x,z:T.P[0].z,r:.5,px:4,sq:true,c:"#ffffff"});
    s.e.forEach((e,i)=>dots.push({x:e.x,z:e.z,r:.5,px:i===me?6:4,c:"#"+COLORS[i].toString(16).padStart(6,"0"),me:i===me,dir:i===me?e.a:null}));
    let mx=1e9,Mx=-1e9,mz=1e9,Mz=-1e9;T.P.forEach(p=>{mx=Math.min(mx,p.x);Mx=Math.max(Mx,p.x);mz=Math.min(mz,p.z);Mz=Math.max(Mz,p.z)});
    return{size:Math.max(Mx-mx,Mz-mz)/2+8,center:{x:(mx+Mx)/2,z:(mz+Mz)/2},dots};
  },
  results(s){return order(s)},
  resultText(s,i){const e=s.e[i];return e.fin?e.fin.toFixed(2)+" s":"Lap "+Math.min(LAPS,Math.max(1,e.lap+1))},
  summary(s,me){
    if(s.mode!==1)return null;const e=s.e[me],key="kart-best-"+s.map;let best=0;try{best=+localStorage.getItem(key)||0}catch(x){}
    const t=e.fin;let lines=[t?"Time: "+t.toFixed(2)+" s":"You didn't finish."];
    if(t&&(!best||t<best)){try{localStorage.setItem(key,t.toFixed(2))}catch(x){}lines.push(best?"New best! Old best: "+best.toFixed(2)+" s":"First time on this track!")}else if(best)lines.push("Your best: "+best.toFixed(2)+" s");
    if(e.best)lines.push("Fastest lap: "+e.best.toFixed(2)+" s");
    return{title:"Time Trial",lines};
  },
  reward(s,me,rank){if(s.mode===1)return s.e[me].fin?10:0;return[30,15,8,3][rank]||0},
  xp(s,me,rank){if(s.mode===1)return 30;return 25+([35,18,10][rank]||5)},
  stats(s,me,rank){return{win:s.mode===0&&rank===0?1:0,hits:s.e[me].hits,laps:Math.max(0,Math.min(LAPS,s.e[me].lap))}},
  createView(ctx,players,me,st){return buildView(ctx,players,me,st)},
  render(ctx,s,dt,v,me){renderKart(ctx,s,dt,v,me)}
};

function useItem(s,T,e,i,ord){
  const it=e.item;
  if(it==="boost"){e.boost=1.25;ev(s,"boost",e.x,e.z,{slot:i,big:1})}
  else if(it==="shield"){e.shield=8;ev(s,"shield",e.x,e.z,{slot:i})}
  else if(it==="shell"){s.pid++;s.p.push({id:s.pid,k:"shell",i:(e.k+3)%N,o:lateral(T,e.k,e.x,e.z),x:e.x,z:e.z,owner:i,t:5,age:0});ev(s,"throw",e.x,e.z,{slot:i})}
  else if(it==="banana"){const fx=Math.sin(e.a),fz=Math.cos(e.a);s.pid++;s.p.push({id:s.pid,k:"banana",x:e.x-fx*2.4,z:e.z-fz*2.4,owner:i,t:40,age:0});ev(s,"drop",e.x,e.z,{slot:i})}
  else if(it==="bolt"){const my=ord.indexOf(i);ord.slice(0,my).forEach(j=>{const o=s.e[j];if(!o.fin&&spinOut(s,o,j,"bolt"))e.hits++});ev(s,"bolt",e.x,e.z,{slot:i})}
}

/* ---------- 3D view ---------- */
const Sm=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.75,...o});
const Glow=(c,i=1.6)=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:i,roughness:.4});
function ribbon(T,from,to,y,flip){
  // a strip along the track from lateral offset `from` to `to`
  const pos=[],uv=[],idx=[];
  for(let k=0;k<=N;k++){const p=T.P[k%N];[from,to].forEach((o,j)=>{pos.push(p.x+p.nx*o,y,p.z+p.nz*o);uv.push(j,k/N*T.len/8)})}
  for(let k=0;k<N;k++){const a=k*2,b=a+1,c=a+2,d=a+3;if(flip)idx.push(a,c,b,b,c,d);else idx.push(a,b,c,b,d,c)}
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  // make the faces point up
  if(g.attributes.normal.getY(0)<0){for(let k=0;k<idx.length;k+=3){const t=idx[k+1];idx[k+1]=idx[k+2];idx[k+2]=t}g.setIndex(idx);g.computeVertexNormals()}
  return g;
}
function makeKart(col){
  const g=new THREE.Group(),body=new THREE.Group();g.add(body);
  const paint=Sm(col,{roughness:.3,metalness:.35}),dark=Sm(0x1a1c24,{roughness:.6}),chrome=Sm(0xdfe4ec,{metalness:.9,roughness:.2});
  const add=(geo,m,x,y,z,r)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);if(r)o.rotation.set(...r);o.castShadow=true;body.add(o);return o};
  add(new THREE.BoxGeometry(1.5,.35,2.6),paint,0,.45,0);add(new THREE.BoxGeometry(1.2,.3,.9),paint,0,.72,1.05,[-.25,0,0]);
  add(new THREE.BoxGeometry(1.7,.14,.5),dark,0,.42,1.45);add(new THREE.BoxGeometry(1.8,.12,.45),paint,0,1.05,-1.25);
  [-.7,.7].forEach(x=>add(new THREE.BoxGeometry(.08,.5,.08),dark,x,.8,-1.2));
  add(new THREE.CylinderGeometry(.12,.16,.4,10),chrome,-.35,.55,-1.45,[Math.PI/2,0,0]);add(new THREE.CylinderGeometry(.12,.16,.4,10),chrome,.35,.55,-1.45,[Math.PI/2,0,0]);
  add(new THREE.TorusGeometry(.22,.05,6,16),dark,0,.95,.55,[-.9,0,0]);
  const wheels=[];[[-.85,.32,.85],[.85,.32,.85],[-.85,.36,-.85],[.85,.36,-.85]].forEach(([x,y,z],k)=>{const w=new THREE.Group();w.position.set(x,y,z);const t=new THREE.Mesh(new THREE.CylinderGeometry(y,y,.34,16),dark);t.rotation.z=Math.PI/2;t.castShadow=true;w.add(t);const h=new THREE.Mesh(new THREE.CylinderGeometry(y*.5,y*.5,.36,10),chrome);h.rotation.z=Math.PI/2;w.add(h);body.add(w);wheels.push(w)});
  const flame=new THREE.Mesh(new THREE.ConeGeometry(.22,1.1,10),new THREE.MeshBasicMaterial({color:0x6fd0ff,transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false}));flame.rotation.x=-Math.PI/2;flame.position.set(0,.55,-1.95);flame.visible=false;body.add(flame);
  const flame2=flame.clone();flame2.position.x=.35;flame.position.x=-.35;body.add(flame2);
  const shield=new THREE.Mesh(new THREE.SphereGeometry(1.9,24,16),new THREE.MeshStandardMaterial({color:0x7fe0ff,transparent:true,opacity:.22,emissive:0x3fa0d0,emissiveIntensity:.7,depthWrite:false}));shield.position.y=1;shield.visible=false;g.add(shield);
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1.9,3),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.3,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.03;g.add(shadow);
  return{g,body,wheels,flames:[flame,flame2],shield};
}
function buildView(ctx,players,me,st){
  const T=track(st.map),M=MAPS[st.map]||MAPS[0],g=ctx.match,anim=[];
  ctx.tick.push((dt,now)=>{for(const f of anim)f(dt,now/1000)});
  // ground
  const gt=canvasTex((x,S)=>{const c=new THREE.Color(M.ground);x.fillStyle="#"+c.getHexString();x.fillRect(0,0,S,S);for(let k=0;k<9000;k++){x.fillStyle=k%2?"rgba(0,0,0,.08)":"rgba(255,255,255,.07)";x.fillRect(Math.random()*S,Math.random()*S,3,3)}
    if(M.kind==="neon"){x.strokeStyle="rgba(90,120,255,.25)";x.lineWidth=2;for(let k=0;k<=8;k++){x.beginPath();x.moveTo(k*S/8,0);x.lineTo(k*S/8,S);x.moveTo(0,k*S/8);x.lineTo(S,k*S/8);x.stroke()}}},256,[90,90]);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(900,900),Sm(0xffffff,{map:gt,roughness:1}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;g.add(ground);
  // road
  const rt=canvasTex((x,S)=>{x.fillStyle=M.road;x.fillRect(0,0,S,S);for(let k=0;k<5000;k++){x.fillStyle=k%2?"rgba(255,255,255,.05)":"rgba(0,0,0,.12)";x.fillRect(Math.random()*S,Math.random()*S,2,2)}
    x.fillStyle=M.kind==="neon"?"rgba(255,255,255,.35)":"rgba(255,255,255,.7)";x.fillRect(S/2-4,0,8,S/2)},256);
  rt.wrapS=rt.wrapT=THREE.RepeatWrapping;
  const road=new THREE.Mesh(ribbon(T,-W,W,.03),Sm(0xffffff,{map:rt,side:THREE.DoubleSide,roughness:.85,...(M.kind==="neon"?{metalness:.3,roughness:.4}:{})}));road.receiveShadow=true;g.add(road);
  const ct=canvasTex((x,S)=>{for(let k=0;k<4;k++){x.fillStyle=M.curb[k%2];x.fillRect(0,k*S/4,S,S/4)}},64);ct.wrapS=ct.wrapT=THREE.RepeatWrapping;
  const curbM=M.kind==="neon"?new THREE.MeshStandardMaterial({map:ct,emissiveMap:ct,emissive:0xffffff,emissiveIntensity:1.2,side:THREE.DoubleSide}):Sm(0xffffff,{map:ct,roughness:.6,side:THREE.DoubleSide});
  [[-W-1.1,-W],[W,W+1.1]].forEach(([a,b])=>{const m=new THREE.Mesh(ribbon(T,a,b,.06),curbM);m.receiveShadow=true;g.add(m)});
  // start line + arch
  const p0=T.P[0],ang=Math.atan2(p0.tx,p0.tz);
  const chk=canvasTex((x,S)=>{const n=8;for(let a=0;a<n*4;a++)for(let b=0;b<n;b++){x.fillStyle=(a+b)%2?"#111":"#fff";x.fillRect(a*S/(n*4),b*S/n,S/(n*4),S/n)}},256);
  const line=new THREE.Mesh(new THREE.PlaneGeometry(W*2,1.6),Sm(0xffffff,{map:chk}));line.rotation.set(-Math.PI/2,0,ang);line.position.set(p0.x,.08,p0.z);g.add(line);
  const arch=new THREE.Group();arch.position.set(p0.x,0,p0.z);arch.rotation.y=ang;g.add(arch);
  const am=M.kind==="neon"?Glow(0xff4fc8,1.4):Sm(0xe8453c,{roughness:.5});
  [-W-1.6,W+1.6].forEach(x=>{const p=new THREE.Mesh(new THREE.BoxGeometry(.7,7,.7),am);p.position.set(x,3.5,0);p.castShadow=true;arch.add(p)});
  const ban=new THREE.Mesh(new THREE.BoxGeometry(W*2+4,1.6,.5),Sm(0xffffff,{map:canvasTex((x,S)=>{x.fillStyle=M.kind==="neon"?"#14102e":"#e8453c";x.fillRect(0,0,S,S);x.fillStyle="#fff";x.font="bold 92px sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText("KART RACER",S/2,S/2)},512)}));ban.position.y=7;arch.add(ban);
  // item boxes
  const qt=canvasTex((x,S)=>{const gr=x.createLinearGradient(0,0,S,S);gr.addColorStop(0,"#ff4fc8");gr.addColorStop(.5,"#ffd84a");gr.addColorStop(1,"#3de6d2");x.fillStyle=gr;x.fillRect(0,0,S,S);x.fillStyle="#fff";x.font="bold 90px sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText("?",S/2,S/2+6)},128);
  const boxM=new THREE.MeshStandardMaterial({map:qt,emissiveMap:qt,emissive:0xffffff,emissiveIntensity:.6,transparent:true,opacity:.9,roughness:.2});
  const boxes=[];for(let b=0;b<12;b++){const q=boxPos(T,b),m=new THREE.Mesh(new THREE.BoxGeometry(1.1,1.1,1.1),boxM);m.position.set(q.x,1.1,q.z);m.castShadow=true;g.add(m);boxes.push(m)}
  // scenery
  const near=(x,z,r)=>{for(let k=0;k<N;k+=4){const p=T.P[k];if((p.x-x)**2+(p.z-z)**2<r*r)return true}return false};
  const scatter=(n,r0,fn)=>{let tries=0,c=0;while(c<n&&tries<n*8){tries++;const p=T.P[Math.floor(Math.random()*N)],side=Math.random()<.5?1:-1,d=rand(W+4,r0),x=p.x+p.nx*side*d,z=p.z+p.nz*side*d;if(near(x,z,W+3))continue;fn(x,z,c++)}};
  if(M.kind==="sunny"){
    scatter(110,60,(x,z,k)=>{const t=makeTree(k%6?"round":k%12?"pine":"autumn",rand(1.4,2.6));t.position.set(x,0,z);g.add(t)});
    for(let k=0;k<3;k++){const p=T.P[Math.floor(N*(.1+k*.3))],side=k%2?1:-1;const st=new THREE.Group();st.position.set(p.x+p.nx*side*(W+9),0,p.z+p.nz*side*(W+9));st.rotation.y=Math.atan2(p.tx,p.tz)+(side>0?Math.PI/2:-Math.PI/2);
      const crowd=canvasTex((x,S)=>{x.fillStyle="#2a3a7a";x.fillRect(0,0,S,S);for(let q=0;q<500;q++){x.fillStyle=["#ff7a59","#8ab4ff","#3ddc97","#ffc857","#ffffff"][q%5];x.beginPath();x.arc(Math.random()*S,Math.random()*S,5,0,7);x.fill()}},256,[3,1]);
      for(let r=0;r<4;r++){const b=new THREE.Mesh(new THREE.BoxGeometry(24,1,2),r===3?Sm(0xffffff,{map:crowd}):Sm(r%2?0x3a4a8a:0x2a3a7a));b.position.set(0,r+.5,-r*2);st.add(b)}
      const roof=new THREE.Mesh(new THREE.BoxGeometry(25,.3,9),Sm(0xffffff));roof.position.set(0,6,-3);st.add(roof);g.add(st)}
    for(let k=0;k<14;k++){const a=k/14*Math.PI*2,d=rand(260,330);const h=new THREE.Mesh(new THREE.SphereGeometry(rand(40,70),16,10),Sm(0x5a9a4a,{roughness:1}));h.position.set(Math.sin(a)*d,-14,Math.cos(a)*d+40);h.scale.y=.45;g.add(h)}
    addClouds(g,18,{rMin:120,rMax:280,yMin:40,yMax:70});
  }else if(M.kind==="desert"){
    const rock=Sm(0xc0703a,{flatShading:true,roughness:1}),rock2=Sm(0xa85a2e,{flatShading:true,roughness:1});
    for(let k=0;k<18;k++){const a=k/18*Math.PI*2,d=rand(170,280),h=rand(25,70),w=rand(18,40);const m=new THREE.Mesh(new THREE.CylinderGeometry(w*.8,w,h,7),k%2?rock:rock2);m.position.set(Math.sin(a)*d+30,h/2,Math.cos(a)*d+45);g.add(m);const top=new THREE.Mesh(new THREE.CylinderGeometry(w*.82,w*.8,2,7),Sm(0xe8b070,{flatShading:true}));top.position.set(m.position.x,h+1,m.position.z);g.add(top)}
    const cact=(x,z,s)=>{const c=new THREE.Group(),m=Sm(0x3f8a4a,{roughness:.8});const t=new THREE.Mesh(new THREE.CapsuleGeometry(.45*s,3*s,6,10),m);t.position.y=1.9*s;t.castShadow=true;c.add(t);[-1,1].forEach(sd=>{const a=new THREE.Mesh(new THREE.CapsuleGeometry(.3*s,1.2*s,6,8),m);a.position.set(sd*.9*s,2.2*s+sd*.3*s,0);c.add(a);const j=new THREE.Mesh(new THREE.CapsuleGeometry(.3*s,.6*s,6,8),m);j.rotation.z=Math.PI/2;j.position.set(sd*.5*s,1.6*s+sd*.3*s,0);c.add(j)});c.position.set(x,0,z);c.rotation.y=Math.random()*6;g.add(c)};
    scatter(70,55,(x,z)=>cact(x,z,rand(.8,1.4)));
    scatter(40,40,(x,z)=>{const r=new THREE.Mesh(new THREE.DodecahedronGeometry(rand(1,3),0),rock);r.position.set(x,.5,z);r.castShadow=true;g.add(r)});
    addParticles(ctx,g,{n:160,box:[160,0,6,160],cx:20,cz:45,mode:"float",speed:1.5,sway:2,color:0xf0d0a0,size:.3,opacity:.5});
    addClouds(g,8,{rMin:140,rMax:260,yMin:50,yMax:80,color:0xfff0e0});
  }else{
    const win=()=>{const t=canvasTex((x,S)=>{x.fillStyle="#0a0c20";x.fillRect(0,0,S,S);const c=["#ffd890","#8ad4ff","#ff9ad8","#11152a","#11152a"];for(let i=0;i<16;i++)for(let j=0;j<16;j++){x.fillStyle=c[Math.floor(Math.random()*c.length)];x.fillRect(i*S/16+3,j*S/16+4,S/16-6,S/16-8)}},256);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t};
    const wt=[win(),win(),win()];
    scatter(90,70,(x,z,k)=>{const h=rand(14,60),w=rand(7,14),t=wt[k%3].clone();t.needsUpdate=true;t.repeat.set(Math.round(w/4),Math.round(h/5));const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,w),new THREE.MeshStandardMaterial({color:0x1a2040,map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.8,roughness:.6}));b.position.set(x,h/2,z);g.add(b);
      if(k%3===0){const r=new THREE.Mesh(new THREE.BoxGeometry(w+.2,.3,w+.2),Glow([0xff4fc8,0x3de6d2,0xffd84a][k%3?1:0],1.6));r.position.set(x,h,z);g.add(r)}});
    for(let k=0;k<N;k+=16){const p=T.P[k];[-1,1].forEach(sd=>{const x=p.x+p.nx*sd*(W+2.2),z=p.z+p.nz*sd*(W+2.2);const pole=new THREE.Mesh(new THREE.CylinderGeometry(.1,.12,6,6),Sm(0x3a4060,{metalness:.6}));pole.position.set(x,3,z);g.add(pole);const lamp=new THREE.Mesh(new THREE.SphereGeometry(.35,10,8),Glow(sd>0?0xff4fc8:0x3de6d2,2.4));lamp.position.set(x,6.1,z);g.add(lamp)})}
    addParticles(ctx,g,{n:220,box:[160,0,40,160],cx:10,cz:65,mode:"rise",speed:.5,color:0x6fe8ff,size:.3,additive:true,twinkle:true,opacity:.8});
  }
  const karts=players.map((p,i)=>{
    const k=makeKart(COLORS[i]),c=makeCharacter(COLORS[i],p.name,p.cos);
    c.g.scale.setScalar(.72);c.g.position.set(0,.35,-.25);c.shadow.visible=false;c.ring.visible=false;c.label.position.y=3.1;
    k.body.add(c.g);g.add(k.g);return{...k,c};
  });
  const items=new Map();
  return{T,karts,boxes,items,lastEv:st.evn||0,M};
}
function renderKart(ctx,s,dt,v,me){
  const T=v.T,smooth=Math.min(1,dt*(ctx.client?14:60));
  // events: sounds and bursts
  for(const E of s.ev)if(E.n>v.lastEv){v.lastEv=E.n;const at={x:E.x,z:E.z},mine=E.slot===me;
    if(E.type==="boost"){ctx.sfx("dash",{...at,vol:mine?.9:.5});ctx.fx.burst(E.x,.6,E.z,E.big?0xff9a3a:0x6fd0ff,16,5,.15,.4,1)}
    else if(E.type==="box"){ctx.sfx("power",{...at,vol:mine?.8:.4});ctx.fx.burst(E.x,1.1,E.z,0xffd84a,18,5,.14,.5,1.2)}
    else if(E.type==="hit"){ctx.sfx("smack",at);ctx.fx.burst(E.x,.8,E.z,0xffffff,20,6,.16,.5,1.2);if(mine){ctx.shake(.45);ctx.vignette(.5)}ctx.popText(E.x,2.6,E.z,E.why==="bolt"?"ZAP!":"SPIN!",0xff6a6a,mine)}
    else if(E.type==="block"){ctx.sfx("bump",at);ctx.popText(E.x,2.6,E.z,"BLOCKED",0x7fe0ff)}
    else if(E.type==="throw"||E.type==="drop")ctx.sfx("throw",{...at,vol:.6});
    else if(E.type==="bolt"){ctx.sfx("boom",{vol:.8});ctx.shake(.3)}
    else if(E.type==="shield")ctx.sfx("pick",at);
    else if(E.type==="lap"&&mine){ctx.sfx("coin");ctx.popText(E.x,2.6,E.z,E.lap===LAPS-1?"FINAL LAP":"LAP "+(E.lap+1),0xffd84a,true)}
    else if(E.type==="finish")ctx.sfx(mine?(E.place===0?"win":"go"):"beep",{...at,vol:mine?1:.4});
  }
  s.e.forEach((e,i)=>{
    const K=v.karts[i];if(!K)return;const g=K.g;
    if(K.init){g.position.x+=(e.x-g.position.x)*smooth;g.position.z+=(e.z-g.position.z)*smooth}else{g.position.set(e.x,0,e.z);K.init=true}
    let d=e.a-g.rotation.y;d=Math.atan2(Math.sin(d),Math.cos(d));g.rotation.y+=d*smooth;
    const lean=e.drift?e.drift*.25:-(e.steer||0)*.08;K.body.rotation.y+=((e.drift?-e.drift*.45:0)-K.body.rotation.y)*Math.min(1,dt*8);K.body.rotation.z+=(lean-K.body.rotation.z)*Math.min(1,dt*8);
    K.wheels.forEach((w,k)=>{w.children[0].rotation.x+=e.v*dt*2.5;if(k<2)w.rotation.y=(e.steer||0)*-.45});
    K.flames.forEach(f=>{f.visible=e.boost>0;if(e.boost>0){f.scale.set(1,.8+Math.random()*.6,1);f.material.color.setHex(e.boost>.8?0xff9a3a:0x6fd0ff)}});
    K.shield.visible=e.shield>0;if(K.shield.visible)K.shield.rotation.y+=dt;
    K.body.position.y=e.off&&e.v>3?Math.sin(performance.now()/40+i)*.05:0;
    animateCharacter(K.c,0,dt,false);
    if(i!==me){const cp=ctx.camera.position;K.c.label.visible=(cp.x-g.position.x)**2+(cp.z-g.position.z)**2>64}
    if(e.drift&&e.charge>.4&&Math.random()<.7){const fx=Math.sin(e.a),fz=Math.cos(e.a),col=e.charge>1.8?0xff9a3a:e.charge>.8?0x6fd0ff:0xffffff;[-1,1].forEach(sd=>ctx.fx.burst(e.x-fx*1+Math.cos(e.a)*sd*.8,.2,e.z-fz*1-Math.sin(e.a)*sd*.8,col,1,2.5,.1,.25,1.5))}
    if(e.off&&e.v>6&&Math.random()<.35)ctx.fx.burst(e.x,.2,e.z,v.M.kind==="desert"?0xe8c890:0x8ad06a,1,2,.12,.4,.6);
    if(i===me&&e.drift&&!v.drSnd){v.drSnd=1;ctx.sfx("spin",{vol:.35})}if(i===me&&!e.drift)v.drSnd=0;
  });
  // item boxes
  const now=performance.now()/1000;
  v.boxes.forEach((m,b)=>{const on=!(s.bx&&s.bx[b]>0);m.visible=on;m.rotation.y=now*1.4+b;m.rotation.x=now*.7;m.position.y=1.1+Math.sin(now*2+b)*.18});
  // shells and bananas
  const seen=new Set();
  for(const p of s.p||[]){seen.add(p.id);let m=v.items.get(p.id);
    if(!m){m=new THREE.Group();if(p.k==="shell"){const sh=new THREE.Mesh(new THREE.SphereGeometry(.55,16,10,0,Math.PI*2,0,Math.PI/2),Sm(0x3ddc6a,{roughness:.3}));sh.castShadow=true;m.add(sh);const rim=new THREE.Mesh(new THREE.TorusGeometry(.55,.1,6,20),Sm(0xffffff));rim.rotation.x=Math.PI/2;m.add(rim)}
      else{const b=new THREE.Mesh(new THREE.TorusGeometry(.45,.16,8,16,Math.PI*1.2),Sm(0xffd84a,{roughness:.5}));b.rotation.set(Math.PI/2,0,0);b.position.y=.25;b.castShadow=true;m.add(b)}
      ctx.match.add(m);v.items.set(p.id,m);m.position.set(p.x,.3,p.z)}
    m.position.x+=(p.x-m.position.x)*Math.min(1,dt*20);m.position.z+=(p.z-m.position.z)*Math.min(1,dt*20);m.position.y=.3;if(p.k==="shell")m.rotation.y+=dt*12}
  for(const [id,m] of v.items)if(!seen.has(id)){ctx.match.remove(m);v.items.delete(id)}
}

startGame(GAME);
