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
  const d=FK.exportPlayer(FK.name());
  try{await api.F.setDoc(userRef(u.uid),d,{merge:true})}catch(e){console.warn("Four Keys: couldn't save online",e)}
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
  isLinked(n){return!!links()[key(n||FK.name())]}
};
window.FKCloud=Cloud;

if(cfg){
  addEventListener("fk-dirty",()=>{if(api)schedule()});
  addEventListener("pagehide",()=>{if(timer){clearTimeout(timer);push()}});
  addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"&&timer){clearTimeout(timer);push()}});
  // on every page: get the newest save from the account. Menus reload to show it; games just keep going.
  Cloud.ready.then(async a=>{
    if(!a||!FK.name())return;
    let changed=false;try{changed=await pull()}catch(e){console.warn(e)}
    if(changed){dispatchEvent(new Event("fk-synced"));if(!/\/games\//.test(location.pathname))location.reload()}
  });
}
