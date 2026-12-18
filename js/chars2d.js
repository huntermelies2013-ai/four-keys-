// 2D drawing of player characters and their cosmetics (side view, facing right). Used by Basketball Dunk's 2D view.
export const hexStr=c=>"#"+(c>>>0).toString(16).padStart(6,"0");
export function shade(c,amt){
  let r=(c>>16)&255,g=(c>>8)&255,b=c&255;
  const f=amt<0?0:255,p=Math.abs(amt);
  r=Math.round(r+(f-r)*p);g=Math.round(g+(f-g)*p);b=Math.round(b+(f-b)*p);
  return"rgb("+r+","+g+","+b+")";
}
function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
function ell(g,x,y,rx,ry,fill){g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=fill;g.fill()}
function tri(g,a,b,c,fill){g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineTo(c[0],c[1]);g.closePath();g.fillStyle=fill;g.fill()}
function starPath(g,x,y,r,n=5){g.beginPath();for(let k=0;k<n*2;k++){const a=-Math.PI/2+k*Math.PI/n,q=k%2?r*.45:r;g.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}g.closePath()}
function heartPath(g,x,y,s){g.beginPath();g.moveTo(x,y+.8*s);g.bezierCurveTo(x-1.1*s,y,x-.6*s,y-.9*s,x,y-.35*s);g.bezierCurveTo(x+.6*s,y-.9*s,x+1.1*s,y,x,y+.8*s);g.closePath()}
function glowOn(g,c,b=12){g.shadowColor=c;g.shadowBlur=b}
function glowOff(g){g.shadowBlur=0}
// season pass items are drawn from their theme colors
function gen(id){if(!id||typeof FK==="undefined"||!/^ps\d/.test(id))return null;const it=FK.cosItem(id);return it&&it.gen?{...it.gen,a:hexStr(it.gen.c1),b:hexStr(it.gen.c2),gl:hexStr(it.gen.glow)}:null}

