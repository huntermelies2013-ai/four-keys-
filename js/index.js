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
  const lb=document.getElementById("lb"), rows=FK.board();
  lb.replaceChildren();
  if(!rows.length){const li=document.createElement("li");li.className="empty";li.textContent="No players yet. Sign in and win a game to get on the board.";lb.appendChild(li)}
  rows.forEach(([name,c,l],i)=>{const li=document.createElement("li");const mk=(cls,t)=>{const e=document.createElement("span");e.className=cls;e.textContent=t;return e};li.append(mk("rk",String(i+1).padStart(2,"0")),mk("nm",name),mk("lv","Lv "+l),mk("cn",c+" coins"));lb.appendChild(li)});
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
async function auth(create){
  const n=nameInput.value.trim(), pw=pwInput.value, k=n.toLowerCase(), em=emailInput.value.trim();
  authErr.textContent="";
  if(!n||!pw){ authErr.textContent="Enter a name and a password."; return; }
  if(FK.isBanned(n)){ authErr.textContent="That name is banned on this site."; return; }
  if(!window.crypto||!crypto.subtle){ authErr.textContent="This browser can’t protect passwords here."; return; }
  const all=FK.get("fk-accounts",{}), acc=all[k];
  if(create){
    if(acc){ authErr.textContent="That name is taken on this device. Try signing in."; return; }
    if(!FK.emailOk(em)){ authErr.textContent="Enter your email. You'll need it if you ever forget your password."; emailInput.focus(); return; }
    if(pw.length<6){ authErr.textContent="Use a password with at least 6 characters."; return; }
    const salt=newSalt();
    all[k]={name:n,email:em,salt,hash:await hashPw(pw,salt)};
    FK.set("fk-accounts",all);
    finishSignIn(n);
  }else{
    if(!acc){ authErr.textContent="No account with that name on this device. Choose Create account."; return; }
    if(await hashPw(pw,acc.salt)!==acc.hash){ authErr.textContent="Wrong password. If you forgot it, choose Forgot password."; return; }
    if(!acc.email){
      if(!FK.emailOk(em)){ authErr.textContent="Your account needs an email now, so you can reset your password if you forget it. Type it above and sign in again."; emailInput.focus(); return; }
      acc.email=em; FK.set("fk-accounts",all);
    }
    finishSignIn(acc.name);
  }
}
const authForm=document.getElementById("authform"), resetForm=document.getElementById("resetform");
const showReset=on=>{authForm.hidden=on;resetForm.hidden=!on};
signin.onclick=()=>{ nameInput.value=""; pwInput.value=""; emailInput.value=""; authErr.textContent=""; showReset(false); dlg.showModal(); nameInput.focus(); };
authForm.onsubmit=e=>{ e.preventDefault(); auth(false); };
document.getElementById("create").onclick=()=>auth(true);
document.getElementById("forgot").onclick=()=>{
  showReset(true);const r=document.getElementById("rname");r.value=nameInput.value.trim();
  document.getElementById("resetmsg").textContent="We'll email a code to the address saved on your account.";
  document.getElementById("reseterr").textContent="";document.getElementById("codebox").hidden=true;document.getElementById("setpw").hidden=true;
  (r.value?document.getElementById("sendcode"):r).focus();
};
document.getElementById("back").onclick=()=>{showReset(false);nameInput.focus()};
document.getElementById("sendcode").onclick=async()=>{
  const n=document.getElementById("rname").value.trim(),err=document.getElementById("reseterr"),msg=document.getElementById("resetmsg");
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
signout.onclick=()=>{ store("player-name",null); refresh(); };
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
