import {startGame,THREE,COLORS,makeCharacter,animateCharacter,makeCoin,makeTree,canvasTex,rand} from "./engine3d.js?v=35";
const LANE=2.4,GRAV=28,JV=9.8,TILE=4,POOL=48;
const MAPS=[
  {name:"Clouds",sky:[0x1c2a6a,0x8aa8f0,0x4a5aa0],stars:.5,moon:0xfff1cf,sun:0xfff0dc,sunI:2.4,fog:[45,160],tile:[0x2f4489,0x34509b],line:0x8ab4ff,edge:0xff7a59,deco:"clouds"},
  {name:"Sunset",sky:[0x3a1a5a,0xffa060,0x5a2a4a],stars:.1,sun:0xffb07a,sunI:2.6,hemi:[0xffd8b0,0x4a2a3a],hemiI:.7,fog:[50,170],tile:[0x7a3a5a,0x8a4468],line:0xffd84a,edge:0xffd84a,deco:"islands"},
  {name:"Space",sky:[0x020210,0x10103a,0x020208],stars:1,sun:0xc8d0ff,sunI:2,hemi:[0x8a9aff,0x100820],fog:[60,200],tile:[0x14183a,0x1a1f48],line:0x4ff3ff,edge:0xff4fd8,deco:"space"}
];
const pick=a=>a[Math.floor(Math.random()*a.length)];
const shuffle=a=>a.map(v=>[Math.random(),v]).sort((x,y)=>x[0]-y[0]).map(v=>v[1]);
function gen(s){
  while(s.nz<s.z+160){
    const r=Math.random(),z=s.nz,gap=s.sp*.25;
    if(r<.15){
      const z0=Math.ceil(z/TILE)*TILE;s.gaps.push([z0,z0+TILE]);
      const l=pick([-1,0,1]);[[z0-.5,1.6],[z0+2,2.8],[z0+4.5,1.6]].forEach(([cz,y])=>s.it.push({id:s.nid++,k:"c",l,z:cz,y}));
      s.nz=z0+TILE+12+Math.random()*4+gap;
    }else if(r<.42){
      const lanes=shuffle([-1,0,1]).slice(0,Math.random()<.45?1:2);
      lanes.forEach(l=>s.it.push({id:s.nid++,k:"t",l,z}));
      const free=[-1,0,1].filter(l=>!lanes.includes(l));
      if(Math.random()<.6){const l=pick(free);[-3,0,3].forEach(d=>s.it.push({id:s.nid++,k:"c",l,z:z+d,y:.9}))}
      s.nz=z+11+Math.random()*6+gap;
    }else if(r<.62){
      const lanes=Math.random()<.5?[-1,0,1]:shuffle([-1,0,1]).slice(0,2);
      lanes.forEach(l=>s.it.push({id:s.nid++,k:"l",l,z}));
      s.it.push({id:s.nid++,k:"c",l:pick(lanes),z,y:2.4});
      s.nz=z+11+Math.random()*5+gap;
    }else if(r<.8&&s.z>60){
      const lanes=Math.random()<.4?[-1,0,1]:shuffle([-1,0,1]).slice(0,2);
      lanes.forEach(l=>s.it.push({id:s.nid++,k:"b",l,z}));
      s.it.push({id:s.nid++,k:"c",l:pick(lanes),z,y:.45});
      s.nz=z+12+Math.random()*5+gap;
    }else{
      const l=pick([-1,0,1]);for(let n=0;n<5;n++)s.it.push({id:s.nid++,k:"c",l,z:z+n*2,y:.9});
      s.nz=z+14+gap;
    }
  }
}
const best=()=>{try{return+localStorage.getItem("runner-best")||0}catch(e){return 0}};

