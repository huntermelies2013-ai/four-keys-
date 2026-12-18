// Suggestion box. Players use the site's own sign-in (their player name). Only the admin uses Google.
import {firebaseConfig} from "./firebase-config.js?v=2612172041";
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth,GoogleAuthProvider,signInWithPopup,signInAnonymously,signOut,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore,collection,addDoc,doc,getDoc,getDocs,updateDoc,deleteDoc,onSnapshot,query,where,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const root=document.getElementById("sugg");
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
const siteName=()=>{try{return localStorage.getItem("player-name")}catch(e){return null}};
const ready=!String(firebaseConfig.apiKey).startsWith("PASTE");

let app,auth,db,user=null,isAdmin=false,items=[];
const top=el("div"), notes=el("div"), formWrap=el("div"), list=el("div");
root.replaceChildren(top,notes,formWrap,list);
if(ready){app=initializeApp(firebaseConfig);auth=getAuth(app);db=getFirestore(app)}

function drawTop(){
  if(!ready){top.replaceChildren();return}
  if(isAdmin){
    top.replaceChildren(el("span",{className:"note",textContent:"Admin mode. "}),el("button",{textContent:"Sign out of admin",onclick:()=>signOut(auth)}));
  }else{
    top.replaceChildren(el("button",{className:"adminbtn",textContent:"Admin",onclick:()=>signInWithPopup(auth,new GoogleAuthProvider()).catch(()=>{})}));
  }
}

function drawForm(){
  const me=siteName();
  if(!me){formWrap.replaceChildren(el("p",{className:"note",textContent:"Sign in at the top of the page to send a suggestion or vote."}));return}
  const text=el("textarea",{maxLength:500,rows:4,required:true,ariaLabel:"Your suggestion"});
  const anon=el("input",{type:"radio",name:"who",value:"anon",checked:true});
  const named=el("input",{type:"radio",name:"who",value:"named"});
  const msg=el("p",{className:"note",role:"status"});
  const send=el("button",{className:"solid",type:"submit",textContent:"Send suggestion"});
  const f=el("form",{},
    el("label",{},"Your suggestion",text),
    el("p",{},el("label",{},anon," Anonymous  "),el("label",{},named," As "+me)),
    send,msg);
  f.onsubmit=async e=>{
    e.preventDefault();
    const t=text.value.trim();
    if(!t)return;
    if(!ready||!user){msg.textContent="Suggestions aren’t connected yet. Please try again later.";return}
    send.disabled=true;msg.textContent="Sending...";
    try{
      await addDoc(collection(db,"suggestions"),{text:t,authorName:named.checked?me:"Anonymous",uid:user.uid,status:"pending",votes:{},createdAt:serverTimestamp()});
      text.value="";msg.textContent="Thanks! Your suggestion is now on the list.";
    }catch(err){msg.textContent="Couldn’t send. Please try again."}
    send.disabled=false;
  };
  formWrap.replaceChildren(f);
}

async function vote(s,v){
  try{await updateDoc(doc(db,"suggestions",s.id),{["votes."+user.uid]:v})}catch(e){}
}
async function decide(s,result){
  try{
    await addDoc(collection(db,"notifications"),{toUid:s.uid,result,text:s.text.slice(0,80),createdAt:serverTimestamp()});
    await updateDoc(doc(db,"suggestions",s.id),{status:result});
  }catch(e){}
}

function drawList(){
  if(!ready){list.replaceChildren(el("p",{className:"note",textContent:"Suggestions aren’t connected yet."}));return}
  if(!items.length){list.replaceChildren(el("p",{className:"note",textContent:"No suggestions yet. Be the first."}));return}
  const score=s=>Object.values(s.votes||{}).reduce((a,b)=>a+b,0);
  items.sort((a,b)=>score(b)-score(a));
  const canVote=!!(user&&siteName());
  list.replaceChildren(...items.map(s=>{
    const v=s.votes||{}, mine=user?v[user.uid]:0;
    const ups=Object.values(v).filter(x=>x===1).length, downs=Object.values(v).filter(x=>x===-1).length;
    const up=el("button",{textContent:"👍 "+ups,className:mine===1?"on":"",disabled:!canVote,onclick:()=>vote(s,1)});
    const down=el("button",{textContent:"👎 "+downs,className:mine===-1?"on":"",disabled:!canVote,onclick:()=>vote(s,-1)});
    const row=el("div",{className:"row"},up,down);
    if(isAdmin){
      row.append(el("button",{className:"solid",textContent:"Approve",onclick:()=>decide(s,"approved")}),
                 el("button",{textContent:"Decline",onclick:()=>decide(s,"declined")}));
    }
    return el("div",{className:"scard"},el("p",{textContent:s.text}),el("span",{className:"by",textContent:"Suggested by "+s.authorName}),row);
  }));
}

async function loadNotes(){
  try{
    const snap=await getDocs(query(collection(db,"notifications"),where("toUid","==",user.uid)));
    notes.replaceChildren(...snap.docs.map(d=>{
      const n=d.data();
      const line=el("div",{className:"snote"},
        el("span",{textContent:"Your suggestion “"+n.text+"” was "+n.result+"."}),
        el("button",{textContent:"Dismiss",onclick:async()=>{await deleteDoc(d.ref);line.remove()}}));
      return line;
    }));
  }catch(e){}
}

if(ready){
  onSnapshot(query(collection(db,"suggestions"),where("status","==","pending")),
    snap=>{items=snap.docs.map(d=>({id:d.id,...d.data()}));drawList()},
    ()=>list.replaceChildren(el("p",{className:"note",textContent:"Couldn’t load suggestions."})));
  onAuthStateChanged(auth,async u=>{
    if(!u){try{await signInAnonymously(auth)}catch(e){}return}
    user=u;isAdmin=false;notes.replaceChildren();
    if(!u.isAnonymous){try{isAdmin=(await getDoc(doc(db,"admins",u.uid))).exists()}catch(e){}}
    loadNotes();drawTop();drawForm();drawList();
  });
}
window.addEventListener("fk-user",()=>{drawForm();drawList()});
drawTop();drawForm();drawList();
