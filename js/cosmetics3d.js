// 3D cosmetics: hats, faces, clothes, hands and shoes for the player characters.
// The character faces +z. Body is a capsule (radius .6) centred at y 1.05, visor at the front around y 1.38.
import * as THREE from "three";

const std=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.5,...o});
const glowM=(color,o={})=>new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false,...o});
const metal=(color,r=.25)=>std(color,{metalness:.9,roughness:r});
const glass=(color=0xdff4ff,op=.28)=>std(color,{roughness:.04,metalness:.2,transparent:true,opacity:op,depthWrite:false});
const V2=THREE.Vector2;
// radius of the body capsule at height y
export function capR(y){if(y<.7)return Math.sqrt(Math.max(0,.36-(.7-y)**2));if(y>1.4)return Math.sqrt(Math.max(0,.36-(y-1.4)**2));return .6}
function ctex(w,h,fn){const c=document.createElement("canvas");c.width=w;c.height=h;fn(c.getContext("2d"),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
// a layer that hugs the body between two heights (clothes)
function latheGeo(y0,y1,off,n=14,phi0=0,phiL=Math.PI*2,seg=40){
  const pts=[];for(let k=0;k<=n;k++){const y=y0+(y1-y0)*k/n;pts.push(new V2(Math.max(.02,capR(y)+off),y))}
  return new THREE.LatheGeometry(pts,seg,phi0,phiL);
}
function star(g,x,y,r,n=5,inner=.45){g.beginPath();for(let k=0;k<n*2;k++){const a=-Math.PI/2+k*Math.PI/n,rr=k%2?r*inner:r;g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}g.closePath()}
function heartShape(s){const h=new THREE.Shape();h.moveTo(0,-.9*s);h.bezierCurveTo(-.2*s,-.65*s,-1*s,-.25*s,-1*s,.25*s);h.bezierCurveTo(-1*s,.75*s,-.35*s,.95*s,0,.5*s);h.bezierCurveTo(.35*s,.95*s,1*s,.75*s,1*s,.25*s);h.bezierCurveTo(1*s,-.25*s,.2*s,-.65*s,0,-.9*s);return h}
function starShape(s){const h=new THREE.Shape();for(let k=0;k<10;k++){const a=Math.PI/2+k*Math.PI/5,r=k%2?s*.45:s;const x=Math.cos(a)*r,y=Math.sin(a)*r;k?h.lineTo(x,y):h.moveTo(x,y)}h.closePath();return h}

export function addCosmetics(inner,cos,parts){
  const out={anim:[]};if(!cos)return out;
  const add=(geo,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0,parent=inner)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=true;parent.add(m);return m};
  const grp=(x=0,y=0,z=0,parent=inner)=>{const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);return g};
  const dome=r=>new THREE.SphereGeometry(r,28,14,0,Math.PI*2,0,Math.PI/2);
  const layer=(y0,y1,off,mat,n)=>{const m=add(latheGeo(y0,y1,off,n),mat);m.receiveShadow=true;return m};
  const decal=(y0,y1,half,off,w,h,fn,o={})=>add(latheGeo(y0,y1,off,10,-half,half*2,24),std(0xffffff,{map:ctex(w,h,fn),transparent:true,roughness:o.r??.6,depthWrite:false,...o.m}));
  const ringAt=(y,off,tube,mat)=>add(new THREE.TorusGeometry(capR(y)+off,tube,8,48),mat,0,y,0,Math.PI/2);

  /* ---------- season pass items (made from the season's theme colors) ---------- */
  const gi=id=>(typeof FK!=="undefined"&&id&&/^ps\d/.test(id))?FK.cosItem(id):null;
  for(const slot of ["hat","face","outfit"]){
    const it=gi(cos[slot]);if(!it||!it.gen)continue;const G=it.gen;
    const main=std(G.c1,{roughness:.35,emissive:G.glow,emissiveIntensity:.2}),acc=std(G.c2,{emissive:G.glow,emissiveIntensity:1.6,roughness:.2});
    switch(G.shape){
      case"beanie":add(dome(.53),std(G.c1,{roughness:.95}),0,1.68,0);add(new THREE.TorusGeometry(.52,.085,8,24),std(G.c2,{roughness:.9}),0,1.72,0,Math.PI/2);add(new THREE.SphereGeometry(.14,12,8),acc,0,2.24,0);break;
      case"horns":[-1,1].forEach(k=>add(new THREE.ConeGeometry(.12,.5,14),main,k*.3,2.0,.05,0,0,-k*.45));add(new THREE.TorusGeometry(.5,.045,8,32),acc,0,1.76,0,Math.PI/2);break;
      case"tophat":add(new THREE.CylinderGeometry(.34,.34,.62,24),main,0,2.12,0);add(new THREE.CylinderGeometry(.56,.56,.05,28),main,0,1.82,0);add(new THREE.CylinderGeometry(.35,.35,.1,24),acc,0,1.9,0);break;
      case"crown":{const cr=std(G.c1,{roughness:.1,metalness:.5,emissive:G.glow,emissiveIntensity:.5,flatShading:true});add(new THREE.CylinderGeometry(.42,.42,.28,6,1,true),cr,0,1.93,0);for(let k=0;k<6;k++){const an=k/6*Math.PI*2;add(new THREE.ConeGeometry(.09,k%2?.3:.45,6),cr,Math.sin(an)*.4,k%2?2.2:2.28,Math.cos(an)*.4)}add(new THREE.OctahedronGeometry(.1),acc,0,1.95,.42);break}
      case"halo":{const h=add(new THREE.TorusGeometry(.38,.055,10,32),acc,0,2.48,0,Math.PI/2);const h2=add(new THREE.TorusGeometry(.3,.02,6,32),main,0,2.48,0,Math.PI/2);out.anim.push((dt,c)=>{h.position.y=h2.position.y=2.48+Math.sin(c.t*.3)*.05;h2.rotation.z+=dt});break}
      case"visor":add(new THREE.BoxGeometry(.74,.21,.12),acc,0,1.43,.6);add(new THREE.BoxGeometry(.78,.04,.13),main,0,1.55,.6);break;
      case"mask":add(new THREE.BoxGeometry(.72,.18,.06),main,0,1.42,.62);add(new THREE.TorusGeometry(.6,.03,6,40),main,0,1.44,0,Math.PI/2);[-1,1].forEach(k=>add(new THREE.SphereGeometry(.06,10,8),acc,k*.15,1.42,.65).scale.set(1.2,.8,.4));break;
      case"wings":{const wm=std(G.c2,{roughness:.1,metalness:.3,transparent:true,opacity:.9,emissive:G.glow,emissiveIntensity:.9});
        const sh=new THREE.Shape();sh.moveTo(0,.05);sh.bezierCurveTo(.25,.45,.7,.85,1.15,.95);sh.quadraticCurveTo(1.05,.6,.95,.45);sh.quadraticCurveTo(.95,.25,.78,.2);sh.quadraticCurveTo(.75,0,.55,-.02);sh.quadraticCurveTo(.45,-.22,.25,-.2);sh.quadraticCurveTo(.1,-.25,0,-.15);sh.closePath();
        const wg=new THREE.ExtrudeGeometry(sh,{depth:.04,bevelEnabled:true,bevelThickness:.02,bevelSize:.02,bevelSegments:2,curveSegments:16});
        const wings=[-1,1].map(s2=>{const w=grp(s2*.12,1.18,-.55);const m=add(wg,wm,0,0,0,0,0,0,w);m.scale.x=s2;return w});
        out.anim.push((dt,c,spd,air)=>{const f=Math.sin(c.t*(air?2.4:.7))*(air?.5:.12);wings.forEach((w,i)=>{w.rotation.y=(i?1:-1)*(.45+f);w.rotation.z=(i?1:-1)*.08})});break}
      case"cape":{const cm=std(G.c1,{roughness:.6,side:THREE.DoubleSide,emissive:G.glow,emissiveIntensity:.15}),g=grp(0,1.22,-.02);add(new THREE.CylinderGeometry(.64,.95,1.15,28,4,true,Math.PI-1.35,2.7),cm,0,-.58,0,0,0,0,g);[-1,1].forEach(k=>add(new THREE.SphereGeometry(.07,10,8),acc,k*.34,1.2,.5));out.anim.push((dt,c,spd,air)=>{const k=Math.min(1,spd/7);g.rotation.x+=((-.08-k*.75-(air?.5:0)+Math.sin(c.t*.9)*.06*k)-g.rotation.x)*Math.min(1,dt*6)});break}
    }
  }

  /* ---------- hats ---------- */
  switch(cos.hat){
    case"cap":add(dome(.5),std(0xe8453c),0,1.72,0);add(new THREE.BoxGeometry(.5,.05,.42),std(0xb72f28),0,1.74,.5);break;
    case"beanie":add(dome(.53),std(0x3ddc97,{roughness:.9}),0,1.68,0);add(new THREE.TorusGeometry(.52,.08,8,24),std(0x22a872,{roughness:.9}),0,1.72,0,Math.PI/2);add(new THREE.SphereGeometry(.13,12,8),std(0xf4f7ff,{roughness:1}),0,2.24,0);break;
    case"party":add(new THREE.ConeGeometry(.3,.75,20),std(0xff5fa2),0,2.08,0);add(new THREE.SphereGeometry(.08,10,8),std(0xffd84a),0,2.48,0);break;
    case"cowboy":add(new THREE.CylinderGeometry(.32,.38,.45,20),std(0x8a5a2b),0,2.0,0);add(new THREE.CylinderGeometry(.82,.82,.05,28),std(0x6e4520),0,1.8,0);add(new THREE.CylinderGeometry(.385,.385,.08,20),std(0x4a2d12),0,1.85,0);break;
    case"tophat":add(new THREE.CylinderGeometry(.34,.34,.62,24),std(0x1c1c26,{roughness:.35}),0,2.12,0);add(new THREE.CylinderGeometry(.56,.56,.05,28),std(0x1c1c26,{roughness:.35}),0,1.82,0);add(new THREE.CylinderGeometry(.35,.35,.1,24),std(0xd8312b),0,1.9,0);break;
    case"propeller":{add(dome(.5),std(0x3b6fd8),0,1.72,0);add(new THREE.CylinderGeometry(.03,.03,.22,8),std(0x555555),0,2.3,0);const p=grp(0,2.42,0);const b=new THREE.Mesh(new THREE.BoxGeometry(1.0,.03,.14),std(0xe8453c));const b2=b.clone();b2.material=std(0xffc857);b2.rotation.y=Math.PI/2;p.add(b,b2);out.anim.push((dt,c,spd)=>p.rotation.y+=dt*(8+spd*3));break}
    case"horns":[-1,1].forEach(s=>add(new THREE.ConeGeometry(.11,.42,12),std(0xd9312b),s*.3,1.98,.05,0,0,-s*.45));break;
    case"halo":{const h=add(new THREE.TorusGeometry(.38,.05,10,32),std(0xffd54a,{emissive:0xffb800,emissiveIntensity:1.6,metalness:.6}),0,2.48,0,Math.PI/2);out.anim.push((dt,c)=>h.position.y=2.48+Math.sin(c.t*.3)*.05);break}
    case"p_snowbeanie":{add(dome(.53),std(0xeef6ff,{roughness:.95}),0,1.68,0);add(new THREE.TorusGeometry(.52,.085,8,24),std(0x4f9ae8,{roughness:.9}),0,1.72,0,Math.PI/2);add(new THREE.SphereGeometry(.14,12,8),std(0x4f9ae8,{roughness:1}),0,2.24,0);const fl=std(0xffffff,{emissive:0x9fd8ff,emissiveIntensity:.8});[0,1,2].forEach(k=>add(new THREE.BoxGeometry(.03,.26,.02),fl,0,1.95,.47,-.35,0,k*Math.PI/3));break}
    case"p_frostcrown":{const ice=std(0xbfeaff,{roughness:.08,metalness:.3,transparent:true,opacity:.9,emissive:0x3aa8f0,emissiveIntensity:.6,flatShading:true});add(new THREE.CylinderGeometry(.42,.42,.28,6,1,true),ice,0,1.93,0);for(let k=0;k<6;k++){const a=k/6*Math.PI*2;add(new THREE.ConeGeometry(.09,k%2?.3:.45,6),ice,Math.sin(a)*.4,k%2?2.2:2.28,Math.cos(a)*.4)}add(new THREE.OctahedronGeometry(.09),std(0x6fe8ff,{emissive:0x3ad8ff,emissiveIntensity:2.2}),0,1.95,.42);break}
    case"crown":{const gold=metal(0xffc23d);add(new THREE.CylinderGeometry(.4,.4,.26,6,1,true),gold,0,1.93,0);for(let k=0;k<6;k++){const a=k/6*Math.PI*2;add(new THREE.ConeGeometry(.08,.22,8),gold,Math.sin(a)*.38,2.17,Math.cos(a)*.38)}add(new THREE.SphereGeometry(.07,10,8),std(0xe8453c,{metalness:.3,roughness:.2}),0,1.94,.4);break}
    case"h_santa":{const red=std(0xd42a2a,{roughness:.85}),wh=std(0xffffff,{roughness:1});const g=grp(0,1.78,0);const cone=add(new THREE.ConeGeometry(.46,.85,24),red,.1,.38,-.05,0,0,-.42,g);add(new THREE.TorusGeometry(.5,.11,10,32),wh,0,1.8,0,Math.PI/2);add(new THREE.SphereGeometry(.13,12,10),wh,.27,.77,-.05,0,0,0,g);out.anim.push((dt,c,spd)=>g.rotation.z=Math.sin(c.t*.5)*.04*Math.min(1,spd/4));break}
    case"h_chef":{const wh=std(0xfafafa,{roughness:.95});add(new THREE.CylinderGeometry(.38,.4,.42,24),wh,0,1.95,0);[[0,0],[.2,.1],[-.2,.08],[.05,-.2],[-.08,.2]].forEach(([x,z])=>add(new THREE.SphereGeometry(.24,14,10),wh,x,2.28,z));add(new THREE.TorusGeometry(.4,.03,6,32),std(0xe0e0e0),0,1.78,0,Math.PI/2);break}
    case"h_bunny":{const wh=std(0xf6f2f2,{roughness:.9}),pk=std(0xffa3c4,{roughness:.9});[-1,1].forEach(s=>{const e=grp(s*.18,1.95,-.05);e.rotation.z=-s*.18;add(new THREE.CapsuleGeometry(.1,.42,6,12),wh,0,.3,0,0,0,0,e).scale.z=.6;add(new THREE.CapsuleGeometry(.055,.32,6,10),pk,0,.3,.04,0,0,0,e).scale.z=.4;out.anim.push((dt,c,spd)=>e.rotation.x=-.1-Math.sin(c.t)*.12*Math.min(1,spd/3))});break}
    case"h_cat":{const o=std(0xf08a2c,{roughness:.85}),pk=std(0xffa3c4,{roughness:.9});[-1,1].forEach(s=>{add(new THREE.ConeGeometry(.18,.34,4),o,s*.3,1.98,0,0,Math.PI/4,-s*.32);add(new THREE.ConeGeometry(.1,.22,4),pk,s*.3,1.96,.06,0,Math.PI/4,-s*.32)});break}
    case"h_headphones":{const d=std(0x22252e,{roughness:.4}),a=std(0xe9a23b,{roughness:.35,metalness:.3});add(new THREE.TorusGeometry(.66,.05,8,32,Math.PI),d,0,1.42,0);[-1,1].forEach(s=>{add(new THREE.CylinderGeometry(.21,.21,.16,24),d,s*.66,1.42,0,0,0,Math.PI/2);add(new THREE.CylinderGeometry(.13,.13,.17,20),a,s*.67,1.42,0,0,0,Math.PI/2)});break}
    case"h_hard":{const y=std(0xffc81e,{roughness:.3});add(dome(.54),y,0,1.69,0);add(new THREE.CylinderGeometry(.66,.66,.04,32),y,0,1.72,0);add(new THREE.BoxGeometry(.1,.08,.9),y,0,2.21,0);break}
    case"h_pirate":{const b=std(0x1b1b22,{roughness:.7,side:THREE.DoubleSide});add(dome(.52),b,0,1.7,0);add(new THREE.CylinderGeometry(.74,.66,.5,32,1,true,-1.15,2.3),b,0,1.98,0);add(new THREE.CylinderGeometry(.7,.62,.36,32,1,true,Math.PI-1.1,2.2),b,0,1.92,0);
      const w=std(0xf2f2f2);add(new THREE.SphereGeometry(.09,12,10),w,0,2.0,.74);[-1,1].forEach(s=>add(new THREE.BoxGeometry(.24,.035,.03),w,0,1.9,.73,0,0,s*.6));break}
    case"h_grad":{const b=std(0x16171d,{roughness:.6});add(dome(.5),b,0,1.72,0);add(new THREE.BoxGeometry(1.0,.05,1.0),b,0,2.12,0,0,Math.PI/4,0);add(new THREE.SphereGeometry(.05,8,6),std(0xe9c46a),0,2.16,0);const t=grp(0,2.16,0);add(new THREE.CylinderGeometry(.012,.012,.5,6),std(0xe9c46a),.35,-.0,0,0,0,Math.PI/2.3,t);add(new THREE.CylinderGeometry(.04,.05,.18,8),std(0xe9c46a,{roughness:.9}),.58,-.15,0,0,0,0,t);out.anim.push((dt,c,spd)=>t.rotation.y=Math.sin(c.t*.4)*.3);break}
    case"h_flower":{add(new THREE.TorusGeometry(.5,.045,8,40),std(0x3f9a4a),0,1.86,0,Math.PI/2);const cols=[0xff7eb6,0xffd84a,0xffffff,0xb48cff,0xff9a5a,0x7fd0ff,0xff5f7a];for(let k=0;k<7;k++){const a=k/7*Math.PI*2,x=Math.sin(a)*.5,z=Math.cos(a)*.5;add(new THREE.SphereGeometry(.1,10,8),std(cols[k],{roughness:.8}),x,1.9,z).scale.y=.6;add(new THREE.SphereGeometry(.04,8,6),std(0xffe14a),x,1.95,z)}break}
    case"h_viking":{const m=metal(0x9aa2ae,.35);add(dome(.55),m,0,1.68,0);add(new THREE.TorusGeometry(.55,.06,8,40),metal(0xb8862e,.3),0,1.7,0,Math.PI/2);add(new THREE.BoxGeometry(.08,.1,1.1),metal(0xb8862e,.3),0,2.2,0);const iv=std(0xf1e6cc,{roughness:.6});[-1,1].forEach(s=>{add(new THREE.ConeGeometry(.12,.55,14),iv,s*.68,2.08,0,0,0,-s*.95)});break}
    case"h_wizard":{const p=std(0x4a2a9a,{roughness:.8}),y=std(0xffd84a,{emissive:0xffb800,emissiveIntensity:.6});add(new THREE.CylinderGeometry(.84,.84,.04,32),p,0,1.78,0);const g=grp(0,1.8,0);add(new THREE.ConeGeometry(.48,.8,24),p,0,.4,0,0,0,0,g);const tip=grp(0,.78,0,g);tip.rotation.z=-.5;add(new THREE.ConeGeometry(.27,.6,20),p,0,.26,0,0,0,0,tip);add(new THREE.TorusGeometry(.46,.05,6,32),y,0,.08,0,Math.PI/2,0,0,g);[[.25,.35,.3],[-.28,.5,.2],[.05,.6,-.38]].forEach(([x,yy,z])=>add(new THREE.OctahedronGeometry(.07),y,x,yy,z,0,0,0,g));out.anim.push((dt,c)=>tip.rotation.z=-.5+Math.sin(c.t*.35)*.1);break}
    case"h_astro":{add(new THREE.SphereGeometry(.78,32,20),glass(0xd8eeff,.22),0,1.55,0);add(new THREE.TorusGeometry(.64,.09,10,40),std(0xf2f4f8,{roughness:.4}),0,1.1,0,Math.PI/2);add(new THREE.CylinderGeometry(.02,.02,.3,6),std(0xcfd6e0),.3,2.38,0,0,0,-.4);add(new THREE.SphereGeometry(.05,8,6),std(0xff5a3a,{emissive:0xff3a1a,emissiveIntensity:2}),.36,2.52,0);break}
  }

  /* ---------- faces ---------- */
  switch(cos.face){
    case"shades":add(new THREE.BoxGeometry(.66,.17,.08),std(0x11131f,{roughness:.15,metalness:.4}),0,1.43,.63);break;
    case"retro":[-.16,.16].forEach(x=>add(new THREE.TorusGeometry(.11,.025,8,20),std(0x3a2414),x,1.42,.64));break;
    case"stache":[-1,1].forEach(s=>add(new THREE.CapsuleGeometry(.05,.16,4,8),std(0x5a3418,{roughness:.9}),s*.11,1.2,.6,0,0,s*1.25));break;
    case"ninja":add(new THREE.TorusGeometry(.6,.07,8,32),std(0xd8312b,{roughness:.8}),0,1.62,0,Math.PI/2);[-1,1].forEach(s=>add(new THREE.BoxGeometry(.06,.36,.04),std(0xd8312b),s*.12,1.45,-.62,0,0,s*.4));break;
    case"p_frostvisor":add(new THREE.BoxGeometry(.74,.21,.12),std(0x9fe6ff,{emissive:0x4fc8ff,emissiveIntensity:1.7,roughness:.1}),0,1.43,.6);add(new THREE.BoxGeometry(.78,.04,.13),std(0xffffff,{roughness:.6}),0,1.55,.6);break;
    case"cyber":add(new THREE.BoxGeometry(.72,.2,.12),std(0x2fd9f0,{emissive:0x18b8d0,emissiveIntensity:1.4,roughness:.2}),0,1.43,.6);break;
    case"f_blush":[-1,1].forEach(s=>add(new THREE.CircleGeometry(.08,16),new THREE.MeshBasicMaterial({color:0xff6f9a,transparent:true,opacity:.65,depthWrite:false}),s*.27,1.3,.585,0,s*.42,0));break;
    case"f_clown":add(new THREE.SphereGeometry(.1,16,12),std(0xf0201a,{roughness:.15}),0,1.33,.68);break;
    case"f_mask":{add(new THREE.BoxGeometry(.72,.16,.06),std(0x1b2a6a,{roughness:.5}),0,1.42,.62);add(new THREE.TorusGeometry(.6,.03,6,40),std(0x1b2a6a),0,1.44,0,Math.PI/2);[-1,1].forEach(s=>add(new THREE.SphereGeometry(.06,10,8),std(0xffffff,{roughness:.2}),s*.15,1.42,.65).scale.set(1.2,.8,.4));break}
    case"f_heart":{const g=new THREE.ExtrudeGeometry(heartShape(.12),{depth:.03,bevelEnabled:false});const m=std(0xff3a6e,{roughness:.2,emissive:0xff1a4e,emissiveIntensity:.3});[-1,1].forEach(s=>add(g,m,s*.16,1.43,.64));add(new THREE.BoxGeometry(.1,.02,.02),std(0x222222),0,1.47,.66);break}
    case"f_star":{const g=new THREE.ExtrudeGeometry(starShape(.14),{depth:.03,bevelEnabled:false});const m=std(0xffd23a,{roughness:.2,emissive:0xffb000,emissiveIntensity:.35});[-1,1].forEach(s=>add(g,m,s*.17,1.43,.64));add(new THREE.BoxGeometry(.1,.02,.02),std(0x222222),0,1.46,.66);break}
    case"f_eyepatch":{const b=std(0x14151a,{roughness:.6});add(new THREE.CylinderGeometry(.11,.11,.03,20),b,-.14,1.42,.645,Math.PI/2);add(new THREE.TorusGeometry(.62,.018,6,48),b,0,1.5,0,Math.PI/2+.25,0,0);break}
    case"f_monocle":{const gd=metal(0xe9c46a,.2);add(new THREE.TorusGeometry(.1,.016,8,24),gd,.14,1.41,.665);add(new THREE.CircleGeometry(.1,20),glass(0xffffff,.25),.14,1.41,.66);add(new THREE.CylinderGeometry(.006,.006,.32,4),gd,.2,1.24,.64,0,0,.25);break}
    case"f_beard":{const br=std(0x6a4020,{roughness:1});add(new THREE.SphereGeometry(.36,20,14),br,0,.98,.4).scale.set(1.15,.85,.75);[-1,1].forEach(s=>add(new THREE.CapsuleGeometry(.05,.16,4,8),br,s*.11,1.22,.62,0,0,s*1.25));break}
    case"f_bandana":{decal(1.0,1.25,1.5,.045,256,64,(g,w,h)=>{g.fillStyle="#c8262b";g.fillRect(0,0,w,h);g.fillStyle="rgba(255,255,255,.85)";for(let k=0;k<40;k++){g.beginPath();g.arc(Math.random()*w,Math.random()*h,2+Math.random()*3,0,7);g.fill()}},{m:{depthWrite:true,transparent:false,side:THREE.DoubleSide}});add(new THREE.ConeGeometry(.16,.22,3),std(0xc8262b,{roughness:.8}),0,.95,.6,Math.PI,0,0).scale.z=.3;break}
    case"f_goggles":{add(new THREE.TorusGeometry(.62,.045,6,48),std(0x1b1c22),0,1.45,0,Math.PI/2);add(new THREE.SphereGeometry(.4,24,14),std(0xff9a2a,{metalness:.9,roughness:.12,emissive:0x5a2a00,emissiveIntensity:.3}),0,1.44,.5).scale.set(1.05,.48,.45);add(new THREE.SphereGeometry(.41,24,14),std(0xf2f2f2,{roughness:.5}),0,1.44,.47).scale.set(1.1,.56,.44);break}
    case"f_scuba":{const y=std(0xffc81e,{roughness:.35});add(new THREE.SphereGeometry(.4,24,14),std(0x16181f),0,1.43,.5).scale.set(1.1,.62,.42);add(new THREE.SphereGeometry(.38,24,14),glass(0x7fe0ff,.35),0,1.43,.53).scale.set(.98,.52,.42);add(new THREE.TorusGeometry(.62,.035,6,48),std(0x16181f),0,1.45,0,Math.PI/2);add(new THREE.CylinderGeometry(.04,.04,.6,10),y,.5,1.72,.28);add(new THREE.TorusGeometry(.1,.04,8,16,Math.PI),y,.5,2.02,.38,0,Math.PI/2,0);break}
    case"f_vr":{add(new THREE.BoxGeometry(.76,.32,.28),std(0xf2f4f8,{roughness:.35}),0,1.43,.56);add(new THREE.BoxGeometry(.68,.25,.02),std(0x15161c,{roughness:.05,metalness:.6}),0,1.43,.705);add(new THREE.BoxGeometry(.2,.02,.01),std(0x4ff3ff,{emissive:0x4ff3ff,emissiveIntensity:2}),0,1.36,.716);add(new THREE.TorusGeometry(.62,.05,6,48),std(0x22252e),0,1.45,0,Math.PI/2);break}
  }

  /* ---------- clothes ---------- */
  switch(cos.outfit){
    case"o_tee":{layer(.5,1.12,.03,std(0x3b8fe8,{roughness:.9}));ringAt(1.12,.03,.03,std(0x2a6fc0,{roughness:.9}));decal(.62,1.02,.55,.034,128,128,(g,w,h)=>{g.fillStyle="#ffffff";star(g,w/2,h/2,w*.36);g.fill()});break}
    case"o_scarf":{const r=std(0xd8312b,{roughness:1}),wh=std(0xf4f0e8,{roughness:1});add(new THREE.TorusGeometry(.63,.12,10,40),r,0,1.1,0,Math.PI/2);add(new THREE.TorusGeometry(.63,.125,10,40,.5),wh,0,1.1,0,Math.PI/2,0,1);const t=grp(.24,1.06,.54);t.rotation.z=.15;add(new THREE.BoxGeometry(.18,.5,.07),r,0,-.25,0,0,0,0,t);add(new THREE.BoxGeometry(.185,.06,.075),wh,0,-.42,0,0,0,0,t);out.anim.push((dt,c,spd)=>t.rotation.x=-Math.min(.9,spd*.12)+Math.sin(c.t)*.08);break}
    case"o_hoodie":{const gm=std(0x7c8494,{roughness:1});layer(.32,1.14,.04,gm);add(new THREE.TorusGeometry(.38,.14,10,24),gm,0,1.28,-.36,1.15,0,0);decal(.38,.78,.7,.045,128,96,(g,w,h)=>{g.fillStyle="rgba(0,0,0,.18)";g.beginPath();g.roundRect(w*.14,h*.18,w*.72,h*.6,14);g.fill();g.strokeStyle="rgba(0,0,0,.25)";g.lineWidth=3;g.stroke()});[-1,1].forEach(s=>add(new THREE.CylinderGeometry(.012,.012,.3,4),std(0xf2f2f2),s*.1,1.0,.62));break}
    case"o_overalls":{const d=std(0x3a63b8,{roughness:.9});layer(.18,.95,.04,d);decal(.7,1.15,.45,.05,96,96,(g,w,h)=>{g.fillStyle="#3a63b8";g.fillRect(w*.18,0,w*.64,h);g.fillStyle="#2c4c90";g.fillRect(w*.3,h*.45,w*.4,h*.25)},{m:{depthWrite:true}});const y=metal(0xffd23a,.3);[-1,1].forEach(s=>add(new THREE.SphereGeometry(.04,10,8),y,s*.2,1.08,.56));break}
    case"o_jersey":{const r=std(0xd8312b,{roughness:.8}),wh=std(0xffffff,{roughness:.8});layer(.42,1.12,.035,r);ringAt(1.12,.035,.035,wh);ringAt(.44,.035,.03,wh);decal(.55,1.05,.6,.04,128,128,(g,w,h)=>{g.fillStyle="#ffffff";g.font="900 80px Archivo,system-ui,sans-serif";g.textAlign="center";g.textBaseline="middle";g.fillText("23",w/2,h*.56)});decal(.55,1.05,.6,.04,128,128,(g,w,h)=>{g.fillStyle="#ffffff";g.font="900 80px Archivo,system-ui,sans-serif";g.textAlign="center";g.textBaseline="middle";g.fillText("23",w/2,h*.56)}).rotation.y=Math.PI;break}
    case"o_lab":{const wh=std(0xf6f7f9,{roughness:.8});layer(.1,1.14,.045,wh);decal(.15,1.1,.25,.05,64,256,(g,w,h)=>{g.fillStyle="#c9ced8";g.fillRect(w/2-1.5,0,3,h);g.fillStyle="#9aa3b5";[.3,.5,.7].forEach(y=>{g.beginPath();g.arc(w/2+8,h*y,4,0,7);g.fill()})});decal(.6,.85,.35,.05,96,64,(g,w,h)=>{g.strokeStyle="#c9ced8";g.lineWidth=3;g.strokeRect(w*.55,h*.2,w*.35,h*.6);g.fillStyle="#3b6fd8";g.fillRect(w*.62,h*.05,5,h*.4)}).rotation.y=-.5;break}
    case"o_suit":{const d=std(0x2a3048,{roughness:.6});layer(.28,1.13,.035,d);decal(.62,1.16,.38,.04,96,128,(g,w,h)=>{g.fillStyle="#f4f4f4";g.beginPath();g.moveTo(w*.05,0);g.lineTo(w*.95,0);g.lineTo(w*.5,h*.95);g.closePath();g.fill();g.fillStyle="#c8262b";g.beginPath();g.moveTo(w*.42,h*.05);g.lineTo(w*.58,h*.05);g.lineTo(w*.6,h*.7);g.lineTo(w*.5,h*.85);g.lineTo(w*.4,h*.7);g.closePath();g.fill()},{m:{depthWrite:true}});[.5,.38].forEach(y=>add(new THREE.SphereGeometry(.03,8,6),std(0x111111),0,y,.64));break}
    case"o_tux":{const b=std(0x14151b,{roughness:.45});layer(.28,1.13,.035,b);decal(.5,1.16,.32,.04,96,128,(g,w,h)=>{g.fillStyle="#fbfbfb";g.beginPath();g.moveTo(w*.08,0);g.lineTo(w*.92,0);g.lineTo(w*.62,h);g.lineTo(w*.38,h);g.closePath();g.fill();g.fillStyle="#222";[.45,.65,.85].forEach(y=>{g.beginPath();g.arc(w/2,h*y,3.5,0,7);g.fill()})},{m:{depthWrite:true}});[-1,1].forEach(s=>add(new THREE.ConeGeometry(.07,.13,4),std(0x111111,{roughness:.3}),s*.06,1.13,.64,0,0,-s*Math.PI/2));add(new THREE.SphereGeometry(.035,8,6),std(0x111111),0,1.13,.65);break}
    case"o_cape":{const cm=std(0xc8262b,{roughness:.7,side:THREE.DoubleSide}),g=grp(0,1.22,-.02);add(new THREE.CylinderGeometry(.64,.95,1.15,28,4,true,Math.PI-1.35,2.7),cm,0,-.58,0,0,0,0,g);[-1,1].forEach(k=>add(new THREE.SphereGeometry(.06,10,8),metal(0xe9c46a),k*.34,1.2,.5));out.anim.push((dt,c,spd,air)=>{const k=Math.min(1,spd/7);g.rotation.x+=((-.08-k*.75-(air?.5:0)+Math.sin(c.t*.9)*.06*k)-g.rotation.x)*Math.min(1,dt*6)});break}
    case"o_armor":{const s=metal(0xb9c2cf,.3),gd=metal(0xe9c46a,.25);layer(.3,1.16,.045,s);ringAt(.55,.05,.045,std(0x6a4020,{roughness:.8}));add(new THREE.BoxGeometry(.12,.1,.04),gd,0,.55,.66);[-1,1].forEach(k=>add(dome(.26),s,k*.52,1.2,0,0,0,-k*.6).scale.set(1,.7,1.15));decal(.72,1.08,.3,.05,96,96,(g,w,h)=>{g.fillStyle="#e9c46a";g.fillRect(w*.42,h*.1,w*.16,h*.8);g.fillRect(w*.2,h*.35,w*.6,h*.16)},{m:{metalness:.6}});break}
    case"o_wings":case"p_icewings":{const wm=cos.outfit==="p_icewings"?std(0xbfeaff,{roughness:.1,metalness:.3,transparent:true,opacity:.88,emissive:0x3aa8f0,emissiveIntensity:.9}):std(0xffffff,{roughness:.55,emissive:0xfff4d0,emissiveIntensity:.3});
      const sh=new THREE.Shape();sh.moveTo(0,.05);sh.bezierCurveTo(.25,.45,.7,.85,1.15,.95);sh.quadraticCurveTo(1.05,.6,.95,.45);sh.quadraticCurveTo(.95,.25,.78,.2);sh.quadraticCurveTo(.75,0,.55,-.02);sh.quadraticCurveTo(.45,-.22,.25,-.2);sh.quadraticCurveTo(.1,-.25,0,-.15);sh.closePath();
      const wg=new THREE.ExtrudeGeometry(sh,{depth:.04,bevelEnabled:true,bevelThickness:.02,bevelSize:.02,bevelSegments:2,curveSegments:16});
      const wings=[-1,1].map(s2=>{const w=grp(s2*.12,1.18,-.55);const m=add(wg,wm,0,0,0,0,0,0,w);m.scale.x=s2;return w});
      out.anim.push((dt,c,spd,air)=>{const f=Math.sin(c.t*(air?2.4:.7))*(air?.5:.12);wings.forEach((w,i)=>{w.rotation.y=(i?1:-1)*(.45+f);w.rotation.z=(i?1:-1)*.08})});break}
    case"o_jetpack":{const m=metal(0x9aa3b5,.35),r=std(0xe8453c,{roughness:.4});const fl=[];[-1,1].forEach(s=>{add(new THREE.CylinderGeometry(.16,.16,.62,16),m,s*.19,1.08,-.7);add(new THREE.ConeGeometry(.16,.2,16),r,s*.19,1.49,-.7);add(new THREE.CylinderGeometry(.1,.13,.1,12),std(0x30333c),s*.19,.73,-.7);const f=add(new THREE.ConeGeometry(.1,.45,12),glowM(0xffa23a),s*.19,.45,-.7,Math.PI);f.castShadow=false;fl.push(f)});add(new THREE.BoxGeometry(.5,.45,.1),m,0,1.08,-.58);out.anim.push((dt,c,spd,air)=>fl.forEach((f,i)=>{const k=(air?1.6:.7)+Math.random()*.35;f.scale.set(1,k,1);f.position.y=.73-.225*k}));break}
  }

  /* ---------- hands ---------- */
  const H=cos.hands,arms=parts.arms;
  if(H){
    const setArm=(mat,sc=1,geo)=>arms.forEach(a=>{a.material=mat;a.scale.setScalar(sc);if(geo)a.geometry=geo});
    const each=fn=>arms.forEach((a,i)=>fn(a,i?1:-1));
    const cuff=(a,s,mat,r=.15,t=.05)=>add(new THREE.TorusGeometry(r,t,8,20),mat,-s*.11,0,0,0,Math.PI/2,0,a);
    switch(H){
      case"g_mitts":{const w=std(0xf7f7f7,{roughness:.6});setArm(w,1.18);each((a,s)=>cuff(a,s,w,.13,.05));break}
      case"g_mittens":{const m=std(0x2fa36b,{roughness:1});setArm(m,1.2);each((a,s)=>{add(new THREE.SphereGeometry(.07,10,8),m,s*-.02,.08,.13,0,0,0,a);cuff(a,s,std(0xf4f0e8,{roughness:1}),.13,.055)});break}
      case"g_wraps":{const w=std(0xf1ece0,{roughness:1});each((a,s)=>[[-.05,.3],[.04,-.25],[.12,.1]].forEach(([x,r])=>add(new THREE.TorusGeometry(.155,.03,6,20),w,x*-s,0,0,r,Math.PI/2,0,a)));break}
      case"g_boxing":{const r=std(0xd8262b,{roughness:.3});setArm(r,1.55);each((a,s)=>{add(new THREE.CylinderGeometry(.1,.11,.12,16),std(0xffffff,{roughness:.6}),-s*.14,0,0,0,0,Math.PI/2,a)});break}
      case"g_foam":{const y=std(0xffc23d,{roughness:.9});arms[1].material=y;add(new THREE.BoxGeometry(.3,.28,.24),y,0,.05,.05,0,0,0,arms[1]);add(new THREE.CapsuleGeometry(.07,.36,4,10),y,0,.4,.08,0,0,0,arms[1]);add(new THREE.CylinderGeometry(.1,.1,.08,12),std(0x3b6fd8),.12,0,0,0,0,Math.PI/2,arms[1]);arms[0].material=std(0xf7f7f7,{roughness:.6});arms[0].scale.setScalar(1.15);break}
      case"g_claws":{const d=std(0x2a2a35,{roughness:.5}),iv=std(0xf1ead8,{roughness:.3});setArm(d,1.1);each(a=>[-.07,0,.07].forEach(x=>add(new THREE.ConeGeometry(.025,.2,8),iv,x,.02,.2,Math.PI/2,0,0,a)));break}
      case"g_slime":{const g=std(0x6fe36a,{roughness:.08,transparent:true,opacity:.85,emissive:0x2a9a2a,emissiveIntensity:.25});setArm(g,1.25);each(a=>add(new THREE.SphereGeometry(.06,8,6),g,0,-.16,.05,0,0,0,a));out.anim.push((dt,c)=>arms.forEach((a,i)=>{const w=Math.sin(c.t*1.3+i)*.08;a.scale.set(1.25+w,1.25-w,1.25+w)}));break}
      case"g_robot":{const m=metal(0x9aa3b5,.3);setArm(m,1,new THREE.BoxGeometry(.3,.3,.3));each((a,s)=>{[-.07,.07].forEach(x=>add(new THREE.BoxGeometry(.06,.06,.14),metal(0x6a7385,.3),x,-.06,.18,0,0,0,a));add(new THREE.CylinderGeometry(.05,.05,.02,10),std(0x4ff3ff,{emissive:0x4ff3ff,emissiveIntensity:2}),s*.155,.05,0,0,0,Math.PI/2,a)});break}
      case"g_ice":{const i=std(0xbfefff,{roughness:.05,metalness:.2,transparent:true,opacity:.85,emissive:0x5ac8ff,emissiveIntensity:.5,flatShading:true});setArm(i,1,new THREE.IcosahedronGeometry(.24,0));out.anim.push((dt)=>arms.forEach(a=>a.rotation.y+=dt*.8));break}
      case"g_flame":{const f=std(0xff6a1a,{emissive:0xff5a10,emissiveIntensity:2.2,roughness:.4});setArm(f,1.1);const fl=arms.map(a=>{const m=add(new THREE.ConeGeometry(.14,.4,12),glowM(0xffc040),0,.2,0,0,0,0,a);m.castShadow=false;return m});out.anim.push((dt,c)=>fl.forEach((m,i)=>{const k=.8+Math.random()*.5;m.scale.set(1,k,1);m.position.y=.12+.1*k}));break}
      case"g_magic":{const p=std(0xb06aff,{emissive:0x9a4aff,emissiveIntensity:2,roughness:.2});setArm(p,1.1);const rings=arms.map(a=>add(new THREE.TorusGeometry(.26,.018,6,30),glowM(0xe0b8ff),0,0,0,Math.PI/2,0,0,a));out.anim.push((dt,c)=>rings.forEach((r,i)=>{r.rotation.x+=dt*3;r.rotation.y+=dt*(i?2:-2)}));break}
      case"g_trophy":{const gd=metal(0xffc23d,.18),t=new THREE.Group();t.position.set(0,.2,.08);arms[1].add(t);
        add(new THREE.BoxGeometry(.26,.08,.2),std(0x2a1d12,{roughness:.6}),0,0,0,0,0,0,t);add(new THREE.CylinderGeometry(.04,.06,.2,10),gd,0,.14,0,0,0,0,t);
        add(new THREE.CylinderGeometry(.2,.07,.28,20,1,true),new THREE.MeshStandardMaterial({color:0xffc23d,metalness:.9,roughness:.18,side:THREE.DoubleSide}),0,.38,0,0,0,0,t);
        [-1,1].forEach(k=>add(new THREE.TorusGeometry(.08,.018,6,16,Math.PI),gd,k*.2,.4,0,0,0,k*-Math.PI/2,t));add(new THREE.SphereGeometry(.05,8,6),std(0xffffff,{emissive:0xffe8a0,emissiveIntensity:1}),0,.56,0,0,0,0,t);
        out.anim.push((dt,c)=>{t.rotation.y=Math.sin(c.t*.4)*.3});break}
      case"g_gold":{const g=metal(0xffc23d,.2);setArm(g,1.25);each((a,s)=>{cuff(a,s,metal(0xc8901a,.25),.13,.06);add(new THREE.SphereGeometry(.04,8,6),std(0xe8263a,{roughness:.1,metalness:.4}),s*.06,.08,.14,0,0,0,a)});break}
    }
  }

  /* ---------- shoes ---------- */
  const S=cos.shoes,feet=parts.feet;
  if(S){
    // a world-aligned group on each foot: y up, z forward, origin at the foot centre (y .15 above ground)
    const pairs=feet.map((f,i)=>{const g=new THREE.Group();g.rotation.x=-Math.PI/2;f.add(g);return{f,g,s:i?1:-1}});
    const body=(mat,sc)=>feet.forEach(f=>{f.material=mat;if(sc)f.scale.set(...sc)});
    const both=fn=>pairs.forEach(p=>fn(p.g,p.s,p.f));
    const sole=(mat,h=.06,len=.52,w=.3,z=0)=>both(g=>add(new THREE.BoxGeometry(w,h,len),mat,0,-.13+h/2-.03,z,0,0,0,g));
    const shaft=(mat,h=.24,r=.15)=>both(g=>add(new THREE.CylinderGeometry(r,r,h,16),mat,0,h/2-.02,-.06,0,0,0,g));
    switch(S){
      case"s_sneakers":{body(std(0xf6f6f6,{roughness:.6}));sole(std(0xe8453c,{roughness:.6}));both((g,s)=>add(new THREE.BoxGeometry(.01,.06,.22),std(0x3b6fd8),s*.142,.0,-.02,0,0,.3,g));break}
      case"s_slippers":{const p=std(0xffb3d1,{roughness:1});body(p,[1.25,1.25,1.15]);both(g=>{[-1,1].forEach(k=>{add(new THREE.CapsuleGeometry(.04,.14,4,8),p,k*.06,.16,.12,0,0,k*-.25,g);add(new THREE.SphereGeometry(.018,6,6),std(0x111111),k*.05,.06,.22,0,0,0,g)})});break}
      case"p_frostboots":{const b=std(0xbfeaff,{roughness:.1,metalness:.3,emissive:0x2a88d0,emissiveIntensity:.45});body(b);shaft(b,.3,.15);both(g=>add(new THREE.TorusGeometry(.16,.05,8,20),std(0xffffff,{roughness:1}),0,.28,-.06,Math.PI/2,0,0,g));sole(std(0x9fe6ff,{emissive:0x4fc8ff,emissiveIntensity:1}),.04);break}
      case"s_rain":{const y=std(0xffd23a,{roughness:.25});body(y);shaft(y,.34,.15);sole(std(0x30333c),.05);break}
      case"s_hightops":{const r=std(0xd8262b,{roughness:.55});body(r);shaft(r,.24,.145);sole(std(0xf6f6f6),.07);both(g=>add(new THREE.SphereGeometry(.12,12,8,0,Math.PI*2,0,Math.PI/2),std(0xf6f6f6),0,-.04,.15,Math.PI/2,0,0,g).scale.set(1,1,.6));break}
      case"s_boots":{const b=std(0x7a4f28,{roughness:.9});body(b);shaft(b,.22,.15);sole(std(0x2a1d12,{roughness:1}),.08);both(g=>[0,.06,.12].forEach(y=>add(new THREE.BoxGeometry(.12,.015,.015),std(0xe9c46a),0,y,.12-y*.3,0,0,0,g)));break}
      case"s_flippers":{const gm=std(0x1fae8f,{roughness:.4});body(gm);both(g=>add(new THREE.CylinderGeometry(.24,.17,.03,20),gm,0,-.12,.3,0,0,0,g).scale.set(1,1,1.6));break}
      case"s_clown":{body(std(0xe8263a,{roughness:.25}),[1.35,1.9,1.15]);sole(std(0xffd23a),.05,.5,.28);break}
      case"s_cowboy":{const b=std(0x8a5a2b,{roughness:.7});body(b);shaft(b,.34,.15);both(g=>{add(new THREE.ConeGeometry(.12,.18,12),b,0,-.02,.3,Math.PI/2,0,0,g);add(new THREE.BoxGeometry(.18,.08,.12),std(0x3a2414),0,-.12,-.16,0,0,0,g);add(new THREE.TorusGeometry(.15,.012,4,20),std(0xe9c46a),0,.22,-.06,Math.PI/2,0,0,g)});break}
      case"s_skates":{const w=std(0xf6f6f6,{roughness:.5});body(w);shaft(w,.22,.145);both(g=>{add(new THREE.BoxGeometry(.2,.04,.46),metal(0x9aa3b5),0,-.15,0,0,0,0,g);[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([x,z])=>add(new THREE.CylinderGeometry(.055,.055,.05,14),std(0xff5fa2,{roughness:.3}),x*.08,-.2,z*.15,0,0,Math.PI/2,g))});break}
      case"s_iceskates":{const w=std(0xf6f6f6,{roughness:.5});body(w);shaft(w,.24,.145);both(g=>{add(new THREE.BoxGeometry(.02,.1,.54),metal(0xdfe6f0,.15),0,-.2,.02,0,0,0,g);add(new THREE.BoxGeometry(.12,.03,.4),metal(0x9aa3b5),0,-.14,0,0,0,0,g)});break}
      case"s_rocket":{const m=metal(0x8a93a6,.3);body(m);const fl=[];both(g=>{add(new THREE.CylinderGeometry(.08,.1,.1,12),std(0x30333c),0,-.16,-.05,0,0,0,g);add(new THREE.BoxGeometry(.3,.02,.06),std(0xe8453c),0,.07,.05,0,0,0,g);const f=add(new THREE.ConeGeometry(.08,.35,12),glowM(0xffa23a),0,-.38,-.05,Math.PI,0,0,g);f.castShadow=false;fl.push(f)});out.anim.push((dt,c,spd,air)=>fl.forEach(f=>{const k=(air?1.4:.45)+Math.random()*.3;f.scale.set(1,k,1);f.position.y=-.2-.175*k}));break}
      case"s_gold":{body(metal(0xffc23d,.2));sole(std(0xf6f6f6),.06);break}
      default:{const it=gi(S);if(!it||!it.gen)break;const G=it.gen;if(G.shape==="kicks"){body(std(G.c1,{roughness:.4,emissive:G.glow,emissiveIntensity:.15}));sole(std(G.c2,{emissive:G.glow,emissiveIntensity:1.4}),.08);both((g,k)=>add(new THREE.BoxGeometry(.01,.07,.26),std(G.c2,{emissive:G.glow,emissiveIntensity:1.2}),k*.142,0,-.02,0,0,.3,g));break}const b=std(G.c1,{roughness:.2,metalness:.3,emissive:G.glow,emissiveIntensity:.3});body(b);shaft(b,.3,.15);both(g=>add(new THREE.TorusGeometry(.16,.05,8,20),std(G.c2,{roughness:.6}),0,.28,-.06,Math.PI/2,0,0,g));sole(std(G.c2,{emissive:G.glow,emissiveIntensity:1.2}),.05);break}
    }
  }
  return out;
}
export function animateCosmetics(c,dt,speed,air){if(c.extra&&c.extra.anim)for(const f of c.extra.anim)f(dt,c,speed,air)}
