import {startGame,COLORS,ZERO,rand} from "./engine3d.js";
import {drawChar,hexStr} from "./chars2d.js";
const CW=24,HOOPX=[2.2,21.8],RIM_Y=3.05,RIM_R=.27,BB_X=[1.55,22.45],BB_Y=[2.8,4.0],BR=.13;
const GP=20,JV=7.6,SPD=6.6,GB=9.8,DUR=120,WIN=21,THREE_D=6.75;
const TEAM_COL=[0xff7a59,0x8ab4ff],TEAM_NAME=["Home","Away"];
const MAPS=[{name:"Playground"},{name:"School Gym"},{name:"Rooftop"}];
const team=i=>i%2,atkHoop=t=>t===0?1:0;
const gauss=()=>(Math.random()+Math.random()+Math.random()-1.5)/.75;

function place(s,t){
  // team t gets the ball at its own end
  const back=t===0?4:20,dir=t===0?1:-1;
  s.e.forEach((e,i)=>{
    const mine=team(i)===t,first=i<2;
    e.x=mine?back+(first?0:dir*2.5):12+dir*(first?1.5:3.8);e.y=0;e.vx=e.vy=0;e.stun=0;e.face=dir*(mine?1:-1);
  });
  const h=t===0?0:1;s.ball={x:0,y:1,vx:0,vy:0,held:h,last:h,lastT:s.t,shooter:-1,team:t,pts:2,shotT:0,passTo:-1,scored:false};
}
function ev(s,type,x,y,extra){s.evn=(s.evn||0)+1;s.ev.push({n:s.evn,type,x,y,...extra});if(s.ev.length>8)s.ev.shift()}

