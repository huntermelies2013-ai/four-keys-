const $=id=>document.getElementById(id);
// Only the owner's admin password opens this page. Just a scrambled copy of it is stored here.
const ADMIN={salt:"ZnbwtQp2RfdNV3xXhDyYMg==",hash:"7Fuij5xRES6UrJfOO8J7KUIFPwfN4vISE9NM+1lBYo0="};
$("locktitle").textContent="Enter the admin password.";

$("lockform").onsubmit=async e=>{
  e.preventDefault();
  const pw=$("apw").value;$("apw").value="";
  if(!window.crypto||!crypto.subtle){$("lockmsg").textContent="This browser can’t check passwords here.";return}
  if(await FK.hash(pw,ADMIN.salt)===ADMIN.hash)unlock();
  else $("lockmsg").textContent="Wrong password.";
};
function unlock(){$("lock").hidden=true;$("panel").hidden=false;render()}

function players(){
  const c=FK.get("fk-coins",{}),a=FK.get("fk-accounts",{}),m={};
  for(const [n,v] of Object.entries(c)) m[n.toLowerCase()]={name:n,coins:v};
  for(const [k,v] of Object.entries(a)) if(!m[k]) m[k]={name:v.name,coins:0};
  for(const [k,v] of Object.entries(a)) if(m[k]){m[k].email=v.email||"";m[k].acct=true}
  return Object.values(m).filter(p=>!FK.isBanned(p.name)).sort((x,y)=>y.coins-x.coins);
}
function wipe(name){
  const low=name.toLowerCase(), c=FK.get("fk-coins",{});
  for(const k of Object.keys(c)) if(k.toLowerCase()===low) delete c[k];
  FK.set("fk-coins",c);
  const a=FK.get("fk-accounts",{}); delete a[low]; FK.set("fk-accounts",a);
  for(const key of ["fk-xp","fk-cos","fk-botpref"]){const d=FK.get(key,{});for(const k of Object.keys(d))if(k.toLowerCase()===low)delete d[k];FK.set(key,d)}
  try{if((localStorage.getItem("player-name")||"").toLowerCase()===low)localStorage.removeItem("player-name")}catch(e){}
}
function del(name){
  if(!confirm("Delete "+name+"? Their account, coins, level, and cosmetics on this device will be erased, but they could make a new account."))return;
  wipe(name);render();
}
function ban(name){
  const n=name.trim(); if(!n)return;
  if(!confirm("Ban "+n+"? Their account, coins, level, and cosmetics on this device will be erased, and that name can’t be used to sign in here again."))return;
  wipe(n);
  const b=FK.get("fk-banned",[]); if(!b.includes(n.toLowerCase()))b.push(n.toLowerCase()); FK.set("fk-banned",b);
  render();
}
async function resetPw(name){
  const pw=prompt("New password for "+name+" (at least 6 characters). Tell them what it is so they can sign in.");
  if(pw==null)return;
  if(pw.length<6){alert("Use at least 6 characters.");return}
  if(await FK.setPassword(name,pw))alert("Done. "+name+" can now sign in with the new password.");else alert(name+" doesn't have an account on this device.");
}
function unban(k){FK.set("fk-banned",FK.get("fk-banned",[]).filter(x=>x!==k));render()}

function render(){
  const rows=$("rows"); rows.replaceChildren();
  const list=players();
  if(!list.length){const tr=document.createElement("tr");const td=document.createElement("td");td.colSpan=5;td.textContent="No players on this device.";tr.append(td);rows.append(tr)}
  list.forEach(p=>{
    const tr=document.createElement("tr");
    const n=document.createElement("td");n.textContent=p.name;
    const em=document.createElement("td");em.className="em";em.textContent=p.email||(p.acct?"none yet":"");
    const lvc=document.createElement("td");lvc.textContent=FK.levelOf(p.name);const c=document.createElement("td");c.textContent=p.coins;
    const act=document.createElement("td");act.className="act";
    const d=document.createElement("button");d.textContent="Delete";d.onclick=()=>del(p.name);
    const b=document.createElement("button");b.textContent="Ban";b.className="danger";b.onclick=()=>ban(p.name);
    if(p.acct){const r=document.createElement("button");r.textContent="Reset password";r.onclick=()=>resetPw(p.name);act.append(r)}
    act.append(d,b);tr.append(n,em,lvc,c,act);rows.append(tr);
  });
  const ul=$("banned"); ul.replaceChildren();
  const banned=FK.get("fk-banned",[]);
  if(!banned.length){const li=document.createElement("li");li.textContent="Nobody is banned.";ul.append(li)}
  banned.forEach(k=>{
    const li=document.createElement("li");const s=document.createElement("span");s.textContent=k;
    const u=document.createElement("button");u.textContent="Unban";u.onclick=()=>unban(k);
    li.append(s,u);ul.append(li);
  });
}
function ownerState(){$("ownerstate").textContent=FK.ownerUnlocked()?"Owner perks are on for this device. Sign in as \""+FK.OWNER+"\" to get infinite coins, every accessory, and an infinite level. That name never shows on the leaderboard.":"Owner perks are off on this device. Enter the owner password to turn them on for the account named \""+FK.OWNER+"\"."}
const _os=ownerState;ownerState=function(){_os();$("ownerform").hidden=FK.ownerUnlocked();$("owneroff").hidden=!FK.ownerUnlocked()};
ownerState();
$("owneroff").onclick=()=>{FK.lockOwner();$("ownermsg").textContent="Owner perks are off. Your account is a normal account again until you turn them back on.";ownerState()};
$("ownerform").onsubmit=async e=>{e.preventDefault();const ok=await FK.unlockOwner($("ownercode").value);$("ownercode").value="";$("ownermsg").textContent=ok?"Unlocked! Sign in as "+FK.OWNER+" on the home page.":"That password isn't right.";ownerState()};
$("banform").onsubmit=e=>{e.preventDefault();ban($("banname").value);$("banname").value=""};
