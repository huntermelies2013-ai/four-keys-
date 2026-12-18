// Sound effects made in code with the Web Audio API (no sound files to download).
// SFX.play("boom",{vol}) plays a sound. Sound is on by default; the choice is saved per device.
let ac=null,master=null,noiseBuf=null;
const KEY="fk-sound";
const isOn=()=>{try{return localStorage.getItem(KEY)!=="0"}catch(e){return true}};
function init(){
  if(ac)return true;
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;
  ac=new AC();master=ac.createGain();master.gain.value=.55;
  const comp=ac.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=6;master.connect(comp);comp.connect(ac.destination);
  noiseBuf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  return true;
}
// browsers only allow sound after the player clicks or presses a key
const unlock=()=>{if(init()&&ac.state==="suspended")ac.resume()};
addEventListener("pointerdown",unlock,{passive:true});addEventListener("keydown",unlock);

function tone(type,f0,f1,dur,vol,at=0,opt={}){
  const t=ac.currentTime+at,o=ac.createOscillator(),g=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(f0,t);if(f1&&f1!==f0)o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
  if(opt.vib){const l=ac.createOscillator(),lg=ac.createGain();l.frequency.value=opt.vib;lg.gain.value=f0*.08;l.connect(lg);lg.connect(o.frequency);l.start(t);l.stop(t+dur)}
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+Math.min(.012,dur/4));g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  let node=o;if(opt.lp){const f=ac.createBiquadFilter();f.type="lowpass";f.frequency.value=opt.lp;o.connect(f);node=f}
  node.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.02);
}
function noise(dur,vol,at=0,opt={}){
  const t=ac.currentTime+at,s=ac.createBufferSource(),g=ac.createGain(),f=ac.createBiquadFilter();
  s.buffer=noiseBuf;s.loop=true;f.type=opt.type||"lowpass";f.frequency.setValueAtTime(opt.f0||2000,t);if(opt.f1)f.frequency.exponentialRampToValueAtTime(opt.f1,t+dur);f.Q.value=opt.q||.8;
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+(opt.att||.01));g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  s.connect(f);f.connect(g);g.connect(master);s.start(t,Math.random()*.5);s.stop(t+dur+.02);
}
const R={
  blaster:v=>{tone("square",620,240,.09,.16*v,0,{lp:3000})},
  smg:v=>{tone("square",760,380,.05,.11*v,0,{lp:2600});noise(.04,.08*v,0,{f0:3000})},
  shotgun:v=>{noise(.22,.35*v,0,{f0:1800,f1:300});tone("sine",120,50,.18,.3*v)},
  rail:v=>{tone("sawtooth",1800,160,.32,.16*v,0,{lp:5000});noise(.2,.12*v,0,{type:"highpass",f0:3000})},
  rocket:v=>{noise(.38,.22*v,0,{f0:400,f1:2400,type:"bandpass",q:1.2});tone("sine",90,60,.25,.2*v)},
  drone:v=>{tone("square",1100,700,.04,.07*v,0,{lp:4000})},
  boom:v=>{noise(.75,.6*v,0,{f0:1400,f1:80});tone("sine",70,30,.6,.55*v)},
  hit:v=>{noise(.05,.22*v,0,{type:"highpass",f0:1800});tone("square",260,180,.05,.08*v)},
  hurt:v=>{tone("sawtooth",220,110,.14,.14*v,0,{lp:1200});noise(.08,.15*v,0,{f0:900})},
  ko:v=>{tone("sawtooth",480,70,.42,.16*v,0,{lp:2200});noise(.2,.12*v,.05,{f0:1200,f1:200})},
  zko:v=>{tone("sawtooth",160,60,.3,.14*v,0,{lp:900,vib:18})},
  pick:v=>{tone("sine",660,660,.09,.18*v);tone("sine",990,990,.14,.18*v,.07)},
  coin:v=>{tone("square",988,988,.07,.08*v,0,{lp:5000});tone("square",1319,1319,.18,.08*v,.07,{lp:5000})},
  dash:v=>{noise(.2,.2*v,0,{type:"bandpass",f0:600,f1:2800,q:1.5})},
  jump:v=>{tone("sine",280,620,.13,.12*v)},
  bump:v=>{tone("sine",170,460,.28,.32*v,0,{vib:22})},
  smack:v=>{noise(.12,.4*v,0,{f0:2200,f1:300});tone("sine",150,60,.16,.4*v)},
  fall:v=>{tone("sine",950,140,.8,.13*v)},
  swish:v=>{noise(.3,.22*v,0,{type:"highpass",f0:2500,att:.05})},
  rim:v=>{tone("triangle",880,860,.25,.12*v);tone("triangle",1320,1300,.18,.06*v)},
  bounce:v=>{tone("sine",140,90,.08,.25*v)},
  crowd:v=>{noise(1.6,.22*v,0,{type:"bandpass",f0:900,f1:1400,q:.6,att:.25});noise(1.2,.1*v,.1,{type:"bandpass",f0:2200,q:1,att:.3})},
  buzzer:v=>{tone("sawtooth",150,150,.9,.18*v,0,{lp:1400});tone("square",151,151,.9,.08*v,0,{lp:900})},
  beep:v=>{tone("sine",880,880,.12,.2*v)},
  go:v=>{tone("sine",1320,1320,.32,.22*v)},
  win:v=>{[523,659,784,1047].forEach((f,i)=>tone("triangle",f,f,.24,.18*v,i*.11))},
  lose:v=>{[392,330,262].forEach((f,i)=>tone("triangle",f,f*.97,.3,.15*v,i*.16))},
  tick:v=>{tone("square",2200,2200,.025,.06*v)},
  grab:v=>{tone("square",200,320,.08,.1*v,0,{lp:1500})},
  throw:v=>{noise(.3,.25*v,0,{type:"bandpass",f0:300,f1:1600,q:1.2});tone("sine",300,120,.25,.15*v)},
  super:v=>{tone("sawtooth",120,900,.35,.15*v,0,{lp:3000});noise(.8,.5*v,.3,{f0:1600,f1:90});tone("sine",60,30,.7,.5*v,.3)},
  power:v=>{[523,784,1047].forEach((f,i)=>tone("sine",f,f,.14,.15*v,i*.06))},
  flag:v=>{[392,523,659,784].forEach((f,i)=>tone("square",f,f,.16,.08*v,i*.09,{lp:3000}))},
  streak:v=>{tone("sawtooth",300,1200,.4,.12*v,0,{lp:4000});tone("sine",1200,1200,.2,.12*v,.35)},
  warn:v=>{tone("square",600,600,.15,.08*v,0,{lp:2000});tone("square",600,600,.15,.08*v,.25,{lp:2000})},
  spin:v=>{noise(.3,.18*v,0,{type:"bandpass",f0:500,f1:2500,q:2})},
  money:v=>{[1047,1319,1568].forEach((f,i)=>tone("triangle",f,f,.18,.12*v,i*.07))},
  wave:v=>{tone("sawtooth",110,110,.6,.12*v,0,{lp:600,vib:6});tone("sawtooth",165,165,.6,.08*v,0,{lp:600,vib:6})}
};
const last={};
export const SFX={
  isOn,
  set(on){try{localStorage.setItem(KEY,on?"1":"0")}catch(e){}if(on)unlock()},
  play(name,vol=1){
    if(!isOn()||!R[name]||vol<.03)return;if(!ac||ac.state!=="running")return;
    const now=ac.currentTime;if(last[name]&&now-last[name]<.03)return;last[name]=now; // don't stack the same sound in one instant
    try{R[name](Math.min(1.5,vol))}catch(e){}
  }
};
