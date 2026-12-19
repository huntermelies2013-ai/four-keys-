// Shared helpers: accounts, coins, levels, cosmetics, leaderboard, bans. Saved in this browser only.
const FK={
  /* owner account: perks only turn on after the owner password is entered on this device (owner page) */
  OWNER:"Hunter-ceo",OWNER_SALT:"YO+5Fo68v9PlKVFERFAHow==",OWNER_HASH:"8/yNeNAycap4hGcvQPsbNVHblQYgjiE3SGO+UGQToGY=",
  isOwnerName(n){return String(n||"").trim().toLowerCase()===this.OWNER.toLowerCase()},
  ownerUnlocked(){try{return localStorage.getItem("fk-owner-ok")==="1"}catch(e){return false}},
  // Anyone who enters the owner password gets owner perks on their own account (saved on this device).
  owners(){return this.get("fk-owners",[])},
  // owner perks only ever work for the owner account (Hunter-ceo); its perks are saved with the online account too
  isOwner(n){n=n===undefined?this.name():n;if(!n||!this.isOwnerName(n))return false;return this.owners().includes(this.OWNER.toLowerCase())||this.ownerUnlocked()},
  async checkOwnerCode(code){return await this.hash(String(code||"").trim(),this.OWNER_SALT)===this.OWNER_HASH},
  async unlockOwner(code,who){const n=who||this.name();if(!n||!this.isOwnerName(n))return false;if(!await this.checkOwnerCode(code))return false;const o=this.owners().filter(x=>x!==this.OWNER.toLowerCase());o.push(this.OWNER.toLowerCase());this.set("fk-owners",o);try{localStorage.setItem("fk-owner-ok","1")}catch(e){}return true},
  lockOwner(who){const n=who||this.name();if(n){const k=n.trim().toLowerCase();this.set("fk-owners",this.owners().filter(x=>x!==k));if(this.isOwnerName(n))try{localStorage.removeItem("fk-owner-ok")}catch(e){}}},
  levelLabel(){return this.isOwner()?"∞":String(this.level())},
  coinsLabel(){return this.isOwner()?"∞":String(this.coins())},
  get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}if(this.SYNC.includes(k))this.touch()},
  /* ---------- online accounts (cloud.js keeps these in sync with Firebase) ---------- */
  SYNC:["fk-coins","fk-xp","fk-cos","fk-prog","fk-botpref","fk-owners","fk-social"],

  /* ---------- weekend events: switch on by themselves Friday to Sunday, a different one each week ---------- */
  EVENTS:[
    {id:"double",icon:"💰",name:"Double Coins",desc:"Every coin you earn counts twice."},
    {id:"lowgrav",icon:"🪐",name:"Low Gravity",desc:"Jumps, shots and bounces float in every game with jumping."},
    {id:"turbo",icon:"⚡",name:"Turbo",desc:"Everyone runs 30% faster in the 3D games."},
    {id:"giants",icon:"🦖",name:"Giants",desc:"Every character is super-sized."}
  ],
  eventFor(d){d=d||new Date();const day=d.getDay();if(day!==5&&day!==6&&day!==0)return null;
    const fri=new Date(d.getFullYear(),d.getMonth(),d.getDate()-(day===0?2:day-5));const wk=Math.round((fri-new Date(2026,11,4))/6048e5);
    return{...this.EVENTS[((wk%4)+4)%4],ends:new Date(fri.getFullYear(),fri.getMonth(),fri.getDate()+3)}},
  event(){return this.eventFor()},
  nextEvent(){const d=new Date();for(let i=1;i<8;i++){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate()+i);if(x.getDay()===5)return{...this.eventFor(x),starts:x}}return null},
  eventOn(id){const e=this.event();return!!e&&e.id===id},

  /* ---------- ranked: online matches against other players earn or lose rank points (RP) ---------- */
  RANKS:[{name:"Bronze",icon:"🥉",min:0,col:"#c98a4b"},{name:"Silver",icon:"🥈",min:200,col:"#c9d3e0"},{name:"Gold",icon:"🥇",min:500,col:"#ffc23d"},{name:"Platinum",icon:"💠",min:900,col:"#5fe3d0"},{name:"Diamond",icon:"💎",min:1400,col:"#7fb6ff"}],
  rankInfo(rp){rp=Math.max(0,rp|0);let i=0;while(i<this.RANKS.length-1&&rp>=this.RANKS[i+1].min)i++;const r=this.RANKS[i],nx=this.RANKS[i+1];return{...r,i,rp,next:nx?nx.min:null,into:nx?(rp-r.min)/(nx.min-r.min):1}},
  ranked(){const p=this.prog&&this.prog();return(p&&p.rank)||{rp:0,w:0,l:0}},
  rankResult(place,humans){
    if(!this.name()||!this.prog)return null;const p=this.prog();const r=p.rank||{rp:0,w:0,l:0};const before=this.rankInfo(r.rp);
    const win=place===0,delta=win?20+5*Math.min(4,humans-1):place<Math.ceil(humans/2)?6:-12;
    r.rp=Math.max(0,r.rp+delta);if(win)r.w++;else r.l++;p.rank=r;this.saveProg(p);
    const after=this.rankInfo(r.rp);return{delta,rp:r.rp,before,after,up:after.i>before.i,down:after.i<before.i};
  },

  /* ---------- friends and clans (saved per player; online lookups live in cloud.js) ---------- */
  social(n){n=n||this.name();return Object.assign({friends:[],clan:null},(n&&this.get("fk-social",{})[n])||{})},
  saveSocial(d){const n=this.name();if(!n)return;const m=this.get("fk-social",{});m[n]=d;this.set("fk-social",m)},
  clanTag(n){const c=this.social(n).clan;return c?String(c):""},
  displayName(n){n=n||this.name()||"";const t=this.clanTag(n);return(t?"["+t+"] ":"")+n},
  raw(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},
  stampOf(n){return this.get("fk-stamp",{})[String(n||"").toLowerCase()]||0},
  touch(){const n=this.name();if(!n)return;const st=this.get("fk-stamp",{});st[n.toLowerCase()]=Date.now();this.raw("fk-stamp",st);try{dispatchEvent(new Event("fk-dirty"))}catch(e){}},
  // everything saved for one player, as one object
  exportPlayer(n){
    const k=String(n).toLowerCase(),pick=key=>this.get(key,{})[n];
    return{name:n,coins:pick("fk-coins")||0,xp:pick("fk-xp")||0,cos:this.get("fk-cos",{})[n]||null,prog:pick("fk-prog")||null,botpref:pick("fk-botpref")||null,social:this.get("fk-social",{})[n]||null,owner:this.isOwner(n),stamp:this.stampOf(n)};
  },
  importPlayer(d){
    const n=d.name,k=String(n).toLowerCase();
    const put=(key,v)=>{const m=this.get(key,{});if(v==null)delete m[n];else m[n]=v;this.raw(key,m)};
    put("fk-coins",d.coins||0);put("fk-xp",d.xp||0);put("fk-cos",d.cos||null);put("fk-prog",d.prog||null);put("fk-botpref",d.botpref||null);put("fk-social",d.social||null);
    let o=this.owners().filter(x=>x!==k);if(d.owner)o.push(k);this.raw("fk-owners",o);
    const st=this.get("fk-stamp",{});st[k]=d.stamp||Date.now();this.raw("fk-stamp",st);
  },
  isBanned(n){return this.get("fk-banned",[]).includes(String(n).toLowerCase())},
  name(){let n=null;try{n=localStorage.getItem("player-name")}catch(e){}return n&&!this.isBanned(n)?n:null},

  /* coins */
  coins(){const n=this.name();if(this.isOwner(n))return 1e9;return n?(this.get("fk-coins",{})[n]||0):0},
  add(n){const p=this.name();if(!p)return false;if(n>0&&this.eventOn("double"))n*=2;const c=this.get("fk-coins",{});c[p]=(c[p]||0)+n;this.set("fk-coins",c);return true},
  spend(n){const p=this.name();if(!p)return false;if(this.isOwner(p))return true;const c=this.get("fk-coins",{});if((c[p]||0)<n)return false;c[p]-=n;this.set("fk-coins",c);return true},

  /* levels: each level needs a bit more XP than the last */
  xpFor(l){return 40+4*l},
  levelInfo(xp){let l=1;while(xp>=this.xpFor(l)&&l<999){xp-=this.xpFor(l);l++}return{level:l,into:xp,need:this.xpFor(l)}},
  xpOf(n){return this.get("fk-xp",{})[n]||0},
  xp(){const n=this.name();return n?this.xpOf(n):0},
  level(){return this.isOwner()?999:this.levelInfo(this.xp()).level},
  levelOf(n){return this.isOwner(n)?999:this.levelInfo(this.xpOf(n)).level},
  addXP(n){
    const p=this.name();if(!p||n<=0||this.isOwner(p))return null;
    const x=this.get("fk-xp",{}),before=this.levelInfo(x[p]||0).level;
    x[p]=(x[p]||0)+Math.round(n);this.set("fk-xp",x);
    return{before,after:this.levelInfo(x[p]).level,gained:Math.round(n)};
  },
  // Bots follow your level: 1-25 easy, 26-50 normal, 51-100 hard, then you choose.
  diffForLevel(l){return l<=25?"easy":l<=50?"normal":"hard"},
  canPickBots(){return this.level()>100},
  botDiff(){const l=this.level();if(l<=100)return this.diffForLevel(l);return this.get("fk-botpref",{})[this.name()]||"hard"},
  setBotPref(d){const p=this.name();if(!p)return;const b=this.get("fk-botpref",{});b[p]=d;this.set("fk-botpref",b)},

  /* cosmetics */
  SLOTS:["hat","face","outfit","hands","shoes","color"],
  COS:[
    {id:"cap",type:"hat",name:"Ball Cap",price:30,lvl:1},
    {id:"beanie",type:"hat",name:"Beanie",price:40,lvl:1},
    {id:"party",type:"hat",name:"Party Hat",price:50,lvl:1},
    {id:"h_santa",type:"hat",name:"Santa Hat",price:60,lvl:1},
    {id:"h_chef",type:"hat",name:"Chef Hat",price:70,lvl:2},
    {id:"h_bunny",type:"hat",name:"Bunny Ears",price:80,lvl:3},
    {id:"h_cat",type:"hat",name:"Cat Ears",price:80,lvl:3},
    {id:"h_headphones",type:"hat",name:"Headphones",price:90,lvl:4},
    {id:"cowboy",type:"hat",name:"Cowboy Hat",price:90,lvl:5},
    {id:"h_hard",type:"hat",name:"Hard Hat",price:110,lvl:6},
    {id:"tophat",type:"hat",name:"Top Hat",price:120,lvl:10},
    {id:"h_pirate",type:"hat",name:"Pirate Hat",price:180,lvl:12},
    {id:"propeller",type:"hat",name:"Propeller Cap",price:160,lvl:15},
    {id:"h_grad",type:"hat",name:"Graduation Cap",price:150,lvl:18},
    {id:"horns",type:"hat",name:"Devil Horns",price:200,lvl:20},
    {id:"h_flower",type:"hat",name:"Flower Crown",price:200,lvl:22},
    {id:"h_viking",type:"hat",name:"Viking Helmet",price:240,lvl:25},
    {id:"h_wizard",type:"hat",name:"Wizard Hat",price:280,lvl:30},
    {id:"halo",type:"hat",name:"Halo",price:260,lvl:35},
    {id:"h_astro",type:"hat",name:"Space Helmet",price:400,lvl:50},
    {id:"crown",type:"hat",name:"Royal Crown",price:450,lvl:60},
    {id:"f_blush",type:"face",name:"Rosy Cheeks",price:30,lvl:1},
    {id:"shades",type:"face",name:"Shades",price:40,lvl:1},
    {id:"f_clown",type:"face",name:"Clown Nose",price:45,lvl:1},
    {id:"retro",type:"face",name:"Round Glasses",price:60,lvl:1},
    {id:"stache",type:"face",name:"Mustache",price:70,lvl:3},
    {id:"f_mask",type:"face",name:"Hero Mask",price:90,lvl:6},
    {id:"f_heart",type:"face",name:"Heart Glasses",price:100,lvl:7},
    {id:"ninja",type:"face",name:"Ninja Headband",price:110,lvl:8},
    {id:"f_star",type:"face",name:"Star Glasses",price:120,lvl:10},
    {id:"f_eyepatch",type:"face",name:"Eye Patch",price:120,lvl:12},
    {id:"f_bandana",type:"face",name:"Bandana",price:130,lvl:14},
    {id:"f_monocle",type:"face",name:"Monocle",price:150,lvl:16},
    {id:"f_beard",type:"face",name:"Big Beard",price:160,lvl:20},
    {id:"f_goggles",type:"face",name:"Ski Goggles",price:170,lvl:24},
    {id:"cyber",type:"face",name:"Cyber Visor",price:220,lvl:30},
    {id:"f_scuba",type:"face",name:"Scuba Mask",price:210,lvl:32},
    {id:"f_vr",type:"face",name:"VR Headset",price:320,lvl:45},
    {id:"o_tee",type:"outfit",name:"T-Shirt",price:40,lvl:1},
    {id:"o_scarf",type:"outfit",name:"Scarf",price:50,lvl:1},
    {id:"o_hoodie",type:"outfit",name:"Hoodie",price:90,lvl:4},
    {id:"o_overalls",type:"outfit",name:"Overalls",price:100,lvl:6},
    {id:"o_jersey",type:"outfit",name:"Jersey",price:120,lvl:8},
    {id:"o_lab",type:"outfit",name:"Lab Coat",price:150,lvl:14},
    {id:"o_suit",type:"outfit",name:"Suit and Tie",price:200,lvl:20},
    {id:"o_tux",type:"outfit",name:"Tuxedo",price:260,lvl:28},
    {id:"o_cape",type:"outfit",name:"Hero Cape",price:300,lvl:35,back:true},
    {id:"o_armor",type:"outfit",name:"Knight Armor",price:380,lvl:45},
    {id:"o_wings",type:"outfit",name:"Angel Wings",price:450,lvl:55,back:true},
    {id:"o_jetpack",type:"outfit",name:"Jetpack",price:550,lvl:65,back:true},
    {id:"g_mitts",type:"hands",name:"Cartoon Gloves",price:40,lvl:1},
    {id:"g_mittens",type:"hands",name:"Mittens",price:50,lvl:2},
    {id:"g_wraps",type:"hands",name:"Hand Wraps",price:60,lvl:4},
    {id:"g_boxing",type:"hands",name:"Boxing Gloves",price:110,lvl:8},
    {id:"g_foam",type:"hands",name:"Foam Finger",price:120,lvl:10},
    {id:"g_claws",type:"hands",name:"Claws",price:160,lvl:16},
    {id:"g_slime",type:"hands",name:"Slime Hands",price:180,lvl:20},
    {id:"g_robot",type:"hands",name:"Robot Hands",price:240,lvl:28},
    {id:"g_ice",type:"hands",name:"Ice Fists",price:300,lvl:36},
    {id:"g_flame",type:"hands",name:"Fire Fists",price:340,lvl:42},
    {id:"g_magic",type:"hands",name:"Magic Orbs",price:420,lvl:52},
    {id:"g_gold",type:"hands",name:"Gold Gauntlets",price:520,lvl:66},
    {id:"s_sneakers",type:"shoes",name:"Sneakers",price:40,lvl:1},
    {id:"s_slippers",type:"shoes",name:"Bunny Slippers",price:60,lvl:2},
    {id:"s_rain",type:"shoes",name:"Rain Boots",price:60,lvl:3},
    {id:"s_hightops",type:"shoes",name:"High-Tops",price:100,lvl:6},
    {id:"s_boots",type:"shoes",name:"Hiking Boots",price:110,lvl:9},
    {id:"s_flippers",type:"shoes",name:"Flippers",price:130,lvl:12},
    {id:"s_clown",type:"shoes",name:"Clown Shoes",price:150,lvl:15},
    {id:"s_cowboy",type:"shoes",name:"Cowboy Boots",price:180,lvl:20},
    {id:"s_skates",type:"shoes",name:"Roller Skates",price:220,lvl:26},
    {id:"s_iceskates",type:"shoes",name:"Ice Skates",price:240,lvl:30},
    {id:"s_rocket",type:"shoes",name:"Rocket Boots",price:420,lvl:50},
    {id:"s_gold",type:"shoes",name:"Gold Kicks",price:520,lvl:64},
    {id:"p_snowbeanie",type:"hat",name:"Snowflake Beanie",price:0,lvl:1,excl:"Season 1 pass, tier 5",season:1,pass:0},
    {id:"p_frostcrown",type:"hat",name:"Frost Crown",price:0,lvl:1,excl:"Season 1 pass, tier 30",season:1,pass:0},
    {id:"p_frostvisor",type:"face",name:"Frost Visor",price:0,lvl:1,excl:"Season 1 pass, tier 10",season:1,pass:0},
    {id:"p_icewings",type:"outfit",name:"Ice Wings",price:0,lvl:1,excl:"Season 1 pass, tier 25",season:1,pass:0,back:true},
    {id:"g_trophy",type:"hands",name:"Champion Trophy",price:0,lvl:1,excl:"Win a Basketball Tournament"},
    {id:"p_frostboots",type:"shoes",name:"Frost Boots",price:0,lvl:1,excl:"Season 1 pass, tier 15",season:1,pass:0},
    {id:"c_aurora",type:"color",name:"Aurora",price:0,lvl:1,col:0x6fd8ff,glow:true,excl:"Season 1 pass, tier 20",season:1,pass:0},
    {id:"c_midnight",type:"color",name:"Midnight",price:50,lvl:1,col:0x3b3f8f},
    {id:"c_bubblegum",type:"color",name:"Bubblegum",price:50,lvl:1,col:0xff86c8},
    {id:"c_lime",type:"color",name:"Lime",price:50,lvl:1,col:0xa6e22e},
    {id:"c_ocean",type:"color",name:"Ocean",price:50,lvl:1,col:0x2f8fe0},
    {id:"c_mint",type:"color",name:"Mint",price:50,lvl:1,col:0x7fe3c4},
    {id:"c_grape",type:"color",name:"Grape",price:70,lvl:3,col:0x8a4fd0},
    {id:"c_sunset",type:"color",name:"Sunset",price:70,lvl:4,col:0xff8a3a},
    {id:"c_lava",type:"color",name:"Lava Red",price:80,lvl:5,col:0xe8342c},
    {id:"c_charcoal",type:"color",name:"Charcoal",price:90,lvl:8,col:0x34363f},
    {id:"c_ghost",type:"color",name:"Ghost White",price:140,lvl:12,col:0xf2f5ff},
    {id:"c_neon",type:"color",name:"Neon Glow",price:300,lvl:40,col:0x39ff9a,glow:true},
    {id:"c_chrome",type:"color",name:"Chrome",price:380,lvl:45,col:0xdfe6f0,metal:true},
    {id:"c_rose",type:"color",name:"Rose Gold",price:420,lvl:55,col:0xf0a890,metal:true},
    {id:"c_emerald",type:"color",name:"Emerald",price:480,lvl:62,col:0x22b866,metal:true},
    {id:"c_gold",type:"color",name:"Solid Gold",price:600,lvl:70,col:0xffc23d,metal:true}
  ],
  cosItem(id){return this.COS.find(c=>c.id===id)||this.seasonItem(id)},

  /* ---------- seasons ----------
     Season 1 (Frostbite) runs 2026-12-17 to 2027-01-31. After that a new season starts every two months
     (Feb-Mar, Apr-May, ...) all by itself. Every month gets a new pass with its own 6 cosmetics, so each
     season has two passes: the theme stays the same, the items change.
     When a pass ends its cosmetics can't be earned any more: people who unlocked them keep them,
     and owners always have every one. */
  FROST_THEME:{name:"Frostbite",c1:0xbfeaff,c2:0x4fc8ff,glow:0x3aa8f0,round:0},
  SEASON_THEMES:[
    {name:"Heartfire",c1:0xff4f7a,c2:0xffc2d4,glow:0xff2a5a},
    {name:"Bloom",c1:0x6fd86a,c2:0xffa8d8,glow:0x8aff6a},
    {name:"Heatwave",c1:0xff8a2a,c2:0xffe04a,glow:0xff6a1a},
    {name:"Neon Nights",c1:0x2ae8ff,c2:0xff3ad8,glow:0x2ae8ff},
    {name:"Haunted",c1:0x8a4fd0,c2:0xff8a2a,glow:0xb06aff},
    {name:"Starfall",c1:0x2a3a8a,c2:0xffd23a,glow:0xffc23a}
  ],
  ymd(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")},
  // pass number: 0 = December 2026, 1 = January 2027, 2 = February 2027, ... (one pass per month)
  passNum(d){d=d||new Date();return Math.max(0,(d.getFullYear()-2026)*12+d.getMonth()-11)},
  seasonNum(d){const P=this.passNum(d);return P<2?1:2+Math.floor((P-2)/2)},
  passInfo(P){
    const n=P<2?1:2+Math.floor((P-2)/2),part=P<2?P+1:(P-2)%2+1,T=this.seasonTheme(n);
    return{P,n,part,id:P===0?"S1":"P"+P,theme:T.name,name:"Season "+n+": "+T.name,passName:(part===1?"Month 1":"Month 2")+" pass",
      start:P===0?"2026-12-17":this.ymd(new Date(2026,11+P,1)),end:this.ymd(new Date(2026,12+P,0)),
      seasonEnd:this.ymd(new Date(2026,11+(P<2?1:P+(part===1?1:0))+1,0)),tiers:30,xpPer:120};
  },
  seasonTheme(n){
    if(n<=1)return{...this.FROST_THEME};
    const L=this.SEASON_THEMES,base=L[(n-2)%L.length],round=Math.floor((n-2)/L.length);
    const T={...base,round,name:base.name+(round?" "+["","II","III","IV","V","VI","VII","VIII","IX","X"][Math.min(9,round)]:"")};
    if(round%2){T.c1=base.c2;T.c2=base.c1}
    return T;
  },
  SEASON_SLOTS:{5:"hat",10:"face",15:"shoes",20:"color",25:"outfit",30:"top"},
  // ps{season}_{slot} = month 1 of that season, ps{season}b_{slot} = month 2
  seasonItem(id){
    const m=/^ps(\d+)(b?)_(hat|face|shoes|color|outfit|top)$/.exec(id||"");if(!m)return null;
    const n=+m[1],b=!!m[2],k=m[3];if(n>500||n<1||(n===1&&!b))return null;
    const T=this.seasonTheme(n),r=T.round,w=T.name,o=(n===1?0:n+r)+(b?1:0);
    if(b){const c=T.c1;T.c1=T.c2;T.c2=c}
    const P=n===1?1:2+(n-2)*2+(b?1:0);
    const tier=+Object.keys(this.SEASON_SLOTS).find(t=>this.SEASON_SLOTS[t]===k);
    const shape={hat:["beanie","horns","tophat"][o%3],face:["visor","mask"][o%2],shoes:b?"kicks":"boots",outfit:["wings","cape"][o%2],top:["crown","halo"][o%2],color:"color"}[k];
    const label={beanie:"Beanie",horns:"Horns",tophat:"Top Hat",visor:"Visor",mask:"Mask",boots:"Boots",kicks:"Kicks",wings:"Wings",cape:"Cape",crown:"Crown",halo:"Halo"}[shape];
    const it={id,type:k==="top"?"hat":k,name:k==="color"?T.name+(b?" Shine":" Aura"):w+" "+label,price:0,lvl:1,excl:"Season "+n+" "+(b?"month 2":"month 1")+" pass, tier "+tier,season:n,pass:P,gen:{shape,c1:T.c1,c2:T.c2,glow:T.glow}};
    if(k==="color"){it.col=T.c1;it.glow=true}
    if(k==="outfit")it.back=true;
    return it;
  },
  passItemIds(P){
    if(P<=0)return["p_snowbeanie","p_frostvisor","p_frostboots","c_aurora","p_icewings","p_frostcrown"];
    const n=P<2?1:2+Math.floor((P-2)/2),b=P<2||(P-2)%2===1;
    return Object.values(this.SEASON_SLOTS).map(k=>"ps"+n+(b?"b":"")+"_"+k);
  },
  // can this item still be earned or bought? (items from a pass that has ended can't)
  available(it){return it.pass==null||it.pass>=this.passNum()},
  blankCos(){const d={own:[]};this.SLOTS.forEach(t=>d[t]=null);return d},
  cosData(n){const all=this.get("fk-cos",{});return Object.assign(this.blankCos(),all[n]||{})},
  myCos(){const n=this.name();if(!n)return this.blankCos();const d=this.cosData(n);if(this.isOwner(n))d.own=this.COS.map(c=>c.id);return d},
  equipped(){const c=this.myCos(),e={};this.SLOTS.forEach(t=>e[t]=c[t]||null);return e},
  saveCos(d){const n=this.name();if(!n)return;const all=this.get("fk-cos",{});all[n]=d;this.set("fk-cos",all)},
  buy(id){
    const it=this.cosItem(id),d=this.myCos();
    if(!it||!this.name())return"Sign in first.";
    if(d.own.includes(id))return"You already own this.";
    if(it.excl)return"You can't buy this one. Unlock it: "+it.excl+".";
    if(this.level()<it.lvl)return"Reach level "+it.lvl+" to unlock this.";
    if(!this.spend(it.price))return"You need "+(it.price-this.coins())+" more coins.";
    d.own.push(id);d[it.type]=id;this.saveCos(d);return"";
  },
  equip(id){const it=this.cosItem(id),d=this.myCos();if(!it||!d.own.includes(id))return;d[it.type]=id;this.saveCos(d)},
  unequip(type){const d=this.myCos();d[type]=null;this.saveCos(d)},

  /* leaderboard */
  board(){return Object.entries(this.get("fk-coins",{})).filter(([n])=>!this.isBanned(n)&&!this.isOwner(n)&&!this.isOwnerName(n)).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([n,c])=>[n,c,this.levelOf(n)])},

  /* email and password resets.
     Reset codes are emailed through EmailJS (emailjs.com, free). Fill in the three values below to switch it on. */
  EMAIL:{service:"",template:"",key:""},
  emailReady(){return!!(this.EMAIL.service&&this.EMAIL.template&&this.EMAIL.key)},
  emailOk(e){return/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e||"").trim())},
  maskEmail(e){const[u,d]=String(e).split("@");return(u.slice(0,2)+"***@"+d)},
  account(n){return this.get("fk-accounts",{})[String(n||"").trim().toLowerCase()]||null},
  async setPassword(n,pw){const all=this.get("fk-accounts",{}),k=String(n).trim().toLowerCase();if(!all[k])return false;const salt=this.salt();all[k].salt=salt;all[k].hash=await this.hash(pw,salt);this.set("fk-accounts",all);return true},
  // Emails a 6-digit code. Returns "" when sent, or a message saying why not.
  async sendResetCode(n){
    const acc=this.account(n);
    if(!acc)return"No account with that name on this device.";
    if(!acc.email)return"That account has no email saved. Ask the site owner to reset your password.";
    if(!this.emailReady())return"Email resets aren't switched on yet. Ask the site owner to reset your password from the owner page.";
    const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,"0"),salt=this.salt();
    const r=this.get("fk-reset",{});r[acc.name.toLowerCase()]={salt,hash:await this.hash(code,salt),exp:Date.now()+15*60000,tries:0};this.set("fk-reset",r);
    try{
      const res=await fetch("https://api.emailjs.com/api/v1.0/email/send",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({service_id:this.EMAIL.service,template_id:this.EMAIL.template,user_id:this.EMAIL.key,template_params:{to_email:acc.email,name:acc.name,code}})});
      if(!res.ok)return"The email couldn't be sent. Try again in a minute.";
    }catch(e){return"The email couldn't be sent. Check your internet and try again."}
    return"";
  },
  // Checks a code and sets the new password. Returns "" when it worked.
  async useResetCode(n,code,pw){
    const k=String(n||"").trim().toLowerCase(),r=this.get("fk-reset",{}),e=r[k];
    if(!e||Date.now()>e.exp)return"That code has expired. Send a new one.";
    if(e.tries>=5)return"Too many wrong codes. Send a new one.";
    if(await this.hash(String(code).trim(),e.salt)!==e.hash){e.tries++;this.set("fk-reset",r);return"That code isn't right."}
    if(String(pw).length<6)return"Use a password with at least 6 characters.";
    await this.setPassword(k,pw);delete r[k];this.set("fk-reset",r);return"";
  },

  /* passwords */
  salt(){return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))},
  async hash(pw,salt){
    const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveBits"]);
    const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:Uint8Array.from(atob(salt),c=>c.charCodeAt(0)),iterations:100000,hash:"SHA-256"},key,256);
    return btoa(String.fromCharCode(...new Uint8Array(bits)));
  },

  /* small helpers for the classic games */
  pop(el,t,cls){const d=document.createElement("div");d.className="pop"+(cls?" "+cls:"");d.textContent=t;el.appendChild(d);setTimeout(()=>d.remove(),1400)},
  refresh(coinsEl,noteEl){
    const n=this.name();
    coinsEl.textContent=n?"Lv "+this.levelLabel()+"  |  "+this.coinsLabel()+" coins":"Not signed in";
    noteEl.textContent="";
    if(n){noteEl.textContent="Playing as "+n+". Wins earn coins and XP."}
    else{const a=document.createElement("a");a.href="../index.html";a.textContent="Sign in on the home page";a.style.textDecoration="underline";noteEl.append(a," to earn coins and XP.")}
  }
};
// add every monthly pass's cosmetics up to this month to the Locker list
for(let P=1;P<=FK.passNum();P++)FK.passItemIds(P).forEach(id=>FK.COS.push(FK.seasonItem(id)));
