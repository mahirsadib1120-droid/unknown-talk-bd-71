import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, set, get, onValue, push, remove, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { firebaseConfig } from "./firebase-config.js";
const app=initializeApp(firebaseConfig), auth=getAuth(app), db=getDatabase(app);
const $=id=>document.getElementById(id);
let uid=null,roomId=null,partnerId=null,active=false,searching=false,messageListener=null,roomListener=null,queueListener=null;
const setStatus=(t,on=false)=>{$("status").textContent=t;$("dot").classList.toggle("active",on)};
const showChat=()=>{$("welcome").classList.add("hidden");$("chatArea").classList.remove("hidden");$("actions").classList.remove("hidden")};
const resetUI=()=>{$("welcome").classList.remove("hidden");$("chatArea").classList.add("hidden");$("actions").classList.add("hidden");$("messages").innerHTML="";roomId=partnerId=null;active=searching=false;$("start").disabled=false;$("start").textContent="Start Chat";setStatus("চ্যাট শুরু করতে প্রস্তুত")};
const addMessage=(t,mine=false)=>{const el=document.createElement("div");el.className="message "+(mine?"mine":"theirs");el.textContent=t;$("messages").appendChild(el);$("messages").scrollTop=$("messages").scrollHeight};
async function ensureAuth(){if(!auth.currentUser)await signInAnonymously(auth);uid=auth.currentUser.uid}
async function findMatch(){
 if(searching||active)return;searching=true;
 try{
  await ensureAuth();$("start").disabled=true;$("start").textContent="Searching…";setStatus("একজন Stranger খোঁজা হচ্ছে…");
  await set(ref(db,`waiting/${uid}`),{uid,createdAt:Date.now()});
  const snap=await get(ref(db,"waiting")),candidates=[];
  snap.forEach(ch=>{const v=ch.val();if(ch.key!==uid&&v&&v.uid===ch.key&&!v.room)candidates.push(ch.key)});
  for(const candidate of candidates){
   const claim=await runTransaction(ref(db,`waiting/${candidate}/matchedBy`),v=>v||uid);
   if(!claim.committed||claim.snapshot.val()!==uid)continue;
   const rr=push(ref(db,"rooms"));roomId=rr.key;partnerId=candidate;
   await set(rr,{members:{[uid]:true,[candidate]:true},createdAt:Date.now(),state:"active"});
   await set(ref(db,`waiting/${uid}/room`),roomId);await set(ref(db,`waiting/${candidate}/room`),roomId);break;
  }
  if(!roomId)await new Promise((resolve,reject)=>{
   let done=false;const finish=()=>{if(!done){done=true;if(queueListener)queueListener();queueListener=null;resolve()}};
   queueListener=onValue(ref(db,`waiting/${uid}/room`),async s=>{if(s.val()){roomId=s.val();try{const m=await get(ref(db,`rooms/${roomId}/members`));partnerId=Object.keys(m.val()||{}).find(k=>k!==uid)}catch(e){console.error(e)}finish()}},reject);
   setTimeout(finish,45000);
  });
  await remove(ref(db,`waiting/${uid}`));$("start").disabled=false;$("start").textContent="Start Chat";searching=false;
  if(!roomId){setStatus("এখন কাউকে পাওয়া যায়নি। আবার চেষ্টা করো।");return}
  active=true;showChat();setStatus("Stranger-এর সঙ্গে Connected",true);listenMessages();
 }catch(e){console.error("Firebase matchmaking error:",e);searching=false;$("start").disabled=false;$("start").textContent="Start Chat";setStatus("Connection/Permission error: Firebase Rules ও Anonymous Auth পরীক্ষা করো।")}
}
function listenMessages(){
 if(messageListener)messageListener();
 messageListener=onValue(ref(db,`rooms/${roomId}/messages`),s=>{$("messages").innerHTML='<div class="system-msg">Anonymous Chat connected. ব্যক্তিগত তথ্য শেয়ার কোরো না।</div>';s.forEach(ch=>{const m=ch.val();if(m?.text)addMessage(m.text,m.sender===uid)})},e=>{console.error(e);setStatus("Message Read Permission Error")});
 if(roomListener)roomListener();roomListener=onValue(ref(db,`rooms/${roomId}/state`),s=>{if(s.val()==="closed"){setStatus("Stranger চ্যাট ছেড়ে গেছে");addMessage("Stranger চ্যাট ছেড়ে গেছে। Next Stranger চাপতে পারো।")}});
}
async function leave(){try{if(queueListener)queueListener();if(uid)await remove(ref(db,`waiting/${uid}`));if(roomId)await set(ref(db,`rooms/${roomId}/state`),"closed")}catch(e){console.warn(e)}if(messageListener)messageListener();if(roomListener)roomListener();resetUI()}
$("start").addEventListener("click",findMatch);$("next").addEventListener("click",async()=>{await leave();findMatch()});$("leave").addEventListener("click",leave);
$("messageForm").addEventListener("submit",async e=>{e.preventDefault();const t=$("messageInput").value.trim();if(!t||!roomId||!active)return;$("messageInput").value="";try{await push(ref(db,`rooms/${roomId}/messages`),{sender:uid,text:t,sentAt:Date.now()})}catch(err){console.error(err);addMessage("Message পাঠানো যায়নি—Permission বা connection চেক করো।")}});
