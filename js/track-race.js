import {startGame,THREE,COLORS,ZERO,makeCharacter,animateCharacter,addClouds,makeTree,canvasTex,rand} from "./engine3d.js?v=35";
const LEN=150,LANES=[-4.5,-1.5,1.5,4.5],HURDLES=[22,44,66,88,110,132],VMAX=10.5,GRAV=24,JV=7.4;
const MAPS=[
  {name:"Stadium",sky:[0x0e1640,0x3a4a9a,0x1a1840],stars:.8,moon:0xfff1cf,sun:0xfff0dc,sunI:2.3,hemiI:.7,track:"#c2452f",lines:"#f4f0e8",ground:0x2f7a3a,kind:"stadium"},
  {name:"Park",sky:[0x3a8ad8,0xd6efff,0x8ab0d8],stars:0,sun:0xfff2d8,sunI:2.8,hemi:[0xeaf6ff,0x4a7a3a],hemiI:.85,fog:[70,240],exposure:.95,track:"#b8743c",lines:"#fff6e0",ground:0x4fae4a,kind:"park"},
  {name:"Beach",sky:[0x2a3a8a,0xffb48a,0x6a8ad0],stars:0,sun:0xffc89a,sunI:2.6,hemi:[0xffe0c8,0x8a7050],hemiI:.8,fog:[70,240],track:"#e2c98e",lines:"#ffffff",ground:0xead29a,kind:"beach"}
];

