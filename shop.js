import {THREE,makeCharacter,animateCharacter,COLORS} from "./engine3d.js";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {drawChar} from "./chars2d.js";
const $=id=>document.getElementById(id);
const TABS=[["hat","Hats"],["face","Faces"],["color","Colors"]];
let tab="hat",trying=null;

// 3D preview
const cv=$("view"),renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.shadowMap.enabled=true;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(32,1,.1,100);cam.position.set(0,2.2,7.2);cam.lookAt(0,1.35,0);
scene.environment=new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.04).texture;
scene.add(new THREE.HemisphereLight(0xd4e2ff,0x2b2152,.6));
const sun=new THREE.DirectionalLight(0xffffff,2.2);sun.position.set(3,6,5);sun.castShadow=true;scene.add(sun);
const rim=new THREE.DirectionalLight(0xe9c48a,1.2);rim.position.set(-4,3,-4);scene.add(rim);
const ped=new THREE.Mesh(new THREE.CylinderGeometry(1.25,1.35,.3,48),new THREE.MeshStandardMaterial({color:0x2a2e36,roughness:.4,metalness:.2}));ped.position.y=-.15;ped.receiveShadow=true;scene.add(ped);
const edge=new THREE.Mesh(new THREE.TorusGeometry(1.27,.04,8,80),new THREE.MeshStandardMaterial({color:0xe9a23b,emissive:0xe9a23b,emissiveIntensity:1.5}));edge.rotation.x=Math.PI/2;scene.add(edge);
let ch=null;
function rebuild(){
  if(ch)scene.remove(ch.g);
  const eq=FK.equipped();if(trying){const it=FK.cosItem(trying);eq[it.type]=it.id}
  ch=makeCharacter(COLORS[0],FK.name()||"You",eq);ch.label.visible=false;ch.ring.visible=false;scene.add(ch.g);
  const names=["hat","face","color"].map(t=>eq[t]&&FK.cosItem(eq[t])).filter(Boolean).map(i=>i.name);
  $("wear").textContent=(trying?"Trying on "+FK.cosItem(trying).name+". ":"")+(names.length?"Wearing: "+names.join(", ")+".":"Not wearing any gear yet.");
}
function size(){const w=cv.clientWidth;renderer.setSize(w,w,false)}
addEventListener("resize",size);size();
let last=performance.now();
(function loop(now){requestAnimationFrame(loop);const dt=Math.min(.05,(now-last)/1000);last=now;if(ch){ch.g.rotation.y+=dt*.6;animateCharacter(ch,0,dt)}renderer.render(scene,cam)})(last);

// shop list
function icon(it){
  const c=document.createElement("canvas");c.width=320;c.height=280;const g=c.getContext("2d");
  const cos={};cos[it.type]=it.id;
  drawChar(g,{x:160,y:it.type==="hat"?290:250,s:it.type==="hat"?115:it.type==="face"?150:105,color:COLORS[0],cos,face:1,t:1,noShadow:true});
  return c;
}
function stats(){
  const n=FK.name();$("signin").hidden=!!n;
  $("lv").textContent=n?"Lv "+FK.levelLabel():"";$("coins").textContent=n?FK.coinsLabel()+" coins":"";
}
function msg(t,ok){$("msg").textContent=t;$("msg").className="msg"+(ok?" ok":"")}
function render(){
  stats();
  $("tabs").replaceChildren(...TABS.map(([t,l])=>{const b=document.createElement("button");b.textContent=l;if(t===tab)b.className="on";b.onclick=()=>{tab=t;trying=null;rebuild();render()};return b}));
  const d=FK.myCos(),lvl=FK.level();
  $("grid").replaceChildren(...FK.COS.filter(i=>i.type===tab).map(it=>{
    const own=d.own.includes(it.id),on=d[it.type]===it.id,locked=lvl<it.lvl;
    const card=document.createElement("div");card.className="item"+(locked?" locked":"")+(trying===it.id?" sel":"");card.tabIndex=0;
    card.onclick=e=>{if(e.target.tagName==="BUTTON")return;trying=on?null:it.id;rebuild();render()};
    card.onkeydown=e=>{if(e.key==="Enter")card.click()};
    const nm=document.createElement("div");nm.className="nm";nm.textContent=it.name;
    const meta=document.createElement("div");meta.className="meta";
    const left=document.createElement("span");
    if(on){left.className="eq";left.textContent="Wearing"}else if(own)left.textContent="Owned";else{left.className="pr";left.textContent=it.price+" coins"}
    const right=document.createElement("span");right.textContent=locked?"Level "+it.lvl:"";
    meta.append(left,right);
    const b=document.createElement("button");
    if(on){b.textContent="Take off";b.onclick=()=>{FK.unequip(it.type);trying=null;msg("");rebuild();render()}}
    else if(own){b.textContent="Wear";b.className="use";b.onclick=()=>{FK.equip(it.id);trying=null;msg(it.name+" on!",true);rebuild();render()}}
    else{b.textContent=locked?"Locked":"Buy";b.className=locked?"":"buy";b.disabled=locked;b.onclick=()=>{const r=FK.buy(it.id);if(r)msg(r);else{msg("You bought "+it.name+"! It's on now.",true);trying=null}rebuild();render()}}
    card.append(icon(it),nm,meta,b);return card;
  }));
}
rebuild();render();
