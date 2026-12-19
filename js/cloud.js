// Online accounts: keeps each player's coins, level, Locker and progress in Firebase,
// so they can sign in on any device. Turned on by the settings in cloud-config.js.
// Saved online: users/{uid} (only that player can read or write it) and names/{name} (who owns each player name).
const cfg=window.FK_FIREBASE;
const BASE="https://www.gstatic.com/firebasejs/10.12.2/";
let api=null,timer=null,pushing=null;

const ERR={
  "auth/invalid-credential":"Wrong email or password.","auth/wrong-password":"Wrong email or password.","auth/user-not-found":"Wrong email or password.",
  "auth/invalid-email":"That email doesn't look right.","auth/email-already-in-use":"That email already has an account. Choose Sign in instead.",
  "auth/weak-password":"Use a password with at least 6 characters.","auth/too-many-requests":"Too many tries. Wait a few minutes and try again.",
  "auth/network-request-failed":"Couldn't reach the internet. Check your connection and try again."
};
const msg=e=>ERR[e&&e.code]||"Something went wrong ("+((e&&(e.code||e.message))||"error")+"). Try again.";
const key=n=>String(n||"").trim().toLowerCase();
const links=()=>FK.get("fk-cloud",{});
const setLink=(n,uid)=>{const l=links();if(uid)l[key(n)]=uid;else delete l[key(n)];FK.raw("fk-cloud",l)};

async function start(){
  const [app,A,F]=await Promise.all([import(BASE+"firebase-app.js"),import(BASE+"firebase-auth.js"),import(BASE+"firebase-firestore.js")]);
  const a=app.initializeApp(cfg),auth=A.getAuth(a),db=F.getFirestore(a);
  if(window.FK_FIREBASE_EMU){A.connectAuthEmulator(auth,window.FK_FIREBASE_EMU.auth,{disableWarnings:true})}
  await auth.authStateReady();
  api={A,F,auth,db};return api;
}
const userRef=uid=>api.F.doc(api.db,"users",uid);
const nameRef=n=>api.F.doc(api.db,"names",key(n));

// the signed-in Firebase user, if it belongs to the player signed in on this page
function mine(){const u=api&&api.auth.currentUser,n=FK.name();return u&&n&&links()[key(n)]===u.uid?u:null}

async function push(){
  const u=mine();if(!u)return;
  const n=FK.name(),d=FK.exportPlayer(n);
  try{await api.F.setDoc(userRef(u.uid),d,{merge:true})}catch(e){console.warn("Four Keys: couldn't save online",e)}
  // the shared leaderboard (the owner account never shows on it)
  if(!FK.isOwner(n)&&!FK.isOwnerName(n)&&!FK.isBanned(n)){
    const r=FK.ranked?FK.ranked():{rp:0};
    try{await api.F.setDoc(api.F.doc(api.db,"board",u.uid),{name:n,coins:d.coins||0,level:FK.levelOf(n),rp:r.rp||0,clan:FK.clanTag(n)||"",at:Date.now()})}catch(e){console.warn("Four Keys: couldn't update the leaderboard",e)}
  }
}
function schedule(){clearTimeout(timer);timer=setTimeout(()=>{pushing=push()},1500)}

// newer data online? copy it here. Returns true if something changed.
async function pull(){
  const u=mine();if(!u)return false;
  const s=await api.F.getDoc(userRef(u.uid));if(!s.exists()){await push();return false}
  const d=s.data(),n=FK.name();
  if((d.stamp||0)>FK.stampOf(n)){FK.importPlayer({...d,name:n});return true}
  if((d.stamp||0)<FK.stampOf(n))await push();
  return false;
}

// claim a player name for this Firebase user; false if someone else has it
async function claim(n,uid){
  return api.F.runTransaction(api.db,async t=>{
    const r=nameRef(n),s=await t.get(r);
    if(s.exists()&&s.data().uid!==uid)return false;
    if(!s.exists())t.set(r,{uid,name:n.trim()});
    return true;
  });
}