startGame({
  id:"track",title:"Track Race",maxPlayers:4,online:true,hasBots:true,rawBots:true,actLabel:"Jump",maps:MAPS,
  howTo:"A 150 meter hurdle race, just like gym class. Tap A and D one after the other as fast as you can to sprint, and jump over the hurdles. Clip a hurdle and you stumble.",
  controls:"Keyboard: tap A, D, A, D… to run and press W or Space to jump. No keyboard? Turn on the big on-screen buttons below.",
  tapPad:true,openHow:true,
  keyGuide:[[["A","then","D"],"Tap them one after the other, over and over, to run. Faster tapping = faster running."],[["←","then","→"],"The arrow keys work the same way."],[["W","/","Space"],"Jump over a hurdle."]],
  rules:["Everyone races 150 meters in their own lane. First to cross the finish line wins.","Pressing the same key twice in a row doesn't count. You have to switch between left and right.","There are 6 hurdles. Jump just before you reach one. If you clip it, you stumble and slow down.","The race ends when everyone finishes, or 8 seconds after the winner crosses.","Prizes: 1st 25 coins, 2nd 12, 3rd 6, 4th 2. You earn XP every race."],
  idleCam:{r:16,y:7,z:-10},
  camOffset:{y:0,z:0},
  init(players){return{t:0,over:false,fin1:0,e:players.map((p,i)=>({d:0,v:0,y:0,vy:0,heat:0,stun:0,lt:null,lj:null,fin:0,kn:HURDLES.map(()=>false),bt:0,btp:0,bjp:0,jerr:0,jh:-1}))}},
  step(s,dt,ins){
    s.t+=dt;
    s.e.forEach((e,i)=>{
      const inp=ins[i]||ZERO;
      if(e.lt==null){e.lt=inp.tp;e.lj=inp.jp}
      let td=Math.min(3,Math.max(0,inp.tp-e.lt)),jd=inp.jp-e.lj;e.lt=inp.tp;e.lj=inp.jp;
      if(s.t<3||e.fin){td=0;jd=0}
      if(e.stun>0){e.stun-=dt;td*=.3}
      e.heat+=td;e.heat-=e.heat*2.2*dt;
      const target=e.fin?2:VMAX*(s.wev==="turbo"?1.3:1)*Math.min(1,e.heat/4.6);
      e.v+=(target-e.v)*Math.min(1,(target>e.v?2.6:1.6)*dt);
      if(jd>0&&e.y<=0){e.vy=JV}
      e.vy-=GRAV*(s.wev==="lowgrav"?.5:1)*dt;e.y=Math.max(0,e.y+e.vy*dt);if(e.y<=0)e.vy=Math.max(0,e.vy);
      const prev=e.d;e.d+=e.v*dt;
      HURDLES.forEach((h,k)=>{if(!e.kn[k]&&prev<h&&e.d>=h&&e.y<.72){e.kn[k]=true;e.stun=.6;e.v*=.4;e.heat*=.4}});
      if(!e.fin&&e.d>=LEN){e.fin=Math.max(.01,s.t-3);if(!s.fin1)s.fin1=s.t}
    });
    if(s.e.every(e=>e.fin)||(s.fin1&&s.t>s.fin1+8)||s.t>90)s.over=true;
  },
  bot(s,i,sk,dt){
    const e=s.e[i];
    if(s.t>=3&&!e.fin){
      const rate={easy:6.2,normal:8.2,hard:9.8,extreme:11.2}[sk.id]*(.92+Math.sin(s.t*1.3+i)*.08);
      e.bt+=dt*rate;while(e.bt>=1){e.bt-=1;e.btp++}
      const k=HURDLES.findIndex(h=>h>e.d);
      if(k>=0){
        if(e.jh!==k){e.jh=k;e.done=false;e.jerr=(Math.random()*2-1)*(1-sk.iq)*2.2+(Math.random()<(1-sk.iq)*.25?9:0)}
        const dist=HURDLES[k]-e.d,ideal=e.v*.3+e.jerr;
        if(!e.done&&e.y<=0&&dist<=Math.max(.2,ideal)){e.bjp++;e.done=true}
      }
    }
    return{x:0,z:0,act:false,tp:e.btp,jp:e.bjp};
  },
  focus(s,me){return{x:LANES[me],y:0,z:-s.e[me].d}},
  camera(ctx,s,me,dt){
    const e=s.e[me],c=ctx.camera,k=1-Math.exp(-5*dt);
    const tx=LANES[me]*.55,ty=5.4,tz=-e.d+9.5;
    c.position.x+=(tx-c.position.x)*k;c.position.y+=(ty-c.position.y)*k;c.position.z+=(tz-c.position.z)*Math.min(1,k*2);
    c.lookAt(LANES[me]*.75,1,-e.d-7);
    ctx.look.set(LANES[me],0,-e.d);
  },
  hud(s,me){
    const order=s.e.map((e,i)=>i).sort((a,b)=>(s.e[a].fin&&s.e[b].fin)?s.e[a].fin-s.e[b].fin:s.e[a].fin?-1:s.e[b].fin?1:s.e[b].d-s.e[a].d);
    const e=s.e[me],place=order.indexOf(me)+1;
    const coach=s.t>=3&&!e.fin&&(s.t<9||e.v<3.5),alt=Math.floor(s.t*6)%2;
    const nextH=HURDLES.find(h=>h>e.d),near=nextH!=null&&nextH-e.d<Math.max(3,e.v*.6)&&s.t>3&&!e.fin;
    return{rows:order.map(i=>({slot:i,text:s.e[i].fin?s.e[i].fin.toFixed(2)+" s":Math.floor(s.e[i].d)+" m"})),
      timer:s.t<3?"0.00 s":(e.fin||s.t-3).toFixed(2)+" s",
      keys:near?{keys:["W","Space"],on:alt,label:"Jump!"}:coach?{keys:["A","D"],on:alt,label:"Tap back and forth!"}:null,
      tapHint:near?"Tap Jump!":coach?"Tap ◀ Left, then Right ▶, over and over!":null,
      banner:s.t<1?"On your marks":s.t<2?"Get set":s.t<3?"Ready…":s.t<4.2?"GO!":e.fin?"Finished! "+["1st","2nd","3rd","4th"][place-1]:e.stun>0?"Stumble!":""};
  },
  highlight(s,me){const m=s.e[me];return s.e.filter((o,j)=>j!==me&&o.d<m.d).length},
  results(s){return s.e.map((e,i)=>i).sort((a,b)=>(s.e[a].fin&&s.e[b].fin)?s.e[a].fin-s.e[b].fin:s.e[a].fin?-1:s.e[b].fin?1:s.e[b].d-s.e[a].d)},
  resultText(s,i){const e=s.e[i];return e.fin?e.fin.toFixed(2)+" s":Math.floor(e.d)+" m"},
  reward(s,me,rank){return[25,12,6,2][rank]||0},
  stats(s,me,rank){return{top2:rank<2?1:0}},
  createView(ctx,players,me,st){
    const M=MAPS[st.map]||MAPS[0],g=ctx.match;
    const trackTex=canvasTex((x,S)=>{
      x.fillStyle=M.track;x.fillRect(0,0,S,S);
      for(let k=0;k<6000;k++){x.fillStyle=`rgba(${Math.random()<.5?0:255},${Math.random()<.5?0:255},${Math.random()<.5?0:255},.05)`;x.fillRect(Math.random()*S,Math.random()*S,2,2)}
      x.fillStyle=M.lines;for(let l=0;l<=4;l++)x.fillRect(l*S/4-(l===4?6:0),0,6,S);
    },512,[1,LEN/8]);
    const track=new THREE.Mesh(new THREE.PlaneGeometry(12,LEN+40),new THREE.MeshStandardMaterial({map:trackTex,roughness:.9}));
    track.rotation.x=-Math.PI/2;track.position.set(0,.01,-(LEN/2)+10);track.receiveShadow=true;g.add(track);
    const gnd=new THREE.Mesh(new THREE.PlaneGeometry(400,500),new THREE.MeshStandardMaterial({color:M.ground,roughness:1}));gnd.rotation.x=-Math.PI/2;gnd.position.z=-LEN/2;gnd.receiveShadow=true;g.add(gnd);
    const lineTex=(fin)=>canvasTex((x,S)=>{if(fin){const n=8;for(let a=0;a<n*6;a++)for(let b=0;b<n;b++){x.fillStyle=(a+b)%2?"#111":"#fff";x.fillRect(a*S/(n*6),b*S/n,S/(n*6),S/n)}}else{x.fillStyle="#fff";x.fillRect(0,0,S,S)}},256);
    [[0,false],[LEN,true]].forEach(([d,fin])=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(12,fin?1.2:.25),new THREE.MeshStandardMaterial({map:lineTex(fin),roughness:.8}));m.rotation.x=-Math.PI/2;m.position.set(0,.02,-d);g.add(m)});
    const archM=new THREE.MeshStandardMaterial({color:0xff7a59,emissive:0xff5a35,emissiveIntensity:.6});
    [-6.5,6.5].forEach(x=>{const p=new THREE.Mesh(new THREE.BoxGeometry(.4,5,.4),archM);p.position.set(x,2.5,-LEN);p.castShadow=true;g.add(p)});
    const banner=new THREE.Mesh(new THREE.BoxGeometry(13.4,1.2,.3),new THREE.MeshStandardMaterial({map:canvasTex((x,S)=>{x.fillStyle="#ff7a59";x.fillRect(0,0,S,S);x.fillStyle="#fff";x.font="bold 120px sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText("FINISH",S/2,S/2)},512)}));
    banner.position.set(0,5,-LEN);g.add(banner);
    const hurdles=st.e.map(()=>[]);
    const hM=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.4}),hS=new THREE.MeshStandardMaterial({color:0xe8342c,roughness:.4});
    LANES.forEach((lx,li)=>HURDLES.forEach(h=>{
      const grp=new THREE.Group();
      [-1,1].forEach(s=>{const leg=new THREE.Mesh(new THREE.BoxGeometry(.08,.8,.08),hM);leg.position.set(s*1.1,.4,0);grp.add(leg);const foot=new THREE.Mesh(new THREE.BoxGeometry(.08,.06,.6),hM);foot.position.set(s*1.1,.03,.2);grp.add(foot)});
      const bar=new THREE.Mesh(new THREE.BoxGeometry(2.3,.22,.06),hS);bar.position.y=.75;grp.add(bar);
      grp.traverse(m=>{if(m.isMesh)m.castShadow=true});
      grp.position.set(lx,0,-h);g.add(grp);hurdles[li].push(grp);
    }));
    // scenery
    if(M.kind==="stadium"){
      const seatM=[0x2a3a7a,0x3a4a8a].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.8}));
      const crowdTex=canvasTex((x,S)=>{x.fillStyle="#1a2250";x.fillRect(0,0,S,S);for(let k=0;k<700;k++){x.fillStyle=["#ff7a59","#8ab4ff","#3ddc97","#ffc857","#ffffff","#ff86c8"][k%6];x.beginPath();x.arc(Math.random()*S,Math.random()*S,6,0,7);x.fill()}},512,[6,1]);
      [-1,1].forEach(side=>{for(let r=0;r<6;r++){const b=new THREE.Mesh(new THREE.BoxGeometry(2.2,1,LEN+60),r===5?new THREE.MeshStandardMaterial({map:crowdTex}):seatM[r%2]);b.position.set(side*(11+r*2.2),r*1+.5,-LEN/2);b.receiveShadow=true;g.add(b)}
        const crowd=new THREE.Mesh(new THREE.PlaneGeometry(LEN+60,6),new THREE.MeshStandardMaterial({map:crowdTex,side:THREE.DoubleSide}));crowd.rotation.y=Math.PI/2;crowd.position.set(side*21,6,-LEN/2);g.add(crowd);
        for(let k=0;k<4;k++){const pole=new THREE.Mesh(new THREE.CylinderGeometry(.25,.3,22,8),new THREE.MeshStandardMaterial({color:0x8a94b8,metalness:.6}));pole.position.set(side*24,11,-k*55+10);g.add(pole);const lamp=new THREE.Mesh(new THREE.BoxGeometry(3,1.6,.6),new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xfff6d8,emissiveIntensity:2.5}));lamp.position.set(side*24,22,-k*55+10);lamp.lookAt(0,0,-k*55);g.add(lamp)}});
    }else if(M.kind==="park"){
      for(let k=0;k<80;k++){const side=k%2?1:-1,tr=makeTree(k%5===0?"autumn":"round",rand(1.2,2.2));tr.position.set(side*rand(9,40),0,-rand(-20,LEN+30));g.add(tr)}
      const slideM=new THREE.MeshStandardMaterial({color:0xffc857}),bar=new THREE.MeshStandardMaterial({color:0x3b6fd8,metalness:.4});
      const play=new THREE.Group();[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>{const p=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,3,8),bar);p.position.set(a,1.5,b);play.add(p)});const deck=new THREE.Mesh(new THREE.BoxGeometry(2.2,.2,2.2),new THREE.MeshStandardMaterial({color:0xff7a59}));deck.position.y=2;play.add(deck);const sl=new THREE.Mesh(new THREE.BoxGeometry(1,.12,4),slideM);sl.position.set(0,1,2.8);sl.rotation.x=.5;play.add(sl);play.position.set(-13,0,-60);g.add(play);
      addClouds(g,16,{rMin:60,rMax:140,yMin:20,yMax:40});
    }else{
      const sea=new THREE.Mesh(new THREE.PlaneGeometry(400,500),new THREE.MeshStandardMaterial({color:0x2a8ac8,roughness:.15,metalness:.2}));sea.rotation.x=-Math.PI/2;sea.position.set(-215,-.3,-LEN/2);g.add(sea);
      for(let k=0;k<50;k++){const tr=makeTree("palm",rand(1,1.5));tr.position.set(rand(9,40),0,-rand(-20,LEN+30));tr.rotation.y=rand(0,6);g.add(tr)}
      for(let k=0;k<10;k++){const um=new THREE.Group();const pole=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,2.4,6),new THREE.MeshStandardMaterial({color:0xffffff}));pole.position.y=1.2;const top=new THREE.Mesh(new THREE.ConeGeometry(1.4,.6,10),new THREE.MeshStandardMaterial({color:[0xff7a59,0x8ab4ff,0xffc857][k%3]}));top.position.y=2.4;um.add(pole,top);um.position.set(-rand(9,14),0,-k*17);g.add(um)}
      addClouds(g,12,{rMin:60,rMax:140,yMin:20,yMax:40,color:0xffe0d0});
    }
    const chars=players.map((p,i)=>{const c=makeCharacter(COLORS[i],p.name,p.cos);c.g.rotation.y=Math.PI;c.label.scale.set(1.7,.42,1);c.label.position.y=2.75;g.add(c.g);return c});
    return{chars,hurdles,M};
  },
  render(ctx,s,dt,v){
    const k=1-Math.exp(-(ctx.client?14:40)*dt);
    s.e.forEach((e,i)=>{
      const c=v.chars[i],p=c.g.position;
      p.x=LANES[i];p.z+=(-e.d-p.z)*k;p.y+=(e.y-p.y)*k;
      animateCharacter(c,e.v,dt,e.y>.05);
      c.inner.rotation.z=e.stun>0?Math.sin(performance.now()/40)*.3:0;
      if(e.y<=0&&e.v>4){c.dust=(c.dust||0)-dt;if(c.dust<=0){c.dust=.1;ctx.fx.burst(p.x,.1,p.z+.3,v.M.kind==="beach"?0xf0deb0:0xe0a080,2,1.2,.1,.4,.6)}}
      e.kn.forEach((kn,h)=>{const hg=v.hurdles[i][h];if(kn&&!hg.userData.down){hg.userData.down=true;ctx.fx.burst(hg.position.x,.6,hg.position.z,0xffffff,8,3,.1,.4,1)}hg.rotation.x+=((kn?-1.35:0)-hg.rotation.x)*Math.min(1,dt*12)});
    });
  }
});
