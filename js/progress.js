// Daily rewards, daily challenges, achievements and the season pass. Saved in this browser, per player.
// Games report what happened with FK.track(gameId, {...}); everything else is worked out here.
Object.assign(FK,{
  GAME_NAMES:{blaster:"Blaster Arena",sumo:"Sumo Smash",hoops:"Basketball Dunk",track:"Track Race",runner:"Sky Runner",coinrush:"Coin Rush",snake:"Snake",guess:"Guess the Number",stack:"Stack Tower",kart:"Kart Racer",hopper:"Sky Hopper"},
  today(d){d=d||new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")},
  dayNum(str){const[y,m,d]=str.split("-").map(Number);return Math.round(new Date(y,m-1,d).getTime()/864e5)},
  blankProg(){return{stats:{},ach:[],daily:{last:"",streak:0},chal:{day:"",prog:[0,0,0],done:[false,false,false]},pass:{season:"",xp:0,got:[]}}},
  prog(){const n=this.name();if(!n)return null;const all=this.get("fk-prog",{});return Object.assign(this.blankProg(),all[n]||{})},
  saveProg(p){const n=this.name();if(!n)return;const all=this.get("fk-prog",{});all[n]=p;this.set("fk-prog",all)},

  /* ---------- daily reward ---------- */
  DAILY:[25,35,50,70,90,120,200],
  dailyState(){
    const p=this.prog();if(!p)return null;
    const t=this.today(),gap=p.daily.last?this.dayNum(t)-this.dayNum(p.daily.last):99;
    const streak=gap===0?p.daily.streak:gap===1?p.daily.streak+1:1;
    return{claimed:gap===0,streak,day:Math.min(streak,7),amount:this.DAILY[Math.min(streak,7)-1]};
  },
  claimDaily(){
    const st=this.dailyState();if(!st||st.claimed)return 0;
    const p=this.prog();p.daily={last:this.today(),streak:st.streak};this.saveProg(p);
    this.add(st.amount);this.checkAch();return st.amount;
  },

  /* ---------- daily challenges: the same 3 for everyone each day ---------- */
  CHAL:[
    {g:"any",s:"plays",n:3,t:"Play 3 games",c:40},
    {g:"any",s:"win",n:2,t:"Win 2 games",c:60},
    {g:"any",s:"plays",n:5,t:"Play 5 games",c:60},
    {g:"blaster",s:"kos",n:10,t:"Get 10 knockouts in Blaster Arena",c:50},
    {g:"blaster",s:"zombies",n:25,t:"Take down 25 zombies in Blaster Arena",c:50},
    {g:"blaster",s:"caps",n:1,t:"Capture a flag in Blaster Arena",c:60},
    {g:"blaster",s:"streaks",n:1,t:"Call in a drone or airstrike in Blaster Arena",c:50},
    {g:"sumo",s:"win",n:1,t:"Win a game of Sumo Smash",c:50},
    {g:"sumo",s:"kos",n:5,t:"Knock 5 players off in Sumo Smash",c:50},
    {g:"sumo",s:"throws",n:3,t:"Grab and throw 3 players in Sumo Smash",c:50},
    {g:"hoops",s:"points",n:20,t:"Score 20 points in Basketball Dunk",c:50},
    {g:"hoops",s:"dunks",n:5,t:"Dunk 5 times in Basketball Dunk",c:50},
    {g:"track",s:"top2",n:2,t:"Finish top 2 in Track Race twice",c:50},
    {g:"coinrush",s:"coins",n:40,t:"Collect 40 coins in Coin Rush",c:50},
    {g:"runner",s:"dist",n:800,t:"Run 800 m in Sky Runner",c:50},
    {g:"snake",s:"apples",n:15,t:"Eat 15 apples in Snake",c:40},
    {g:"guess",s:"win",n:2,t:"Win 2 games of Guess the Number",c:40},
    {g:"stack",s:"blocks",n:30,t:"Stack 30 blocks in Stack Tower",c:50},
    {g:"stack",s:"perfects",n:8,t:"Land 8 perfect drops in Stack Tower",c:50},
    {g:"kart",s:"laps",n:6,t:"Drive 6 laps in Kart Racer",c:50},
    {g:"kart",s:"hits",n:3,t:"Hit 3 racers with items in Kart Racer",c:50},
    {g:"hopper",s:"gates",n:20,t:"Fly through 20 gates in Sky Hopper",c:50}
  ],
  todaysChallenges(){
    let seed=this.dayNum(this.today())*2654435761%4294967296;const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296};
    const pick=[],anyUsed={v:false};
    while(pick.length<3){const i=Math.floor(rnd()*this.CHAL.length),c=this.CHAL[i];if(pick.includes(i))continue;if(c.g==="any"){if(anyUsed.v)continue;anyUsed.v=true}pick.push(i)}
    return pick.map(i=>this.CHAL[i]);
  },
  challengeState(){
    const p=this.prog(),list=this.todaysChallenges();if(!p)return list.map(c=>({...c,prog:0,done:false}));
    const fresh=p.chal.day!==this.today();
    return list.map((c,k)=>({...c,prog:fresh?0:Math.min(c.n,p.chal.prog[k]||0),done:fresh?false:!!p.chal.done[k]}));
  },

  /* ---------- season pass ---------- */
  // a new pass every month, a new season every two months, all from the date (see passInfo in shared.js)
  season(){return this.passInfo(this.passNum())},
  passReward(t){const ids=this.passItemIds(this.passNum()),k=[5,10,15,20,25,30].indexOf(t);return k>=0?{item:ids[k]}:{coins:t%2?25:40}},
  passState(){
    const S=this.season(),t=this.today(),p=this.prog();
    const live=t>=S.start&&t<=S.end,xp=p&&p.pass.season===S.id?p.pass.xp:0;
    const tier=Math.min(S.tiers,Math.floor(xp/S.xpPer));
    return{...S,live,xp,tier,into:xp-tier*S.xpPer,daysLeft:Math.max(0,this.dayNum(S.end)-this.dayNum(t)),upcoming:t<S.start};
  },

  /* ---------- achievements ---------- */
  ACH:[
    {id:"first",n:"First Win",d:"Win any game",c:50,ok:s=>s["all.win"]>=1},
    {id:"win10",n:"Winner",d:"Win 10 games",c:150,ok:s=>s["all.win"]>=10},
    {id:"win50",n:"Unstoppable",d:"Win 50 games",c:500,ok:s=>s["all.win"]>=50},
    {id:"play25",n:"Regular",d:"Play 25 games",c:100,ok:s=>s["all.plays"]>=25},
    {id:"play100",n:"Dedicated",d:"Play 100 games",c:300,ok:s=>s["all.plays"]>=100},
    {id:"allgames",n:"Explorer",d:"Play all 11 games",c:150,ok:s=>["blaster","sumo","hoops","kart","track","runner","coinrush","snake","guess","stack","hopper"].every(g=>s[g+".plays"]>=1)},
    {id:"ko100",n:"Sharpshooter",d:"Get 100 knockouts in Blaster Arena",c:200,ok:s=>s["blaster.kos"]>=100},
    {id:"zom250",n:"Zombie Hunter",d:"Take down 250 zombies",c:250,ok:s=>s["blaster.zombies"]>=250},
    {id:"caps10",n:"Flag Runner",d:"Capture 10 flags",c:200,ok:s=>s["blaster.caps"]>=10},
    {id:"gungame",n:"Gun Master",d:"Win a game of Gun Game",c:150,ok:s=>s["blaster.ggwin"]>=1},
    {id:"sumo10",n:"Sumo Master",d:"Win 10 games of Sumo Smash",c:200,ok:s=>s["sumo.win"]>=10},
    {id:"potato",n:"Hot Hands",d:"Win a game of Hot Potato",c:100,ok:s=>s["sumo.potatowin"]>=1},
    {id:"super10",n:"Super Star",d:"Land 10 super moves in Sumo Smash",c:150,ok:s=>s["sumo.supers"]>=10},
    {id:"pts200",n:"Bucket Getter",d:"Score 200 points in Basketball Dunk",c:200,ok:s=>s["hoops.points"]>=200},
    {id:"dunk50",n:"Slam Dunk",d:"Dunk 50 times",c:200,ok:s=>s["hoops.dunks"]>=50},
    {id:"dunk45",n:"Perfect 10s",d:"Score 45 or more in one Dunk Contest round",c:200,ok:s=>s["hoops.max_dunkscore"]>=45},
    {id:"three20",n:"Splash",d:"Score 20 in a 3-Point Contest",c:200,ok:s=>s["hoops.max_threes"]>=20},
    {id:"champ",n:"Champion",d:"Win a Basketball Tournament (you also get the Champion Trophy)",c:300,ok:s=>s["hoops.tourney"]>=1},
    {id:"race5",n:"Sprinter",d:"Win 5 Track Races",c:150,ok:s=>s["track.win"]>=5},
    {id:"coins500",n:"Coin Magnet",d:"Collect 500 coins in Coin Rush",c:150,ok:s=>s["coinrush.coins"]>=500},
    {id:"snake25",n:"Snake Charmer",d:"Eat 25 apples in one game of Snake",c:150,ok:s=>s["snake.max_apples"]>=25},
    {id:"stack50",n:"Sky High",d:"Stack 50 blocks in one game of Stack Tower",c:200,ok:s=>s["stack.max_blocks"]>=50},
    {id:"run2k",n:"Marathon",d:"Run 2,000 m in one Sky Runner run",c:150,ok:s=>s["runner.max_dist"]>=2000},
    {id:"streak7",n:"Every Day",d:"Claim the daily reward 7 days in a row",c:200,ok:(s,p)=>p.daily.streak>=7},
    {id:"lvl25",n:"Level 25",d:"Reach level 25",c:150,ok:()=>FK.level()>=25},
    {id:"lvl50",n:"Level 50",d:"Reach level 50",c:300,ok:()=>FK.level()>=50},
    {id:"items20",n:"Collector",d:"Own 20 Locker items",c:200,ok:()=>FK.myCos().own.length>=20},
    {id:"pass30",n:"Pass Master",d:"Reach the last tier of a season pass",c:300,ok:(s,p)=>p.pass.got.includes(30)}
  ],
  checkAch(){
    const p=this.prog();if(!p)return[];const out=[];
    for(const a of this.ACH){if(p.ach.includes(a.id))continue;let ok=false;try{ok=a.ok(p.stats,p)}catch(e){}if(ok){p.ach.push(a.id);out.push(a)}}
    if(out.length){this.saveProg(p);out.forEach(a=>this.add(a.c))}
    return out.map(a=>({kind:"ach",text:"Achievement: "+a.n,sub:a.d,coins:a.c}));
  },

  // Exclusive Locker items: earned, never bought.
  grant(id){const d=this.myCos();if(!this.name()||d.own.includes(id))return false;d.own.push(id);this.saveCos(d);return true},

  /* ---------- the one call every game makes ---------- */
  // ev: {plays, win, xp, ...game numbers like kos, points, apples}. Returns messages to show the player.
  track(game,ev){
    const p=this.prog();if(!p)return[];
    const msgs=[];ev=Object.assign({plays:1},ev);
    for(const [k,v] of Object.entries(ev)){
      if(typeof v!=="number"||k==="xp")continue;
      p.stats[game+"."+k]=(p.stats[game+"."+k]||0)+v;
      p.stats[game+".max_"+k]=Math.max(p.stats[game+".max_"+k]||0,v);
      if(k==="plays"||k==="win")p.stats["all."+k]=(p.stats["all."+k]||0)+v;
    }
    // challenges
    const t=this.today();if(p.chal.day!==t)p.chal={day:t,prog:[0,0,0],done:[false,false,false]};
    this.todaysChallenges().forEach((c,k)=>{
      if(p.chal.done[k]||(c.g!=="any"&&c.g!==game))return;
      p.chal.prog[k]=(p.chal.prog[k]||0)+(ev[c.s]||0);
      if(p.chal.prog[k]>=c.n){p.chal.done[k]=true;this.add(c.c);msgs.push({kind:"chal",text:"Challenge done: "+c.t,coins:c.c});ev.xp=(ev.xp||0)+100}
    });
    // season pass
    const S=this.season();
    if(t>=S.start&&t<=S.end){
      if(p.pass.season!==S.id)p.pass={season:S.id,xp:0,got:[]};
      p.pass.xp+=Math.round(ev.xp||20);
      const tier=Math.min(S.tiers,Math.floor(p.pass.xp/S.xpPer));
      for(let k=1;k<=tier;k++)if(!p.pass.got.includes(k)){
        p.pass.got.push(k);const r=this.passReward(k);
        if(r.coins){this.add(r.coins);msgs.push({kind:"pass",text:"Season tier "+k+" reached",coins:r.coins})}
        else{this.saveProg(p);this.grant(r.item);msgs.push({kind:"pass",text:"Season tier "+k+": you unlocked "+this.cosItem(r.item).name+"!"})}
      }
    }
    this.saveProg(p);
    if(game==="hoops"&&ev.tourney&&this.grant("g_trophy"))msgs.push({kind:"item",text:"You won the Champion Trophy! Wear it from the Locker."});
    return msgs.concat(this.checkAch());
  }
});
