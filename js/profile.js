// Profile page: daily reward, challenges, season pass, achievements and stats.
const $=id=>document.getElementById(id);
function render(){
  const n=FK.name();
  $("who").textContent=n?n:"Profile";
  $("sub").textContent=n?"Level "+FK.levelLabel()+"   ·   "+FK.coinsLabel()+" coins":"Sign in on the home page to claim rewards, do challenges and earn achievements.";
  $("lv").textContent=n?"Lv "+FK.levelLabel():"";$("coins").textContent=n?FK.coinsLabel()+" coins":"";
  FKUI.today($("today"),render);
  const ps=FK.passState();$("passname").textContent=ps.name+" · "+ps.passName+(ps.live?" · tier "+ps.tier+" of "+ps.tiers:"");
  FKUI.pass($("pass"));FKUI.achievements($("ach"));FKUI.stats($("stats"));
}
render();

// owner code: gives owner perks to whoever is signed in
function ownerBox(){const n=FK.name(),on=n&&FK.isOwner(n);$("ownerpw").disabled=!n;$("ownerform").querySelector("button.solid").hidden=!!on;$("ownerpw").hidden=!!on;$("owneroff").hidden=!on;
  $("ownersub").textContent=!n?"Sign in on the home page to use an owner code.":on?"You have owner perks: infinite coins, every Locker item and level ∞.":"Have the owner password? Enter it to get owner perks on your account: infinite coins, every Locker item and level ∞."}
$("ownerform").onsubmit=async e=>{e.preventDefault();const ok=await FK.unlockOwner($("ownerpw").value);$("ownerpw").value="";$("ownermsg").textContent=ok?"Owner perks unlocked for "+FK.name()+"!":"That password isn't right.";render();ownerBox()};
$("owneroff").onclick=()=>{FK.lockOwner();$("ownermsg").textContent="Your owner perks are off.";render();ownerBox()};
ownerBox();
