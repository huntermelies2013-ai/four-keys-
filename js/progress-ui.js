// Draws the daily reward, daily challenges, season pass and achievements. Used by the home page and the Profile page.
const FKUI={
  el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e},
  bar(f){const b=this.el("div","pbar");const i=this.el("i");i.style.width=Math.round(Math.max(0,Math.min(1,f))*100)+"%";b.append(i);return b},
  untilMidnight(){const n=new Date(),m=new Date(n);m.setHours(24,0,0,0);const t=Math.max(0,m-n)/6e4;return Math.floor(t/60)+"h "+Math.floor(t%60)+"m"},
  // three cards: daily reward, challenges, season pass. onChange re-runs after a claim.
  today(root,onChange,profileLink){
    const E=this.el.bind(this);root.replaceChildren();
    const signed=!!FK.name();
    // daily reward
    const d=E("div","pcard");d.append(E("h3",null,"Daily reward"));
    if(!signed){d.append(E("p","muted","Sign in to claim free coins every day."))}
    else{
      const st=FK.dailyState(),days=E("div","days");
      FK.DAILY.forEach((c,k)=>{const x=E("div","day"+(k<st.day-(st.claimed?0:1)?" got":"")+(k===st.day-1?" now":""));x.append(E("b",null,"Day "+(k+1)),E("span",null,c));days.append(x)});
      d.append(days);
      if(st.claimed)d.append(E("p","muted","Claimed today. Come back tomorrow for day "+Math.min(7,st.day+1)+" ("+FK.DAILY[Math.min(6,st.day)]+" coins). New day in "+this.untilMidnight()+"."));
      else{const b=E("button","solid","Claim "+st.amount+" coins");b.type="button";b.onclick=()=>{const got=FK.claimDaily();b.textContent="+"+got+" coins!";b.disabled=true;setTimeout(()=>onChange&&onChange(),900)};d.append(E("p","muted",st.streak>1?"Day "+st.day+" of your streak. Miss a day and it starts over.":"Come back every day for bigger rewards."),b)}
    }
    // challenges
    const c=E("div","pcard");c.append(E("h3",null,"Today's challenges"));
    const ul=E("ul","chals");
    FK.challengeState().forEach(ch=>{const li=E("li",ch.done?"done":null);const top=E("div","ct");top.append(E("span",null,(ch.done?"✓ ":"")+ch.t),E("span","cc","+"+ch.c));li.append(top,this.bar(ch.prog/ch.n),E("small","muted",ch.done?"Done!":ch.prog+" / "+ch.n));ul.append(li)});
    c.append(ul,E("p","muted",(signed?"":"Sign in to earn them. ")+"New challenges in "+this.untilMidnight()+"."));
    // season pass
    const p=E("div","pcard");const ps=FK.passState();
    p.append(E("h3",null,ps.name),E("p","muted",ps.passName+(ps.part===1?" · a new pass with new items starts next month":" · last month of this season")));
    if(ps.upcoming)p.append(E("p","muted","Starts "+ps.start+"."));
    else if(!ps.live)p.append(E("p","muted","This season is over. A new one is coming soon."));
    else{
      const next=Math.min(ps.tiers,ps.tier+1),r=FK.passReward(next);
      p.append(E("div","tier","Tier "+ps.tier+" / "+ps.tiers),this.bar(ps.tier>=ps.tiers?1:ps.into/ps.xpPer));
      p.append(E("p","muted",ps.tier>=ps.tiers?"You finished the pass!":"Next: tier "+next+" gives "+(r.coins?r.coins+" coins":FK.cosItem(r.item).name)+". "+(ps.xpPer-ps.into)+" XP to go."));
      p.append(E("p","muted",ps.daysLeft+" days left in this pass. Every game you play earns pass XP."));
    }
    if(profileLink){const a=E("a","more","Profile, season pass and achievements →");a.href=profileLink;p.append(a)}
    root.append(d,c,p);
  },
  pass(root){
    const E=this.el.bind(this);root.replaceChildren();const ps=FK.passState();
    const grid=E("div","tiers");
    for(let t=1;t<=ps.tiers;t++){const r=FK.passReward(t),got=ps.live&&ps.tier>=t;const x=E("div","t"+(got?" got":"")+(r.item?" big":""));x.append(E("b",null,t),E("span",null,r.coins?r.coins+" coins":FK.cosItem(r.item).name));grid.append(x)}
    root.append(grid);
  },
  achievements(root){
    const E=this.el.bind(this);root.replaceChildren();const p=FK.prog(),have=p?p.ach:[];
    const grid=E("div","achs");
    FK.ACH.forEach(a=>{const ok=have.includes(a.id);const x=E("div","ach"+(ok?" got":""));x.append(E("b",null,(ok?"🏆 ":"🔒 ")+a.n),E("span",null,a.d),E("small",null,"+"+a.c+" coins"));grid.append(x)});
    root.append(E("p","muted",have.length+" of "+FK.ACH.length+" unlocked"),grid);
  },
  stats(root){
    const E=this.el.bind(this);root.replaceChildren();const p=FK.prog();if(!p)return;const s=p.stats,v=k=>s[k]||0;
    const rows=[["Games played",v("all.plays")],["Wins",v("all.win")],["Blaster knockouts",v("blaster.kos")],["Zombies taken down",v("blaster.zombies")],["Flags captured",v("blaster.caps")],["Sumo knock-offs",v("sumo.kos")],["Basketball points",v("hoops.points")],["Dunks",v("hoops.dunks")],["Best Dunk Contest round",v("hoops.max_dunkscore")],["Best 3-Point Contest",v("hoops.max_threes")],["Track Race wins",v("track.win")],["Longest Sky Runner run",v("runner.max_dist")+" m"],["Most apples in Snake",v("snake.max_apples")],["Tallest Stack Tower",v("stack.max_blocks")]];
    const g=E("div","stats");rows.forEach(([n,x])=>{const c=E("div","st");c.append(E("span",null,n),E("b",null,String(x)));g.append(c)});root.append(g);
  }
};
