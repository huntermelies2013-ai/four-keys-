// 2D drawing of player characters and their cosmetics. Used by Basketball Dunk and the Locker.
export const hexStr=c=>"#"+(c>>>0).toString(16).padStart(6,"0");
export function shade(c,amt){
  let r=(c>>16)&255,g=(c>>8)&255,b=c&255;
  const f=amt<0?0:255,p=Math.abs(amt);
  r=Math.round(r+(f-r)*p);g=Math.round(g+(f-g)*p);b=Math.round(b+(f-b)*p);
  return"rgb("+r+","+g+","+b+")";
}
function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
function ell(g,x,y,rx,ry,fill){g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=fill;g.fill()}

// Draws a character in meters: o = {x,y (feet, screen px), s (px per meter), color, cos, face (1 or -1), t, run (0..1), air, hold}
export function drawChar(g,o){
  const cos=o.cos||{},item=id=>(typeof FK!=="undefined"&&id)?FK.cosItem(id):null;
  const colItem=item(cos.color),body=colItem?colItem.col:o.color,metal=colItem&&colItem.metal;
  const t=o.t||0,run=o.run||0,sw=Math.sin(t*12)*run;
  g.save();g.translate(o.x,o.y);g.scale(o.s*(o.face||1),o.s);
  // shadow
  if(!o.noShadow){g.globalAlpha=.25;ell(g,0,0,.55,.1,"#000");g.globalAlpha=1}
  // feet
  const foot="#1a2040";
  if(o.air){ell(g,-.18,-.18,.18,.1,foot);ell(g,.22,-.1,.18,.1,foot)}
  else{ell(g,-.2+sw*.25,-.1,.19,.1,foot);ell(g,.2-sw*.25,-.1,.19,.1,foot)}
  // body
  const bob=o.air?0:Math.abs(Math.sin(t*12))*.06*run;
  g.translate(0,-bob);
  const grd=g.createLinearGradient(-.45,0,.45,0);
  grd.addColorStop(0,shade(body,-.22));grd.addColorStop(.55,shade(body,metal?.35:.08));grd.addColorStop(1,shade(body,-.1));
  rr(g,-.45,-1.85,.9,1.62,.45);g.fillStyle=grd;g.fill();
  if(metal){g.globalAlpha=.5;rr(g,-.3,-1.7,.12,1.1,.06);g.fillStyle="#fff";g.fill();g.globalAlpha=1}
  // visor and eyes
  ell(g,.14,-1.45,.3,.19,"#f4f7ff");
  ell(g,.06,-1.46,.05,.06,"#1a2040");ell(g,.26,-1.46,.05,.06,"#1a2040");
  drawFace(g,cos.face,t);
  drawHat(g,cos.hat,t);
  // arm
  const armY=o.hold?(o.air?-1.85:-1.15):-1.0+sw*.08;
  ell(g,.42,armY,.15,.15,shade(body,-.05));
  g.restore();
}
function drawFace(g,id,t){
  if(!id)return;
  if(id==="shades"){rr(g,-.12,-1.56,.56,.17,.06);g.fillStyle="#11131f";g.fill();g.fillStyle="rgba(255,255,255,.35)";g.fillRect(.02,-1.53,.12,.03)}
  else if(id==="retro"){g.strokeStyle="#3a2414";g.lineWidth=.035;[.05,.29].forEach(x=>{g.beginPath();g.arc(x,-1.46,.1,0,7);g.stroke()});g.beginPath();g.moveTo(.15,-1.47);g.lineTo(.19,-1.47);g.stroke()}
  else if(id==="stache"){ell(g,.08,-1.29,.11,.045,"#5a3418");ell(g,.29,-1.29,.11,.045,"#5a3418")}
  else if(id==="ninja"){g.fillStyle="#d8312b";rr(g,-.46,-1.72,.92,.13,.04);g.fill();g.strokeStyle="#d8312b";g.lineWidth=.06;g.beginPath();g.moveTo(-.44,-1.66);g.lineTo(-.72,-1.5+Math.sin(t*6)*.05);g.moveTo(-.44,-1.66);g.lineTo(-.7,-1.38+Math.sin(t*6+1)*.05);g.stroke()}
  else if(id==="cyber"){g.save();g.shadowColor="#4ff3ff";g.shadowBlur=12;rr(g,-.14,-1.57,.6,.19,.07);g.fillStyle="#2fd9f0";g.fill();g.restore();g.fillStyle="rgba(255,255,255,.6)";g.fillRect(-.05,-1.52,.4,.03)}
}
function drawHat(g,id,t){
  if(!id)return;
  if(id==="cap"){g.beginPath();g.ellipse(0,-1.72,.47,.36,0,Math.PI,0);g.fillStyle="#e8453c";g.fill();rr(g,.2,-1.78,.48,.08,.04);g.fillStyle="#b72f28";g.fill()}
  else if(id==="beanie"){g.beginPath();g.ellipse(0,-1.7,.48,.44,0,Math.PI,0);g.fillStyle="#3ddc97";g.fill();rr(g,-.49,-1.78,.98,.13,.05);g.fillStyle="#22a872";g.fill();ell(g,0,-2.16,.11,.11,"#f4f7ff")}
  else if(id==="party"){g.beginPath();g.moveTo(-.27,-1.76);g.lineTo(.27,-1.76);g.lineTo(0,-2.48);g.closePath();g.fillStyle="#ff5fa2";g.fill();g.strokeStyle="#ffd84a";g.lineWidth=.05;g.beginPath();g.moveTo(-.18,-1.95);g.lineTo(.16,-2.0);g.moveTo(-.1,-2.18);g.lineTo(.09,-2.21);g.stroke();ell(g,0,-2.5,.07,.07,"#ffd84a")}
  else if(id==="cowboy"){rr(g,-.3,-2.25,.6,.5,.12);g.fillStyle="#8a5a2b";g.fill();g.fillStyle="#5c3a18";g.fillRect(-.3,-1.92,.6,.08);ell(g,0,-1.8,.78,.1,"#6e4520")}
  else if(id==="tophat"){g.fillStyle="#1c1c26";g.fillRect(-.3,-2.42,.6,.64);g.fillStyle="#d8312b";g.fillRect(-.3,-1.94,.6,.1);rr(g,-.52,-1.84,1.04,.08,.04);g.fillStyle="#1c1c26";g.fill()}
  else if(id==="propeller"){g.beginPath();g.ellipse(0,-1.72,.47,.36,0,Math.PI,Math.PI*1.5);g.lineTo(0,-1.72);g.fillStyle="#3b6fd8";g.fill();g.beginPath();g.ellipse(0,-1.72,.47,.36,0,Math.PI*1.5,0);g.lineTo(0,-1.72);g.fillStyle="#ffc857";g.fill();g.fillStyle="#555";g.fillRect(-.02,-2.18,.04,.12);ell(g,0,-2.2,Math.abs(Math.cos(t*22))*.48+.04,.05,"#e8453c")}
  else if(id==="horns"){g.fillStyle="#d9312b";[[-1],[1]].forEach(([s])=>{g.beginPath();g.moveTo(s*.38,-1.72);g.lineTo(s*.16,-1.78);g.lineTo(s*.42,-2.18);g.closePath();g.fill()})}
  else if(id==="halo"){g.save();g.shadowColor="#ffe08a";g.shadowBlur=14;g.strokeStyle="#ffd54a";g.lineWidth=.07;g.beginPath();g.ellipse(0,-2.2+Math.sin(t*3)*.04,.36,.09,0,0,7);g.stroke();g.restore()}
  else if(id==="crown"){g.beginPath();g.moveTo(-.38,-1.74);g.lineTo(-.38,-2.12);g.lineTo(-.2,-1.95);g.lineTo(0,-2.2);g.lineTo(.2,-1.95);g.lineTo(.38,-2.12);g.lineTo(.38,-1.74);g.closePath();
    const gr=g.createLinearGradient(0,-2.2,0,-1.74);gr.addColorStop(0,"#fff0a8");gr.addColorStop(1,"#e0a020");g.fillStyle=gr;g.fill();ell(g,0,-1.86,.06,.06,"#e8453c");ell(g,-.24,-1.86,.045,.045,"#3b6fd8");ell(g,.24,-1.86,.045,.045,"#3ddc97")}
}
