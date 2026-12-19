// ---- Falling W A S D keys in the header ----
(function(){
  const c=document.getElementById("fx"), ctx=c.getContext("2d"), hero=c.parentElement;
  const letters=["W","A","S","D"];
  let w,h,keys=[];
  const still=window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function resize(){
    const r=window.devicePixelRatio||1;
    w=hero.clientWidth; h=hero.clientHeight;
    c.width=w*r; c.height=h*r; ctx.setTransform(r,0,0,r,0,0);
    const n=Math.max(10,Math.round(w/55));
    keys=Array.from({length:n},()=>({
      x:Math.random()*w, y:Math.random()*h,
      s:22+Math.random()*34, v:.15+Math.random()*.4,
      a:Math.random()*Math.PI, spin:(Math.random()-.5)*.006,
      ch:letters[Math.floor(Math.random()*4)], o:.18+Math.random()*.3
    }));
  }

  function path(x,y,s,r){
    ctx.beginPath(); ctx.moveTo(x+r,y);
    ctx.arcTo(x+s,y,x+s,y+s,r); ctx.arcTo(x+s,y+s,x,y+s,r);
    ctx.arcTo(x,y+s,x,y,r); ctx.arcTo(x,y,x+s,y,r); ctx.closePath();
  }

  function draw(){
    ctx.clearRect(0,0,w,h);
    for(const k of keys){
      ctx.save();
      ctx.translate(k.x,k.y); ctx.rotate(k.a); ctx.globalAlpha=k.o;
      path(-k.s/2,-k.s/2,k.s,k.s*.2);
      ctx.fillStyle="#171a20"; ctx.fill();
      ctx.lineWidth=1; ctx.strokeStyle="#3a3f4a"; ctx.stroke();
      ctx.fillStyle="#e9a23b"; ctx.font="700 "+(k.s*.42)+"px 'Archivo',system-ui,sans-serif";
      ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillText(k.ch,0,1);
      ctx.restore();
      if(!still){
        k.y+=k.v; k.a+=k.spin;
        if(k.y-k.s>h){ k.y=-k.s; k.x=Math.random()*w; }
      }
    }
    if(!still) requestAnimationFrame(draw);
  }

  resize(); draw();
  window.addEventListener("resize",()=>{ resize(); if(still) draw(); });
})();

// ---- Simple sign-in (name saved in this browser only) ----
function load(key){ try{ return localStorage.getItem(key); }catch(e){ return null; } }
function store(key,val){ try{ if(val===null) localStorage.removeItem(key); else localStorage.setItem(key,val); }catch(e){} }

const who=document.getElementById("who"), signin=document.getElementById("signin"), signout=document.getElementById("signout");
const dlg=document.getElementById("dlg"), nameInput=document.getElementById("name");

function refresh(){
  if(typeof renderToday==="function"&&document.getElementById("todaygrid"))renderToday();
  let n=load("player-name");
  if(n&&FK.isBanned(n)){ store("player-name",null); n=null; }
  who.textContent=n||"";
  signin.hidden=!!n;
  signout.hidden=!n;
  const best=load("guess-best");
  document.getElementById("best").textContent=best?"Best: "+best+" guesses":"";
  document.getElementById("coins").textContent=n?FK.coinsLabel()+" coins":"";
  const lv=document.getElementById("lvl");lv.hidden=!n;
  if(n){const info=FK.levelInfo(FK.xp());document.getElementById("lvlnum").textContent="Lv "+FK.levelLabel();document.getElementById("lvlbar").style.width=FK.isOwner()?"100%":Math.round(info.into/info.need*100)+"%";lv.title=info.into+" / "+info.need+" XP to level "+(info.level+1)}
  const sb=load("snake-best");
  document.getElementById("snakebest").textContent=sb?"Best: "+sb:"";
  const stb=load("stack-best");document.getElementById("stackbest").textContent=stb?"Best: "+stb:"";
  const hb=load("hopper-best");const hbe=document.getElementById("hopperbest");if(hbe)hbe.textContent=hb?"Best: "+hb+" gates":"";
  renderBoard();renderEvent();
}

