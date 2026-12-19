// Owner page: unlock with the admin password, then manage owner perks and accounts saved on this device.
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
// Only a scrambled copy of the admin password is stored here.
const ADMIN={salt:"ZnbwtQp2RfdNV3xXhDyYMg==",hash:"7Fuij5xRES6UrJfOO8J7KUIFPwfN4vISE9NM+1lBYo0="};

$("lockform").onsubmit=async e=>{
  e.preventDefault();
  const pw=$("apw").value;$("apw").value="";
  if(!window.crypto||!crypto.subtle){$("lockmsg").textContent="This browser can't check passwords here.";return}
  if(await FK.hash(pw,ADMIN.salt)===ADMIN.hash){$("lock").hidden=true;$("panel").hidden=false;render()}
  else $("lockmsg").textContent="Wrong password.";
};

/* owner perks: only for the owner account (FK.OWNER); saved with the online account so they work on every device */
function perks(){
  const me=FK.name(),on=me&&FK.isOwner(me);
  $("ownername").textContent=me||"nobody (sign in on the home page first)";
  const own=me&&FK.isOwnerName(me);
  $("perkstate").textContent=on?"Owner perks are ON for "+me+": infinite coins, every item, and level ∞, on every device you sign in on. You never show on the leaderboard.":own?"Owner perks are off.":me?"Owner perks only work on the "+FK.OWNER+" account. Sign in as "+FK.OWNER+" on the home page.":"Sign in as "+FK.OWNER+" on the home page, then come back here.";
  $("perkon").hidden=!own||on;$("perkoff").hidden=!on;
}
$("perkon").onclick=async()=>{
  const pw=prompt("Enter the owner password to give "+FK.name()+" owner perks.");if(pw==null)return;
  const ok=await FK.unlockOwner(pw);
  $("perkmsg").textContent=ok?FK.name()+" now has owner perks.":"That password isn't right.";render();
};
$("perkoff").onclick=()=>{FK.lockOwner();$("perkmsg").textContent="Owner perks are off for "+FK.name()+".";render()};

/* players */
function players(){
  const coins=FK.get("fk-coins",{}),accts=FK.get("fk-accounts",{}),m={};
  for(const [k,a] of Object.entries(accts))m[k]={name:a.name,email:a.email||"",acct:true,coins:0};
  for(const [n,c] of Object.entries(coins)){const k=n.toLowerCase();if(m[k])m[k].coins=c;else m[k]={name:n,email:"",acct:false,coins:c}}
  return Object.values(m).filter(p=>!FK.isBanned(p.name)).sort((a,b)=>b.coins-a.coins||a.name.localeCompare(b.name));
}
function wipe(name){
  const low=name.toLowerCase();
  for(const key of ["fk-coins","fk-xp","fk-cos","fk-botpref"]){const d=FK.get(key,{});for(const k of Object.keys(d))if(k.toLowerCase()===low)delete d[k];FK.set(key,d)}
  const a=FK.get("fk-accounts",{});delete a[low];FK.set("fk-accounts",a);
  try{if((localStorage.getItem("player-name")||"").toLowerCase()===low)localStorage.removeItem("player-name")}catch(e){}
}
async function resetPw(p){
  const pw=prompt("New password for "+p.name+" (at least 6 characters):");if(pw==null)return;
  if(pw.length<6){$("rowmsg").textContent="Use at least 6 characters.";return}
  $("rowmsg").textContent=(await FK.setPassword(p.name,pw))?p.name+" can now sign in with the new password.":p.name+" has no account on this device.";
}
function del(p){if(!confirm("Delete "+p.name+"? Their account, coins, level and items on this device are erased."))return;wipe(p.name);$("rowmsg").textContent=p.name+" was deleted.";render()}
function ban(name){
  name=name.trim();if(!name)return;
  if(!confirm("Ban "+name+"? Their account is erased and that name can't sign in here again."))return;
  wipe(name);const b=FK.get("fk-banned",[]);if(!b.includes(name.toLowerCase()))b.push(name.toLowerCase());FK.set("fk-banned",b);render();
}
function render(){
  perks();
  const rows=$("rows");rows.replaceChildren();
  const list=players();
  if(!list.length){const tr=el("tr");const td=el("td","No players on this device.","empty");td.colSpan=5;tr.append(td);rows.append(tr)}
  for(const p of list){
    const tr=el("tr"),act=el("td",null,"act");
    if(p.acct){const r=el("button","Reset password");r.type="button";r.onclick=()=>resetPw(p);act.append(r)}
    const d=el("button","Delete");d.type="button";d.onclick=()=>del(p);
    const b=el("button","Ban","danger");b.type="button";b.onclick=()=>ban(p.name);
    act.append(d,b);
    tr.append(el("td",p.name),el("td",p.email||(p.acct?"none yet":"-"),"em"),el("td",FK.isOwner(p.name)?"∞":String(FK.levelOf(p.name))),el("td",FK.isOwner(p.name)?"∞":String(p.coins)),act);
    rows.append(tr);
  }
  const ul=$("banned");ul.replaceChildren();
  const banned=FK.get("fk-banned",[]);
  if(!banned.length)ul.append(el("li","Nobody is banned."));
  for(const k of banned){const li=el("li");const u=el("button","Unban");u.type="button";u.onclick=()=>{FK.set("fk-banned",FK.get("fk-banned",[]).filter(x=>x!==k));render()};li.append(el("span",k),u);ul.append(li)}
}
$("banform").onsubmit=e=>{e.preventDefault();ban($("banname").value);$("banname").value=""};
