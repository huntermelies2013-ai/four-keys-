const $=id=>document.getElementById(id);
let secret,tries,lo,hi;
function bestVal(){try{return localStorage.getItem("guess-best")}catch(e){return null}}
function draw(){
  $("tries").textContent=tries;
  $("range").textContent="The number is between "+lo+" and "+hi+".";
  $("fill").style.marginLeft=(lo-1)+"%";$("fill").style.width=(hi-lo+1)+"%";
  $("bestv").textContent=bestVal()||"-";
  FK.refresh($("coins"),$("note"));
}
function start(){
  secret=Math.floor(Math.random()*100)+1;tries=0;lo=1;hi=100;
  $("big").textContent="?";$("hint").textContent="Pick a number from 1 to 100.";
  $("guess").disabled=false;$("go").disabled=false;$("guess").value="";
  draw();
}
function check(){
  const n=Number($("guess").value);
  if(!Number.isInteger(n)||n<1||n>100){$("hint").textContent="Enter a whole number from 1 to 100.";return}
  tries++;$("big").textContent=n;
  if(n<secret){lo=Math.max(lo,n+1);$("hint").textContent="Too low. Go higher."}
  else if(n>secret){hi=Math.min(hi,n-1);$("hint").textContent="Too high. Go lower."}
  else{
    const r=Math.max(2,22-tries*2);
    $("hint").textContent="Correct! You got it in "+tries+" guesses.";
    $("guess").disabled=true;$("go").disabled=true;
    try{const b=Number(localStorage.getItem("guess-best"));if(!b||tries<b)localStorage.setItem("guess-best",tries)}catch(e){}
    if(FK.add(r))FK.pop($("stage"),"+"+r+" coins");
    FK.addXP(15);
    if(FK.track)FK.track("guess",{win:1,xp:15}).forEach((m,k)=>setTimeout(()=>FK.pop($("stage"),m.text,"small"),900+k*1500));
  }
  $("guess").value="";if(!$("guess").disabled)$("guess").focus();
  draw();
}
$("go").onclick=check;
$("guess").addEventListener("keydown",e=>{if(e.key==="Enter")check()});
$("reset").onclick=start;
start();