const Cloud={
  on:!!cfg,
  ready:cfg?start().catch(e=>{console.warn("Four Keys: online accounts couldn't start",e);return null}):Promise.resolve(null),
  async nameTaken(n){if(!await this.ready)return false;try{return(await api.F.getDoc(nameRef(n))).exists()}catch(e){return false}},
  // new account: returns "" or an error message
  async create(n,email,pw){
    if(!await this.ready)return"Online accounts aren't working right now. Try again in a moment.";
    if(await this.nameTaken(n))return"That name is taken. Pick another one.";
    let cred;try{cred=await api.A.createUserWithEmailAndPassword(api.auth,email,pw)}catch(e){return msg(e)}
    try{if(!await claim(n,cred.user.uid)){await cred.user.delete();return"That name is taken. Pick another one."}}
    catch(e){try{await cred.user.delete()}catch(x){}return msg(e)}
    setLink(n,cred.user.uid);
    await api.F.setDoc(userRef(cred.user.uid),{...FK.exportPlayer(n),email});
    return"";
  },
  // sign in with email and password from any device: returns {name} or {err}
  async signIn(email,pw){
    if(!await this.ready)return{err:"Online accounts aren't working right now. Try again in a moment."};
    let cred;try{cred=await api.A.signInWithEmailAndPassword(api.auth,email,pw)}catch(e){return{err:msg(e)}}
    const s=await api.F.getDoc(userRef(cred.user.uid));
    if(!s.exists()){await api.A.signOut(api.auth);return{err:"That account has no player yet. Choose Create account."}}
    const d=s.data();setLink(d.name,cred.user.uid);
    if((d.stamp||0)>=FK.stampOf(d.name))FK.importPlayer(d);
    return{name:d.name,uid:cred.user.uid};
  },
  // an account made on this device before online accounts: put it online the next time it signs in
  async link(n,email,pw){
    if(!await this.ready||!email)return"";
    if(links()[key(n)]){
      const u=api.auth.currentUser;
      if(!u||u.uid!==links()[key(n)]){try{await api.A.signInWithEmailAndPassword(api.auth,email,pw)}catch(e){return""}}
      await pull();return"";
    }
    try{
      const cred=await api.A.signInWithEmailAndPassword(api.auth,email,pw);
      const s=await api.F.getDoc(userRef(cred.user.uid));
      if(s.exists()&&key(s.data().name)!==key(n)){await api.A.signOut(api.auth);return""}
      if(!await claim(n,cred.user.uid)){await api.A.signOut(api.auth);return"taken"}
      setLink(n,cred.user.uid);await pull();return"";
    }catch(e){
      if(e.code!=="auth/invalid-credential"&&e.code!=="auth/user-not-found")return"";
    }
    if(pw.length<6)return"";
    const r=await this.create(n,email,pw);
    return r.startsWith("That name is taken")?"taken":"";
  },
  async signOut(){clearTimeout(timer);if(await this.ready){await push();try{await api.A.signOut(api.auth)}catch(e){}}},
  async resetPassword(email){
    if(!await this.ready)return"Online accounts aren't working right now. Try again in a moment.";
    try{await api.A.sendPasswordResetEmail(api.auth,email);return""}catch(e){return msg(e)}
  },
  pull,push,
  isLinked(n){return!!links()[key(n||FK.name())]},
  me(){const u=mine();return u?u.uid:null},

  /* ---------- shared leaderboards ---------- */
  async board(kind){
    if(!await this.ready)return null;
    const F=api.F,field=kind==="rp"?"rp":"coins";
    const q=F.query(F.collection(api.db,"board"),F.orderBy(field,"desc"),F.limit(kind==="clans"?300:25));
    const snap=await F.getDocs(q),rows=[];snap.forEach(d=>rows.push({uid:d.id,...d.data()}));
    const ok=r=>r&&r.name&&!FK.isOwnerName(r.name)&&!FK.isBanned(r.name);
    if(kind!=="clans")return rows.filter(ok).slice(0,15);
    const m=new Map();rows.filter(ok).forEach(r=>{if(!r.clan)return;const c=m.get(r.clan)||{tag:r.clan,coins:0,members:0,rp:0};c.coins+=r.coins||0;c.rp+=r.rp||0;c.members++;m.set(r.clan,c)});
    return[...m.values()].sort((a,b)=>b.coins-a.coins).slice(0,15);
  },

  /* ---------- friends ---------- */
  async findPlayer(name){
    if(!await this.ready)return null;
    const s=await api.F.getDoc(nameRef(name));return s.exists()?{uid:s.data().uid,name:s.data().name||name.trim()}:null;
  },
  async addFriend(name){
    const n=FK.name();if(!n)return"Sign in first.";if(!this.isLinked())return"Sign in again with your email to use friends.";
    if(key(name)===key(n))return"That's you!";
    const p=await this.findPlayer(name);if(!p)return"No player called "+name.trim()+". Check the spelling.";
    const so=FK.social();if(so.friends.some(f=>f.uid===p.uid))return p.name+" is already your friend.";
    if(so.friends.length>=50)return"You can have up to 50 friends.";
    so.friends.push({uid:p.uid,name:p.name});FK.saveSocial(so);return"";
  },
  removeFriend(uid){const so=FK.social();so.friends=so.friends.filter(f=>f.uid!==uid);FK.saveSocial(so)},
  async friendsStatus(){
    if(!await this.ready||!mine())return[];
    const out=[];
    await Promise.all(FK.social().friends.map(async f=>{
      let pr=null,bd=null;
      try{const s=await api.F.getDoc(api.F.doc(api.db,"presence",f.uid));pr=s.exists()?s.data():null}catch(e){}
      try{const b=await api.F.getDoc(api.F.doc(api.db,"board",f.uid));bd=b.exists()?b.data():null}catch(e){}
      const online=!!pr&&Date.now()-(pr.at||0)<75000;
      out.push({...f,online,title:online&&pr.title||"",game:online&&pr.game||"",code:online&&pr.open&&pr.code||"",page:online&&pr.page||"",level:bd&&bd.level,clan:bd&&bd.clan||"",rp:bd&&bd.rp||0});
    }));
    return out.sort((a,b)=>(b.online-a.online)||a.name.localeCompare(b.name));
  },
  async onlineFriends(){return(await this.friendsStatus()).filter(f=>f.online)},
  async invite(uid,info){
    const u=mine();if(!u)return false;
    try{await api.F.setDoc(api.F.doc(api.db,"invites",uid),{fromUid:u.uid,from:FK.displayName(),game:String(info.game||""),title:String(info.title||""),code:String(info.code||""),page:String(info.page||""),at:Date.now()});return true}catch(e){console.warn(e);return false}
  },

  /* ---------- clans ---------- */
  async clan(tag){if(!tag||!await this.ready)return null;const s=await api.F.getDoc(api.F.doc(api.db,"clans",tag));return s.exists()?s.data():null},
  async clanMembers(c){
    if(!c)return[];const out=[];
    await Promise.all((c.members||[]).map(async uid=>{try{const b=await api.F.getDoc(api.F.doc(api.db,"board",uid));out.push({uid,name:b.exists()?b.data().name:"(new player)",coins:b.exists()?b.data().coins||0:0,owner:uid===c.owner})}catch(e){}}));
    return out.sort((a,b)=>b.coins-a.coins);
  },
  async createClan(tag,name){
    const u=mine();if(!u)return"Sign in again with your email to use clans.";
    tag=String(tag||"").trim().toUpperCase();name=String(name||"").trim().slice(0,24);
    if(!/^[A-Z0-9]{2,4}$/.test(tag))return"A clan tag is 2 to 4 letters or numbers.";
    if(!name)return"Give your clan a name.";if(FK.clanTag())return"Leave your clan first.";
    const r=api.F.doc(api.db,"clans",tag);
    try{const ok=await api.F.runTransaction(api.db,async t=>{const s=await t.get(r);if(s.exists())return false;t.set(r,{tag,name,owner:u.uid,members:[u.uid],at:Date.now()});return true});if(!ok)return"The tag "+tag+" is taken. Try another.";}
    catch(e){return msg(e)}
    const so=FK.social();so.clan=tag;FK.saveSocial(so);return"";
  },
  async joinClan(tag){
    const u=mine();if(!u)return"Sign in again with your email to use clans.";
    tag=String(tag||"").trim().toUpperCase();if(!/^[A-Z0-9]{2,4}$/.test(tag))return"Type the clan's 2 to 4 letter tag.";
    if(FK.clanTag())return"Leave your clan first.";
    const r=api.F.doc(api.db,"clans",tag);
    try{const res=await api.F.runTransaction(api.db,async t=>{const s=await t.get(r);if(!s.exists())return"No clan with the tag "+tag+".";const m=s.data().members||[];if(m.includes(u.uid))return"";if(m.length>=20)return"That clan is full (20 players).";t.update(r,{members:[...m,u.uid]});return""});if(res)return res}
    catch(e){return msg(e)}
    const so=FK.social();so.clan=tag;FK.saveSocial(so);return"";
  },
  async leaveClan(){
    const u=mine(),tag=FK.clanTag();if(!tag)return"";
    if(u){const r=api.F.doc(api.db,"clans",tag);
      try{await api.F.runTransaction(api.db,async t=>{const s=await t.get(r);if(!s.exists())return;const d=s.data(),m=(d.members||[]).filter(x=>x!==u.uid);
        if(!m.length&&d.owner===u.uid)t.delete(r);else t.update(r,{members:m})})}catch(e){return msg(e)}}
    const so=FK.social();so.clan=null;FK.saveSocial(so);return"";
  }
};
window.FKCloud=Cloud;

