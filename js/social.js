// Profile page: ranked card, friends list and clans (online parts use FKCloud from cloud.js)
(function(){
const $=id=>document.getElementById(id);
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const waitCloud=()=>new Promise(r=>{const t=()=>window.FKCloud?r(window.FKCloud):setTimeout(t,50);t()});
const ONLINE=!!window.FK_FIREBASE;

function rank(){
  const box=$("rank");if(!box)return;box.replaceChildren();
  if(!FK.name()){box.append(el("p","muted","Sign in to get a rank."));return}
  const r=FK.ranked(),ri=FK.rankInfo(r.rp);
  const badge=el("div","rbadge",ri.icon);badge.style.borderColor=ri.col;
  const info=el("div","rinfo");const h=el("b",null,ri.name);h.style.color=ri.col;
  const bar=el("div","rbar"),fill=el("i");fill.style.width=Math.round(ri.into*100)+"%";fill.style.background=ri.col;bar.append(fill);
  info.append(h,el("span",null,r.rp+" RP · "+r.w+" wins, "+r.l+" losses"),bar,el("span","muted",ri.next!=null?(ri.next-r.rp)+" RP to "+FK.RANKS[ri.i+1].name:"Top rank!"));
  box.append(badge,info);
}

async function friends(){
  const ul=$("friends");if(!ul)return;
  if(!ONLINE||!FK.name()){$("friendsec").querySelector("form").hidden=true;ul.replaceChildren(el("li","muted",FK.name()?"Friends need online accounts.":"Sign in to add friends."));return}
  $("friendsec").querySelector("form").hidden=false;
  const C=await waitCloud();await C.ready;
  if(!C.isLinked()){ul.replaceChildren(el("li","muted","Sign out and sign in again with your email to use friends."));return}
  if(!FK.social().friends.length){ul.replaceChildren(el("li","muted","No friends yet. Add one above."));return}
  const list=await C.friendsStatus();ul.replaceChildren();
  list.forEach(f=>{
    const li=el("li",f.online?"on":null),dot=el("span","fdot");
    const nm=el("span","fn",(f.clan?"["+f.clan+"] ":"")+f.name);
    const st=el("span","muted",f.online?(f.title?"Playing "+f.title:"Online"):"Offline");
    li.append(dot,nm,st);
    const g=String(f.page||"").split("/").pop();
    if(f.online&&f.code&&/^[a-z0-9-]+\.html$/.test(g)){const a=el("a","join","Join room");a.href="../games/"+g+"?room="+f.code;li.append(a)}
    const x=el("button","fx","Remove");x.type="button";x.onclick=()=>{C.removeFriend(f.uid);friends()};li.append(x);
    ul.append(li);
  });
}

async function clan(){
  const box=$("clan");if(!box)return;box.replaceChildren();
  if(!ONLINE||!FK.name()){box.append(el("p","muted",FK.name()?"Clans need online accounts.":"Sign in to join a clan."));return}
  const C=await waitCloud();await C.ready;
  if(!C.isLinked()){box.append(el("p","muted","Sign out and sign in again with your email to use clans."));return}
  const tag=FK.clanTag(),msg=t=>{$("cmsg").textContent=t};
  if(tag){
    const c=await C.clan(tag);
    if(!c){const so=FK.social();so.clan=null;FK.saveSocial(so);return clan()}
    box.append(el("p","ctitle","["+c.tag+"] "+c.name),el("p","muted",(c.members||[]).length+" of 20 players. Your tag shows next to your name in games and on the leaderboard."));
    const ul=el("ul","flist");(await C.clanMembers(c)).forEach(m=>{const li=el("li");li.append(el("span","fn",m.name+(m.owner?" 👑":"")),el("span","muted",m.coins+" coins"));ul.append(li)});box.append(ul);
    const lv=el("button",null,"Leave clan");lv.type="button";lv.onclick=async()=>{lv.disabled=true;msg(await C.leaveClan()||"You left ["+tag+"].");clan()};box.append(lv);
    return;
  }
  box.append(el("p","sub","Make a clan with a 2 to 4 letter tag, or join one with its tag. Up to 20 players per clan."));
  const f1=el("form","srow"),t1=el("input"),n1=el("input"),b1=el("button","solid","Make clan");
  t1.maxLength=4;t1.placeholder="TAG";t1.setAttribute("aria-label","New clan tag");n1.maxLength=24;n1.placeholder="Clan name";n1.setAttribute("aria-label","New clan name");b1.type="submit";
  f1.append(t1,n1,b1);f1.onsubmit=async e=>{e.preventDefault();b1.disabled=true;const r=await C.createClan(t1.value,n1.value);b1.disabled=false;msg(r||"Clan made! Share your tag so friends can join.");if(!r)clan()};
  const f2=el("form","srow"),t2=el("input"),b2=el("button",null,"Join clan");
  t2.maxLength=4;t2.placeholder="TAG";t2.setAttribute("aria-label","Clan tag to join");b2.type="submit";
  f2.append(t2,b2);f2.onsubmit=async e=>{e.preventDefault();b2.disabled=true;const r=await C.joinClan(t2.value);b2.disabled=false;msg(r||"You joined!");if(!r)clan()};
  box.append(f1,f2);
}

$("addfriend")&&($("addfriend").onsubmit=async e=>{
  e.preventDefault();const C=await waitCloud();const v=$("fname").value.trim();if(!v)return;
  $("fmsg").textContent="Looking…";const r=await C.addFriend(v);$("fmsg").textContent=r||"Added "+v+"!";if(!r){$("fname").value="";friends()}
});
rank();friends();clan();setInterval(friends,45000);
window.FKSocial={rank,friends,clan};
})();
