import {startGame,THREE,COLORS,ZERO,rand,makeCharacter,animateCharacter,makeLabel,canvasTex,makeTree,addClouds,addParticles} from "./engine3d.js?v=35";
import {drawChar,hexStr} from "./chars2d.js?v=35";
const CW=24,HOOPX=[2.2,21.8],RIM_Y=3.05,RIM_R=.27,BB_X=[1.55,22.45],BB_Y=[2.8,4.0],BR=.13;
const GP=20,JV=7.6,SPD=6.6,GB=9.8,DUR=120,WIN=21,THREE_D=6.75;
const TEAM_COL=[0xff7a59,0x8ab4ff],TEAM_NAME=["Home","Away"];
const MAPS=[
  {name:"Playground",sky:[0x3a8ad8,0xcfeaff,0x8ab0d8],stars:0,sun:0xfff2d8,sunI:2.6,hemi:[0xeaf6ff,0x5a6a5a],hemiI:.8,fog:[60,200],exposure:.95},
  {name:"School Gym",sky:[0x3a2c20,0x6a5440,0x3a2c20],stars:0,sun:0xfff0dc,sunI:1.6,hemi:[0xfff2e0,0x8a6a4a],hemiI:1.1,fog:[60,200]},
  {name:"Rooftop",sky:[0x060a24,0x2a2060,0x0a0820],stars:1,moon:0xfff1cf,sun:0xc8d0ff,sunI:1.5,hemi:[0x9aa8ff,0x201830],hemiI:.7,fog:[60,220]},
  {name:"Beach Court",sky:[0x3a4ab0,0xffb07a,0xff7a8a],stars:0,sun:0xffd0a0,sunI:2.4,hemi:[0xffe0c8,0x6a5a7a],hemiI:.85,fog:[70,240],exposure:.95},
  {name:"Snow Park",sky:[0x1a2a5a,0x8ab0e0,0x4a6a9a],stars:.4,moon:0xffffff,sun:0xdce8ff,sunI:1.8,hemi:[0xe0ecff,0x5a6a8a],hemiI:.85,fog:[50,200]}
];
const MODES=[
  {name:"2 on 2",desc:"You and a teammate against two rivals. First to 21, or the most points after 2 minutes.",players:4},
  {name:"1 on 1",desc:"Just you and one rival, full court. First to 15, or the most points after 90 seconds.",players:2},
  {name:"3-Point Contest",desc:"60 seconds, 5 racks of 5 balls from behind the arc. Each make is 1 point and the last ball on every rack is a 2-point money ball. Beat the 3 bots' scores to win.",players:1},
  {name:"Dunk Contest",desc:"3 dunks scored by 5 judges. Take off from farther away and spin in the air (Shift / E while jumping) for higher scores. Beat the bots' totals to win.",players:1},
  {name:"Tournament",desc:"Win 3 games of 2 on 2 in a row (to 11) against tougher and tougher teams: Quarterfinal, Semifinal, Final. Win it all for the Champion Trophy.",players:4}
];
const CONTEST=s=>s.mode===2||s.mode===3;
const RACK_D=[6.95,7.4,7.85,7.4,6.95],rackX=k=>HOOPX[1]-RACK_D[k];
const RN=["Quarterfinal","Semifinal","Final"],DIFFS=["easy","normal","hard","extreme"];
const tKey=()=>"fk-tourney-"+((typeof FK!=="undefined"&&FK.name())||"guest");
const tRound=()=>{try{return Math.min(2,Math.max(0,+(localStorage.getItem(tKey())||0)||0))}catch(e){return 0}};
const tSet=v=>{try{localStorage.setItem(tKey(),String(v))}catch(e){}};
const won=(s,me)=>{if(CONTEST(s))return s.rivals&&s.rivals.every(r=>s.score[0]>r.score);const t=team(me);return s.score[t]>s.score[1-t]};
function rivals(s){
  const names=["Bot Rex","Bot Pixel","Bot Echo"],d=Math.max(0,DIFFS.indexOf(s.diff));
  s.rivals=names.map(n=>{let sc;if(s.mode===2)sc=Math.round(Math.max(3,Math.min(30,[9,13,17,21][d]+gauss()*3)));else{sc=0;for(let k=0;k<3;k++)sc+=Math.round(Math.max(28,Math.min(50,[36,40,43,46][d]+gauss()*3)))}return{name:n,score:sc}});
}
function judge(s,e){
  const D=s.dk,dist=Math.min(4.5,D.jumpX||1),sp=Math.min(2,D.spins);
  const base=6.4+Math.max(0,dist-1.2)*.62+sp*.85+(D.turbo?.3:0)+(e.fire>0?.3:0);
  const js=[0,1,2,3,4].map(()=>Math.max(5,Math.min(10,Math.round(base+gauss()*.4))));
  return js;
}
const team=i=>i%2,atkHoop=t=>t===0?1:0;
const gauss=()=>(Math.random()+Math.random()+Math.random()-1.5)/.75;

function place(s,t){
  // team t gets the ball at its own end
  const back=t===0?4:20,dir=t===0?1:-1;
  s.e.forEach((e,i)=>{
    const mine=team(i)===t,first=i<2;e.turbo=false;
    e.x=mine?back+(first?0:dir*2.5):12+dir*(first?1.5:3.8);e.y=0;e.vx=e.vy=0;e.stun=0;e.face=dir*(mine?1:-1);
  });
  const h=t===0?0:1;s.ball={x:0,y:1,vx:0,vy:0,held:h,last:h,lastT:s.t,shooter:-1,team:t,pts:2,shotT:0,passTo:-1,scored:false};
}
function scored(s,i,t){
  s.e.forEach((o,j)=>{if(team(j)!==t){o.streak=0;o.fire=0}});
  if(i>=0){const e=s.e[i];e.streak++;if(e.streak>=3&&e.fire<=0){e.fire=30;ev(s,"fire",e.x,e.y+2.4,{slot:i})}}
}
function ev(s,type,x,y,extra){s.evn=(s.evn||0)+1;s.ev.push({n:s.evn,type,x,y,...extra});if(s.ev.length>8)s.ev.shift()}