if(cfg){
  addEventListener("fk-dirty",()=>{if(api)schedule()});
  addEventListener("pagehide",()=>{if(timer){clearTimeout(timer);push()}});
  addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"&&timer){clearTimeout(timer);push()}});
  // on every page: get the newest save from the account. Menus reload to show it; games just keep going.
  Cloud.ready.then(a=>{if(a)social()});
  Cloud.ready.then(async a=>{
    if(!a||!FK.name())return;
    let changed=false;try{changed=await pull()}catch(e){console.warn(e)}
    if(!changed)push();
    if(changed){dispatchEvent(new Event("fk-synced"));if(!/\/games\//.test(location.pathname))location.reload()}
  });
}

/* ---------- online status for friends, and invites to rooms ---------- */
function social(){
  const beat=()=>{const u=mine();if(!u||document.visibilityState==="hidden")return;const P=window.FKPresence||{};
    api.F.setDoc(api.F.doc(api.db,"presence",u.uid),{name:FK.displayName(),game:P.game||"",title:P.title||"",page:P.page||location.pathname,code:P.code||"",open:!!P.open,playing:!!P.playing,at:Date.now()}).catch(()=>{})};
  setTimeout(beat,2500);setInterval(beat,30000);
  let lastB=0,pend=null;addEventListener("fk-presence",()=>{clearTimeout(pend);const w=Math.max(0,3000-(Date.now()-lastB));pend=setTimeout(()=>{lastB=Date.now();beat()},w)});addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")beat()});
  let unsub=null,who=null;
  const listen=()=>{const u=mine(),id=u?u.uid:null;if(id===who)return;if(unsub){unsub();unsub=null}who=id;if(!id)return;
    unsub=api.F.onSnapshot(api.F.doc(api.db,"invites",id),s=>{if(!s.exists())return;const d=s.data();if(Date.now()-(d.at||0)<120000)toast(d);api.F.deleteDoc(s.ref).catch(()=>{})},()=>{})};
  listen();setInterval(listen,5000);
}
function toast(d){
  const old=document.getElementById("fk-invite");if(old)old.remove();
  const box=document.createElement("div");box.id="fk-invite";box.setAttribute("role","alert");
  box.style.cssText="position:fixed;z-index:9999;left:50%;bottom:22px;transform:translateX(-50%);max-width:92vw;display:flex;gap:12px;align-items:center;padding:12px 16px;border-radius:14px;background:#141a2e;color:#fff;border:1px solid rgba(255,255,255,.18);box-shadow:0 10px 40px rgba(0,0,0,.5);font:600 15px system-ui,sans-serif";
  const t=document.createElement("span");t.textContent="👥 "+String(d.from||"A friend").slice(0,30)+" invited you to "+String(d.title||"a game").slice(0,30)+(d.code?" (room "+String(d.code).slice(0,4)+")":"");
  const base=location.pathname.includes("/games/")||location.pathname.includes("/pages/")?"../":"";
  const go=document.createElement("a");go.textContent="Join";go.style.cssText="padding:7px 14px;border-radius:999px;background:#ffb23d;color:#111;text-decoration:none";
  const g=String(d.page||"").split("/").pop();go.href=/^[a-z0-9-]+\.html$/.test(g)&&/^[A-Z0-9]{4}$/.test(String(d.code))?base+"games/"+g+"?room="+d.code:"#";
  const x=document.createElement("button");x.textContent="✕";x.setAttribute("aria-label","Dismiss");x.style.cssText="background:none;border:0;color:#fff;font-size:16px;cursor:pointer";x.onclick=()=>box.remove();
  box.append(t,go,x);document.body.append(box);setTimeout(()=>box.remove(),30000);
}