startGame({
  id:"hoops",title:"Basketball Dunk",maxPlayers:4,online:true,hasBots:true,twoD:true,actLabel:"Shoot",maps:MAPS,
  howTo:"2 on 2 street basketball. Drive to the hoop and jump to dunk, or pull up for a shot. Shots from far out are worth 3. First to 21 or the most points after 2 minutes wins.",
  controls:"A and D move. W jumps. Space shoots (or dunks when you're up at the rim), and steals on defense. S passes to your teammate.",
  init(players){
    const s={t:0,over:false,score:[0,0],clock:DUR,pause:0,reset:-1,ot:false,ev:[],evn:0,
      e:players.map((p,i)=>({x:0,y:0,vx:0,vy:0,face:1,stun:0,cd:0,pj:false,pa:false,pp:false,pts:0,bot:!p.human,spot:i<2?5.2:7.4}))};
    place(s,0);return s;
  },
  step(s,dt,ins){
    s.t+=dt;
    const b=s.ball,live=s.t>=3&&s.pause<=0&&!s.over;
    if(s.pause>0){s.pause-=dt;if(s.pause<=0&&s.reset>=0){place(s,s.reset);s.reset=-1}}
    if(live&&!s.ot){s.clock-=dt;if(s.clock<=0){s.clock=0;if(s.score[0]!==s.score[1])s.over=true;else{s.ot=true;ev(s,"ot",12,4)}}}
    s.e.forEach((e,i)=>{
      const inp=live?ins[i]:ZERO,t=team(i),hk=atkHoop(t),hx=HOOPX[hk];
      if(e.stun>0)e.stun-=dt;if(e.cd>0)e.cd-=dt;
      const ground=e.y<=0,hold=b.held===i;
      const target=inp.x*SPD*(hold?.92:1)*(e.stun>0?.3:1);
      e.vx+=(target-e.vx)*Math.min(1,(ground?14:4)*dt);
      if(Math.abs(inp.x)>.2)e.face=Math.sign(inp.x);
      const jump=inp.z<-.5,shoot=!!inp.act,pass=inp.z>.5;
      if(jump&&!e.pj&&ground&&e.stun<=0)e.vy=JV;
      e.vy-=GP*dt;e.y+=e.vy*dt;if(e.y<0){e.y=0;e.vy=0}
      e.x=Math.max(.4,Math.min(CW-.4,e.x+e.vx*dt));
      if(shoot&&!e.pa){
        if(hold){
          const d=Math.abs(hx-e.x);
          if(e.y>0&&d<1.2&&e.y+1.95>=RIM_Y-.3){
            const blocker=s.e.find((o,j)=>team(j)!==t&&o.y>.3&&Math.abs(o.x-e.x)<.9&&o.y>e.y-.25);
            if(blocker&&Math.random()<.5){b.held=-1;b.vx=-Math.sign(hx-e.x)*rand(3,5);b.vy=2;b.last=s.e.indexOf(blocker);b.lastT=s.t;ev(s,"block",blocker.x,blocker.y+2)}
            else{s.score[t]+=2;e.pts+=2;b.held=-1;b.x=hx;b.y=RIM_Y-.25;b.vx=0;b.vy=-4;b.scored=true;b.last=i;b.lastT=s.t;ev(s,"dunk",hx,RIM_Y,{team:t});s.pause=1.3;s.reset=1-t;e.vy=Math.min(e.vy,1)}
          }else{
            const bx=e.x+e.face*.3,by=e.y+1.95,dx=hx-bx,T=.72+Math.abs(dx)*.058;
            let err=.012+Math.abs(dx)*.0065;
            err*=e.y>0?(Math.abs(e.vy)<2.6?.5:.85):1;
            if(Math.abs(e.vx)>3)err*=1.3;
            if(s.e.some((o,j)=>team(j)!==t&&Math.abs(o.x-e.x)<1.3&&Math.sign(o.x-e.x)===Math.sign(dx)))err*=1.6;
            if(e.bot)err*=e.skillErr||1;
            b.held=-1;b.x=bx;b.y=by;b.vx=dx/T*(1+gauss()*err*1.4);b.vy=((RIM_Y+.05-by)/T+.5*GB*T)*(1+gauss()*err);
            b.shooter=i;b.team=t;b.pts=Math.abs(dx)>THREE_D?3:2;b.shotT=.45;b.last=i;b.lastT=s.t;b.passTo=-1;b.scored=false;
          }
        }else if(b.held>=0&&team(b.held)!==t&&e.cd<=0){
          const h=s.e[b.held];e.cd=.7;
          if(Math.abs(h.x-e.x)<1.15&&Math.abs(h.y-e.y)<1.3&&Math.random()<(e.bot?e.stealP||.3:.42)){b.held=i;b.last=i;b.lastT=s.t;ev(s,"steal",e.x,e.y+2.3);h.stun=.35}
        }
      }
      if(pass&&!e.pp&&hold){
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
        if(!b.scored&&py>=RIM_Y&&b.y<RIM_Y&&Math.abs(b.x-hx)<RIM_R-.03&&b.vy<0&&live){
          const t=k===1?0:1,pts=b.team===t?b.pts:2;
          s.score[t]+=pts;b.scored=true;if(b.shooter>=0&&team(b.shooter)===t)s.e[b.shooter].pts+=pts;
          ev(s,"score",hx,RIM_Y,{team:t,pts});s.pause=1.2;s.reset=1-t;
        }
      });
      if(b.shotT>0)s.e.forEach((o,j)=>{if(team(j)!==b.team&&o.y>.25&&Math.abs(b.x-o.x)<.55&&b.y>o.y+1&&b.y<o.y+2.5){b.vx=-b.vx*.35+rand(-1,1);b.vy=1.5;b.shotT=0;b.last=j;b.lastT=s.t;b.team=team(j);ev(s,"block",o.x,o.y+2.6)}});
      if(live&&!b.scored){
        const order=b.passTo>=0?[b.passTo,0,1,2,3]:[0,1,2,3];
        for(const j of order){const o=s.e[j];if(o.stun>0||(j===b.last&&s.t-b.lastT<.35))continue;if(Math.abs(b.x-o.x)<.6&&b.y>o.y-.1&&b.y<o.y+2.3){b.held=j;b.passTo=-1;b.shotT=0;b.last=j;b.lastT=s.t;break}}
      }
    }
    if(s.score[0]>=WIN||s.score[1]>=WIN||(s.ot&&s.score[0]!==s.score[1]))s.over=true;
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
        else if(blocker&&Math.random()<.25*sk.iq){z=1}
        else if(blocker&&Math.random()<.2){x=-dir}
        else x=dir;
      }
    }else if(b.held===(i^2)){
      const tx=hx-dir*e.spot;x=Math.abs(tx-e.x)>.4?Math.sign(tx-e.x):0;
    }else if(b.held>=0){
      const man=s.e[i^1],ddir=Math.sign(dhx-man.x)||1;
      if(b.held===(i^1)){
        const tx=man.x+ddir*.85;x=Math.abs(tx-e.x)>.2?Math.sign(tx-e.x):0;
        if(Math.abs(man.x-e.x)<1.1&&e.cd<=0&&Math.random()<sk.aggro*.55)act=true;
        if(man.y>.3&&Math.abs(man.x-e.x)<1.3&&e.y<=0&&Math.random()<sk.iq)z=-1;
      }else{const tx=man.x+ddir*1.6;x=Math.abs(tx-e.x)>.3?Math.sign(tx-e.x):0}
    }else{
      const mate=s.e[i^2],mine=Math.abs(b.x-e.x),theirs=Math.abs(b.x-mate.x);
      if(mine<=theirs||Math.random()>sk.iq){x=Math.abs(b.x-e.x)>.2?Math.sign(b.x-e.x):0;if(b.y>e.y+2.3&&Math.abs(b.x-e.x)<1.2&&e.y<=0)z=-1}
      else{const tx=(hx+dhx)/2;x=Math.sign(tx-e.x)*.5}
      if(b.shotT>0&&team(b.shooter)!==t&&Math.abs(b.x-e.x)<1.2&&e.y<=0&&Math.random()<sk.iq*.7)z=-1;
    }
    return{x,z,act};
  },
  focus(){return{x:0,z:0}},
  hud(s,me){
    const fmt=t=>{t=Math.max(0,Math.ceil(t));return Math.floor(t/60)+":"+String(t%60).padStart(2,"0")};
    return{rows:s.e.map((e,i)=>({slot:i,text:e.pts+" pts"})),timer:s.ot?"Overtime":fmt(s.clock),
      banner:s.t<1?"Ready…":s.t<2?"Set…":s.t<3?"Ball up!":s.t<3.6?"Go!":""};
  },
  results(s){const w=s.score[0]>=s.score[1]?0:1;return[0,1,2,3].sort((a,b)=>(team(a)===w?0:1)-(team(b)===w?0:1)||s.e[b].pts-s.e[a].pts)},
  resultText(s,i){return s.e[i].pts+" pts"},
  summary(s,me){
    const t=team(me),won=s.score[t]>s.score[1-t];
    return{title:won?"Your team wins!":"Your team lost",lines:["Final score: "+s.score[t]+" to "+s.score[1-t],"You scored "+s.e[me].pts+" points."],list:true};
  },
  reward(s,me){const t=team(me),won=s.score[t]>s.score[1-t];return(won?20:2)+Math.min(10,Math.floor(s.e[me].pts/2))},
  xp(s,me){const t=team(me);return s.score[t]>s.score[1-t]?50:25},
  createView(ctx,players,me,st){return{players,map:st.map,parts:[],texts:[],lastEv:st.evn||0,swish:[0,0],shake:[0,0],t:0}},
  render(ctx,s,dt,v,me){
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
        v.texts.push({x:E.x,y:E.y+1.2,s:E.type==="dunk"?"DUNK!":E.pts===3?"THREE!":"+2",l:1.2,c:hexStr(TEAM_COL[E.team])})}
      else if(E.type==="block")v.texts.push({x:E.x,y:E.y,s:"BLOCKED!",l:1,c:"#ffffff"});
      else if(E.type==="steal")v.texts.push({x:E.x,y:E.y,s:"STEAL!",l:1,c:"#ffd84a"});
      else if(E.type==="ot")v.texts.push({x:12,y:4.5,s:"Overtime! Next basket wins",l:2.2,c:"#ffd84a"});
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
    // players
    const order=[0,1,2,3].sort((a,b)=>s.e[a].y-s.e[b].y);v.px=v.px||[];v.py=v.py||[];const placed=[];
    for(const i of order){
      const e=s.e[i],p=v.players[i];
      const k=Math.min(1,dt*(ctx.client?16:60));
      v.px[i]=v.px[i]==null?e.x:v.px[i]+(e.x-v.px[i])*k;v.py[i]=v.py[i]==null?e.y:v.py[i]+(e.y-v.py[i])*k;
      const rx=v.px[i],ry2=v.py[i];
      g.globalAlpha=.3;g.fillStyle="#000";g.beginPath();g.ellipse(X(rx),Y(0)+2,sc*.5*(1-Math.min(.5,ry2*.2)),sc*.1,0,0,7);g.fill();g.globalAlpha=1;
      g.fillStyle=hexStr(TEAM_COL[team(i)]);g.beginPath();g.ellipse(X(rx),Y(0)+2,sc*.55,sc*.12,0,0,7);g.globalAlpha=.55;g.fill();g.globalAlpha=1;
      drawChar(g,{x:X(rx),y:Y(ry2),s:sc,color:COLORS[i],cos:p.cos,face:e.face,t:v.t,run:Math.min(1,Math.abs(e.vx)/5),air:ry2>.05,hold:s.ball.held===i,noShadow:true});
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