/* ---------- leaderboard: everyone online (coins, ranked, clans), or this device when offline ---------- */
var lbKind="coins",lbSeq=0;
function waitCloud(){return new Promise(r=>{const t=()=>window.FKCloud?r(window.FKCloud):setTimeout(t,50);t()})}
document.querySelectorAll(".lbtabs button").forEach(b=>b.onclick=()=>{lbKind=b.dataset.k;document.querySelectorAll(".lbtabs button").forEach(x=>{x.classList.toggle("on",x===b);x.setAttribute("aria-selected",x===b)});renderBoard()});
async function renderBoard(){
  const seq=++lbSeq,lb=document.getElementById("lb"),sub=document.getElementById("lbsub");
  const mk=(cls,t)=>{const e=document.createElement("span");e.className=cls;e.textContent=t;return e};
  const row=(...parts)=>{const li=document.createElement("li");li.append(...parts);lb.appendChild(li)};
  const empty=t=>{const li=document.createElement("li");li.className="empty";li.textContent=t;lb.appendChild(li)};
  let rows=null;
  if(window.FK_FIREBASE){try{rows=await (await waitCloud()).board(lbKind)}catch(e){console.warn(e)}}
  if(seq!==lbSeq)return;
  lb.replaceChildren();lb.dataset.k=lbKind;
  const tag=c=>c?"["+c+"] ":"";
  if(rows){
    sub.textContent=lbKind==="clans"?"Top clans, everyone's coins added up.":lbKind==="rp"?"Top ranked players everywhere. Win online matches to climb.":"Top players everywhere.";
    if(!rows.length)empty(lbKind==="clans"?"No clans yet. Make one on your Profile page.":"No players yet. Sign in and win a game to get on the board.");
    rows.forEach((r,i)=>{const rk=mk("rk",String(i+1).padStart(2,"0"));
      if(lbKind==="clans")row(rk,mk("nm","["+r.tag+"]"),mk("lv",r.members+(r.members===1?" player":" players")),mk("cn",r.coins+" coins"));
      else if(lbKind==="rp"){const ri=FK.rankInfo(r.rp||0);const b=mk("lv",ri.icon+" "+ri.name);b.style.color=ri.col;row(rk,mk("nm",tag(r.clan)+r.name),b,mk("cn",(r.rp||0)+" RP"))}
      else row(rk,mk("nm",tag(r.clan)+r.name),mk("lv","Lv "+r.level),mk("cn",r.coins+" coins"));});
    return;
  }
  sub.textContent="Top players on this device.";
  if(lbKind!=="coins"){empty("Ranked and clan leaderboards need the internet. Check your connection and try again.");return}
  const local=FK.board();
  if(!local.length)empty("No players yet. Sign in and win a game to get on the board.");
  local.forEach(([name,c,l],i)=>row(mk("rk",String(i+1).padStart(2,"0")),mk("nm",name),mk("lv","Lv "+l),mk("cn",c+" coins")));
}
function renderEvent(){
  const bar=document.getElementById("eventbar");if(!bar)return;const e=FK.event(),nx=e?null:FK.nextEvent();
  bar.hidden=false;bar.classList.toggle("on",!!e);
  bar.replaceChildren();const b=document.createElement("b"),p=document.createElement("span");
  if(e){b.textContent=e.icon+" Weekend event: "+e.name;p.textContent=e.desc+" On until Sunday night."}
  else if(nx){b.textContent="Next weekend event: "+nx.icon+" "+nx.name;p.textContent="Starts Friday. "+nx.desc}
  bar.append(b,p);
}

const pwInput=document.getElementById("pw"), authErr=document.getElementById("autherr");
function newSalt(){ return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))); }
async function hashPw(pw,salt){
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveBits"]);
  const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:Uint8Array.from(atob(salt),c=>c.charCodeAt(0)),iterations:100000,hash:"SHA-256"},key,256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
