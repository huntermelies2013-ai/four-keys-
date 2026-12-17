// Shared helpers: player name, coins, leaderboard, bans. Data is saved in this browser only.
const FK={
  get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},
  isBanned(n){return this.get("fk-banned",[]).includes(String(n).toLowerCase())},
  name(){let n=null;try{n=localStorage.getItem("player-name")}catch(e){}return n&&!this.isBanned(n)?n:null},
  coins(){const n=this.name();return n?(this.get("fk-coins",{})[n]||0):0},
  add(n){const p=this.name();if(!p)return false;const c=this.get("fk-coins",{});c[p]=(c[p]||0)+n;this.set("fk-coins",c);return true},
  board(){return Object.entries(this.get("fk-coins",{})).filter(([n])=>!this.isBanned(n)).sort((a,b)=>b[1]-a[1]).slice(0,10)},
  salt(){return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))},
  async hash(pw,salt){
    const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveBits"]);
    const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:Uint8Array.from(atob(salt),c=>c.charCodeAt(0)),iterations:100000,hash:"SHA-256"},key,256);
    return btoa(String.fromCharCode(...new Uint8Array(bits)));
  },
  pop(el,t){const d=document.createElement("div");d.className="pop";d.textContent=t;el.appendChild(d);setTimeout(()=>d.remove(),1400)},
  refresh(coinsEl,noteEl){
    const n=this.name();
    coinsEl.textContent=n?this.coins()+" coins":"Not signed in";
    noteEl.textContent="";
    if(n){noteEl.textContent="Playing as "+n+". Wins earn coins."}
    else{const a=document.createElement("a");a.href="index.html";a.textContent="Sign in on the home page";a.style.textDecoration="underline";noteEl.append(a," to earn coins.")}
  }
};
