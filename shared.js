// Shared helpers: player name, coins, leaderboard. Data is saved in this browser only.
const FK={
  get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},
  name(){try{return localStorage.getItem("player-name")}catch(e){return null}},
  coins(){const n=this.name();return n?(this.get("fk-coins",{})[n]||0):0},
  add(n){const p=this.name();if(!p)return false;const c=this.get("fk-coins",{});c[p]=(c[p]||0)+n;this.set("fk-coins",c);return true},
  board(){return Object.entries(this.get("fk-coins",{})).sort((a,b)=>b[1]-a[1]).slice(0,10)},
  pop(el,t){const d=document.createElement("div");d.className="pop";d.textContent=t;el.appendChild(d);setTimeout(()=>d.remove(),1400)},
  refresh(coinsEl,noteEl){
    const n=this.name();
    coinsEl.textContent=n?this.coins()+" coins":"Not signed in";
    noteEl.textContent="";
    if(n){noteEl.textContent="Playing as "+n+". Wins earn coins."}
    else{const a=document.createElement("a");a.href="index.html";a.textContent="Sign in on the home page";a.style.textDecoration="underline";noteEl.append(a," to earn coins.")}
  }
};