function finishSignIn(n){ store("player-name",n); FK.add(0); pwInput.value=""; dlg.close(); refresh(); }
const emailInput=document.getElementById("email");
// Online accounts (Firebase) are on when cloud-config.js has the settings.
const CLOUD=!!window.FK_FIREBASE;
const cloud=()=>new Promise(r=>{const t=()=>window.FKCloud?r(window.FKCloud):setTimeout(t,50);t()});
async function saveLocal(n,em,pw){const all=FK.get("fk-accounts",{}),salt=newSalt();all[n.toLowerCase()]={...(all[n.toLowerCase()]||{}),name:n,email:em,salt,hash:await hashPw(pw,salt)};FK.set("fk-accounts",all)}
let busy=false;
async function auth(create){
  if(busy)return;
  const n=nameInput.value.trim(), pw=pwInput.value, k=n.toLowerCase(), em=emailInput.value.trim();
  authErr.textContent="";
  if(!window.crypto||!crypto.subtle){ authErr.textContent="This browser can’t protect passwords here."; return; }
  const all=FK.get("fk-accounts",{}), acc=all[k];
  busy=true;authErr.textContent=CLOUD?"One moment...":"";
  try{
  if(create){
    if(!n||!pw){ authErr.textContent="Enter a name and a password."; return; }
    if(FK.isBanned(n)){ authErr.textContent="That name is banned on this site."; return; }
    if(acc){ authErr.textContent="That name is taken on this device. Try signing in."; return; }
    if(!FK.emailOk(em)){ authErr.textContent="Enter your email. You'll need it to sign in on other devices and if you ever forget your password."; emailInput.focus(); return; }
    if(pw.length<6){ authErr.textContent="Use a password with at least 6 characters."; return; }
    if(FK.isOwnerName(n)){const code=prompt("That name is saved for the site owner. Enter the owner password to make it.");if(code==null||!await FK.checkOwnerCode(code)){authErr.textContent="That name is saved for the site owner. Pick another one.";return}}
    if(CLOUD){const r=await (await cloud()).create(n,em,pw);if(r){authErr.textContent=r;return}}
    await saveLocal(n,em,pw);
    finishSignIn(n);
  }else{
    if(!pw){ authErr.textContent="Enter your password."; return; }
    if(acc&&await hashPw(pw,acc.salt)===acc.hash){
      if(FK.isBanned(acc.name)){ authErr.textContent="That name is banned on this site."; return; }
      if(!acc.email){
        if(!FK.emailOk(em)){ authErr.textContent="Your account needs an email now, so you can sign in on other devices and reset your password. Type it above and sign in again."; emailInput.focus(); return; }
        acc.email=em; FK.set("fk-accounts",all);
      }
      if(CLOUD){const r=await (await cloud()).link(acc.name,acc.email,pw);if(r==="taken")setTimeout(()=>alert("Heads up: someone else already uses the name "+acc.name+" online, so this account only works on this device. Make a new account to play on other devices."),300)}
      finishSignIn(acc.name);return;
    }
    if(!CLOUD){ authErr.textContent=acc?"Wrong password. If you forgot it, choose Forgot password.":"No account with that name on this device. Choose Create account."; if(!n)authErr.textContent="Enter a name and a password."; return; }
    // not saved on this device (or the password changed): sign in online with email + password
    const mail=FK.emailOk(em)?em:(acc&&acc.email)||(n.includes("@")?n:"");
    if(!mail){ authErr.textContent=acc?"Wrong password. If you forgot it, choose Forgot password.":"First time on this device? Type the email on your account too."; emailInput.focus(); return; }
    const r=await (await cloud()).signIn(mail,pw);
    if(r.err){ authErr.textContent=r.err; return; }
    if(FK.isBanned(r.name)){ await (await cloud()).signOut(); authErr.textContent="That name is banned on this site."; return; }
    await saveLocal(r.name,mail,pw);
    finishSignIn(r.name);
  }
  }finally{busy=false;if(authErr.textContent==="One moment...")authErr.textContent=""}
}
const authForm=document.getElementById("authform"), resetForm=document.getElementById("resetform");
const showReset=on=>{authForm.hidden=on;resetForm.hidden=!on};
signin.onclick=()=>{ nameInput.value=""; pwInput.value=""; emailInput.value=""; authErr.textContent=""; showReset(false); dlg.showModal(); nameInput.focus(); };
authForm.onsubmit=e=>{ e.preventDefault(); auth(false); };
document.getElementById("create").onclick=()=>auth(true);
document.getElementById("forgot").onclick=()=>{
  showReset(true);const r=document.getElementById("rname");r.value=nameInput.value.trim();
  document.getElementById("resetmsg").textContent=CLOUD?"Type your email (or player name) and we'll email you a link to pick a new password.":"We'll email a code to the address saved on your account.";
  document.querySelector('label[for="rname"]').textContent=CLOUD?"Email or player name":"Player name";document.getElementById("sendcode").textContent=CLOUD?"Email me a link":"Email me a code";
  document.getElementById("reseterr").textContent="";document.getElementById("codebox").hidden=true;document.getElementById("setpw").hidden=true;
  (r.value?document.getElementById("sendcode"):r).focus();
};
document.getElementById("back").onclick=()=>{showReset(false);nameInput.focus()};
document.getElementById("sendcode").onclick=async()=>{
  const n=document.getElementById("rname").value.trim(),err=document.getElementById("reseterr"),msg=document.getElementById("resetmsg");
  if(CLOUD){
    err.textContent="";const acc=FK.account(n),mail=n.includes("@")?n:acc&&acc.email;
    if(!mail){err.textContent="Type the email on your account.";return}
    msg.textContent="Sending...";const r=await (await cloud()).resetPassword(mail);
    if(r){msg.textContent="";err.textContent=r;return}
    msg.textContent="If "+FK.maskEmail(mail)+" has an account, we sent it a link to pick a new password. Check your spam folder too. Then come back and sign in with your email and new password.";return;
  }
  err.textContent="";if(!n){err.textContent="Type your player name first.";return}
  msg.textContent="Sending...";
  const r=await FK.sendResetCode(n);
  if(r){msg.textContent="";err.textContent=r;return}
  msg.textContent="We sent a 6-digit code to "+FK.maskEmail(FK.account(n).email)+". It works for 15 minutes. Check your spam folder if you don't see it.";
  document.getElementById("codebox").hidden=false;document.getElementById("setpw").hidden=false;document.getElementById("rcode").focus();
};
resetForm.onsubmit=async e=>{
  e.preventDefault();
  const n=document.getElementById("rname").value.trim(),err=document.getElementById("reseterr");
  const r=await FK.useResetCode(n,document.getElementById("rcode").value,document.getElementById("rpw").value);
  if(r){err.textContent=r;return}
  document.getElementById("rcode").value="";document.getElementById("rpw").value="";
  finishSignIn(FK.account(n).name);
};
document.getElementById("cancel").onclick=()=>dlg.close();
signout.onclick=async()=>{ if(CLOUD&&window.FKCloud)await FKCloud.signOut(); store("player-name",null); refresh(); };
if(CLOUD){const note=document.querySelector("#authform .note");if(note)note.textContent="Your account is saved online, so you can sign in on any device: type your email and password. Don\u2019t reuse a password from anywhere else.";document.getElementById("emailhint").textContent="(needed to create an account, or the first time on a new device)"}
refresh();

// Get the app: iPhones and iPads get the install profile, everything else gets Add to Home Screen steps.
const appDlg=document.getElementById("appdlg");
const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
document.getElementById("getapp").onclick=()=>{document.getElementById("app-ios").hidden=!isIOS;document.getElementById("app-other").hidden=isIOS;appDlg.showModal()};
document.querySelectorAll(".closeapp").forEach(b=>b.onclick=()=>appDlg.close());
if(window.matchMedia&&matchMedia("(display-mode: standalone)").matches||navigator.standalone)document.getElementById("getapp").hidden=true;

// Today: daily reward, challenges and season pass
function renderToday(){FKUI.today(document.getElementById("todaygrid"),()=>{renderToday();refresh()},"pages/profile.html")}
renderToday();
