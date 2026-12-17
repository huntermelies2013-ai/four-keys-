// Shared helpers: accounts, coins, levels, cosmetics, leaderboard, bans. Saved in this browser only.
const FK={
  /* owner account: perks only turn on after the owner password is entered on this device (admin page) */
  OWNER:"Hunter fourkeys ceo",OWNER_SALT:"YO+5Fo68v9PlKVFERFAHow==",OWNER_HASH:"8/yNeNAycap4hGcvQPsbNVHblQYgjiE3SGO+UGQToGY=",
  isOwnerName(n){return String(n||"").trim().toLowerCase()===this.OWNER.toLowerCase()},
  ownerUnlocked(){try{return localStorage.getItem("fk-owner-ok")==="1"}catch(e){return false}},
  isOwner(n){n=n===undefined?this.name():n;return!!n&&this.isOwnerName(n)&&this.ownerUnlocked()},
  async unlockOwner(code){const h=await this.hash(String(code||"").trim(),this.OWNER_SALT);if(h!==this.OWNER_HASH)return false;try{localStorage.setItem("fk-owner-ok","1")}catch(e){}return true},
  lockOwner(){try{localStorage.removeItem("fk-owner-ok")}catch(e){}},
  levelLabel(){return this.isOwner()?"∞":String(this.level())},
  coinsLabel(){return this.isOwner()?"∞":String(this.coins())},
  get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},
  isBanned(n){return this.get("fk-banned",[]).includes(String(n).toLowerCase())},
  name(){let n=null;try{n=localStorage.getItem("player-name")}catch(e){}return n&&!this.isBanned(n)?n:null},

  /* coins */
  coins(){const n=this.name();if(this.isOwner(n))return 1e9;return n?(this.get("fk-coins",{})[n]||0):0},
  add(n){const p=this.name();if(!p)return false;const c=this.get("fk-coins",{});c[p]=(c[p]||0)+n;this.set("fk-coins",c);return true},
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
  COS:[
    {id:"cap",type:"hat",name:"Ball Cap",price:30,lvl:1},
    {id:"beanie",type:"hat",name:"Beanie",price:40,lvl:1},
    {id:"party",type:"hat",name:"Party Hat",price:50,lvl:1},
    {id:"cowboy",type:"hat",name:"Cowboy Hat",price:90,lvl:5},
    {id:"tophat",type:"hat",name:"Top Hat",price:120,lvl:10},
    {id:"propeller",type:"hat",name:"Propeller Cap",price:160,lvl:15},
    {id:"horns",type:"hat",name:"Devil Horns",price:200,lvl:20},
    {id:"halo",type:"hat",name:"Halo",price:260,lvl:35},
    {id:"crown",type:"hat",name:"Royal Crown",price:450,lvl:60},
    {id:"shades",type:"face",name:"Shades",price:40,lvl:1},
    {id:"retro",type:"face",name:"Round Glasses",price:60,lvl:1},
    {id:"stache",type:"face",name:"Mustache",price:70,lvl:3},
    {id:"ninja",type:"face",name:"Ninja Headband",price:110,lvl:8},
    {id:"cyber",type:"face",name:"Cyber Visor",price:220,lvl:30},
    {id:"c_midnight",type:"color",name:"Midnight",price:50,lvl:1,col:0x3b3f8f},
    {id:"c_bubblegum",type:"color",name:"Bubblegum",price:50,lvl:1,col:0xff86c8},
    {id:"c_lime",type:"color",name:"Lime",price:50,lvl:1,col:0xa6e22e},
    {id:"c_lava",type:"color",name:"Lava Red",price:80,lvl:5,col:0xe8342c},
    {id:"c_ghost",type:"color",name:"Ghost White",price:140,lvl:12,col:0xf2f5ff},
    {id:"c_chrome",type:"color",name:"Chrome",price:380,lvl:45,col:0xdfe6f0,metal:true},
    {id:"c_gold",type:"color",name:"Solid Gold",price:600,lvl:70,col:0xffc23d,metal:true}
  ],
  cosItem(id){return this.COS.find(c=>c.id===id)||null},
  cosData(n){const all=this.get("fk-cos",{});return all[n]||{own:[],hat:null,face:null,color:null}},
  myCos(){const n=this.name();if(!n)return{own:[],hat:null,face:null,color:null};const d=this.cosData(n);if(this.isOwner(n))d.own=this.COS.map(c=>c.id);return d},
  equipped(){const c=this.myCos();return{hat:c.hat||null,face:c.face||null,color:c.color||null}},
  saveCos(d){const n=this.name();if(!n)return;const all=this.get("fk-cos",{});all[n]=d;this.set("fk-cos",all)},
  buy(id){
    const it=this.cosItem(id),d=this.myCos();
    if(!it||!this.name())return"Sign in first.";
    if(d.own.includes(id))return"You already own this.";
    if(this.level()<it.lvl)return"Reach level "+it.lvl+" to unlock this.";
    if(!this.spend(it.price))return"You need "+(it.price-this.coins())+" more coins.";
    d.own.push(id);d[it.type]=id;this.saveCos(d);return"";
  },
  equip(id){const it=this.cosItem(id),d=this.myCos();if(!it||!d.own.includes(id))return;d[it.type]=id;this.saveCos(d)},
  unequip(type){const d=this.myCos();d[type]=null;this.saveCos(d)},

  /* leaderboard */
  board(){return Object.entries(this.get("fk-coins",{})).filter(([n])=>!this.isBanned(n)&&!this.isOwnerName(n)).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([n,c])=>[n,c,this.levelOf(n)])},

  /* passwords */
  salt(){return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))},
  async hash(pw,salt){
    const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveBits"]);
    const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:Uint8Array.from(atob(salt),c=>c.charCodeAt(0)),iterations:100000,hash:"SHA-256"},key,256);
    return btoa(String.fromCharCode(...new Uint8Array(bits)));
  },

  /* small helpers for the classic games */
  pop(el,t){const d=document.createElement("div");d.className="pop";d.textContent=t;el.appendChild(d);setTimeout(()=>d.remove(),1400)},
  refresh(coinsEl,noteEl){
    const n=this.name();
    coinsEl.textContent=n?"Lv "+this.levelLabel()+"  |  "+this.coinsLabel()+" coins":"Not signed in";
    noteEl.textContent="";
    if(n){noteEl.textContent="Playing as "+n+". Wins earn coins and XP."}
    else{const a=document.createElement("a");a.href="index.html";a.textContent="Sign in on the home page";a.style.textDecoration="underline";noteEl.append(a," to earn coins and XP.")}
  }
};
