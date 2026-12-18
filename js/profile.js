// Profile page: daily reward, challenges, season pass, achievements and stats.
const $=id=>document.getElementById(id);
function render(){
  const n=FK.name();
  $("who").textContent=n?n:"Profile";
  $("sub").textContent=n?"Level "+FK.levelLabel()+"   ·   "+FK.coinsLabel()+" coins":"Sign in on the home page to claim rewards, do challenges and earn achievements.";
  $("lv").textContent=n?"Lv "+FK.levelLabel():"";$("coins").textContent=n?FK.coinsLabel()+" coins":"";
  FKUI.today($("today"),render);
  const ps=FK.passState();$("passname").textContent=ps.name+(ps.live?" · tier "+ps.tier+" of "+ps.tiers:"");
  FKUI.pass($("pass"));FKUI.achievements($("ach"));FKUI.stats($("stats"));
}
render();