// Draws a character in meters: o = {x,y (feet, screen px), s (px per meter), color, cos, face (1 or -1), t, run (0..1), air, hold}
export function drawChar(g,o){
  const cos=o.cos||{},item=id=>(typeof FK!=="undefined"&&id)?FK.cosItem(id):null;
  const colItem=item(cos.color),body=colItem?colItem.col:o.color,metal=colItem&&colItem.metal,glow=colItem&&colItem.glow;
  const t=o.t||0,run=o.run||0,sw=Math.sin(t*12)*run;
  g.save();g.translate(o.x,o.y);g.scale(o.s*(o.face||1),o.s);
  if(!o.noShadow){g.globalAlpha=.25;ell(g,0,0,.55,.1,"#000");g.globalAlpha=1}
  // feet
  const feet=o.air?[[-.18,-.18],[.22,-.1]]:[[-.2+sw*.25,-.1],[.2-sw*.25,-.1]];
  feet.forEach(([x,y])=>drawShoe(g,cos.shoes,x,y,t,o.air));
  const bob=o.air?0:Math.abs(Math.sin(t*12))*.06*run;
  g.translate(0,-bob);
  drawOutfitBack(g,cos.outfit,t,run,o.air);
  // body
  const grd=g.createLinearGradient(-.45,0,.45,0);
  grd.addColorStop(0,shade(body,-.22));grd.addColorStop(.55,shade(body,metal?.35:.08));grd.addColorStop(1,shade(body,-.1));
  if(glow)glowOn(g,hexStr(body),16);
  rr(g,-.45,-1.85,.9,1.62,.45);g.fillStyle=grd;g.fill();glowOff(g);
  if(metal){g.globalAlpha=.5;rr(g,-.3,-1.7,.12,1.1,.06);g.fillStyle="#fff";g.fill();g.globalAlpha=1}
  drawOutfitFront(g,cos.outfit,t,run);
  // visor and eyes
  ell(g,.14,-1.45,.3,.19,"#f4f7ff");
  ell(g,.06,-1.46,.05,.06,"#1a2040");ell(g,.26,-1.46,.05,.06,"#1a2040");
  drawFace(g,cos.face,t);
  drawHat(g,cos.hat,t);
  const armY=o.hold?(o.air?-1.85:-1.15):-1.0+sw*.08;
  drawHand(g,cos.hands,.42,armY,body,t);
  g.restore();
}
function drawShoe(g,id,x,y,t,air){
  const base=(c,rx=.19,ry=.1)=>ell(g,x,y,rx,ry,c);
  const soleL=(c,w=.42,h=.05)=>{rr(g,x-w/2,y+.04,w,h,.02);g.fillStyle=c;g.fill()};
  const shaft=(c,h=.26,w=.22)=>{rr(g,x-w/2-.03,y-h,w,h,.05);g.fillStyle=c;g.fill()};
  const G=gen(id);if(G&&G.shape==="kicks"){base(G.a);g.save();glowOn(g,G.gl,8);soleL(G.b,.42,.07);g.fillStyle=G.b;g.fillRect(x-.06,y-.03,.12,.025);g.restore();return}
  if(G){shaft(G.a,.3);base(G.a);g.save();glowOn(g,G.gl,8);soleL(G.b);g.restore();g.fillStyle=G.b;g.fillRect(x-.17,y-.32,.26,.06);return}
  switch(id){
    case"s_sneakers":base("#f6f6f6");soleL("#e8453c");g.fillStyle="#3b6fd8";g.fillRect(x-.06,y-.03,.12,.025);break;
    case"s_slippers":base("#ffb3d1",.23,.12);ell(g,x+.06,y-.16,.04,.09,"#ffb3d1");ell(g,x+.13,y-.15,.04,.09,"#ffb3d1");ell(g,x+.15,y-.03,.018,.018,"#111");break;
    case"p_frostboots":shaft("#bfeaff",.3);base("#bfeaff");soleL("#4fc8ff",.4,.04);g.fillStyle="#fff";g.fillRect(x-.17,y-.32,.26,.06);break;
    case"s_rain":shaft("#ffd23a",.3);base("#ffd23a");soleL("#30333c",.4,.04);break;
    case"s_hightops":shaft("#d8262b",.22);base("#d8262b");soleL("#f6f6f6",.42,.06);ell(g,x+.12,y,.08,.06,"#f6f6f6");break;
    case"s_boots":shaft("#7a4f28",.22);base("#7a4f28");soleL("#2a1d12",.42,.07);g.fillStyle="#e9c46a";[.05,.11,.17].forEach(d=>g.fillRect(x-.02,y-d,.1,.018));break;
    case"s_flippers":ell(g,x+.24,y+.06,.24,.05,"#1fae8f");base("#1fae8f");break;
    case"s_clown":ell(g,x+.12,y-.01,.33,.12,"#e8263a");soleL("#ffd23a",.6,.04);break;
    case"s_cowboy":shaft("#8a5a2b",.32);base("#8a5a2b");tri(g,[x+.12,y-.06],[x+.12,y+.06],[x+.32,y+.03],"#8a5a2b");g.fillStyle="#3a2414";g.fillRect(x-.2,y+.03,.1,.07);break;
    case"s_skates":shaft("#f6f6f6",.22);base("#f6f6f6");g.fillStyle="#9aa3b5";g.fillRect(x-.18,y+.07,.36,.03);[-.12,.12].forEach(d=>ell(g,x+d,y+.14,.055,.055,"#ff5fa2"));break;
    case"s_iceskates":shaft("#f6f6f6",.24);base("#f6f6f6");g.fillStyle="#cfd6e0";g.fillRect(x-.22,y+.12,.48,.03);g.fillRect(x-.14,y+.06,.03,.07);g.fillRect(x+.12,y+.06,.03,.07);break;
    case"s_rocket":base("#8a93a6");ell(g,x-.04,y+.09,.07,.04,"#30333c");g.save();glowOn(g,"#ffa23a",10);tri(g,[x-.1,y+.11],[x+.02,y+.11],[x-.04,y+.11+(air?.4:.16)+Math.random()*.08],"#ffb84a");g.restore();break;
    case"s_gold":base("#ffc23d");soleL("#f6f6f6");ell(g,x-.04,y-.05,.06,.02,"rgba(255,255,255,.6)");break;
    default:base("#1a2040");
  }
}
function drawOutfitBack(g,id,t,run,air){
  const G=gen(id);if(G){
    if(G.shape==="cape"){const f=.25+run*.35+(air?.25:0)+Math.sin(t*5)*.04;g.beginPath();g.moveTo(-.2,-1.3);g.quadraticCurveTo(-.55-f*.6,-.9,-.45-f,-.3);g.lineTo(-.15,-.32);g.closePath();g.fillStyle=G.a;g.fill()}
    else{const f=Math.sin(t*(air?14:5))*(air?.25:.08);g.save();g.translate(-.42,-1.3);g.rotate(-.3+f);g.fillStyle=G.b;glowOn(g,G.gl,10);[[-.3,0,.35,.14],[-.5,.15,.3,.11],[-.65,.3,.24,.09]].forEach(([x,y,rx,ry])=>{g.beginPath();g.ellipse(x,y,rx,ry,-.4,0,7);g.fill()});g.restore()}
    return}
  if(id==="o_cape"){const f=.25+run*.35+(air?.25:0)+Math.sin(t*5)*.04;g.beginPath();g.moveTo(-.2,-1.3);g.quadraticCurveTo(-.55-f*.6,-.9,-.45-f,-.3);g.lineTo(-.15,-.32);g.closePath();g.fillStyle="#c8262b";g.fill()}
  else if(id==="o_wings"||id==="p_icewings"){const ice=id==="p_icewings";const f=Math.sin(t*(air?14:5))*(air?.25:.08);g.save();g.translate(-.42,-1.3);g.rotate(-.3+f);g.fillStyle=ice?"rgba(170,225,255,.92)":"#ffffff";if(ice)glowOn(g,"#4fb8ff",10);[[-.3,0,.35,.14],[-.5,.15,.3,.11],[-.65,.3,.24,.09]].forEach(([x,y,rx,ry])=>{g.beginPath();g.ellipse(x,y,rx,ry,-.4,0,7);g.fill()});g.restore()}
  else if(id==="o_jetpack"){rr(g,-.72,-1.42,.32,.72,.1);g.fillStyle="#9aa3b5";g.fill();tri(g,[-.72,-1.38],[-.4,-1.38],[-.56,-1.62],"#e8453c");g.save();glowOn(g,"#ffa23a",12);tri(g,[-.68,-.7],[-.44,-.7],[-.56,-.7+(air?.6:.28)+Math.random()*.1],"#ffb84a");g.restore()}
  else if(id==="o_hoodie"){ell(g,-.42,-1.22,.16,.2,"#6c7484")}
}
function drawOutfitFront(g,id,t,run){
  if(!id)return;
  {const G=gen(id);if(G){if(G.shape==="cape"){g.fillStyle=G.a;g.fillRect(-.45,-1.22,.9,.08);ell(g,.25,-1.18,.06,.06,G.b)}return}}
  g.save();rr(g,-.45,-1.85,.9,1.62,.45);g.clip();
  const band=(y0,y1,c)=>{g.fillStyle=c;g.fillRect(-.5,y0,1,y1-y0)};
  switch(id){
    case"o_tee":band(-1.1,-.57,"#3b8fe8");band(-1.12,-1.08,"#2a6fc0");g.fillStyle="#fff";starPath(g,.2,-.83,.09);g.fill();break;
    case"o_scarf":band(-1.2,-1.06,"#d8312b");g.fillStyle="#f4f0e8";g.fillRect(-.1,-1.2,.1,.14);break;
    case"o_hoodie":band(-1.14,-.4,"#7c8494");g.fillStyle="rgba(0,0,0,.18)";rr(g,.05,-.8,.42,.28,.06);g.fill();g.fillStyle="#f2f2f2";g.fillRect(.3,-1.1,.015,.25);break;
    case"o_overalls":band(-.95,-.2,"#3a63b8");g.fillStyle="#3a63b8";g.fillRect(.2,-1.18,.12,.25);ell(g,.26,-1.1,.03,.03,"#ffd23a");break;
    case"o_jersey":band(-1.1,-.5,"#d8312b");band(-1.13,-1.08,"#fff");band(-.53,-.49,"#fff");g.save();g.scale(.01,.01);g.fillStyle="#fff";g.font="900 30px Archivo,system-ui,sans-serif";g.textAlign="center";g.fillText("23",10,-68);g.restore();break;
    case"o_lab":band(-1.14,-.2,"#f6f7f9");g.fillStyle="#c9ced8";g.fillRect(.33,-1.12,.015,.9);g.strokeStyle="#c9ced8";g.lineWidth=.02;g.strokeRect(-.05,-.85,.2,.18);g.fillStyle="#3b6fd8";g.fillRect(0,-.92,.03,.12);break;
    case"o_suit":band(-1.12,-.38,"#2a3048");tri(g,[.22,-1.14],[.5,-1.14],[.45,-.75],"#f4f4f4");tri(g,[.36,-1.1],[.44,-1.1],[.42,-.78],"#c8262b");break;
    case"o_tux":band(-1.12,-.38,"#14151b");tri(g,[.2,-1.14],[.5,-1.14],[.46,-.55],"#fbfbfb");ell(g,.42,-1.1,.07,.04,"#111");break;
    case"o_armor":{const gr=g.createLinearGradient(-.45,0,.45,0);gr.addColorStop(0,"#8a93a6");gr.addColorStop(.6,"#e4e9f0");gr.addColorStop(1,"#a8b1c2");g.fillStyle=gr;g.fillRect(-.5,-1.16,1,.76);band(-.62,-.54,"#6a4020");g.fillStyle="#e9c46a";g.fillRect(.25,-1.05,.05,.3);g.fillRect(.18,-.95,.19,.05);break}
    case"o_cape":band(-1.22,-1.14,"#c8262b");break;
    case"o_wings":case"o_jetpack":band(-1.2,-1.13,"#5a6070");break;
  }
  g.restore();
  if(id==="o_scarf"){const sw=Math.sin(t*8)*.04-run*.12;g.fillStyle="#d8312b";g.beginPath();g.moveTo(.3,-1.12);g.lineTo(.44,-1.12);g.lineTo(.44+sw,-.68);g.lineTo(.3+sw,-.68);g.closePath();g.fill()}
  if(id==="o_armor")ell(g,-.02,-1.16,.32,.14,"#c2cad6");
}
function drawHand(g,id,x,y,body,t){
  const ball=(c,r=.15)=>ell(g,x,y,r,r,c);
  switch(id){
    case"g_mitts":ball("#f7f7f7",.17);rr(g,x-.2,y-.06,.06,.12,.02);g.fillStyle="#f7f7f7";g.fill();break;
    case"g_mittens":ball("#2fa36b",.18);ell(g,x+.12,y-.1,.06,.06,"#2fa36b");break;
    case"g_wraps":ball(shade(body,-.05));g.strokeStyle="#f1ece0";g.lineWidth=.035;[-.06,.02,.09].forEach(d=>{g.beginPath();g.moveTo(x+d-.04,y-.14);g.lineTo(x+d+.04,y+.14);g.stroke()});break;
    case"g_boxing":ball("#d8262b",.24);g.fillStyle="#fff";g.fillRect(x-.3,y-.1,.08,.2);break;
    case"g_foam":rr(g,x-.15,y-.14,.3,.28,.06);g.fillStyle="#ffc23d";g.fill();rr(g,x-.06,y-.55,.12,.45,.06);g.fill();break;
    case"g_claws":ball("#2a2a35",.16);[-.07,0,.07].forEach(d=>tri(g,[x+.1,y+d-.025],[x+.1,y+d+.025],[x+.3,y+d],"#f1ead8"));break;
    case"g_slime":{const w=Math.sin(t*6)*.025;ell(g,x,y,.19+w,.19-w,"rgba(111,227,106,.9)");ell(g,x-.04,y+.16,.04,.06,"rgba(111,227,106,.9)");break}
    case"g_robot":rr(g,x-.15,y-.15,.3,.3,.04);g.fillStyle="#9aa3b5";g.fill();g.fillStyle="#6a7385";g.fillRect(x+.12,y-.1,.1,.05);g.fillRect(x+.12,y+.05,.1,.05);ell(g,x,y,.03,.03,"#4ff3ff");break;
    case"g_ice":g.save();glowOn(g,"#5ac8ff",8);g.beginPath();g.moveTo(x,y-.24);g.lineTo(x+.2,y-.05);g.lineTo(x+.12,y+.2);g.lineTo(x-.12,y+.2);g.lineTo(x-.2,y-.05);g.closePath();g.fillStyle="rgba(191,239,255,.95)";g.fill();g.restore();break;
    case"g_flame":g.save();glowOn(g,"#ff7a2a",14);ball("#ff6a1a",.17);tri(g,[x-.12,y-.06],[x+.12,y-.06],[x+.02,y-.34-Math.random()*.1],"#ffc040");g.restore();break;
    case"g_magic":g.save();glowOn(g,"#b06aff",14);ball("#b06aff",.16);g.strokeStyle="#e0b8ff";g.lineWidth=.025;g.beginPath();g.ellipse(x,y,.27,.09,t*3,0,7);g.stroke();g.restore();break;
    case"g_trophy":ell(g,x,y,.15,.15,shade(body,-.05));rr(g,x-.12,y-.2,.24,.07,.02);g.fillStyle="#2a1d12";g.fill();g.fillStyle="#e0a020";g.fillRect(x-.025,y-.34,.05,.14);g.beginPath();g.moveTo(x-.18,y-.62);g.lineTo(x+.18,y-.62);g.lineTo(x+.07,y-.34);g.lineTo(x-.07,y-.34);g.closePath();g.fillStyle="#ffc23d";g.fill();g.strokeStyle="#ffc23d";g.lineWidth=.03;g.beginPath();g.arc(x-.19,y-.52,.06,Math.PI*.5,Math.PI*1.5);g.stroke();g.beginPath();g.arc(x+.19,y-.52,.06,-Math.PI*.5,Math.PI*.5);g.stroke();break;
    case"g_gold":ball("#ffc23d",.19);ell(g,x-.05,y-.06,.06,.04,"rgba(255,255,255,.55)");ell(g,x+.06,y+.05,.035,.035,"#e8263a");break;
    default:ell(g,x,y,.15,.15,shade(body,-.05));
  }
}
function drawFace(g,id,t){
  if(!id)return;
  {const G=gen(id);if(G){
    if(G.shape==="visor"){g.save();glowOn(g,G.gl,12);rr(g,-.14,-1.57,.6,.19,.07);g.fillStyle=G.b;g.fill();g.restore();g.fillStyle=G.a;g.fillRect(-.14,-1.6,.6,.04)}
    else{rr(g,-.16,-1.56,.62,.17,.06);g.fillStyle=G.a;g.fill();g.save();glowOn(g,G.gl,8);ell(g,.08,-1.48,.05,.035,G.b);ell(g,.3,-1.48,.05,.035,G.b);g.restore()}
    return}}
  switch(id){
    case"shades":rr(g,-.12,-1.56,.56,.17,.06);g.fillStyle="#11131f";g.fill();g.fillStyle="rgba(255,255,255,.35)";g.fillRect(.02,-1.53,.12,.03);break;
    case"retro":g.strokeStyle="#3a2414";g.lineWidth=.035;[.05,.29].forEach(x=>{g.beginPath();g.arc(x,-1.46,.1,0,7);g.stroke()});g.beginPath();g.moveTo(.15,-1.47);g.lineTo(.19,-1.47);g.stroke();break;
    case"stache":ell(g,.08,-1.29,.11,.045,"#5a3418");ell(g,.29,-1.29,.11,.045,"#5a3418");break;
    case"ninja":g.fillStyle="#d8312b";rr(g,-.46,-1.72,.92,.13,.04);g.fill();g.strokeStyle="#d8312b";g.lineWidth=.06;g.beginPath();g.moveTo(-.44,-1.66);g.lineTo(-.72,-1.5+Math.sin(t*6)*.05);g.moveTo(-.44,-1.66);g.lineTo(-.7,-1.38+Math.sin(t*6+1)*.05);g.stroke();break;
    case"p_frostvisor":g.save();g.shadowColor="#4fc8ff";g.shadowBlur=12;rr(g,-.14,-1.57,.6,.19,.07);g.fillStyle="#9fe6ff";g.fill();g.restore();g.fillStyle="#fff";g.fillRect(-.14,-1.6,.6,.04);break;
    case"cyber":g.save();g.shadowColor="#4ff3ff";g.shadowBlur=12;rr(g,-.14,-1.57,.6,.19,.07);g.fillStyle="#2fd9f0";g.fill();g.restore();g.fillStyle="rgba(255,255,255,.6)";g.fillRect(-.05,-1.52,.4,.03);break;
    case"f_blush":g.globalAlpha=.6;ell(g,.33,-1.32,.08,.045,"#ff6f9a");g.globalAlpha=1;break;
    case"f_clown":ell(g,.46,-1.34,.09,.09,"#f0201a");ell(g,.43,-1.37,.025,.02,"rgba(255,255,255,.7)");break;
    case"f_mask":rr(g,-.46,-1.54,.92,.16,.05);g.fillStyle="#1b2a6a";g.fill();ell(g,.08,-1.46,.06,.04,"#fff");ell(g,.27,-1.46,.06,.04,"#fff");break;
    case"f_heart":g.fillStyle="#ff3a6e";[.05,.28].forEach(x=>{heartPath(g,x,-1.47,.11);g.fill()});break;
    case"f_star":g.fillStyle="#ffd23a";[.05,.28].forEach(x=>{starPath(g,x,-1.46,.12);g.fill()});break;
    case"f_eyepatch":g.strokeStyle="#14151a";g.lineWidth=.025;g.beginPath();g.moveTo(-.45,-1.62);g.lineTo(.3,-1.43);g.stroke();ell(g,.27,-1.45,.1,.09,"#14151a");break;
    case"f_monocle":g.strokeStyle="#e9c46a";g.lineWidth=.025;g.beginPath();g.arc(.26,-1.46,.1,0,7);g.stroke();g.beginPath();g.moveTo(.3,-1.37);g.quadraticCurveTo(.4,-1.2,.32,-1.05);g.stroke();break;
    case"f_beard":g.fillStyle="#6a4020";g.beginPath();g.ellipse(.18,-1.17,.3,.2,0,0,7);g.fill();ell(g,.08,-1.29,.1,.04,"#6a4020");ell(g,.29,-1.29,.1,.04,"#6a4020");break;
    case"f_bandana":rr(g,-.46,-1.36,.96,.2,.05);g.fillStyle="#c8262b";g.fill();g.fillStyle="#fff";[[0,-1.3],[.2,-1.24],[.35,-1.3],[-.2,-1.24]].forEach(([x,y])=>{g.beginPath();g.arc(x,y,.02,0,7);g.fill()});tri(g,[.25,-1.17],[.47,-1.17],[.42,-1.02],"#c8262b");break;
    case"f_goggles":g.fillStyle="#1b1c22";g.fillRect(-.46,-1.52,.92,.08);rr(g,-.04,-1.58,.52,.24,.1);g.fillStyle="#f2f2f2";g.fill();rr(g,0,-1.55,.46,.18,.08);g.fillStyle="#ff9a2a";g.fill();g.fillStyle="rgba(255,255,255,.5)";g.fillRect(.08,-1.52,.12,.03);break;
    case"f_scuba":rr(g,-.06,-1.6,.56,.28,.1);g.fillStyle="#16181f";g.fill();rr(g,-.01,-1.56,.46,.2,.08);g.fillStyle="rgba(127,224,255,.75)";g.fill();g.fillStyle="#ffc81e";g.fillRect(-.52,-2.05,.08,.7);break;
    case"f_vr":rr(g,-.08,-1.62,.6,.32,.06);g.fillStyle="#f2f4f8";g.fill();g.fillStyle="#15161c";g.fillRect(.48,-1.6,.05,.28);g.fillStyle="#22252e";g.fillRect(-.46,-1.52,.4,.08);break;
  }
}
function drawHat(g,id,t){
  if(!id)return;
  {const G=gen(id);if(G){
    switch(G.shape){
      case"beanie":g.beginPath();g.ellipse(0,-1.7,.48,.44,0,Math.PI,0);g.fillStyle=G.a;g.fill();rr(g,-.49,-1.78,.98,.13,.05);g.fillStyle=G.b;g.fill();g.save();glowOn(g,G.gl,8);ell(g,0,-2.16,.11,.11,G.b);g.restore();break;
      case"horns":g.save();glowOn(g,G.gl,6);g.fillStyle=G.a;[-1,1].forEach(k=>{g.beginPath();g.moveTo(k*.38,-1.72);g.lineTo(k*.16,-1.78);g.lineTo(k*.42,-2.22);g.closePath();g.fill()});g.restore();break;
      case"tophat":rr(g,-.32,-2.4,.64,.62,.03);g.fillStyle=G.a;g.fill();rr(g,-.52,-1.82,1.04,.07,.03);g.fill();g.fillStyle=G.b;g.fillRect(-.32,-1.94,.64,.1);break;
      case"crown":g.save();glowOn(g,G.gl,10);g.beginPath();g.moveTo(-.4,-1.74);g.lineTo(-.4,-2.16);g.lineTo(-.22,-1.95);g.lineTo(0,-2.32);g.lineTo(.22,-1.95);g.lineTo(.4,-2.16);g.lineTo(.4,-1.74);g.closePath();g.fillStyle=G.a;g.fill();g.restore();ell(g,0,-1.86,.07,.07,G.b);break;
      default:g.save();g.shadowColor=G.gl;g.shadowBlur=14;g.strokeStyle=G.b;g.lineWidth=.07;g.beginPath();g.ellipse(0,-2.2+Math.sin(t*3)*.04,.36,.09,0,0,7);g.stroke();g.restore();
    }
    return}}
  switch(id){
    case"cap":g.beginPath();g.ellipse(0,-1.72,.47,.36,0,Math.PI,0);g.fillStyle="#e8453c";g.fill();rr(g,.2,-1.78,.48,.08,.04);g.fillStyle="#b72f28";g.fill();break;
    case"p_snowbeanie":g.beginPath();g.ellipse(0,-1.7,.48,.44,0,Math.PI,0);g.fillStyle="#eef6ff";g.fill();rr(g,-.49,-1.78,.98,.13,.05);g.fillStyle="#4f9ae8";g.fill();ell(g,0,-2.16,.11,.11,"#4f9ae8");g.strokeStyle="#9fd8ff";g.lineWidth=.03;for(let k=0;k<3;k++){const a=k*Math.PI/3;g.beginPath();g.moveTo(.2-Math.cos(a)*.1,-1.95-Math.sin(a)*.1);g.lineTo(.2+Math.cos(a)*.1,-1.95+Math.sin(a)*.1);g.stroke()}break;
    case"beanie":g.beginPath();g.ellipse(0,-1.7,.48,.44,0,Math.PI,0);g.fillStyle="#3ddc97";g.fill();rr(g,-.49,-1.78,.98,.13,.05);g.fillStyle="#22a872";g.fill();ell(g,0,-2.16,.11,.11,"#f4f7ff");break;
    case"party":g.beginPath();g.moveTo(-.27,-1.76);g.lineTo(.27,-1.76);g.lineTo(0,-2.48);g.closePath();g.fillStyle="#ff5fa2";g.fill();g.strokeStyle="#ffd84a";g.lineWidth=.05;g.beginPath();g.moveTo(-.18,-1.95);g.lineTo(.16,-2.0);g.moveTo(-.1,-2.18);g.lineTo(.09,-2.21);g.stroke();ell(g,0,-2.5,.07,.07,"#ffd84a");break;
    case"cowboy":rr(g,-.3,-2.25,.6,.5,.12);g.fillStyle="#8a5a2b";g.fill();g.fillStyle="#5c3a18";g.fillRect(-.3,-1.92,.6,.08);ell(g,0,-1.8,.78,.1,"#6e4520");break;
    case"tophat":g.fillStyle="#1c1c26";g.fillRect(-.3,-2.42,.6,.64);g.fillStyle="#d8312b";g.fillRect(-.3,-1.94,.6,.1);rr(g,-.52,-1.84,1.04,.08,.04);g.fillStyle="#1c1c26";g.fill();break;
    case"propeller":g.beginPath();g.ellipse(0,-1.72,.47,.36,0,Math.PI,Math.PI*1.5);g.lineTo(0,-1.72);g.fillStyle="#3b6fd8";g.fill();g.beginPath();g.ellipse(0,-1.72,.47,.36,0,Math.PI*1.5,0);g.lineTo(0,-1.72);g.fillStyle="#ffc857";g.fill();g.fillStyle="#555";g.fillRect(-.02,-2.18,.04,.12);ell(g,0,-2.2,Math.abs(Math.cos(t*22))*.48+.04,.05,"#e8453c");break;
    case"horns":g.fillStyle="#d9312b";[-1,1].forEach(s=>{g.beginPath();g.moveTo(s*.38,-1.72);g.lineTo(s*.16,-1.78);g.lineTo(s*.42,-2.18);g.closePath();g.fill()});break;
    case"halo":g.save();g.shadowColor="#ffe08a";g.shadowBlur=14;g.strokeStyle="#ffd54a";g.lineWidth=.07;g.beginPath();g.ellipse(0,-2.2+Math.sin(t*3)*.04,.36,.09,0,0,7);g.stroke();g.restore();break;
    case"p_frostcrown":g.save();glowOn(g,"#6fe8ff",10);g.beginPath();g.moveTo(-.4,-1.74);g.lineTo(-.4,-2.16);g.lineTo(-.22,-1.95);g.lineTo(0,-2.32);g.lineTo(.22,-1.95);g.lineTo(.4,-2.16);g.lineTo(.4,-1.74);g.closePath();g.fillStyle="rgba(191,234,255,.95)";g.fill();g.restore();ell(g,0,-1.86,.06,.06,"#3ad8ff");break;
    case"crown":{g.beginPath();g.moveTo(-.38,-1.74);g.lineTo(-.38,-2.12);g.lineTo(-.2,-1.95);g.lineTo(0,-2.2);g.lineTo(.2,-1.95);g.lineTo(.38,-2.12);g.lineTo(.38,-1.74);g.closePath();
      const gr=g.createLinearGradient(0,-2.2,0,-1.74);gr.addColorStop(0,"#fff0a8");gr.addColorStop(1,"#e0a020");g.fillStyle=gr;g.fill();ell(g,0,-1.86,.06,.06,"#e8453c");ell(g,-.24,-1.86,.045,.045,"#3b6fd8");ell(g,.24,-1.86,.045,.045,"#3ddc97");break}
    case"h_santa":{const sw=Math.sin(t*4)*.05;g.beginPath();g.moveTo(-.42,-1.78);g.lineTo(.4,-1.78);g.quadraticCurveTo(.1,-2.5,-.45+sw,-2.3);g.closePath();g.fillStyle="#d42a2a";g.fill();rr(g,-.5,-1.86,1,.14,.07);g.fillStyle="#fff";g.fill();ell(g,-.45+sw,-2.3,.1,.1,"#fff");break}
    case"h_chef":rr(g,-.33,-2.18,.66,.42,.05);g.fillStyle="#fafafa";g.fill();ell(g,0,-2.25,.45,.24,"#fafafa");ell(g,-.2,-2.3,.2,.16,"#f0f0f0");g.fillStyle="#e0e0e0";g.fillRect(-.34,-1.84,.68,.05);break;
    case"h_bunny":[[-.12,-.15],[.1,.1]].forEach(([x,r])=>{g.save();g.translate(x,-2.15);g.rotate(r);ell(g,0,0,.1,.32,"#f6f2f2");ell(g,0,.02,.05,.22,"#ffa3c4");g.restore()});break;
    case"h_cat":tri(g,[-.38,-1.7],[-.08,-1.8],[-.32,-2.1],"#f08a2c");tri(g,[.06,-1.8],[.36,-1.7],[.3,-2.1],"#f08a2c");tri(g,[.12,-1.8],[.3,-1.76],[.27,-1.98],"#ffa3c4");break;
    case"h_headphones":g.strokeStyle="#22252e";g.lineWidth=.07;g.beginPath();g.ellipse(-.05,-1.5,.5,.48,0,Math.PI*1.08,Math.PI*1.92);g.stroke();ell(g,-.06,-1.48,.16,.2,"#22252e");ell(g,-.04,-1.48,.09,.13,"#e9a23b");break;
    case"h_hard":g.beginPath();g.ellipse(0,-1.72,.5,.42,0,Math.PI,0);g.fillStyle="#ffc81e";g.fill();rr(g,-.62,-1.76,1.24,.06,.03);g.fill();g.fillStyle="#e0a800";g.fillRect(-.05,-2.13,.1,.4);break;
    case"h_pirate":g.beginPath();g.ellipse(0,-1.74,.48,.36,0,Math.PI,0);g.fillStyle="#1b1b22";g.fill();g.beginPath();g.moveTo(-.62,-1.76);g.quadraticCurveTo(0,-2.6,.62,-1.76);g.quadraticCurveTo(0,-2.0,-.62,-1.76);g.fill();ell(g,.05,-2.05,.07,.07,"#f2f2f2");break;
    case"h_grad":g.beginPath();g.ellipse(0,-1.74,.48,.34,0,Math.PI,0);g.fillStyle="#16171d";g.fill();g.fillRect(-.6,-2.1,1.2,.06);g.strokeStyle="#e9c46a";g.lineWidth=.025;g.beginPath();g.moveTo(.1,-2.07);g.lineTo(.5,-2.0);g.lineTo(.5+Math.sin(t*3)*.03,-1.8);g.stroke();ell(g,.5+Math.sin(t*3)*.03,-1.78,.04,.07,"#e9c46a");break;
    case"h_flower":{g.strokeStyle="#3f9a4a";g.lineWidth=.05;g.beginPath();g.ellipse(0,-1.84,.48,.12,0,0,7);g.stroke();const c=["#ff7eb6","#ffd84a","#ffffff","#b48cff","#ff9a5a"];[-.4,-.2,0,.2,.4].forEach((x,k)=>{ell(g,x,-1.86-Math.abs(x)*-.1,.1,.08,c[k]);ell(g,x,-1.86-Math.abs(x)*-.1,.035,.035,"#ffe14a")});break}
    case"h_viking":g.beginPath();g.ellipse(0,-1.72,.5,.45,0,Math.PI,0);g.fillStyle="#9aa2ae";g.fill();g.fillStyle="#b8862e";g.fillRect(-.5,-1.78,1,.08);g.fillRect(-.04,-2.17,.08,.42);tri(g,[.32,-1.9],[.42,-1.78],[.72,-2.3],"#f1e6cc");tri(g,[-.32,-1.9],[-.42,-1.78],[-.72,-2.3],"#e6d9bc");break;
    case"h_wizard":{const sw=Math.sin(t*2)*.05;g.beginPath();g.moveTo(-.4,-1.8);g.lineTo(.4,-1.8);g.lineTo(.12,-2.5);g.quadraticCurveTo(-.2,-2.75,-.45+sw,-2.6);g.lineTo(-.12,-2.45);g.closePath();g.fillStyle="#4a2a9a";g.fill();rr(g,-.8,-1.84,1.6,.07,.035);g.fill();g.fillStyle="#ffd84a";starPath(g,.05,-2.1,.07);g.fill();starPath(g,-.15,-2.35,.05);g.fill();break}
    case"h_astro":g.save();g.globalAlpha=.25;ell(g,.04,-1.52,.72,.72,"#d8eeff");g.globalAlpha=1;g.strokeStyle="rgba(255,255,255,.85)";g.lineWidth=.03;g.beginPath();g.arc(.04,-1.52,.72,0,7);g.stroke();g.beginPath();g.arc(.04,-1.52,.6,-2.4,-1.8);g.stroke();g.restore();rr(g,-.48,-.98,.96,.12,.06);g.fillStyle="#f2f4f8";g.fill();break;
  }
}
