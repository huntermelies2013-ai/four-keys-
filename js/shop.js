import {THREE,makeCharacter,animateCharacter,COLORS} from "./engine3d.js?v=29";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {drawChar} from "./chars2d.js?v=29";
const $=id=>document.getElementById(id);
const TABS=[["hat","Hats"],["face","Faces"],["outfit","Clothes"],["hands","Hands"],["shoes","Shoes"],["color","Colors"]];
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
  const names=FK.SLOTS.map(t=>eq[t]&&FK.cosItem(eq[t])).filter(Boolean).map(i=>i.name);
  $("wear").textContent=(trying?"Trying on "+FK.cosItem(trying).name+". ":"")+(names.length?"Wearing: "+names.join(", ")+".":"Not wearing any gear yet.");
}
function size(){const w=cv.clientWidth;renderer.setSize(w,w,false)}
addEventListener("resize",size);size();
let last=performance.now();
(function loop(now){requestAnimationFrame(loop);const dt=Math.min(.05,(now-last)/1000);last=now;if(ch){ch.g.rotation.y+=dt*.6;animateCharacter(ch,0,dt)}renderer.render(scene,cam)})(last);

// shop list
// Item icons are rendered in 3D once, then copied into each card.
const ICON_W=320,ICON_H=280,iconCache=new Map();
let iconR=null,iconScene=null,iconCam=null;
try{
  iconR=new THREE.WebGLRenderer({antialias:true,alpha:true});iconR.setSize(ICON_W,ICON_H,false);iconR.setPixelRatio(1);iconR.toneMapping=THREE.ACESFilmicToneMapping;
  iconScene=new THREE.Scene();iconScene.environment=new THREE.PMREMGenerator(iconR).fromScene(new RoomEnvironment(),.04).texture;
  iconScene.add(new THREE.HemisphereLight(0xd4e2ff,0x2b2152,.7));const l=new THREE.DirectionalLight(0xffffff,2.4);l.position.set(3,6,5);iconScene.add(l);const r2=new THREE.DirectionalLight(0xe9c48a,1.1);r2.position.set(-4,3,-4);iconScene.add(r2);
  iconCam=new THREE.PerspectiveCamera(30,ICON_W/ICON_H,.05,50);
}catch(e){iconR=null}
const FRAME={hat:{look:[0,2.0,0],d:3.7,rot:.4},face:{look:[0,1.38,.25],d:2.5,rot:.35},outfit:{look:[0,1.1,0],d:5.4,rot:.45},hands:{look:[0,1.0,0],d:2.7,rot:.25,up:.2,only:"arms"},shoes:{look:[0,.2,0],d:2.0,rot:.65,up:.45,only:"feet"},color:{look:[0,1.15,0],d:4.8,rot:.35}};
function render3DIcon(it){
  const f=FRAME[it.type],cos={};cos[it.type]=it.id;
  const ch=makeCharacter(COLORS[0],"",cos);ch.label.visible=false;ch.ring.visible=false;
  ch.g.rotation.y=it.back?Math.PI-.6:f.rot;animateCharacter(ch,0,.016);iconScene.add(ch.g);
  if(f.only){const keep=new Set(ch[f.only]);ch.inner.children.forEach(m=>{if(!keep.has(m))m.visible=false});ch.shadow.visible=f.only==="feet"}
  const L=new THREE.Vector3(...f.look);if(it.back)L.z=-L.z;
  const dir=new THREE.Vector3(.18,f.up||.32,1).normalize();iconCam.position.copy(L).addScaledVector(dir,f.d);iconCam.lookAt(L);
  iconR.render(iconScene,iconCam);
  const c=document.createElement("canvas");c.width=ICON_W;c.height=ICON_H;c.getContext("2d").drawImage(iconR.domElement,0,0);
  iconScene.remove(ch.g);ch.g.traverse(o=>{if(o.geometry)o.geometry.dispose();const m=o.material;if(m){(Array.isArray(m)?m:[m]).forEach(x=>{if(x.map)x.map.dispose();x.dispose()})}});
  return c;
}
function icon(it){
  const c=document.createElement("canvas");c.width=ICON_W;c.height=ICON_H;const g=c.getContext("2d");
  if(iconR){let src=iconCache.get(it.id);if(!src){src=render3DIcon(it);iconCache.set(it.id,src)}g.drawImage(src,0,0);return c}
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
  $("grid").replaceChildren(...FK.COS.filter(i=>i.type===tab&&(FK.available(i)||d.own.includes(i.id))).map(it=>{
    const own=d.own.includes(it.id),on=d[it.type]===it.id,locked=lvl<it.lvl&&!it.excl,excl=it.excl&&!own;
    const card=document.createElement("div");card.className="item"+(locked||excl?" locked":"")+(it.excl?" excl":"")+(trying===it.id?" sel":"");card.tabIndex=0;
    card.onclick=e=>{if(e.target.tagName==="BUTTON")return;trying=on?null:it.id;rebuild();render()};
    card.onkeydown=e=>{if(e.key==="Enter")card.click()};
    const nm=document.createElement("div");nm.className="nm";nm.textContent=it.name;
    const meta=document.createElement("div");meta.className="meta";
    const left=document.createElement("span");
    if(on){left.className="eq";left.textContent="Wearing"}else if(own)left.textContent="Owned";else if(it.excl){left.className="ex";left.textContent="Exclusive"}else{left.className="pr";left.textContent=it.price+" coins"}
    const right=document.createElement("span");right.textContent=locked?"Level "+it.lvl:"";
    const how=it.excl&&!own?document.createElement("div"):null;if(how){how.className="how";how.textContent=it.excl}
    meta.append(left,right);
    const b=document.createElement("button");
    if(on){b.textContent="Take off";b.onclick=()=>{FK.unequip(it.type);trying=null;msg("");rebuild();render()}}
    else if(own){b.textContent="Wear";b.className="use";b.onclick=()=>{FK.equip(it.id);trying=null;msg(it.name+" on!",true);rebuild();render()}}
    else if(excl){b.textContent="Earn it";b.disabled=true}
    else{b.textContent=locked?"Locked":"Buy";b.className=locked?"":"buy";b.disabled=locked;b.onclick=()=>{const r=FK.buy(it.id);if(r)msg(r);else{msg("You bought "+it.name+"! It's on now.",true);trying=null}rebuild();render()}}
    card.append(icon(it),nm,meta);if(how)card.append(how);card.append(b);return card;
  }));
}
rebuild();render();
