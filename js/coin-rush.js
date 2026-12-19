import {startGame,THREE,COLORS,ZERO,makeCharacter,driveCharacter,addRocks,addClouds,makeTree,makeCoin,canvasTex,steer,collideChars,pushOutCircle,clampBox,avoidPillars,norm,rand} from "./engine3d.js?v=34";
const H=14,SPEED=8.2,DUR=60,CR=.62;
const MAPS=[
  {name:"Plaza",sky:[0x101a48,0x3a5aa8,0x1a1640],stars:.8,moon:0xfff1cf,sun:0xffe9d0,sunI:2.2,
   pil:[[0,0,2.2],[-7,-6,1.3],[7,-6,1.3],[-7,6,1.3],[7,6,1.3]],floor:["#24346f","#2a3c7c","rgba(138,180,255,.28)"],wall:0x8ab4ff,kind:"plaza",rock:0x37306e,top:0xffc857},
  {name:"Garden",sky:[0x3a8ad8,0xcfeaff,0x8ab0d8],stars:0,sun:0xfff2d8,sunI:2.8,hemi:[0xeaf6ff,0x4a7a3a],hemiI:.8,fog:[70,220],exposure:.95,
   pil:[[-5,-5,1.5],[5,-5,1.5],[-5,5,1.5],[5,5,1.5],[0,-9,1.2],[0,9,1.2],[-9.5,0,1.2],[9.5,0,1.2]],floor:["#4fa84a","#58b553","rgba(255,255,255,.18)"],wall:0xf4f0e0,kind:"garden",rock:0x6a5a48,top:0x5ec85a},
  {name:"Neon City",sky:[0x05040f,0x2a0f4a,0x0a0418],stars:.5,sun:0xb48cff,sunI:1.6,hemi:[0x9a7aff,0x1a0a30],fog:[40,140],
   pil:[[-3.5,-3.5,.9],[3.5,-3.5,.9],[-3.5,3.5,.9],[3.5,3.5,.9],[-9,-9,.9],[9,-9,.9],[-9,9,.9],[9,9,.9],[0,-7,.9],[0,7,.9],[-7,0,.9],[7,0,.9]],floor:["#120a26","#160c2e","rgba(255,80,200,.45)"],wall:0xff4fd8,kind:"neon"}
];
const SP=[[-10,-10],[10,10],[-10,10],[10,-10]];
const P=s=>(MAPS[s.map]||MAPS[0]).pil;
const inPillar=(pil,x,z,pad)=>pil.some(p=>Math.hypot(x-p[0],z-p[1])<p[2]+pad);
function freeSpot(pil){for(let k=0;k<30;k++){const x=(Math.random()*2-1)*(H-1.5),z=(Math.random()*2-1)*(H-1.5);if(!inPillar(pil,x,z,.9))return[x,z]}return[2.5,11]}
function bump(s,a,b,nx,nz){
  a.hit=true;a.dash=0;a.vx*=.3;a.vz*=.3;b.vx+=nx*13;b.vz+=nz*13;b.stun=.6;
  const drop=Math.min(3,b.score);b.score-=drop;
  for(let k=0;k<drop;k++){
    const ang=Math.random()*Math.PI*2,r=2+Math.random()*1.6;
    let x=Math.max(-H+1,Math.min(H-1,b.x+Math.sin(ang)*r)),z=Math.max(-H+1,Math.min(H-1,b.z+Math.cos(ang)*r));
    if(inPillar(P(s),x,z,.6))[x,z]=freeSpot(P(s));
    s.c.push({id:s.nid++,x,z,v:1,pop:.4});
  }
}
const fmt=t=>{t=Math.max(0,Math.ceil(t));return Math.floor(t/60)+":"+String(t%60).padStart(2,"0")};

