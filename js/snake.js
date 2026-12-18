const $=id=>document.getElementById(id);
const cv=$("c"),ctx=cv.getContext("2d"),N=20,S=20;
const dirs={w:[0,-1],a:[-1,0],s:[0,1],d:[1,0]};
let snake,dir,next,food,score,delay,timer,state;

function bestVal(){try{return Number(localStorage.getItem("snake-best"))||0}catch(e){return 0}}
function placeFood(){do{food=[Math.floor(Math.random()*N),Math.floor(Math.random()*N)]}while(snake.some(s=>s[0]===food[0]&&s[1]===food[1]))}
function upd(){$("score").textContent=score;$("best").textContent=bestVal();FK.refresh($("coins"),$("note"))}
function reset(){clearTimeout(timer);snake=[[10,10],[9,10],[8,10]];dir=next=[1,0];score=0;delay=140;state="idle";placeFood();upd();draw()}

function turn(k){
  const d=dirs[k];
  if(!d||state==="over")return;
  if(d[0]===-dir[0]&&d[1]===-dir[1])return;
  next=d;
  if(state==="idle"){state="run";$("hint").textContent="Go!";loop()}
}
function loop(){tick();if(state==="run")timer=setTimeout(loop,delay)}
function tick(){
  dir=next;
  const h=[snake[0][0]+dir[0],snake[0][1]+dir[1]];
  const eat=h[0]===food[0]&&h[1]===food[1];
  const body=eat?snake:snake.slice(0,-1);
  if(h[0]<0||h[1]<0||h[0]>=N||h[1]>=N||body.some(s=>s[0]===h[0]&&s[1]===h[1]))return over();
  snake.unshift(h);
  if(eat){score++;delay=Math.max(70,delay-4);placeFood();$("score").textContent=score}else snake.pop();
  draw();
}
function over(){
  state="over";clearTimeout(timer);
  if(score>bestVal()){try{localStorage.setItem("snake-best",score)}catch(e){}}
  const coins=Math.min(30,score);
  $("hint").textContent="Game over. You scored "+score+".";
  if(coins&&FK.add(coins))FK.pop($("stage"),"+"+coins+" coins");
  FK.addXP(5+Math.min(40,score*2));
  if(FK.track)FK.track("snake",{apples:score,win:0,xp:5+Math.min(40,score*2)}).forEach((m,k)=>setTimeout(()=>FK.pop($("stage"),m.text,"small"),900+k*1500));
  $("start").textContent="Play again";
  upd();draw(true);
}

function rr(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function draw(dead){
  ctx.fillStyle="#101318";ctx.fillRect(0,0,400,400);
  ctx.strokeStyle="rgba(235,231,222,.04)";ctx.lineWidth=1;
  for(let i=1;i<N;i++){ctx.beginPath();ctx.moveTo(i*S+.5,0);ctx.lineTo(i*S+.5,400);ctx.moveTo(0,i*S+.5);ctx.lineTo(400,i*S+.5);ctx.stroke()}
  ctx.save();ctx.shadowColor="#de6b4f";ctx.shadowBlur=16;ctx.fillStyle="#de6b4f";
  ctx.beginPath();ctx.arc(food[0]*S+S/2,food[1]*S+S/2,7,0,7);ctx.fill();ctx.restore();
  snake.forEach((s,i)=>{
    const t=i/snake.length,x=s[0]*S+1,y=s[1]*S+1;
    ctx.fillStyle=dead?"#2a2d33":"#5a3e14";rr(x,y+3,S-2,S-2,5);ctx.fill();
    ctx.save();ctx.shadowColor="#e9a23b";ctx.shadowBlur=i===0?14:6;
    ctx.fillStyle=dead?"#6a6f7a":i===0?"#fff1d6":"rgb("+(233-t*70|0)+","+(162-t*60|0)+","+(59-t*20|0)+")";
    rr(x,y,S-2,S-2,i===0?7:5);ctx.fill();ctx.restore();
  });
}

document.addEventListener("keydown",e=>{
  const k={ArrowUp:"w",ArrowLeft:"a",ArrowDown:"s",ArrowRight:"d"}[e.key]||e.key.toLowerCase();
  if(!dirs[k])return;
  e.preventDefault();turn(k);
});
document.querySelectorAll(".pad button").forEach(b=>b.addEventListener("pointerdown",e=>{e.preventDefault();turn(b.dataset.k)}));
let tx,ty;
cv.addEventListener("touchstart",e=>{tx=e.touches[0].clientX;ty=e.touches[0].clientY},{passive:true});
cv.addEventListener("touchend",e=>{
  const dx=e.changedTouches[0].clientX-tx,dy=e.changedTouches[0].clientY-ty;
  if(Math.max(Math.abs(dx),Math.abs(dy))<30)return;
  turn(Math.abs(dx)>Math.abs(dy)?(dx>0?"d":"a"):(dy>0?"s":"w"));
});
$("start").onclick=()=>{reset();$("hint").textContent="Press W, A, S or D (or an arrow key) to start.";$("start").textContent="Restart"};
reset();
