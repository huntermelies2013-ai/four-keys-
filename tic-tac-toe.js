const wins=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const pay={easy:{w:5,d:1},normal:{w:10,d:3},hard:{w:30,d:15},extreme:{w:45,d:20}};
const DN={easy:"Easy",normal:"Normal",hard:"Hard",extreme:"Extreme"};
let diff=FK.botDiff();
function showDiff(){
  diff=FK.botDiff();
  const n=FK.name();
  document.getElementById("diffnote").textContent=FK.canPickBots()?"Level "+FK.level()+". Pick the bot:":"Bot: "+DN[diff]+(n?" (level "+FK.level()+"). It gets tougher as you level up.":". Sign in to level up.");
  const box=document.getElementById("diffs");box.hidden=!FK.canPickBots();box.replaceChildren();
  if(FK.canPickBots())["easy","normal","hard","extreme"].forEach(d=>{const b=document.createElement("button");b.textContent=DN[d];if(d===diff)b.className="on";b.onclick=()=>{FK.setBotPref(d);showDiff();start()};box.append(b)});
}
const $=id=>document.getElementById(id);
const boardEl=$("board"),hint=$("hint"),stage=$("stage");
let cells,turn,over,busy,mode="bot",score={x:0,o:0,d:0};
const bot=()=>mode!=="two";
const lineOf=(c,p)=>wins.find(w=>w.every(k=>c[k]===p));

function minimax(c,p){
  if(lineOf(c,"O"))return 1; if(lineOf(c,"X"))return -1; if(c.every(Boolean))return 0;
  const s=[];
  c.forEach((v,i)=>{if(!v){c[i]=p;s.push(minimax(c,p==="O"?"X":"O"));c[i]=""}});
  return p==="O"?Math.max(...s):Math.min(...s);
}
function botMove(){
  const empty=cells.map((v,i)=>v?-1:i).filter(i=>i>=0);
  if(Math.random()<{easy:.6,normal:.25,hard:.07,extreme:0}[diff])return empty[Math.floor(Math.random()*empty.length)];
  let best=-2,pick=empty[0];
  empty.forEach(i=>{cells[i]="O";const s=minimax(cells,"X");cells[i]="";if(s>best){best=s;pick=i}});
  return pick;
}
function render(){
  boardEl.innerHTML="";
  cells.forEach((v,i)=>{
    const b=document.createElement("button");
    b.className="cell"+(v?" "+v.toLowerCase():"");
    b.textContent=v;
    b.setAttribute("aria-label","Square "+(i+1)+(v?", "+v:", empty"));
    b.onclick=()=>click(i);
    boardEl.appendChild(b);
  });
}
function upd(){$("sx").textContent=score.x;$("so").textContent=score.o;$("sd").textContent=score.d;FK.refresh($("coins"),$("note"))}
function start(){
  cells=Array(9).fill("");turn="X";over=false;busy=false;
  hint.textContent=bot()?"Your move.":"X goes first.";
  render();upd();
}
function click(i){
  if(over||busy||cells[i])return;
  place(i,turn);
  if(!over&&bot()&&turn==="O"){busy=true;setTimeout(()=>{place(botMove(),"O");busy=false},450)}
}
function place(i,p){
  cells[i]=p;
  const line=lineOf(cells,p);
  if(line)return finish(p,line);
  if(cells.every(Boolean))return finish(null);
  turn=p==="X"?"O":"X";
  hint.textContent=bot()?(turn==="X"?"Your move.":"Bot is thinking..."):turn+"'s turn.";
  render();
}
function finish(p,line){
  over=true;render();
  if(line)line.forEach(k=>boardEl.children[k].classList.add("win"));
  if(p)score[p.toLowerCase()]++;else score.d++;
  hint.textContent=p?(bot()?(p==="X"?"You win!":"Bot wins."):p+" wins!"):"It's a draw.";
  if(bot()){
    const r=p==="X"?pay[diff].w:p===null?pay[diff].d:0;
    if(r&&FK.add(r))FK.pop(stage,"+"+r+" coins");
    const lv=FK.addXP(p==="X"?30:p===null?15:8);
    if(lv&&lv.after>lv.before)setTimeout(()=>FK.pop(stage,"Level "+lv.after+"!"),700);
    showDiff();
  }
  upd();
}
document.querySelectorAll("#modes button").forEach(b=>b.onclick=()=>{
  mode=b.dataset.m;
  document.querySelectorAll("#modes button").forEach(x=>x.classList.toggle("on",x===b));
  start();
});
$("reset").onclick=start;
showDiff();
start();