startGame({
  id:"coinrush",title:"Coin Rush",maxPlayers:4,online:true,hasBots:true,actLabel:"Bump",maps:MAPS,
  howTo:"Grab as many coins as you can in 60 seconds. Bump into rivals to knock their coins loose and steal them. Golden coins are worth 5.",
  controls:"Move with W A S D or the arrow keys. Press Space to bump.",
  init(players){return{t:0,over:false,nid:1,spawnT:0,goldT:10,c:[],e:players.map((p,i)=>({x:SP[i][0],z:SP[i][1],ry:Math.atan2(-SP[i][0],-SP[i][1]),vx:0,vz:0,stun:0,dash:0,cd:0,hit:false,score:0,tg:0,think:0}))}},
  step(s,dt,ins){
    const pil=P(s);s.t+=dt;
    if(s.t>=3+DUR){s.over=true;return}
    s.e.forEach((e,i)=>{
      const inp=s.t<3?ZERO:ins[i];
      if(inp.act&&e.cd<=0&&e.stun<=0){e.dash=.2;e.cd=1;e.hit=false;e.vx=Math.sin(e.ry)*18;e.vz=Math.cos(e.ry)*18}
      steer(e,inp,dt,{speed:SPEED});
      pil.forEach(p=>pushOutCircle(e,p[0],p[1],p[2],CR));clampBox(e,H,CR);
    });
    collideChars(s.e,CR,(a,b,nx,nz)=>{if(a.dash>0&&!a.hit)bump(s,a,b,nx,nz);if(b.dash>0&&!b.hit)bump(s,b,a,-nx,-nz)});
    if(s.t>=3){
      s.spawnT-=dt;if(s.spawnT<=0&&s.c.length<16){const[x,z]=freeSpot(pil);s.c.push({id:s.nid++,x,z,v:1,pop:0});s.spawnT=.45}
      s.goldT-=dt;if(s.goldT<=0&&!s.c.some(c=>c.v>1)){const[x,z]=freeSpot(pil);s.c.push({id:s.nid++,x,z,v:5,pop:0});s.goldT=12}
    }
    s.c=s.c.filter(c=>{
      if(c.pop>0){c.pop-=dt;return true}
      for(const e of s.e)if(Math.hypot(e.x-c.x,e.z-c.z)<(c.v>1?1.5:1.15)){e.score+=c.v;return false}
      return true;
    });
  },
  bot(s,i,sk){
    const e=s.e[i];if(s.t<3)return ZERO;
    let x=0,z=0;
    const rival=s.e.find((o,j)=>j!==i&&o.score>=4&&Math.hypot(o.x-e.x,o.z-e.z)<5);
    if(rival&&e.cd<=0&&Math.random()<sk.aggro){x=rival.x-e.x;z=rival.z-e.z}
    else{
      let best=null,bs=-1;
      for(const c of s.c){
        const d=Math.hypot(c.x-e.x,c.z-e.z);
        const smart=Math.random()<sk.iq;
        const contested=smart&&s.e.some((o,j)=>j!==i&&Math.hypot(c.x-o.x,c.z-o.z)<d*.6);
        const sc=(smart?c.v:1)/(d+2)*(contested?.4:1);if(sc>bs){bs=sc;best=c}
      }
      if(best){x=best.x-e.x;z=best.z-e.z}
    }
    [x,z]=norm(x,z);[x,z]=avoidPillars(e,x,z,P(s));
    let act=false;
    if(e.cd<=0)for(const [j,o] of s.e.entries()){
      if(j===i||o.score<2)continue;
      const dx=o.x-e.x,dz=o.z-e.z,d=Math.hypot(dx,dz);
      if(d<3.6&&(Math.sin(e.ry)*dx+Math.cos(e.ry)*dz)/d>.75&&Math.random()<sk.aggro){act=true;break}
    }
    return{x,z,act};
  },
  focus(s,me){const e=s.e[me],c=v=>Math.max(-H+6,Math.min(H-6,v));return{x:c(e.x),z:c(e.z)}},
  hud(s){
    return{rows:s.e.map((o,i)=>({slot:i,text:String(o.score)})).sort((a,b)=>+b.text-+a.text),
      timer:fmt(s.t<3?DUR:3+DUR-s.t),
      banner:s.t<3?String(Math.ceil(3-s.t)):s.t<3.7?"Go!":(3+DUR-s.t<=5?String(Math.ceil(3+DUR-s.t)):"")};
  },
  highlight(s,me){return s.e[me].score||0},
  results(s){return s.e.map((e,i)=>i).sort((a,b)=>s.e[b].score-s.e[a].score)},
  resultText(s,i){return s.e[i].score+" coins"},
  reward(s,me,rank){return Math.min(25,Math.floor(s.e[me].score/2))+(rank===0?10:0)},
  stats(s,me){return{coins:s.e[me].score}},
  createView(ctx,players,me,st){
    const M=MAPS[st.map]||MAPS[0],g=ctx.match;
    const tex=canvasTex((x,S)=>{
      const n=14,w=S/n;
      for(let a=0;a<n;a++)for(let b=0;b<n;b++){x.fillStyle=(a+b)%2?M.floor[0]:M.floor[1];x.fillRect(a*w,b*w,w,w)}
      if(M.kind==="garden")for(let k=0;k<2500;k++){x.fillStyle=`rgba(${30+Math.random()*40|0},${110+Math.random()*60|0},40,.5)`;x.fillRect(Math.random()*S,Math.random()*S,2,5)}
      x.strokeStyle=M.floor[2];x.lineWidth=M.kind==="neon"?3:2;
      for(let a=0;a<=n;a++){x.beginPath();x.moveTo(a*w,0);x.lineTo(a*w,S);x.moveTo(0,a*w);x.lineTo(S,a*w);x.stroke()}
      if(M.kind==="neon"){x.shadowColor="#ff4fd8";x.shadowBlur=20;x.strokeStyle="#ff4fd8";x.lineWidth=6;x.strokeRect(S*.3,S*.3,S*.4,S*.4)}
    },1024);
    const side=new THREE.MeshStandardMaterial({color:M.kind==="garden"?0x6a4a2a:0x1a2552});
    const floor=new THREE.Mesh(new THREE.BoxGeometry(H*2,1,H*2),[side,side,new THREE.MeshStandardMaterial({map:tex,roughness:M.kind==="neon"?.25:.85,metalness:M.kind==="neon"?.3:0}),side,side,side]);
    floor.position.y=-.5;floor.receiveShadow=true;g.add(floor);
    const base=new THREE.Mesh(new THREE.ConeGeometry(H*1.3,16,4),new THREE.MeshStandardMaterial({color:M.rock??0x1a1030,flatShading:true,roughness:.95}));
    base.rotation.set(Math.PI,Math.PI/4,0);base.position.y=-9;g.add(base);
    const wallM=new THREE.MeshStandardMaterial({color:M.wall,emissive:M.wall,emissiveIntensity:M.kind==="garden"?0:.9,roughness:.6});
    [[0,-H,H*2+.6,.4],[0,H,H*2+.6,.4],[-H,0,.4,H*2],[H,0,.4,H*2]].forEach(([px,pz,sx,sz])=>{const m=new THREE.Mesh(new THREE.BoxGeometry(sx,.7,sz),wallM);m.position.set(px,.35,pz);m.castShadow=true;g.add(m)});
    M.pil.forEach(p=>{
      if(M.kind==="garden"){
        const bush=new THREE.Mesh(new THREE.IcosahedronGeometry(p[2]*1.05,1),new THREE.MeshStandardMaterial({color:0x2f9a4a,flatShading:true,roughness:.85}));bush.position.set(p[0],p[2]*.75,p[1]);bush.scale.y=.85;bush.castShadow=true;g.add(bush);
        for(let k=0;k<5;k++){const f=new THREE.Mesh(new THREE.SphereGeometry(.13,8,6),new THREE.MeshStandardMaterial({color:[0xff6fa8,0xffd84a,0xffffff][k%3]}));const a=Math.random()*6;f.position.set(p[0]+Math.sin(a)*p[2]*.9,p[2]*(.7+Math.random()*.6),p[1]+Math.cos(a)*p[2]*.9);g.add(f)}
      }else if(M.kind==="neon"){
        const post=new THREE.Mesh(new THREE.CylinderGeometry(p[2]*.8,p[2],2.2,16),new THREE.MeshStandardMaterial({color:0x1a1030,roughness:.3,metalness:.5}));post.position.set(p[0],1.1,p[1]);post.castShadow=true;g.add(post);
        const col=[0xff4fd8,0x4ff3ff,0xffd84a][Math.abs(p[0]+p[1])%3|0];
        const band=new THREE.Mesh(new THREE.CylinderGeometry(p[2]*.85,p[2]*.85,.25,16),new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:2}));band.position.set(p[0],2.0,p[1]);g.add(band);
      }else{
        const m=new THREE.Mesh(new THREE.CylinderGeometry(p[2],p[2]*1.08,1.5,24),new THREE.MeshStandardMaterial({color:0x3a3f86,roughness:.6}));m.position.set(p[0],.75,p[1]);m.castShadow=m.receiveShadow=true;
        const c=new THREE.Mesh(new THREE.CylinderGeometry(p[2]*1.06,p[2]*1.06,.25,24),new THREE.MeshStandardMaterial({color:0xffc857,emissive:0xc98a12,emissiveIntensity:.8,metalness:.4}));c.position.set(p[0],1.6,p[1]);g.add(m,c);
      }
    });
    if(M.kind==="neon"){
      const winTex=canvasTex((x,S)=>{x.fillStyle="#0a0818";x.fillRect(0,0,S,S);for(let a=0;a<16;a++)for(let b=0;b<32;b++){if(Math.random()<.45){x.fillStyle=["#ffd84a","#4ff3ff","#ff4fd8","#ffffff"][Math.random()*4|0];x.globalAlpha=.4+Math.random()*.6;x.fillRect(a*32+8,b*16+4,14,8)}}x.globalAlpha=1},512);
      for(let k=0;k<40;k++){
        const h=rand(10,45),w=rand(5,10),b=new THREE.Mesh(new THREE.BoxGeometry(w,h,w),new THREE.MeshStandardMaterial({color:0x14102a,emissive:0xffffff,emissiveMap:winTex,emissiveIntensity:.9,roughness:.6}));
        const a=k/40*Math.PI*2+rand(-.05,.05),d=rand(32,60);b.position.set(Math.sin(a)*d,h/2-14,Math.cos(a)*d);g.add(b);
      }
    }else{
      addRocks(ctx,g,24,{rMin:26,rMax:64,yMin:-20,yMax:3,color:M.rock,top:M.top,tree:M.kind==="garden"?"blossom":null});
      if(M.kind==="garden")addClouds(g,14,{rMin:40,rMax:90,yMin:8,yMax:22});
    }
    const chars=players.map((p,i)=>{const c=makeCharacter(COLORS[i],p.name,p.cos);g.add(c.g);return c});
    return{chars,coins:new Map(),M};
  },
  render(ctx,s,dt,v){
    const now=performance.now()/1000;
    s.e.forEach((e,i)=>{
      const c=v.chars[i];
      if(e.dash>0&&!c.wd)ctx.fx.burst(e.x,.8,e.z,COLORS[i],8,4,.13,.3,.5);
      if(e.stun>.5&&!c.ws)ctx.fx.burst(e.x,1.3,e.z,0xffe07a,12,5,.12,.45,1.2);
      c.wd=e.dash>0;c.ws=e.stun>.5;
      if(c.lastScore!=null&&e.score>c.lastScore)ctx.fx.burst(e.x,1.4,e.z,0xffd84a,10,3,.1,.5,1.5);
      c.lastScore=e.score;
      driveCharacter(ctx,c,e,dt,{dustColor:v.M.kind==="garden"?0x9ad07a:0xc9d3f0});
      if(e.stun>0)c.inner.rotation.z=Math.sin(now*22)*.35;
      c.inner.scale.set(1,e.dash>0?.85:1,e.dash>0?1.25:1);
    });
    const seen=new Set();
    for(const c of s.c){
      seen.add(c.id);let m=v.coins.get(c.id);
      if(!m){m=makeCoin(c.v>1);ctx.match.add(m);v.coins.set(c.id,m)}
      const pop=Math.max(0,c.pop||0);
      m.position.set(c.x,(c.v>1?1.3:.8)+Math.sin(now*3+c.id)*.12+pop*4,c.z);m.rotation.y=now*3+c.id;
    }
    for(const [id,m] of v.coins)if(!seen.has(id)){ctx.match.remove(m);v.coins.delete(id)}
  }
});