startGame({
  id:"runner",title:"Sky Runner",maxPlayers:1,online:false,hasBots:false,actLabel:"Jump",maps:MAPS,
  howTo:"Race along a path floating in the sky. Switch lanes to dodge tall blocks, jump over low walls and gaps, slide under bars, and grab coins. It keeps getting faster.",
  controls:"A and D (or arrows) switch lanes. W or Space jumps. S slides.",
  idleCam:{r:13,y:6,z:-14},
  init(){const s={t:0,over:false,z:0,x:0,lane:0,y:0,vy:0,sp:12,coins:0,cause:"",fall:false,sl:0,it:[],gaps:[],nz:34,nid:1,pix:0,pj:false,ps:false,land:0};gen(s);return s},
  step(s,dt,ins){
    s.t+=dt;if(s.t<2)return;
    const inp=ins[0];
    const ix=inp.x>.5?1:inp.x<-.5?-1:0;
    if(ix&&ix!==s.pix)s.lane=Math.max(-1,Math.min(1,s.lane+ix));s.pix=ix;
    const overGap=s.gaps.some(g=>s.z>g[0]+.35&&s.z<g[1]-.35);
    const ground=!s.fall&&!overGap&&s.y<=.001;
    const j=inp.act||inp.z<-.5,sl=inp.z>.5;
    if(j&&!s.pj&&ground){s.vy=JV;s.sl=0}
    if(sl&&!s.ps){if(ground)s.sl=.7;else if(s.vy>-12)s.vy=-16}
    s.pj=j;s.ps=sl;if(s.sl>0)s.sl-=dt;
    s.sp=Math.min(30,12+(s.t-2)*.22)*(s.wev==="turbo"?1.2:1);
    s.z+=s.sp*dt;
    s.x+=(s.lane*LANE-s.x)*Math.min(1,14*dt);
    const wasAir=s.y>.001;
    s.vy-=GRAV*(s.wev==="lowgrav"?.55:1)*dt;s.y+=s.vy*dt;
    if(overGap&&s.y<-.3)s.fall=true;
    if(!s.fall&&s.y<0){s.y=0;s.vy=0;if(wasAir)s.land=(s.land||0)+1}
    if(s.fall&&s.y<-7){s.over=true;s.cause="fell";return}
    for(const it of s.it){
      const dz=it.z-s.z;if(Math.abs(dz)>1.2)continue;
      const dx=Math.abs(it.l*LANE-s.x);
      if(it.k==="c"){if(!it.got&&Math.abs(dz)<.9&&dx<1.1&&Math.abs(s.y+(s.sl>0?.4:.9)-it.y)<1.3){it.got=true;s.coins++}}
      else if(dx<1.15&&Math.abs(dz)<.7){
        if(it.k==="t"||(it.k==="l"&&s.y<.95)||(it.k==="b"&&s.sl<=0&&s.y<1.5)){s.over=true;s.cause="crash";return}
      }
    }
    s.it=s.it.filter(it=>!it.got&&it.z>s.z-10);
    s.gaps=s.gaps.filter(g=>g[1]>s.z-30);
    gen(s);
  },
  bot(){return{x:0,z:0,act:false}},
  focus(s){return{x:s.x,y:0,z:-s.z}},
  camera(ctx,s,me,dt){
    const c=ctx.camera,k=1-Math.exp(-6*dt);
    c.position.x+=(s.x*.55-c.position.x)*k;
    c.position.y+=((4.8+Math.max(-3,s.y)*.35)-c.position.y)*k;
    c.position.z=-s.z+9;
    c.lookAt(s.x*.75,1.3+Math.max(-3,s.y)*.2,-s.z-8);
    ctx.look.set(s.x,0,-s.z);
  },
  hud(s){return{rows:[{slot:0,text:Math.floor(s.z)+" m"}],timer:"Coins grabbed: "+s.coins,banner:s.t<1.2?"Ready…":s.t<2?"Go!":""}},
  highlight(s){return s.coins||0},
  results(){return[0]},
  summary(s){
    const m=Math.floor(s.z),b=Math.max(best(),m);
    try{localStorage.setItem("runner-best",b)}catch(e){}
    return{title:s.cause==="fell"?"You fell off!":"You crashed!",lines:["Distance: "+m+" m","Coins grabbed: "+s.coins,m>=b&&m>0?"New best distance!":"Best distance: "+b+" m"]};
  },
  reward(s){return Math.min(30,s.coins)},
  stats(s){return{win:0,dist:Math.floor(s.z)}},
  xp(s){return 10+Math.min(60,Math.floor(s.z/15))},
  createView(ctx,players,me,st){
    const M=MAPS[st.map]||MAPS[0],g=ctx.match,W=LANE*3+1.6;
    const tm=M.tile.map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.55,metalness:.1}));
    const lineM=new THREE.MeshStandardMaterial({color:M.line,emissive:M.line,emissiveIntensity:1.1});
    const edgeM=new THREE.MeshStandardMaterial({color:M.edge,emissive:M.edge,emissiveIntensity:1.3});
    const tileG=new THREE.BoxGeometry(W,1.2,TILE-.08),lineG=new THREE.BoxGeometry(.08,.02,TILE-.4),edgeG=new THREE.BoxGeometry(.22,.3,TILE-.08);
    const under=new THREE.ConeGeometry(W*.42,4,6),underM=new THREE.MeshStandardMaterial({color:M.deco==="space"?0x1a1a3a:0x2c2559,flatShading:true});
    const tiles=[];
    for(let i=0;i<POOL;i++){
      const t=new THREE.Group(),b=new THREE.Mesh(tileG,tm[0]);b.receiveShadow=true;t.add(b);
      [-LANE/2,LANE/2].forEach(x=>{const l=new THREE.Mesh(lineG,lineM);l.position.set(x,.61,0);t.add(l)});
      [-W/2,W/2].forEach(x=>{const e=new THREE.Mesh(edgeG,edgeM);e.position.set(x,.7,0);t.add(e)});
      if(M.deco!=="space"){const u=new THREE.Mesh(under,underM);u.rotation.x=Math.PI;u.position.y=-2.6;t.add(u)}
      t.userData.b=b;g.add(t);tiles.push(t);
    }
    const deco=[];
    for(let i=0;i<50;i++){
      const d=new THREE.Group();
      if(M.deco==="space"){
        if(i%5===0){const r=rand(3,9),pl=new THREE.Mesh(new THREE.SphereGeometry(r,24,16),new THREE.MeshStandardMaterial({color:pick([0xff7a59,0x8ab4ff,0xb48cff,0x3ddc97,0xffc857]),roughness:.7}));d.add(pl);if(Math.random()<.5){const ring=new THREE.Mesh(new THREE.RingGeometry(r*1.3,r*1.9,40),new THREE.MeshBasicMaterial({color:0xe0d0ff,side:THREE.DoubleSide,transparent:true,opacity:.55}));ring.rotation.x=1.2;d.add(ring)}}
        else{const a=new THREE.Mesh(new THREE.DodecahedronGeometry(rand(.6,1.8),0),new THREE.MeshStandardMaterial({color:0x5a5a7a,flatShading:true,roughness:.9}));a.rotation.set(rand(0,3),rand(0,3),0);d.add(a)}
      }else if(i%2){
        const m=new THREE.MeshStandardMaterial({color:M.deco==="islands"?0xffd0c0:0xdfe7ff,roughness:1,transparent:true,opacity:.85});
        for(let n=0;n<3;n++){const c=new THREE.Mesh(new THREE.SphereGeometry(rand(1.4,3),14,10),m);c.position.set(n*1.8-1.8,rand(0,.6),rand(-.5,.5));c.scale.y=.6;d.add(c)}
      }else{
        const r=rand(1,3.2),m=new THREE.Mesh(new THREE.ConeGeometry(r,r*2.4,6),new THREE.MeshStandardMaterial({color:0x37306e,flatShading:true}));m.rotation.x=Math.PI;m.position.y=-r*1.2;
        const c=new THREE.Mesh(new THREE.CylinderGeometry(r,r,r*.3,6),new THREE.MeshStandardMaterial({color:M.deco==="islands"?0xe8c27a:0x3ddc97,flatShading:true}));d.add(m,c);
        if(M.deco==="islands"&&Math.random()<.7){const tr=makeTree("palm",.6+r*.2);tr.position.y=r*.15;d.add(tr)}
      }
      const side=Math.random()<.5?-1:1;d.position.set(side*rand(9,M.deco==="space"?60:35),rand(-12,M.deco==="space"?20:8),-Math.random()*190);
      g.add(d);deco.push(d);
    }
    const tallG=new THREE.BoxGeometry(1.9,2.6,1.1),tallM=new THREE.MeshStandardMaterial({color:0xff7a59,roughness:.35,emissive:0x5a1a08});
    const capG=new THREE.BoxGeometry(1.96,.14,1.16),capM=new THREE.MeshStandardMaterial({color:0xffd9c9,emissive:0xff9a7a,emissiveIntensity:.9});
    const lowG=new THREE.BoxGeometry(2.1,.9,.45),lowM=new THREE.MeshStandardMaterial({color:0xffc857,roughness:.3,emissive:0x4a3000});
    const postG=new THREE.CylinderGeometry(.09,.09,2.2,8),barG=new THREE.BoxGeometry(2.2,.4,.3),barM=new THREE.MeshStandardMaterial({color:0x8ab4ff,emissive:0x3a64c0,emissiveIntensity:.8});
    const c=makeCharacter(COLORS[1],players[0].name,players[0].cos);c.label.visible=false;c.shadow.visible=false;c.ring.visible=false;g.add(c.g);
    return{tiles,tm,items:new Map(),c,deco,tallG,tallM,capG,capM,lowG,lowM,postG,barG,barM,M};
  },
  render(ctx,s,dt,v){
    const k0=Math.floor(s.z/TILE)-4;
    for(let n=0;n<POOL;n++){
      const k=k0+n,t=v.tiles[((k%POOL)+POOL)%POOL];
      t.position.set(0,-.6,-(k*TILE+TILE/2));
      t.visible=!s.gaps.some(gp=>k*TILE>=gp[0]&&k*TILE<gp[1]);
      t.userData.b.material=v.tm[((k%2)+2)%2];
    }
    const seen=new Set(),now=performance.now()/1000;
    for(const it of s.it){
      seen.add(it.id);let m=v.items.get(it.id);
      if(!m){
        if(it.k==="c")m=makeCoin(false);
        else if(it.k==="t"){m=new THREE.Group();const b=new THREE.Mesh(v.tallG,v.tallM);b.position.y=1.3;b.castShadow=true;const cp=new THREE.Mesh(v.capG,v.capM);cp.position.y=2.6;m.add(b,cp)}
        else if(it.k==="b"){m=new THREE.Group();[-1.05,1.05].forEach(x=>{const p=new THREE.Mesh(v.postG,v.barM);p.position.set(x,1.1,0);m.add(p)});const bar=new THREE.Mesh(v.barG,v.barM);bar.position.y=1.25;bar.castShadow=true;m.add(bar)}
        else{m=new THREE.Group();const b=new THREE.Mesh(v.lowG,v.lowM);b.position.y=.45;b.castShadow=true;m.add(b)}
        ctx.match.add(m);v.items.set(it.id,m);
      }
      m.position.set(it.l*LANE,it.k==="c"?it.y+Math.sin(now*4+it.id)*.1:0,-it.z);
      if(it.k==="c")m.rotation.y=now*4+it.id;
    }
    for(const [id,m] of v.items)if(!seen.has(id)){if(m.children.length===1&&s.t>2)ctx.fx.burst(m.position.x,m.position.y,m.position.z,0xffd84a,8,3,.1,.4,1.2);ctx.match.remove(m);v.items.delete(id)}
    const c=v.c;c.g.position.set(s.x,s.y,-s.z);c.g.rotation.y=Math.PI;
    const lean=(s.lane*LANE-s.x)*-.15;
    animateCharacter(c,s.t<2||s.over?0:s.sp*.45,dt,s.y>.05);
    c.inner.rotation.z=lean;
    c.inner.scale.set(1,s.sl>0?.55:1,s.sl>0?1.3:1);c.inner.rotation.x=s.sl>0?-.5:c.inner.rotation.x;
    if(v.land!==s.land){v.land=s.land;if(s.t>2)ctx.fx.burst(s.x,.1,-s.z,0xdfe7ff,10,3,.12,.4,.6)}
    if(s.sl>0&&Math.random()<.5)ctx.fx.burst(s.x,.1,-s.z+.4,v.M.line,1,1.5,.1,.3,.5);
    for(const d of v.deco){if(d.position.z>-s.z+20)d.position.z-=190;if(v.M.deco==="space")d.rotation.y+=dt*.1}
  }
});