startGame({
  id:"hoops",title:"Basketball Dunk",maxPlayers:4,online:true,hasBots:true,twoD:true,dual:true,actLabel:"Shoot",act2Label:"Turbo",maps:MAPS,modes:MODES,idleCam:{r:17,y:7},
  howTo:"Street basketball. Drive to the hoop and jump to dunk, pull up for threes, block shots, and steal. Hit three baskets in a row and you catch fire.",
  controls:"A and D move. W jumps. Space shoots (or dunks at the rim) and steals on defense. Hold Shift or E for turbo. S passes.",
  keyGuide:[[["A","D"],"Run left and right."],[["W"],"Jump. Jump near the rim with the ball to set up a dunk."],[["Space"],"Shoot, or dunk when you're up at the rim. On defense, it tries to steal."],[["Shift","/","E"],"Hold for turbo. Watch your stamina."],[["S"],"Pass to your teammate (2 on 2)."],[["V"],"Switch between the 2D and 3D view."]],
  rules:["Shots from beyond the 3-point line are worth 3. Everything else is worth 2.","Jump shots are most accurate right at the top of your jump. Shots with a defender in your face miss more.","Score 3 baskets in a row and you're on fire: your shots get way more accurate and dunks are worth 3, until the other team scores.","Turbo makes you faster but drains stamina. Let go to recharge.","If the score is tied when time runs out, the next basket wins."],
  init(players,map,mode){
    const s={t:0,over:false,mode,score:[0,0],win:mode===1?15:mode===4?11:WIN,clock:mode===1||mode===4?90:mode===2?60:DUR,pause:0,reset:-1,ot:false,ev:[],evn:0,
      e:players.map((p,i)=>({x:0,y:0,vx:0,vy:0,face:1,stun:0,cd:0,pj:false,pa:false,pp:false,pa2:false,pts:0,dunks:0,bot:!p.human,spot:i<2?5.2:7.4,st:100,streak:0,fire:0,spinT:0}))};
    place(s,0);
    if(mode===2){s.c3={rack:0,ball:0,wait:0,walk:false};s.e[0].x=rackX(0)}
    if(mode===3){s.dk={att:0,wait:0,spins:0,jumpX:0,turbo:false,best:0,last:null};s.e[0].x=8}
    if(mode===4)s.tr=tRound();
    return s;
  },
  step(s,dt,ins){
    s.t+=dt;
    const b=s.ball,live=s.t>=3&&s.pause<=0&&!s.over;
    if(CONTEST(s)&&!s.rivals)rivals(s);
    const heldBefore=b.held;
    if(s.mode===2&&live){
      const c=s.c3,e=s.e[0],raw=ins[0]||ZERO,tx=rackX(Math.min(4,c.rack));
      if(c.walk){if(Math.abs(tx-e.x)<.15&&e.y<=0){c.walk=false;e.vx=0;b.held=0;b.scored=false}ins=[{x:Math.sign(tx-e.x),z:0,act:false,act2:false}]}
      else ins=[{x:0,z:raw.z<-.5?-1:0,act:!!raw.act,act2:false}];
      s.clock-=dt;if(s.clock<=0){s.clock=0;s.over=true}
    }
    if(s.mode===3&&live){
      const D=s.dk,e=s.e[0],raw=ins[0]||ZERO;
      if(D.wait>0){D.wait-=dt;ins=[ZERO];if(D.wait<=0){if(D.att>=3){s.over=true}else{e.x=8;e.y=0;e.vx=0;e.vy=0;e.face=1;b.held=0;b.scored=false;D.spins=0;D.jumpX=0;D.inAir=false}}}
      else{
        if(e.y>0&&raw.act2&&!e.pa2&&e.spinT<=0&&b.held===0){e.spinT=.38;D.spins++;ev(s,"spin",e.x,e.y+1.2)}
        e.pa2=!!raw.act2;
        if(e.y>0)ins=[{x:raw.x,z:raw.z,act:raw.act,act2:false}];
      }
    }
    s.e.forEach(e=>{if(e.spinT>0)e.spinT-=dt});
    if(s.pause>0){s.pause-=dt;if(s.pause<=0&&s.reset>=0){place(s,s.reset);s.reset=-1}}
    if(live&&!s.ot&&!CONTEST(s)){s.clock-=dt;if(s.clock<=0){s.clock=0;if(s.score[0]!==s.score[1])s.over=true;else{s.ot=true;ev(s,"ot",12,4)}}}
    s.e.forEach((e,i)=>{
      const inp=live?ins[i]:ZERO,t=team(i),hk=atkHoop(t),hx=HOOPX[hk];
      if(e.stun>0)e.stun-=dt;if(e.cd>0)e.cd-=dt;if(e.fire>0)e.fire-=dt;
      const ground=e.y<=0,hold=b.held===i;
      e.turbo=!!inp.act2&&e.st>4&&Math.abs(inp.x)>.2;
      if(e.turbo)e.st=Math.max(0,e.st-38*dt);else e.st=Math.min(100,e.st+(inp.act2?6:20)*dt);
      const target=inp.x*SPD*(hold?.92:1)*(e.stun>0?.3:1)*(e.turbo?1.38:1)*(s.wev==="turbo"?1.25:1);
      e.vx+=(target-e.vx)*Math.min(1,(ground?14:4)*dt);
      if(Math.abs(inp.x)>.2)e.face=Math.sign(inp.x);
      const jump=inp.z<-.5,shoot=!!inp.act,pass=inp.z>.5;
      if(jump&&!e.pj&&ground&&e.stun<=0){e.vy=JV*(s.mode===3?1.2:1);if(s.mode===3&&hold){s.dk.jumpX=Math.abs(hx-e.x);s.dk.turbo=e.turbo;s.dk.spins=0}}
      e.vy-=GP*(s.wev==="lowgrav"?.5:1)*dt;e.y+=e.vy*dt;if(e.y<0){e.y=0;e.vy=0}
      e.x=Math.max(.4,Math.min(CW-.4,e.x+e.vx*dt));
      if(shoot&&!e.pa){
        if(hold){
          const d=Math.abs(hx-e.x);
          if(e.y>0&&d<1.2&&e.y+1.95>=RIM_Y-.3){
            const blocker=s.e.find((o,j)=>team(j)!==t&&o.y>.3&&Math.abs(o.x-e.x)<.9&&o.y>e.y-.25);
            if(blocker&&Math.random()<.5){b.held=-1;b.vx=-Math.sign(hx-e.x)*rand(3,5);b.vy=2;b.last=s.e.indexOf(blocker);b.lastT=s.t;ev(s,"block",blocker.x,blocker.y+2)}
            else if(s.mode===3){const js=judge(s,e),tot=js.reduce((a,c)=>a+c,0);s.score[0]+=tot;e.pts+=tot;e.dunks++;s.dk.best=Math.max(s.dk.best,tot);s.dk.att++;s.dk.last={js,tot};s.dk.wait=2.8;b.held=-1;b.x=hx;b.y=RIM_Y-.25;b.vx=0;b.vy=-4;b.scored=true;ev(s,"dunk",hx,RIM_Y,{team:0});ev(s,"judges",hx,RIM_Y+1,{js,tot});e.vy=Math.min(e.vy,1)}
            else{const pv=e.fire>0?3:2;e.dunks++;s.score[t]+=pv;e.pts+=pv;scored(s,i,t);b.held=-1;b.x=hx;b.y=RIM_Y-.25;b.vx=0;b.vy=-4;b.scored=true;b.last=i;b.lastT=s.t;ev(s,"dunk",hx,RIM_Y,{team:t});s.pause=1.3;s.reset=1-t;e.vy=Math.min(e.vy,1)}
          }else if(s.mode===3){
            if(e.y>0){const js=[0,1,2,3,4].map(()=>Math.round(rand(3,5)));const tot=js.reduce((a,c)=>a+c,0);s.score[0]+=tot;s.dk.att++;s.dk.last={js,tot,miss:true};s.dk.wait=2.8;b.held=-1;b.vx=-1.5;b.vy=3;b.x=e.x;b.y=e.y+1.9;b.scored=true;ev(s,"judges",hx,RIM_Y+1,{js,tot,miss:true})}
          }else{
            const bx=e.x+e.face*.3,by=e.y+1.95,dx=hx-bx,T=.72+Math.abs(dx)*.058;
            let err=.012+Math.abs(dx)*.0065;
            err*=e.y>0?(Math.abs(e.vy)<2.6?.5:.85):1;
            if(Math.abs(e.vx)>3)err*=1.3;
            if(s.e.some((o,j)=>team(j)!==t&&Math.abs(o.x-e.x)<1.3&&Math.sign(o.x-e.x)===Math.sign(dx)))err*=1.6;
            if(e.bot)err*=e.skillErr||1;
            if(e.fire>0)err*=.4;
            if(s.mode===2)err*=.5;
            b.held=-1;b.x=bx;b.y=by;b.vx=dx/T*(1+gauss()*err*1.4);b.vy=((RIM_Y+.05-by)/T+.5*GB*T)*(1+gauss()*err);
            b.shooter=i;b.team=t;b.pts=Math.abs(dx)>THREE_D?3:2;b.money=s.mode===2&&s.c3.ball===4;b.shotT=.45;b.last=i;b.lastT=s.t;b.passTo=-1;b.scored=false;
          }
        }else if(b.held>=0&&team(b.held)!==t&&e.cd<=0){
          const h=s.e[b.held];e.cd=.7;
          if(Math.abs(h.x-e.x)<1.15&&Math.abs(h.y-e.y)<1.3&&Math.random()<(e.bot?e.stealP||.3:.42)){b.held=i;b.last=i;b.lastT=s.t;ev(s,"steal",e.x,e.y+2.3);h.stun=.35}
        }
      }
      if(pass&&!e.pp&&hold&&s.e[i^2]){
        const m=s.e[i^2],bx=e.x+e.face*.3,by=e.y+1.4,dx=m.x-bx,T=.42+Math.abs(dx)*.03;
        b.held=-1;b.x=bx;b.y=by;b.vx=dx/T;b.vy=(m.y+1.3-by)/T+.5*GB*T;b.passTo=i^2;b.last=i;b.lastT=s.t;b.shotT=0;b.team=t;
      }
      e.pj=jump;e.pa=shoot;e.pp=pass;
    });
    // ball
    if(b.held>=0){
      const h=s.e[b.held];b.x=h.x+h.face*.45;b.y=h.y>.01?h.y+1.95:.5+Math.abs(Math.sin(s.t*9))*.55;b.vx=h.vx;b.vy=0;
    }else{
      const px=b.x,py=b.y;
      b.vy-=GB*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.shotT>0)b.shotT-=dt;
      if(b.y<BR){b.y=BR;if(b.vy<0)b.vy=-b.vy*.72;b.vx*=.93;if(Math.abs(b.vy)<.8)b.vy=0}
      if(b.x<BR||b.x>CW-BR){b.x=Math.max(BR,Math.min(CW-BR,b.x));b.vx*=-.6}
      BB_X.forEach(bx=>{if(b.y>BB_Y[0]-BR&&b.y<BB_Y[1]+BR&&(px-bx)*(b.x-bx)<=0){b.x=bx+Math.sign(px-bx||1)*(BR+.01);b.vx*=-.6}});
      HOOPX.forEach(hx=>[hx-RIM_R,hx+RIM_R].forEach(rx=>{
        const dx=b.x-rx,dy=b.y-RIM_Y,d=Math.hypot(dx,dy);
        if(d<BR+.03&&d>1e-4){const nx=dx/d,ny=dy/d;b.x=rx+nx*(BR+.03);b.y=RIM_Y+ny*(BR+.03);const vn=b.vx*nx+b.vy*ny;if(vn<0){b.vx-=1.55*vn*nx;b.vy-=1.55*vn*ny}}
      }));
      HOOPX.forEach((hx,k)=>{
        if(s.mode===2&&!b.scored&&py>=RIM_Y&&b.y<RIM_Y&&Math.abs(b.x-hx)<RIM_R-.03&&b.vy<0&&live){const pts=b.money?2:1;s.score[0]+=pts;s.e[0].pts+=pts;b.scored=true;ev(s,"score",hx,RIM_Y,{team:0,pts,money:!!b.money});return}
        if(CONTEST(s))return;
        if(!b.scored&&py>=RIM_Y&&b.y<RIM_Y&&Math.abs(b.x-hx)<RIM_R-.03&&b.vy<0&&live){
          const t=k===1?0:1,pts=b.team===t?b.pts:2;
          s.score[t]+=pts;b.scored=true;if(b.shooter>=0&&team(b.shooter)===t){s.e[b.shooter].pts+=pts;scored(s,b.shooter,t)}else scored(s,-1,t);
          ev(s,"score",hx,RIM_Y,{team:t,pts});s.pause=1.2;s.reset=1-t;
        }
      });
      if(b.shotT>0)s.e.forEach((o,j)=>{if(team(j)!==b.team&&o.y>.25&&Math.abs(b.x-o.x)<.55&&b.y>o.y+1&&b.y<o.y+2.5){b.vx=-b.vx*.35+rand(-1,1);b.vy=1.5;b.shotT=0;b.last=j;b.lastT=s.t;b.team=team(j);ev(s,"block",o.x,o.y+2.6)}});
      if(live&&!b.scored&&!CONTEST(s)){
        const all=s.e.map((_,k)=>k),order=b.passTo>=0?[b.passTo,...all]:all;
        for(const j of order){const o=s.e[j];if(o.stun>0||(j===b.last&&s.t-b.lastT<.35))continue;if(Math.abs(b.x-o.x)<.6&&b.y>o.y-.1&&b.y<o.y+2.3){b.held=j;b.passTo=-1;b.shotT=0;b.last=j;b.lastT=s.t;break}}
      }
    }
    if(s.mode===2&&live){
      const c=s.c3;
      if(heldBefore===0&&b.held===-1){c.ball++;c.wait=1.4}
      if(b.held<0&&!c.walk&&c.wait>0){c.wait-=dt;if(b.scored&&c.wait>.5)c.wait=.5;
        if(c.wait<=0){if(c.ball>=5){c.rack++;c.ball=0;if(c.rack>=5){s.over=true}else{c.walk=true;b.held=0}}else{b.held=0;b.scored=false}}}
    }
    if(CONTEST(s))return;
    if(s.score[0]>=s.win||s.score[1]>=s.win||(s.ot&&s.score[0]!==s.score[1]))s.over=true;
    if(s.t>400)s.over=true;
  },
  bot(s,i,sk){
    const e=s.e[i],b=s.ball;if(s.t<3||s.pause>0)return ZERO;
    e.skillErr={easy:1.9,normal:1.25,hard:.85,extreme:.55}[sk.id];e.stealP={easy:.15,normal:.28,hard:.42,extreme:.55}[sk.id];
    const t=team(i),hx=HOOPX[atkHoop(t)],dir=Math.sign(hx-e.x)||1,dhx=HOOPX[atkHoop(1-t)];
    let x=0,z=0,act=false;
    if(b.held===i){
      const d=Math.abs(hx-e.x);
      const blocker=s.e.find((o,j)=>team(j)!==t&&Math.sign(o.x-e.x)===dir&&Math.abs(o.x-e.x)<1.3);
      if(e.y>0){
        if(e.plan==="dunk"){x=dir*.5;if(d<1.2&&e.y>.8)act=true}
        else if(e.plan==="shot"&&(e.vy<1.6||e.y>1.1))act=true;
      }else{
        e.plan=null;
        if(d<1.9){e.plan="dunk";z=-1;x=dir*.6}
        else if(d>THREE_D+.15&&d<8.4&&Math.random()<(.05+.22*sk.iq)*(blocker?.4:1)){e.plan="shot";z=-1}
        else if(d>2.5&&d<5.8&&Math.random()<(.1+.14*sk.iq)*(blocker?.5:1)){e.plan="shot";z=-1}
        else if(blocker&&s.e[i^2]&&Math.random()<.25*sk.iq){z=1}
        else if(blocker&&Math.random()<.2){x=-dir}
        else x=dir;
      }
    }else if(s.e[i^2]&&b.held===(i^2)){
      const tx=hx-dir*e.spot;x=Math.abs(tx-e.x)>.4?Math.sign(tx-e.x):0;
    }else if(b.held>=0){
      const man=s.e[i^1],ddir=Math.sign(dhx-man.x)||1;
      if(b.held===(i^1)){
        const tx=man.x+ddir*.85;x=Math.abs(tx-e.x)>.2?Math.sign(tx-e.x):0;
        if(Math.abs(man.x-e.x)<1.1&&e.cd<=0&&Math.random()<sk.aggro*.55)act=true;
        if(man.y>.3&&Math.abs(man.x-e.x)<1.3&&e.y<=0&&Math.random()<sk.iq)z=-1;
      }else{const tx=man.x+ddir*1.6;x=Math.abs(tx-e.x)>.3?Math.sign(tx-e.x):0}
    }else{
      const mate=s.e[i^2]||e,mine=Math.abs(b.x-e.x),theirs=mate===e?1e9:Math.abs(b.x-mate.x);
      if(mine<=theirs||Math.random()>sk.iq){x=Math.abs(b.x-e.x)>.2?Math.sign(b.x-e.x):0;if(b.y>e.y+2.3&&Math.abs(b.x-e.x)<1.2&&e.y<=0)z=-1}
      else{const tx=(hx+dhx)/2;x=Math.sign(tx-e.x)*.5}
      if(b.shotT>0&&team(b.shooter)!==t&&Math.abs(b.x-e.x)<1.2&&e.y<=0&&Math.random()<sk.iq*.7)z=-1;
    }
    const act2=e.st>35&&Math.abs(x)>.5&&(b.held===i||b.held<0)&&Math.random()<sk.iq;
    return{x,z,act,act2};
  },
  focus(){return{x:0,z:0}},
  hud(s,me){
    const fmt=t=>{t=Math.max(0,Math.ceil(t));return Math.floor(t/60)+":"+String(t%60).padStart(2,"0")};
    const intro=s.t<1?"Ready…":s.t<2?"Set…":s.t<3?"Ball up!":s.t<3.6?"Go!":"";
    if(s.mode===2){const c=s.c3;return{rows:[{slot:0,text:s.score[0]+" pts"}],timer:fmt(s.clock),banner:intro||(c.walk?"Next rack!":""),
      status:c.rack<5?["Rack "+(c.rack+1)+" of 5","Ball "+Math.min(5,c.ball+1)+" of 5"+(c.ball===4?" · MONEY BALL (2 pts)":"")]:["Done!"]}}
    if(s.mode===3){const D=s.dk,L=D.last;return{rows:[{slot:0,text:s.score[0]+" pts"}],timer:"Dunk "+Math.min(3,D.att+(D.wait>0?0:1))+" of 3",
      banner:intro||(D.wait>0&&L?(L.miss?"Missed! ":"")+L.js.join("  ")+"  =  "+L.tot:""),
      status:["Total "+s.score[0],"Best "+D.best+"/50",D.spins?"Spins "+D.spins:"Jump far, spin with Shift / E, dunk with Space"]}}
    return{rows:s.e.map((e,i)=>({slot:i,text:e.pts+" pts"})),timer:(s.mode===4?RN[s.tr]+"   ":"")+(s.ot?"Overtime":fmt(s.clock)),
      banner:s.t<1?"Ready…":s.t<2?"Set…":s.t<3?"Ball up!":s.t<3.6?"Go!":"",
      status:["Turbo "+Math.round(s.e[me].st)+"%"].concat(s.e[me].fire>0?["ON FIRE "+Math.ceil(s.e[me].fire)+"s"]:s.e[me].streak>0?["Streak "+s.e[me].streak]:[])};
  },
  highlight(s,me){const e=s.e[me];return(e.pts||0)+(s.score?s.score[me%2]*0:0)},
  results(s){if(CONTEST(s))return[0];const w=s.score[0]>=s.score[1]?0:1;return s.e.map((_,k)=>k).sort((a,b)=>(team(a)===w?0:1)-(team(b)===w?0:1)||s.e[b].pts-s.e[a].pts)},
  resultText(s,i){return s.e[i].pts+" pts"},
  summary(s,me){
    if(CONTEST(s)){const W=won(s,me),name=s.mode===2?"3-Point Contest":"Dunk Contest",all=[{name:"You",score:s.score[0]},...(s.rivals||[])].sort((a,b)=>b.score-a.score);
      return{title:W?"You win the "+name+"!":"You placed "+["1st","2nd","3rd","4th"][all.findIndex(r=>r.name==="You")],lines:all.map((r,k)=>(k+1)+". "+r.name+": "+r.score+(s.mode===2?" pts":" points")).concat(s.mode===3?["Your best dunk: "+s.dk.best+" out of 50."]:[]),list:false}}
    const t=team(me),wn=s.score[t]>s.score[1-t];
    if(s.mode===4)return{title:wn?(s.tr===2?"Champions! You won the Tournament!":"You win the "+RN[s.tr]+"!"):"Knocked out in the "+RN[s.tr],lines:["Final score: "+s.score[t]+" to "+s.score[1-t],"You scored "+s.e[me].pts+" points."],list:true};
    return{title:s.e.length===2?(wn?"You win!":"You lost"):wn?"Your team wins!":"Your team lost",lines:["Final score: "+s.score[t]+" to "+s.score[1-t],"You scored "+s.e[me].pts+" points."],list:true};
  },
  stats(s,me){const e=s.e[me],W=won(s,me)?1:0;return{win:W,points:CONTEST(s)?0:e.pts,dunks:e.dunks||0,threes:s.mode===2?s.score[0]:0,dunkscore:s.mode===3?s.dk.best:0,tourney:s.mode===4&&W&&s.tr===2?1:0}},
  after(s,me){if(s.mode!==4)return"";const W=won(s,me);
    if(W&&s.tr<2){tSet(s.tr+1);return"You're through to the "+RN[s.tr+1]+"! The next team is tougher."}
    tSet(0);return W?"You won all 3 games. The Champion Trophy is yours: wear it from the Locker (Hands).":"Start a new tournament to try again."},
  againLabel(s,me){if(s.mode!==4)return"";return won(s,me)&&s.tr<2?"Play the "+RN[s.tr+1]:"Start a new tournament"},
  diffFor(st,diff){if(st.mode!==4)return diff;return DIFFS[Math.min(3,Math.max(0,DIFFS.indexOf(diff))+st.tr)]},
  reward(s,me){if(s.mode===2)return Math.min(40,s.score[0]+(won(s,me)?15:0));if(s.mode===3)return Math.floor(s.score[0]/8)+(won(s,me)?15:0);if(s.mode===4){const W=won(s,me);return(W?20+s.tr*10:3)+Math.min(10,Math.floor(s.e[me].pts/2))}
    const t=team(me),won=s.score[t]>s.score[1-t];return(won?20:2)+Math.min(10,Math.floor(s.e[me].pts/2))},
  xp(s,me){if(CONTEST(s))return 25+(won(s,me)?30:0);if(s.mode===4)return won(s,me)?50+s.tr*15:25;const t=team(me);return s.score[t]>s.score[1-t]?50:25},
  createView(ctx,players,me,st){
    const v={players,map:st.map,parts:[],texts:[],lastEv:st.evn||0,swish:[0,0],shake:[0,0],t:0};
    if(ctx.has3D)build3D(ctx,v,players,st);
    return v;
  },
  camera(ctx,s,me,dt){
    const v=ctx.v3;if(!v)return;const c=ctx.camera,k=1-Math.exp(-3*dt);
    const bx=(v.bx3??0);
    c.position.x+=(bx*.55-c.position.x)*k;c.position.y+=(6.4-c.position.y)*k;c.position.z+=(15.5-c.position.z)*k;
    v.lx=(v.lx??0)+(bx*.65-(v.lx??0))*k;c.lookAt(v.lx,2.1,0);ctx.look.set(v.lx,0,0);
  },
  introBeeps:true,endSound:"buzzer",
  render(ctx,s,dt,v,me){
    sounds(ctx,s,v,me);
    if(ctx.view==="3D"&&v.r3){render3D(ctx,s,dt,v,me);return}
    const g=ctx.g,W=ctx.W,H=ctx.H;v.t+=dt;
    const feet=H*.8,sc=Math.min(W/25,(feet-60)/5.1),ox=W/2-12*sc;
    const X=x=>ox+x*sc,Y=y=>feet-y*sc;
    if(!ctx.bg||ctx.bgKey!==v.map+"|"+W+"|"+H){ctx.bg=drawBackground(v.map,W,H,ctx.dpr,feet,sc,ox);ctx.bgKey=v.map+"|"+W+"|"+H}
    g.setTransform(1,0,0,1,0,0);g.drawImage(ctx.bg,0,0);g.setTransform(ctx.dpr,0,0,ctx.dpr,0,0);
    // events
    for(const E of s.ev)if(E.n>v.lastEv){
      v.lastEv=E.n;
      if(E.type==="score"||E.type==="dunk"){const k=E.x<12?0:1;v.swish[k]=1;if(E.type==="dunk")v.shake[k]=1;
        for(let n=0;n<40;n++)v.parts.push({x:E.x,y:E.y,vx:rand(-5,5),vy:rand(1,7),l:rand(.6,1.3),c:[ "#ffd84a","#ff7a59","#8ab4ff","#3ddc97","#ffffff"][n%5]});
        v.texts.push({x:E.x,y:E.y+1.2,s:E.type==="dunk"?"DUNK!":s.mode===2?(E.money?"MONEY! +2":"+1"):E.pts===3?"THREE!":"+2",l:1.2,c:E.money?"#3ddc97":hexStr(TEAM_COL[E.team])})}
      else if(E.type==="block")v.texts.push({x:E.x,y:E.y,s:"BLOCKED!",l:1,c:"#ffffff"});
      else if(E.type==="steal")v.texts.push({x:E.x,y:E.y,s:"STEAL!",l:1,c:"#ffd84a"});
      else if(E.type==="fire")v.texts.push({x:E.x,y:E.y,s:"ON FIRE!",l:1.6,c:"#ff8a3a"});
      else if(E.type==="ot")v.texts.push({x:12,y:4.5,s:"Overtime! Next basket wins",l:2.2,c:"#ffd84a"});
      else if(E.type==="judges"){v.texts.push({x:17,y:5.4,s:E.js.join("   "),l:2.6,c:"#ffffff"});v.texts.push({x:17,y:4.5,s:(E.miss?"Missed!  ":"")+"= "+E.tot,l:2.6,c:E.tot>=45?"#ffd84a":"#8ab4ff"})}
      else if(E.type==="spin")v.texts.push({x:E.x,y:E.y+1.4,s:"360!",l:.6,c:"#ffd84a"});
    }
    // hoops
    HOOPX.forEach((hx,k)=>{
      const side=k===0?-1:1,bx=BB_X[k],sh=v.shake[k]>0?Math.sin(v.t*60)*v.shake[k]*3:0;v.shake[k]=Math.max(0,v.shake[k]-dt*2.5);
      g.fillStyle="#3a3f4a";g.fillRect(X(bx+side*.9)-5,Y(4.2),10,Y(0)-Y(4.2));
      g.fillRect(Math.min(X(bx),X(bx+side*.9)),Y(3.45)-4,Math.abs(X(bx+side*.9)-X(bx)),8);
      g.fillStyle="rgba(255,255,255,.92)";g.fillRect(X(bx)-4,Y(BB_Y[1]),8,Y(BB_Y[0])-Y(BB_Y[1]));
      g.strokeStyle="#e8453c";g.lineWidth=2;g.strokeRect(X(bx)-4,Y(3.5),8,Y(3.0)-Y(3.5));
      // net
      const sw=v.swish[k];v.swish[k]=Math.max(0,sw-dt*1.6);
      const l=X(hx-RIM_R),r=X(hx+RIM_R),top=Y(RIM_Y)+sh,bot=top+sc*.5*(1+sw*.25),nl=X(hx-RIM_R*.55),nr=X(hx+RIM_R*.55);
      g.strokeStyle="rgba(255,255,255,.85)";g.lineWidth=1.3;
      for(let n=0;n<=4;n++){const a=n/4;g.beginPath();g.moveTo(l+(r-l)*a,top);g.lineTo(nl+(nr-nl)*a+Math.sin(v.t*20)*sw*3,bot);g.stroke()}
      for(let n=1;n<=2;n++){const a=n/3;g.beginPath();g.moveTo(l+(nl-l)*a,top+(bot-top)*a);g.lineTo(r+(nr-r)*a,top+(bot-top)*a);g.stroke()}
      g.strokeStyle="#ff6a1a";g.lineWidth=4;g.beginPath();g.moveTo(X(bx),top);g.lineTo(k===0?l:r,top);g.stroke();
      g.beginPath();g.ellipse((l+r)/2,top,(r-l)/2,4,0,0,Math.PI*2);g.stroke();
    });
    // 3-point racks
    if(s.mode===2)for(let k=0;k<5;k++){const rx=rackX(k),left=k<s.c3.rack?0:k===s.c3.rack?5-s.c3.ball-(s.ball.held===0&&!s.c3.walk?1:0):5;
      g.fillStyle="#3a3f4a";g.fillRect(X(rx+.55),Y(.55),sc*.9,sc*.06);g.fillRect(X(rx+.6),Y(.55),3,Y(0)-Y(.55));g.fillRect(X(rx+1.4),Y(.55),3,Y(0)-Y(.55));
      for(let n=0;n<left;n++){const bx=X(rx+.68+n*.17),by=Y(.64);g.fillStyle=n===4?"#f0f4ff":"#e0662a";g.beginPath();g.arc(bx,by,sc*.09,0,7);g.fill()}}
    // players
    const order=s.e.map((_,k)=>k).sort((a,b)=>s.e[a].y-s.e[b].y);v.px=v.px||[];v.py=v.py||[];const placed=[];
    for(const i of order){
      const e=s.e[i],p=v.players[i];
      const k=Math.min(1,dt*(ctx.client?16:60));
      v.px[i]=v.px[i]==null?e.x:v.px[i]+(e.x-v.px[i])*k;v.py[i]=v.py[i]==null?e.y:v.py[i]+(e.y-v.py[i])*k;
      const rx=v.px[i],ry2=v.py[i];
      g.globalAlpha=.3;g.fillStyle="#000";g.beginPath();g.ellipse(X(rx),Y(0)+2,sc*.5*(1-Math.min(.5,ry2*.2)),sc*.1,0,0,7);g.fill();g.globalAlpha=1;
      g.fillStyle=hexStr(TEAM_COL[team(i)]);g.beginPath();g.ellipse(X(rx),Y(0)+2,sc*.55,sc*.12,0,0,7);g.globalAlpha=.55;g.fill();g.globalAlpha=1;
      if(e.fire>0&&Math.random()<.7)v.parts.push({x:rx+rand(-.35,.35),y:ry2+rand(.3,1.8),vx:rand(-.3,.3),vy:rand(1.5,3),l:rand(.25,.5),c:Math.random()<.5?"#ff8a3a":"#ffd84a"});
      if(e.turbo&&Math.random()<.5)v.parts.push({x:rx-e.face*.5,y:ry2+rand(.1,.6),vx:-e.face*rand(1,2),vy:rand(0,.5),l:.25,c:"#e9e3d6"});
      drawChar(g,{x:X(rx),y:Y(ry2),s:sc,color:COLORS[i],cos:p.cos,face:e.spinT>0?(Math.sin(e.spinT*33)>0?1:-1):e.face,t:v.t,run:Math.min(1,Math.abs(e.vx)/5),air:ry2>.05,hold:s.ball.held===i,noShadow:true});
      g.font="700 "+Math.max(11,sc*.3)+"px 'Archivo',system-ui,sans-serif";g.textAlign="center";g.lineWidth=4;g.strokeStyle="rgba(6,9,22,.85)";
      const tw=g.measureText(p.name).width;let ly=Y(ry2+2.35);
      for(let tries=0;tries<4&&placed.some(q=>Math.abs(q.x-X(rx))<(q.w+tw)/2+4&&Math.abs(q.y-ly)<Math.max(14,sc*.34));tries++)ly-=Math.max(15,sc*.36);
      placed.push({x:X(rx),y:ly,w:tw});g.strokeText(p.name,X(rx),ly);g.fillStyle=i===me?"#ffffff":hexStr(COLORS[i]);g.fillText(p.name,X(rx),ly);
      if(i===me){g.fillStyle="#ffffff";g.beginPath();g.moveTo(X(rx)-6,ly-sc*.5);g.lineTo(X(rx)+6,ly-sc*.5);g.lineTo(X(rx),ly-sc*.5+8);g.fill()}
    }
    // ball
    const b=s.ball,kb=Math.min(1,dt*(ctx.client?18:80));v.bx=v.bx==null?b.x:v.bx+(b.x-v.bx)*kb;v.by=v.by==null?b.y:v.by+(b.y-v.by)*kb;if(Math.abs(b.x-v.bx)>3)v.bx=b.x;if(Math.abs(b.y-v.by)>3)v.by=b.y;const bx0=v.bx,by0=v.by;
    const br=Math.max(5,BR*sc*1.5);
    g.globalAlpha=.25;g.fillStyle="#000";g.beginPath();g.ellipse(X(bx0),Y(0)+2,br,br*.3,0,0,7);g.fill();g.globalAlpha=1;
    const gr=g.createRadialGradient(X(bx0)-br*.3,Y(by0)-br*.3,1,X(bx0),Y(by0),br);gr.addColorStop(0,"#ffb06a");gr.addColorStop(1,"#d9541a");
    g.fillStyle=gr;g.beginPath();g.arc(X(bx0),Y(by0),br,0,7);g.fill();
    g.strokeStyle="#5a1e05";g.lineWidth=1.3;g.beginPath();g.arc(X(bx0),Y(by0),br,0,7);g.moveTo(X(bx0)-br,Y(by0));g.lineTo(X(bx0)+br,Y(by0));g.moveTo(X(bx0),Y(by0)-br);g.lineTo(X(bx0),Y(by0)+br);g.stroke();
    // particles and pop-up words
    v.parts=v.parts.filter(p=>{p.l-=dt;p.vy-=9*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;g.globalAlpha=Math.max(0,Math.min(1,p.l*2));g.fillStyle=p.c;g.fillRect(X(p.x)-3,Y(p.y)-3,6,6);return p.l>0});
    v.texts=v.texts.filter(t=>{t.l-=dt;t.y+=dt*.8;g.globalAlpha=Math.max(0,Math.min(1,t.l*2));g.font="800 "+Math.max(18,sc*.8)+"px 'Archivo',system-ui,sans-serif";g.textAlign="center";g.lineWidth=6;g.strokeStyle="rgba(6,9,22,.9)";g.strokeText(t.s,X(t.x),Y(t.y));g.fillStyle=t.c;g.fillText(t.s,X(t.x),Y(t.y));return t.l>0});
    g.globalAlpha=1;
    // scoreboard
    const myT=team(me),y0=Math.max(64,H*.1);
    g.font="700 "+Math.max(14,sc*.42)+"px 'Archivo',system-ui,sans-serif";g.textAlign="center";g.textBaseline="middle";
    if(CONTEST(s)){const ct=(s.mode===2?"3-Point Contest":"Dunk Contest")+"   ·   "+s.score[0]+" pts",cw=g.measureText(ct).width+40;g.fillStyle="rgba(14,21,48,.85)";g.beginPath();g.roundRect(W/2-cw/2,y0,cw,Math.max(30,sc*.8),10);g.fill();g.fillStyle="#ffd84a";g.textAlign="center";g.fillText(ct,W/2,y0+Math.max(30,sc*.8)/2);
      g.textBaseline="alphabetic";g.font="500 "+Math.max(12,sc*.32)+"px 'Archivo',system-ui,sans-serif";g.fillStyle="#cfd8f5";g.fillText(s.rivals?"To beat: "+s.rivals.map(r=>r.name+" "+r.score).join(" · "):"",W/2,y0+Math.max(30,sc*.8)+18);return}
    const txt=TEAM_NAME[0]+"  "+s.score[0]+"  :  "+s.score[1]+"  "+TEAM_NAME[1];const tw=g.measureText(txt).width+40;
    g.fillStyle="rgba(14,21,48,.85)";g.beginPath();g.roundRect(W/2-tw/2,y0,tw,Math.max(30,sc*.8),10);g.fill();
    g.fillStyle=hexStr(TEAM_COL[0]);g.textAlign="right";g.fillText(TEAM_NAME[0]+"  "+s.score[0],W/2-12,y0+Math.max(30,sc*.8)/2);
    g.fillStyle="#eef2ff";g.textAlign="center";g.fillText(":",W/2,y0+Math.max(30,sc*.8)/2);
    g.fillStyle=hexStr(TEAM_COL[1]);g.textAlign="left";g.fillText(s.score[1]+"  "+TEAM_NAME[1],W/2+12,y0+Math.max(30,sc*.8)/2);
    g.textBaseline="alphabetic";
    g.font="500 "+Math.max(12,sc*.32)+"px 'Archivo',system-ui,sans-serif";g.fillStyle="#cfd8f5";g.textAlign="center";
    g.fillText("You're on "+TEAM_NAME[myT]+". Shoot at the "+(myT===0?"right":"left")+" hoop.",W/2,y0+Math.max(30,sc*.8)+18);
  }
});

