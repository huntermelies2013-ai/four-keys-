import {startGame,THREE,COLORS,ZERO,makeCharacter,driveCharacter,addRocks,addClouds,makeTree,canvasTex,steer,collideChars,norm,rand} from "./engine3d.js";
const R0=13,RMIN=5.5,SPEED=7.8,CR=.62;
const MAPS=[
  {name:"Sky Island",grip:13,hole:0,sky:[0x1a1650,0x5a4aa8,0x241a50],stars:.9,moon:0xfff1cf,sun:0xffe9d0,sunI:2.4,hemi:[0xc9d6ff,0x3a2a60],plat:0x3550a8,ring:0x4562c0,edge:0xff7a59,rock:0x3a3070,top:0x3ddc97,tree:"round"},
  {name:"Ice Rink",grip:3.2,hole:0,sky:[0x2a5a9a,0xbfe2ff,0x6a8cc0],stars:0,sun:0xffffff,sunI:2.6,hemi:[0xe8f4ff,0x7a9cc8],hemiI:.8,fog:[60,200],plat:0xcfeaff,ring:0x8ac4f0,edge:0x8ab4ff,rock:0x6d7fa8,top:0xf4f8ff,tree:"pine",snow:true,exposure:.95},
  {name:"Lava Ring",grip:13,hole:3.4,sky:[0x1a0508,0x8a2a10,0x300505],stars:.25,sun:0xffb07a,sunI:2.2,hemi:[0xffc9a0,0x501008],plat:0x3a2c3a,ring:0x52404e,edge:0xff5a1f,rock:0x2a1a20,top:0x5a3a3a,lava:true}
];
const spawn=i=>{const a=Math.PI/4+i*Math.PI/2;return{x:Math.sin(a)*7.5,z:Math.cos(a)*7.5,ry:a+Math.PI}};