/* ---------- optional 3D view ---------- */
const ZL4=[1.1,-1.1,2.6,-2.6],ZL2=[.7,-.7];
function courtTex(map){
  return canvasTex((x,S)=>{
    const W=S,H=S*14/26,y0=(S-H)/2,m=v=>v/26*W;
    if(map===1){x.fillStyle="#c98d4e";x.fillRect(0,0,S,S);for(let k=0;k<S;k+=12){x.fillStyle=k%24?"rgba(120,70,30,.12)":"rgba(255,230,190,.08)";x.fillRect(0,k,S,12)}for(let k=0;k<300;k++){x.fillStyle="rgba(90,50,20,.18)";x.fillRect(Math.random()*S,Math.floor(Math.random()*S/12)*12,1,12)}}
    else if(map===3){x.fillStyle="#2a86b8";x.fillRect(0,0,S,S);for(let k=0;k<5000;k++){x.fillStyle=k%2?"rgba(255,230,180,.12)":"rgba(255,255,255,.05)";x.fillRect(Math.random()*S,Math.random()*S,2,2)}}
    else if(map===4){x.fillStyle="#a8323a";x.fillRect(0,0,S,S);for(let k=0;k<5000;k++){x.fillStyle=`rgba(255,255,255,${Math.random()*.12})`;x.fillRect(Math.random()*S,Math.random()*S,2,2)}for(let k=0;k<40;k++){x.fillStyle="rgba(255,255,255,.35)";x.beginPath();x.ellipse(Math.random()*S,Math.random()<.5?Math.random()*S*.2:S-Math.random()*S*.2,rand(10,40),rand(6,16),0,0,7);x.fill()}}
    else if(map===2){x.fillStyle="#2f6a5a";x.fillRect(0,0,S,S);for(let k=0;k<3000;k++){x.fillStyle=`rgba(255,255,255,${Math.random()*.05})`;x.fillRect(Math.random()*S,Math.random()*S,2,2)}}
    else{x.fillStyle="#4d525c";x.fillRect(0,0,S,S);for(let k=0;k<6000;k++){x.fillStyle=`rgba(255,255,255,${Math.random()*.08})`;x.fillRect(Math.random()*S,Math.random()*S,2,2)}x.strokeStyle="rgba(0,0,0,.35)";x.lineWidth=1.5;for(let k=0;k<12;k++){x.beginPath();let a=Math.random()*S,b=Math.random()*S;x.moveTo(a,b);for(let j=0;j<5;j++){a+=rand(-30,30);b+=rand(-30,30);x.lineTo(a,b)}x.stroke()}}
    const paint=map===2?"rgba(255,122,89,.5)":map===3?"rgba(255,200,80,.55)":map===4?"rgba(255,255,255,.3)":"rgba(59,111,216,.55)";
    x.strokeStyle="rgba(255,255,255,.9)";x.lineWidth=5;
    x.strokeRect(m(1),y0+m(.5),m(24),H-m(1));
    x.beginPath();x.moveTo(m(13),y0+m(.5));x.lineTo(m(13),y0+H-m(.5));x.stroke();
    x.beginPath();x.arc(m(13),S/2,m(1.8),0,7);x.stroke();
    [[3.2,1],[22.8,-1]].forEach(([hx,d])=>{
      x.fillStyle=paint;x.fillRect(d>0?m(1):m(hx-1-4.8+1),S/2-m(2.45),m(5.8),m(4.9));x.strokeRect(d>0?m(1):m(hx-1-4.8+1),S/2-m(2.45),m(5.8),m(4.9));
      x.beginPath();x.arc(m(hx),S/2,m(6.75),d>0?-Math.PI/2:Math.PI/2,d>0?Math.PI/2:Math.PI*1.5);x.stroke();
    });
  },1024);
}
function build3D(ctx,v,players,st){
  const g=ctx.match,map=st.map;
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(26,26),new THREE.MeshStandardMaterial({map:courtTex(map),roughness:map===1?.35:.85,metalness:map===1?.1:0}));
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;g.add(floor);
  const apron=new THREE.Mesh(new THREE.PlaneGeometry(120,120),new THREE.MeshStandardMaterial({color:map===1?0x6a4a2e:map===2?0x1c2230:map===3?0xe8c890:map===4?0xf0f4fa:0x3a3f48,roughness:1}));apron.rotation.x=-Math.PI/2;apron.position.y=-.02;apron.receiveShadow=true;g.add(apron);
  // hoops
  const steel=new THREE.MeshStandardMaterial({color:0x3a3f4a,metalness:.6,roughness:.4});
  v.rims=[];
  HOOPX.forEach((hx,k)=>{
    const side=k===0?-1:1,X=hx-12;
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.12,.14,4.3,12),steel);pole.position.set(X+side*1.9,2.15,0);pole.castShadow=true;g.add(pole);
    const arm=new THREE.Mesh(new THREE.BoxGeometry(1.5,.12,.12),steel);arm.position.set(X+side*1.1,3.5,0);g.add(arm);
    const board=new THREE.Mesh(new THREE.BoxGeometry(.06,1.2,1.8),new THREE.MeshStandardMaterial({color:0xf4f4f0,roughness:.3,transparent:true,opacity:.92}));board.position.set(BB_X[k]-12,3.4,0);board.castShadow=true;g.add(board);
    const sq=new THREE.Mesh(new THREE.BoxGeometry(.07,.46,.6),new THREE.MeshBasicMaterial({color:0xe8453c,wireframe:true}));sq.position.set(BB_X[k]-12-side*.01,3.3,0);g.add(sq);
    const rim=new THREE.Mesh(new THREE.TorusGeometry(RIM_R+.03,.025,8,28),new THREE.MeshStandardMaterial({color:0xff6a1a,metalness:.4,roughness:.4}));rim.rotation.x=Math.PI/2;rim.position.set(X,RIM_Y,0);g.add(rim);
    const net=new THREE.Mesh(new THREE.CylinderGeometry(RIM_R+.02,.17,.5,12,3,true),new THREE.MeshBasicMaterial({color:0xffffff,wireframe:true,transparent:true,opacity:.8}));net.position.set(X,RIM_Y-.25,0);g.add(net);
    v.rims.push({rim,net,X});
  });
  // scenery per map
  if(map===0){
    const fence=canvasTex((x,S)=>{x.clearRect(0,0,S,S);x.strokeStyle="rgba(210,215,225,.85)";x.lineWidth=2;for(let a=-S;a<S*2;a+=22){x.beginPath();x.moveTo(a,0);x.lineTo(a+S,S);x.moveTo(a+S,0);x.lineTo(a,S);x.stroke()}},256,[14,2]);
    const fm=new THREE.MeshBasicMaterial({map:fence,transparent:true,side:THREE.DoubleSide,depthWrite:false});
    const back=new THREE.Mesh(new THREE.PlaneGeometry(34,4),fm);back.position.set(0,2,-8.5);g.add(back);
    [-17,17].forEach(x=>{const sd=new THREE.Mesh(new THREE.PlaneGeometry(17,4),fm);sd.rotation.y=Math.PI/2;sd.position.set(x,2,0);g.add(sd)});
    for(let x=-17;x<=17;x+=3.4){const post=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,4.2,6),steel);post.position.set(x,2.1,-8.5);g.add(post)}
    const brick=canvasTex((x,S)=>{x.fillStyle="#9a4a38";x.fillRect(0,0,S,S);x.fillStyle="#7a3628";for(let r=0;r<S;r+=16)for(let c=(r/16%2)*16;c<S;c+=32)x.fillRect(c,r,30,1),x.fillRect(c,r,1,16);x.fillStyle="#cfe6ff";for(let r=0;r<3;r++)for(let c=0;c<6;c++)x.fillRect(30+c*80,40+r*150,44,70)},512);
    const school=new THREE.Mesh(new THREE.BoxGeometry(28,10,6),new THREE.MeshStandardMaterial({map:brick,roughness:.9}));school.position.set(-6,5,-20);g.add(school);
    for(let k=0;k<26;k++){const tr=makeTree(k%5?"round":"autumn",rand(1.3,2.2));tr.position.set(rand(-40,40),0,rand(-36,-11));g.add(tr)}
    addClouds(g,12,{rMin:60,rMax:140,yMin:25,yMax:40});
  }else if(map===1){
    const wall=new THREE.MeshStandardMaterial({color:0xd8c4a0,roughness:.9,side:THREE.BackSide});
    const room=new THREE.Mesh(new THREE.BoxGeometry(46,16,40),wall);room.position.set(0,8,0);g.add(room);
    const crowd=canvasTex((x,S)=>{x.fillStyle="#3a2c20";x.fillRect(0,0,S,S);for(let k=0;k<900;k++){x.fillStyle=["#e9a23b","#8ab4ff","#7fbf9a","#de6b4f","#ffffff","#b48cff"][k%6];x.beginPath();x.arc(Math.random()*S,Math.random()*S,6,0,7);x.fill()}},512,[5,1]);
    for(let r=0;r<6;r++){const b=new THREE.Mesh(new THREE.BoxGeometry(36,.9,1.4),new THREE.MeshStandardMaterial({color:r%2?0x8a6a44:0x7a5a38}));b.position.set(0,r*.9+.45,-9.5-r*1.4);g.add(b);const c=new THREE.Mesh(new THREE.PlaneGeometry(36,.9),new THREE.MeshStandardMaterial({map:crowd}));c.position.set(0,r*.9+1.35,-9.5-r*1.4-.3);g.add(c)}
    for(let k=0;k<6;k++){const l=new THREE.Mesh(new THREE.BoxGeometry(3,.2,1.2),new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xfff2d8,emissiveIntensity:2}));l.position.set(-15+k*6,15.6,-4+(k%2)*8);g.add(l)}
    ["#de6b4f","#3b6fd8","#7fbf9a","#e9a23b"].forEach((col,k)=>{const ban=new THREE.Mesh(new THREE.PlaneGeometry(2.2,3.2),new THREE.MeshStandardMaterial({color:new THREE.Color(col),side:THREE.DoubleSide}));ban.position.set(-12+k*8,11,-19.8);g.add(ban)});
  }else if(map===3){
    // beach: ocean, palms, lifeguard tower, umbrellas, sunset
    const sea=canvasTex((x,S)=>{const gr=x.createLinearGradient(0,0,0,S);gr.addColorStop(0,"#ffb07a");gr.addColorStop(.15,"#5a8ad8");gr.addColorStop(1,"#1a5a9a");x.fillStyle=gr;x.fillRect(0,0,S,S);x.strokeStyle="rgba(255,255,255,.5)";x.lineWidth=2;for(let k=0;k<80;k++){const a=Math.random()*S,b=Math.random()*S;x.beginPath();x.moveTo(a,b);x.quadraticCurveTo(a+12,b-3,a+24,b);x.stroke()}},512,[4,4]);
    const ocean=new THREE.Mesh(new THREE.PlaneGeometry(400,160),new THREE.MeshStandardMaterial({map:sea,roughness:.2,metalness:.3}));ocean.rotation.x=-Math.PI/2;ocean.position.set(0,-.05,-95);g.add(ocean);
    ctx.tick.push(dt=>{sea.offset.y+=dt*.01});
    const sun=new THREE.Mesh(new THREE.CircleGeometry(14,32),new THREE.MeshBasicMaterial({color:0xffd27a,fog:false}));sun.position.set(30,12,-170);g.add(sun);
    for(let k=0;k<16;k++){const p=makeTree("palm",rand(1.4,2.2));const side=k%2?1:-1;p.position.set(side*rand(15,30),0,rand(-14,8));p.rotation.y=Math.random()*6;g.add(p)}
    const tower=new THREE.Group();tower.position.set(-13,0,-11);[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>{const l=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,3.4,6),new THREE.MeshStandardMaterial({color:0xf4f0e8}));l.position.set(a*.9,1.7,b*.9);tower.add(l)});
    const hut=new THREE.Mesh(new THREE.BoxGeometry(2.4,1.6,2.4),new THREE.MeshStandardMaterial({color:0xe8453c}));hut.position.y=4.2;tower.add(hut);const roof=new THREE.Mesh(new THREE.ConeGeometry(2,1,4),new THREE.MeshStandardMaterial({color:0xffffff}));roof.position.y=5.5;roof.rotation.y=Math.PI/4;tower.add(roof);g.add(tower);
    [[9,-10,0xff4f8a],[14,-12,0x4fc8ff],[-6,-13,0xffd84a],[18,-9,0x7fe05a]].forEach(([x,z,c])=>{const u=new THREE.Group();u.position.set(x,0,z);const pole=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,2.4,6),new THREE.MeshStandardMaterial({color:0xf4f0e8}));pole.position.y=1.2;u.add(pole);
      const top=new THREE.Mesh(new THREE.ConeGeometry(1.6,.7,10),new THREE.MeshStandardMaterial({color:c,roughness:.6}));top.position.y=2.5;u.add(top);g.add(u)});
    for(let k=0;k<14;k++){const b=new THREE.Mesh(new THREE.SphereGeometry(rand(.15,.3),10,8),new THREE.MeshStandardMaterial({color:[0xffffff,0xffd8b0,0xf0d0a0][k%3],roughness:.8}));b.position.set(rand(-30,30),.1,rand(9,20));g.add(b)}
    addClouds(g,10,{rMin:80,rMax:160,yMin:25,yMax:45,color:0xffd0d8});
  }else if(map===4){
    // snow park: pines, snow banks, string lights, falling snow
    for(let k=0;k<34;k++){const tr=makeTree("pine",rand(1.4,2.6));tr.position.set(rand(-42,42),0,rand(-40,-11));g.add(tr)}
    for(let k=0;k<30;k++){const b=new THREE.Mesh(new THREE.SphereGeometry(rand(.8,1.8),12,8),new THREE.MeshStandardMaterial({color:0xf4f8ff,roughness:.85}));b.scale.y=.45;const side=k%2?1:-1;b.position.set(side*rand(14.5,20),0,rand(-10,9));g.add(b)}
    const snowman=new THREE.Group();snowman.position.set(-15,0,-10);[[.9,.9],[.65,2.2],[.45,3.2]].forEach(([r,y])=>{const m=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.8}));m.position.y=y;snowman.add(m)});
    const nose=new THREE.Mesh(new THREE.ConeGeometry(.08,.5,8),new THREE.MeshStandardMaterial({color:0xff8a2a}));nose.rotation.x=Math.PI/2;nose.position.set(0,3.2,.6);snowman.add(nose);g.add(snowman);
    for(let k=0;k<=30;k++){const t=k/30,x=-16+t*32,y=7-Math.sin(t*Math.PI)*1.6;const bulb=new THREE.Mesh(new THREE.SphereGeometry(.1,8,6),new THREE.MeshStandardMaterial({color:0xffffff,emissive:[0xff4a3a,0x3ddc97,0xffd84a,0x4fb4ff][k%4],emissiveIntensity:2.6}));bulb.position.set(x,y,-4);g.add(bulb)}
    [-16,16].forEach(x=>{const p=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,7.2,8),steel);p.position.set(x,3.6,-4);g.add(p)});
    addParticles(ctx,g,{n:600,box:[30,0,18,20],mode:"fall",speed:1.6,sway:.8,color:0xffffff,size:.16,opacity:.95});
  }else{
    const win=canvasTex((x,S)=>{x.fillStyle="#0e0c20";x.fillRect(0,0,S,S);for(let a=0;a<16;a++)for(let b=0;b<32;b++)if(Math.random()<.4){x.fillStyle=["#ffd84a","#ffeeaa","#4ff3ff","#ffffff"][Math.random()*4|0];x.globalAlpha=.4+Math.random()*.6;x.fillRect(a*32+8,b*16+4,14,8)}x.globalAlpha=1},512);
    for(let k=0;k<46;k++){const h=rand(14,60),w=rand(6,14),b=new THREE.Mesh(new THREE.BoxGeometry(w,h,w),new THREE.MeshStandardMaterial({color:0x141230,emissive:0xffffff,emissiveMap:win,emissiveIntensity:.9}));const a=rand(-Math.PI*.9,-Math.PI*.1),d=rand(42,90);b.position.set(Math.cos(a)*d,h/2-20,Math.sin(a)*d);g.add(b)}
    const rail=new THREE.Mesh(new THREE.BoxGeometry(34,.08,.08),steel);rail.position.set(0,1.1,-8);g.add(rail);
    for(let x=-17;x<=17;x+=2){const p=new THREE.Mesh(new THREE.BoxGeometry(.06,1.1,.06),steel);p.position.set(x,.55,-8);g.add(p)}
    for(let k=0;k<=24;k++){const t=k/24,x=-15+t*30,y=6.5-Math.sin(t*Math.PI)*1.4;const bulb=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),new THREE.MeshStandardMaterial({color:0xffd84a,emissive:[0xffd84a,0xff7a59,0x4ff3ff,0xff86c8][k%4],emissiveIntensity:2.5}));bulb.position.set(x,y,-3);g.add(bulb)}
  }
  v.chars=players.map((p,i)=>{const c=makeCharacter(COLORS[i],p.name,p.cos);c.ring.material.color.setHex(TEAM_COL[team(i)]);g.add(c.g);return c});
  const ballTex=canvasTex((x,S)=>{x.fillStyle="#d9641e";x.fillRect(0,0,S,S);x.strokeStyle="#3a1404";x.lineWidth=6;x.beginPath();x.moveTo(0,S/2);x.lineTo(S,S/2);x.moveTo(S/4,0);x.lineTo(S/4,S);x.moveTo(S*3/4,0);x.lineTo(S*3/4,S);x.stroke();for(let k=0;k<3000;k++){x.fillStyle="rgba(0,0,0,.1)";x.fillRect(Math.random()*S,Math.random()*S,2,2)}},256);
  v.ball3=new THREE.Mesh(new THREE.SphereGeometry(.2,24,16),new THREE.MeshStandardMaterial({map:ballTex,roughness:.7}));v.ball3.castShadow=true;g.add(v.ball3);
  v.bshadow=new THREE.Mesh(new THREE.CircleGeometry(.22,16),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.3,depthWrite:false}));v.bshadow.rotation.x=-Math.PI/2;v.bshadow.position.y=.02;g.add(v.bshadow);
  v.pops=[];v.r3=true;v.lastEv3=st.evn||0;v.bz=0;
  ctx.v3=v;
}
// sounds play the same in the 2D and 3D views
function sounds(ctx,s,v,me){
  for(const E of s.ev)if(E.n>(v.lastSnd||0)){v.lastSnd=E.n;
    if(E.type==="score"){ctx.sfx("swish");if(E.money)ctx.sfx("money");else if(E.pts===3)ctx.sfx("crowd",{vol:.7})}
    else if(E.type==="dunk"){ctx.sfx("smack");ctx.sfx("crowd",{vol:1.1});if(ctx.view==="3D")ctx.shake(.35)}
    else if(E.type==="block")ctx.sfx("smack",{vol:.8});
    else if(E.type==="steal")ctx.sfx("grab");
    else if(E.type==="fire"){ctx.sfx("power");ctx.sfx("crowd",{vol:.8})}
    else if(E.type==="ot")ctx.sfx("buzzer");
    else if(E.type==="judges"){ctx.sfx(E.miss?"lose":"crowd",{vol:E.miss?.6:Math.max(.4,(E.tot-25)/20)});if(!E.miss&&E.tot>=45)ctx.sfx("win")}
    else if(E.type==="spin")ctx.sfx("spin");
  }
  const b=s.ball;
  if(v.pvy!=null&&v.pvy<-1.2&&b.vy>=0&&b.held<0&&b.y<.4)ctx.sfx("bounce",{vol:Math.min(1,-v.pvy/6)});
  if(v.pvy!=null&&b.held<0&&Math.abs(b.y-RIM_Y)<.35&&HOOPX.some(hx=>Math.abs(Math.abs(b.x-hx)-RIM_R)<.2)&&Math.sign(b.vy)!==Math.sign(v.pvy)&&!b.scored)ctx.sfx("rim");
  if(v.pheld!=null&&v.pheld>=0&&b.held<0&&b.shotT>0)ctx.sfx("dash",{vol:.35});
  v.pvy=b.vy;v.pheld=b.held;
  const e=s.e[me];if(e){if(v.py0!=null&&v.py0<=0&&e.y>0)ctx.sfx("jump",{vol:.4});v.py0=e.y}
}
function render3D(ctx,s,dt,v,me){
  const zl=s.e.length>2?ZL4:ZL2,k=Math.min(1,dt*(ctx.client?16:60));
  for(const E of s.ev)if(E.n>v.lastEv3){
    v.lastEv3=E.n;v.lastEv=Math.max(v.lastEv,E.n);
    const X=E.x-12;
    const pop=(txt,col)=>{const sp=makeLabel(txt,col);sp.scale.set(5,1.25,1);sp.position.set(X,E.y+.6,.5);ctx.match.add(sp);v.pops.push({sp,l:1.3})};
    if(E.type==="score"||E.type==="dunk"){ctx.fx.burst(X,RIM_Y,0,TEAM_COL[E.team],30,5,.12,.9,1.5);pop(E.type==="dunk"?"DUNK!":E.pts===3?"THREE!":"+2",TEAM_COL[E.team]);const r=v.rims[E.x<12?0:1];r.swish=1}
    else if(E.type==="block"){ctx.fx.burst(X,E.y,0,0xffffff,14,4,.1,.4,1);pop("BLOCKED!",0xffffff)}
    else if(E.type==="steal"){pop("STEAL!",0xffd84a)}
    else if(E.type==="fire"){pop("ON FIRE!",0xff8a3a)}
    else if(E.type==="ot"){pop("OVERTIME",0xffd84a)}
    else if(E.type==="judges"){const a=makeLabel(E.js.join("  "),0xffffff);a.scale.set(6,1.5,1);a.position.set(5,6.2,0);ctx.match.add(a);v.pops.push({sp:a,l:2.6});const t=makeLabel((E.miss?"Missed! ":"")+"= "+E.tot,E.tot>=45?0xffd84a:0x8ab4ff);t.scale.set(5,1.25,1);t.position.set(5,5.1,0);ctx.match.add(t);v.pops.push({sp:t,l:2.6})}
    else if(E.type==="spin"){pop("360!",0xffd84a)}
  }
  if(s.mode===2){if(!v.racks){v.racks=[];const ballG=new THREE.SphereGeometry(.12,12,8),bm=new THREE.MeshStandardMaterial({color:0xe0662a,roughness:.6}),mm=new THREE.MeshStandardMaterial({color:0xf0f4ff,roughness:.5}),stand=new THREE.MeshStandardMaterial({color:0x3a3f4a,metalness:.5});
      for(let k=0;k<5;k++){const r=new THREE.Group();r.position.set(rackX(k)-12+1,0,-1.6+(k-2)*.15);const top=new THREE.Mesh(new THREE.BoxGeometry(1,.06,.3),stand);top.position.y=.55;r.add(top);[-.45,.45].forEach(x=>{const l=new THREE.Mesh(new THREE.BoxGeometry(.05,.55,.05),stand);l.position.set(x,.27,0);r.add(l)});
        const balls=[0,1,2,3,4].map(n=>{const m=new THREE.Mesh(ballG,n===4?mm:bm);m.position.set(-.38+n*.19,.7,0);m.castShadow=true;r.add(m);return m});ctx.match.add(r);v.racks.push(balls)}}
    v.racks.forEach((balls,k)=>{const left=k<s.c3.rack?0:k===s.c3.rack?5-s.c3.ball-(s.ball.held===0&&!s.c3.walk?1:0):5;balls.forEach((m,n)=>m.visible=n<left)})}
  v.pops=v.pops.filter(p=>{p.l-=dt;p.sp.position.y+=dt*.9;p.sp.material.opacity=Math.min(1,p.l*2);if(p.l<=0){ctx.match.remove(p.sp);return false}return true});
  v.rims.forEach(r=>{if(r.swish>0){r.swish=Math.max(0,r.swish-dt*1.6);r.net.scale.set(1,1+r.swish*.3,1);r.net.rotation.y+=dt*8*r.swish}});
  s.e.forEach((e,i)=>{
    const c=v.chars[i],p=c.g.position;
    p.x+=(e.x-12-p.x)*k;p.y+=(e.y-p.y)*k;p.z+=(zl[i]-p.z)*k;
    c.g.rotation.y=(e.face>0?Math.PI/2:-Math.PI/2)+(e.spinT>0?(1-e.spinT/.38)*Math.PI*2:0);
    animateCharacter(c,Math.abs(e.vx),dt,e.y>.05);
    const hold=s.ball.held===i;
    if(hold){c.arms[1].position.y=e.y>.05?1.7:1.2;c.arms[1].position.z=.35}
    c.shadow.position.y=.02-e.y;c.ring.position.y=.03-e.y;
    if(e.fire>0&&Math.random()<.6)ctx.fx.burst(p.x,p.y+rand(.5,1.8),p.z,Math.random()<.5?0xff8a3a:0xffd84a,1,.8,.12,.35,2);
    if(e.turbo&&Math.random()<.4)ctx.fx.burst(p.x,.15,p.z,0xe9e3d6,1,1,.1,.3,.5);
  });
  const b=s.ball,h=b.held>=0?s.e[b.held]:null;
  const tz=h?zl[b.held]+.35:0;v.bz+=(tz-v.bz)*Math.min(1,dt*(h?14:3));
  const bx=b.x-12;v.ball3.position.x+=(bx-v.ball3.position.x)*Math.min(1,dt*(ctx.client?20:80));v.ball3.position.y+=(b.y-v.ball3.position.y)*Math.min(1,dt*(ctx.client?20:80));v.ball3.position.z=v.bz;
  if(Math.abs(bx-v.ball3.position.x)>3){v.ball3.position.x=bx;v.ball3.position.y=b.y}
  v.ball3.rotation.z-=b.vx*dt*4;
  v.bshadow.position.set(v.ball3.position.x,.02,v.bz);v.bshadow.scale.setScalar(Math.max(.4,1-b.y*.12));
  v.bx3=v.ball3.position.x;
}

function drawBackground(map,W,H,dpr,feet,sc,ox){
  const c=document.createElement("canvas");c.width=W*dpr;c.height=H*dpr;const g=c.getContext("2d");g.scale(dpr,dpr);
  const X=x=>ox+x*sc,horizon=feet-sc*.9,R=(a,b)=>a+Math.random()*(b-a);
  if(map===0){
    let gr=g.createLinearGradient(0,0,0,horizon);gr.addColorStop(0,"#5fb0f5");gr.addColorStop(1,"#d8efff");g.fillStyle=gr;g.fillRect(0,0,W,horizon);
    g.fillStyle="rgba(255,240,170,.9)";g.beginPath();g.arc(W*.82,H*.16,sc*1.1,0,7);g.fill();
    g.fillStyle="rgba(255,255,255,.9)";for(let k=0;k<6;k++){const cx=R(0,W),cy=R(H*.08,H*.3);for(let j=0;j<4;j++){g.beginPath();g.ellipse(cx+j*sc*.8,cy+R(-6,6),sc*R(.6,1.1),sc*R(.35,.55),0,0,7);g.fill()}}
    g.fillStyle="#b4523e";g.fillRect(0,horizon-sc*5.5,W*.28,sc*5.5);g.fillStyle="#8a3a2a";g.fillRect(0,horizon-sc*5.8,W*.3,sc*.4);
    g.fillStyle="#cfe6ff";for(let a=0;a<4;a++)for(let b=0;b<2;b++)g.fillRect(sc*(.7+a*1.6),horizon-sc*(4.8-b*2),sc*1,sc*1.2);
    g.fillStyle="#2f7a4a";for(let k=0;k<30;k++){g.beginPath();g.arc(W*.3+k*(W*.72/30),horizon-sc*R(.8,1.8),sc*R(.8,1.4),0,7);g.fill()}
    g.strokeStyle="rgba(200,210,220,.55)";g.lineWidth=1;const ft=horizon-sc*3.6;
    for(let x=-H;x<W;x+=12){g.beginPath();g.moveTo(x,horizon);g.lineTo(x+(horizon-ft),ft);g.moveTo(x+(horizon-ft),horizon);g.lineTo(x,ft);g.stroke()}
    g.fillStyle="#8a94a8";for(let x=0;x<W;x+=sc*3)g.fillRect(x,ft-4,5,horizon-ft+4);g.fillRect(0,ft-4,W,4);
    gr=g.createLinearGradient(0,horizon,0,H);gr.addColorStop(0,"#5a606e");gr.addColorStop(1,"#3a3f4a");g.fillStyle=gr;g.fillRect(0,horizon,W,H-horizon);
    for(let k=0;k<1800;k++){g.fillStyle=`rgba(255,255,255,${Math.random()*.08})`;g.fillRect(R(0,W),R(horizon,H),2,2)}
    courtLines(g,X,feet,horizon,H,sc,"rgba(255,255,255,.85)","rgba(59,111,216,.55)");
  }else if(map===1){
    let gr=g.createLinearGradient(0,0,0,horizon);gr.addColorStop(0,"#5a4632");gr.addColorStop(.25,"#e7d3ad");gr.addColorStop(1,"#cdb38a");g.fillStyle=gr;g.fillRect(0,0,W,horizon);
    for(let k=0;k<6;k++){const x=W*(.08+k*.17);g.fillStyle=["#ff7a59","#3b6fd8","#3ddc97","#ffc857","#b48cff","#ff86c8"][k];g.beginPath();g.moveTo(x,H*.05);g.lineTo(x+sc*1.2,H*.05);g.lineTo(x+sc*1.2,H*.05+sc*2);g.lineTo(x+sc*.6,H*.05+sc*2.6);g.lineTo(x,H*.05+sc*2);g.fill()}
    g.fillStyle="#fff6d8";for(let k=0;k<5;k++){g.save();g.shadowColor="#fff6d8";g.shadowBlur=30;g.fillRect(W*(.1+k*.2),4,sc*1.6,8);g.restore()}
    for(let r=0;r<5;r++){const y=horizon-sc*(1+r*.9);g.fillStyle=r%2?"#6a4a2a":"#7a5632";g.fillRect(W*.15,y,W*.7,sc*.9);
      for(let k=0;k<60;k++){if(Math.random()<.6){g.fillStyle=["#ff7a59","#8ab4ff","#3ddc97","#ffc857","#ffffff","#ff86c8"][k%6];g.beginPath();g.arc(W*.16+k*(W*.68/60),y-sc*.15,sc*.22,0,7);g.fill()}}}
    g.fillStyle="#1a1a22";g.fillRect(W/2-sc*2,H*.05,sc*4,sc*1.6);g.fillStyle="#ff4a3a";g.font="bold "+sc*.7+"px monospace";g.textAlign="center";g.fillText("HOME  AWAY",W/2,H*.05+sc*1.05);
    gr=g.createLinearGradient(0,horizon,0,H);gr.addColorStop(0,"#d9a35e");gr.addColorStop(1,"#b77c3a");g.fillStyle=gr;g.fillRect(0,horizon,W,H-horizon);
    g.strokeStyle="rgba(90,50,20,.25)";g.lineWidth=1;for(let y=horizon;y<H;y+=7){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
    for(let k=0;k<160;k++){const y=horizon+Math.floor(R(0,(H-horizon)/7))*7,x=R(0,W);g.beginPath();g.moveTo(x,y);g.lineTo(x,y+7);g.stroke()}
    g.fillStyle="rgba(255,255,255,.18)";g.fillRect(0,horizon,W,(H-horizon)*.15);
    courtLines(g,X,feet,horizon,H,sc,"rgba(255,255,255,.9)","rgba(59,111,216,.6)");
  }else if(map===3){
    let gr=g.createLinearGradient(0,0,0,horizon);gr.addColorStop(0,"#3a4ab0");gr.addColorStop(.55,"#ff9a8a");gr.addColorStop(1,"#ffc890");g.fillStyle=gr;g.fillRect(0,0,W,horizon);
    g.fillStyle="#ffd27a";g.beginPath();g.arc(W*.7,horizon-sc*1.6,sc*1.6,0,7);g.fill();
    gr=g.createLinearGradient(0,horizon-sc*1.8,0,horizon);gr.addColorStop(0,"#5a8ad8");gr.addColorStop(1,"#2a6aa8");g.fillStyle=gr;g.fillRect(0,horizon-sc*1.8,W,sc*1.8);
    g.strokeStyle="rgba(255,255,255,.55)";g.lineWidth=2;for(let k=0;k<40;k++){const x=R(0,W),y=R(horizon-sc*1.7,horizon-sc*.2);g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+8,y-2,x+16,y);g.stroke()}
    g.fillStyle="#e8c890";g.fillRect(0,horizon-sc*.35,W,sc*.35);
    const palm=(x,h)=>{g.strokeStyle="#7a5a3a";g.lineWidth=sc*.22;g.beginPath();g.moveTo(x,horizon);g.quadraticCurveTo(x+sc*.6,horizon-h*.6,x+sc*.3,horizon-h);g.stroke();g.fillStyle="#2f8a4a";for(let k=0;k<6;k++){g.save();g.translate(x+sc*.3,horizon-h);g.rotate(k/6*Math.PI*2);g.beginPath();g.ellipse(sc*.9,0,sc*1,sc*.22,0,0,7);g.fill();g.restore()}};
    palm(W*.08,sc*5);palm(W*.9,sc*5.6);palm(W*.97,sc*4.2);
    gr=g.createLinearGradient(0,horizon,0,H);gr.addColorStop(0,"#2a86b8");gr.addColorStop(1,"#1a5a88");g.fillStyle=gr;g.fillRect(0,horizon,W,H-horizon);
    for(let k=0;k<1500;k++){g.fillStyle=`rgba(255,230,180,${Math.random()*.1})`;g.fillRect(R(0,W),R(horizon,H),2,2)}
    courtLines(g,X,feet,horizon,H,sc,"rgba(255,255,255,.85)","rgba(255,200,80,.5)");
  }else if(map===4){
    let gr=g.createLinearGradient(0,0,0,horizon);gr.addColorStop(0,"#1a2a5a");gr.addColorStop(1,"#8ab0e0");g.fillStyle=gr;g.fillRect(0,0,W,horizon);
    for(let k=0;k<80;k++){g.fillStyle=`rgba(255,255,255,${R(.3,.9)})`;g.fillRect(R(0,W),R(0,horizon*.5),1.5,1.5)}
    g.fillStyle="#6a84b8";g.beginPath();g.moveTo(0,horizon);for(let x=0;x<=W;x+=W/8)g.lineTo(x,horizon-sc*R(2,4.5));g.lineTo(W,horizon);g.fill();
    g.fillStyle="#f4f8ff";for(let k=0;k<22;k++){const x=k*(W/20),h=sc*R(1.8,3.2);g.fillStyle="#24624a";g.beginPath();g.moveTo(x,horizon-h);g.lineTo(x-sc*.8,horizon);g.lineTo(x+sc*.8,horizon);g.fill();g.fillStyle="#ffffff";g.beginPath();g.moveTo(x,horizon-h);g.lineTo(x-sc*.3,horizon-h*.6);g.lineTo(x+sc*.3,horizon-h*.6);g.fill()}
    const ly=horizon-sc*3.4;g.strokeStyle="#333";g.lineWidth=1.5;g.beginPath();g.moveTo(0,ly);g.quadraticCurveTo(W/2,ly+sc*1.2,W,ly);g.stroke();
    for(let k=0;k<=30;k++){const t=k/30,x=t*W,y=(1-t)*(1-t)*ly+2*(1-t)*t*(ly+sc*1.2)+t*t*ly;g.save();g.shadowColor="#fff";g.shadowBlur=10;g.fillStyle=["#ff4a3a","#3ddc97","#ffd84a","#4fb4ff"][k%4];g.beginPath();g.arc(x,y+5,4,0,7);g.fill();g.restore()}
    gr=g.createLinearGradient(0,horizon,0,H);gr.addColorStop(0,"#a8323a");gr.addColorStop(1,"#7a2228");g.fillStyle=gr;g.fillRect(0,horizon,W,H-horizon);
    g.fillStyle="rgba(255,255,255,.8)";g.fillRect(0,horizon,W,sc*.12);for(let k=0;k<1200;k++){g.fillStyle=`rgba(255,255,255,${Math.random()*.12})`;g.fillRect(R(0,W),R(horizon,H),2,2)}
    courtLines(g,X,feet,horizon,H,sc,"rgba(255,255,255,.85)","rgba(255,255,255,.25)");
  }else{
    let gr=g.createLinearGradient(0,0,0,horizon);gr.addColorStop(0,"#060a24");gr.addColorStop(1,"#2a2060");g.fillStyle=gr;g.fillRect(0,0,W,horizon);
    for(let k=0;k<180;k++){g.fillStyle=`rgba(255,255,255,${R(.3,1)})`;g.fillRect(R(0,W),R(0,horizon*.7),1.5,1.5)}
    g.fillStyle="#fff1cf";g.beginPath();g.arc(W*.15,H*.14,sc*.9,0,7);g.fill();
    for(let k=0;k<26;k++){const w=R(sc*1.5,sc*3.4),h=R(sc*3,sc*8),x=k*(W/24)-sc;g.fillStyle=k%2?"#141235":"#1a1840";g.fillRect(x,horizon-h,w,h);
      for(let a=0;a<w/9;a++)for(let b=0;b<h/12;b++)if(Math.random()<.35){g.fillStyle=["#ffd84a","#ffeeaa","#4ff3ff"][Math.random()*3|0];g.fillRect(x+4+a*9,horizon-h+5+b*12,4,6)}}
    const ly=horizon-sc*3.2;g.strokeStyle="#333";g.lineWidth=1.5;g.beginPath();g.moveTo(0,ly);g.quadraticCurveTo(W/2,ly+sc*1.4,W,ly);g.stroke();
    for(let k=0;k<=30;k++){const t=k/30,x=t*W,y=(1-t)*(1-t)*ly+2*(1-t)*t*(ly+sc*1.4)+t*t*ly;g.save();g.shadowColor="#ffd84a";g.shadowBlur=12;g.fillStyle=["#ffd84a","#ff7a59","#4ff3ff","#ff86c8"][k%4];g.beginPath();g.arc(x,y+5,4,0,7);g.fill();g.restore()}
    gr=g.createLinearGradient(0,horizon,0,H);gr.addColorStop(0,"#2f6a5a");gr.addColorStop(1,"#1f4a3e");g.fillStyle=gr;g.fillRect(0,horizon,W,H-horizon);
    g.fillStyle="#8a94a8";g.fillRect(0,horizon-sc*1.1,W,3);for(let x=0;x<W;x+=sc*1.5)g.fillRect(x,horizon-sc*1.1,3,sc*1.1);
    courtLines(g,X,feet,horizon,H,sc,"rgba(255,255,255,.8)","rgba(255,122,89,.45)");
  }
  return c;
}
function courtLines(g,X,feet,horizon,H,sc,line,paint){
  const band=H-horizon,cy=feet+band*.06;
  g.strokeStyle=line;g.lineWidth=3;
  g.beginPath();g.moveTo(X(0),horizon+4);g.lineTo(X(24),horizon+4);g.stroke();
  g.beginPath();g.moveTo(X(12),horizon+4);g.lineTo(X(12),H);g.stroke();
  g.beginPath();g.ellipse(X(12),cy,sc*1.8,band*.22,0,0,7);g.stroke();
  [[2.2,1],[21.8,-1]].forEach(([hx,d])=>{
    g.fillStyle=paint;g.beginPath();g.moveTo(X(hx-d*1.6),cy-band*.17);g.lineTo(X(hx+d*4.2),cy-band*.17);g.lineTo(X(hx+d*4.2),cy+band*.17);g.lineTo(X(hx-d*1.6),cy+band*.17);g.fill();g.stroke();
    g.beginPath();g.ellipse(X(hx),cy,sc*6.75,band*.42,0,d>0?-Math.PI/2:Math.PI/2,d>0?Math.PI/2:Math.PI*1.5);g.stroke();
  });
}