startGame({
  id:"sumo",title:"Sumo Smash",maxPlayers:4,online:true,hasBots:true,actLabel:"Dash",maps:MAPS,
  howTo:"Shove everyone off the floating platform. Dash into players to send them flying. The platform shrinks as the round goes on, and the last one standing wins.",
  controls:"Move with W A S D or the arrow keys. Press Space to dash.",
  init(players,map){return{t:0,R:R0,over:false,out:[],e:players.map((p,i)=>({...spawn(i),y:0,vx:0,vz:0,vy:0,stun:0,dash:0,cd:0,hit:false,alive:true}))}},
  step(s,dt,ins){
    const M=MAPS[s.map]||MAPS[0];
    s.t+=dt;
    if(s.t>15)s.R=Math.max(RMIN,R0-(s.t-15)*.17);
    const hole=M.hole*s.R/R0;
    s.e.forEach((e,i)=>{
      if(!e.alive){e.vy-=30*dt;e.y+=e.vy*dt;e.x+=e.vx*dt;e.z+=e.vz*dt;return}
      const inp=s.t<3?ZERO:ins[i];
      if(inp.act&&e.cd<=0&&e.stun<=0){e.dash=.22;e.cd=1.1;e.hit=false;e.vx=Math.sin(e.ry)*19;e.vz=Math.cos(e.ry)*19}
      steer(e,inp,dt,{speed:SPEED,control:M.grip});
    });
    collideChars(s.e.filter(e=>e.alive),CR,(a,b,nx,nz)=>{
      if(a.dash>0&&!a.hit){b.vx+=nx*16;b.vz+=nz*16;b.stun=.55;a.hit=true;a.dash=0;a.vx*=.25;a.vz*=.25}
      if(b.dash>0&&!b.hit){a.vx-=nx*16;a.vz-=nz*16;a.stun=.55;b.hit=true;b.dash=0;b.vx*=.25;b.vz*=.25}
    });
    s.e.forEach((e,i)=>{const r=Math.hypot(e.x,e.z);if(e.alive&&(r>s.R+.35||(hole&&r<hole-.35))){e.alive=false;e.vy=hole&&r<hole?0:3;s.out.push(i)}});
    if(s.e.filter(e=>e.alive).length<=1||s.t>150)s.over=true;
  },
  bot(s,i,sk){
    const M=MAPS[s.map]||MAPS[0],e=s.e[i];if(!e.alive||s.t<3)return ZERO;
    const hole=M.hole*s.R/R0;
    let best=null,bs=-1e9;
    s.e.forEach((o,j)=>{if(j===i||!o.alive)return;const d=Math.hypot(o.x-e.x,o.z-e.z);
      const edge=Math.hypot(o.x,o.z)/s.R;const sc=-d+(Math.random()<sk.iq?edge*6:0);if(sc>bs){bs=sc;best=o}});
    let x=0,z=0,bd=1e9;
    if(best){bd=Math.hypot(best.x-e.x,best.z-e.z);x=(best.x-e.x)/bd;z=(best.z-e.z)/bd}
    if(Math.random()>sk.iq){x+=rand(-.8,.8);z+=rand(-.8,.8)}
    const r=Math.hypot(e.x,e.z)||1e-3,safe=s.R-(1.8+sk.iq*1.6);
    if(r>safe){const w=(r-safe)*(1+sk.iq*2);x-=e.x/r*w;z-=e.z/r*w}
    if(hole&&r<hole+2.2){const w=(hole+2.2-r)*(1+sk.iq*2);x+=e.x/r*w;z+=e.z/r*w}
    if(M.grip<6&&Math.hypot(e.vx,e.vz)>6&&r>s.R-4){x-=e.vx*.15;z-=e.vz*.15}
    [x,z]=norm(x,z);
    let act=false;
    if(best&&bd<4.4&&e.cd<=0){const dot=(Math.sin(e.ry)*(best.x-e.x)+Math.cos(e.ry)*(best.z-e.z))/bd;if(dot>.8&&Math.random()<sk.aggro)act=true}
    return{x,z,act};
  },
  focus(s,me){const e=s.e[me];return e.alive?{x:e.x*.85,z:e.z*.85}:{x:0,z:0}},
  hud(s,me){
    const e=s.e[me];
    return{rows:s.e.map((o,i)=>({slot:i,text:o.alive?"In":"Out",dim:!o.alive})),
      timer:s.t<15?"Shrinks in "+Math.ceil(15-s.t):"Shrinking!",
      banner:s.t<3?String(Math.ceil(3-s.t)):s.t<3.7?"Go!":!e.alive?"You're out! Watching the rest":""};
  },
  results(s){return[...s.e.map((e,i)=>i).filter(i=>s.e[i].alive),...s.out.slice().reverse()]},
  resultText(s,i){return s.e[i].alive?"Last one standing":"Knocked out"},
  reward(s,me,rank){return[25,10,5,0][rank]||0},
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
    const chars=players.map((p,i)=>{const c=makeCharacter(COLORS[i],p.name,p.cos);g.add(c.g);return c});
    return{plat,chars,M};
  },
  render(ctx,s,dt,v){
    const sc=s.R/R0;v.plat.scale.set(sc,1,sc);const now=performance.now();
    s.e.forEach((e,i)=>{
      const c=v.chars[i];
      if(e.dash>0&&!c.wd)ctx.fx.burst(e.x,.8,e.z,COLORS[i],10,4,.14,.35,.6);
      if(e.stun>.4&&!c.ws)ctx.fx.burst(e.x,1.3,e.z,0xfff2a8,14,5,.12,.45,1.2);
      if(!e.alive&&c.wa)ctx.fx.burst(c.g.position.x,0,c.g.position.z,v.M.lava?0xff8a3a:0xd6e2ff,18,4,.18,.7,1.5);
      c.wd=e.dash>0;c.ws=e.stun>.4;c.wa=e.alive;
      driveCharacter(ctx,c,e,dt,{y:e.y,speed:e.alive?Math.hypot(e.vx,e.vz):0,air:!e.alive,dustColor:v.M.snow?0xffffff:0xc9d3f0});
      if(e.stun>0)c.inner.rotation.z=Math.sin(now/45)*.35;
      c.inner.scale.set(1,e.dash>0?.82:1,e.dash>0?1.3:1);
      c.shadow.visible=c.ring.visible=e.alive;c.g.visible=e.y>-45;
    });
  }
});
