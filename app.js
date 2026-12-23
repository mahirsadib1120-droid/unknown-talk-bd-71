import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, set, get, onValue, push, remove, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

const $ = id => document.getElementById(id);
let uid = null, roomId = null, partnerId = null, active = false;
let roomListener = null, messageListener = null;

const setStatus = (text, online=false) => {
  $("status").textContent = text;
  $("dot").classList.toggle("active", online);
};
const showChat = () => {
  $("welcome").classList.add("hidden");
  $("chatArea").classList.remove("hidden");
  $("actions").classList.remove("hidden");
};
const resetUI = () => {
  $("welcome").classList.remove("hidden");
  $("chatArea").classList.add("hidden");
  $("actions").classList.add("hidden");
  $("messages").innerHTML = "";
  roomId = partnerId = null; active = false;
  setStatus("চ্যাট শুরু করতে প্রস্তুত");
};
const addMessage = (text, mine=false) => {
  const el = document.createElement("div");
  el.className = "message " + (mine ? "mine" : "theirs");
  el.textContent = text;
  $("messages").appendChild(el);
  $("messages").scrollTop = $("messages").scrollHeight;
};

async function findMatch() {
  if (!uid) await signInAnonymously(auth);
  uid = auth.currentUser.uid;
  active = true;
  setStatus("একজন Stranger খোঁজা হচ্ছে…");
  $("start").disabled = true;
  $("start").textContent = "Searching…";
  await set(ref(db, `waiting/${uid}`), { createdAt: serverTimestamp() });

  // Look for another waiting user, then claim them transactionally.
  const snapshot = await get(ref(db, "waiting"));
  const candidates = [];
  snapshot.forEach(child => {
    if (child.key !== uid) candidates.push(child.key);
  });
  for (const candidate of candidates) {
    const claim = await runTransaction(ref(db, `waiting/${candidate}/matchedBy`), current => current || uid);
    if (claim.committed && claim.snapshot.val() === uid) {
      const newRoom = push(ref(db, "rooms"));
      roomId = newRoom.key; partnerId = candidate;
      await set(newRoom, { members: { [uid]: true, [candidate]: true }, createdAt: serverTimestamp(), state: "active" });
      await set(ref(db, `users/${candidate}/room`), roomId);
      await set(ref(db, `users/${uid}/room`), roomId);
      await remove(ref(db, `waiting/${uid}`));
      await remove(ref(db, `waiting/${candidate}`));
      break;
    }
  }
  // Wait for another browser to assign a room to this anonymous user.
  if (!roomId) {
    const userRoomRef = ref(db, `users/${uid}/room`);
    await new Promise(resolve => {
      const unsub = onValue(userRoomRef, snap => {
        if (snap.val()) {
          roomId = snap.val();
          get(ref(db, `rooms/${roomId}/members`)).then(m => {
            const members = m.val() || {};
            partnerId = Object.keys(members).find(k => k !== uid);
            unsub(); resolve();
          });
        }
      });
      setTimeout(() => { unsub(); resolve(); }, 45000);
    });
  }
  $("start").disabled = false;
  $("start").textContent = "Start Chat";
  if (!roomId) {
    await remove(ref(db, `waiting/${uid}`));
    active = false;
    setStatus("এখন কাউকে পাওয়া যায়নি। আবার চেষ্টা করো।");
    return;
  }
  showChat();
  setStatus("Stranger-এর সঙ্গে Connected", true);
  listenMessages();
}

function listenMessages() {
  if (messageListener) messageListener();
  messageListener = onValue(ref(db, `rooms/${roomId}/messages`), snap => {
    $("messages").innerHTML = '<div class="system-msg">Anonymous Chat connected. ব্যক্তিগত তথ্য শেয়ার কোরো না।</div>';
    snap.forEach(child => {
      const msg = child.val();
      if (msg && msg.text) addMessage(msg.text, msg.sender === uid);
    });
  });
  if (roomListener) roomListener();
  roomListener = onValue(ref(db, `rooms/${roomId}/state`), snap => {
    if (snap.val() === "closed") {
      setStatus("Stranger চ্যাট ছেড়ে গেছে");
      addMessage("Stranger চ্যাট ছেড়ে গেছে। Next Stranger চাপতে পারো।");
    }
  });
}
async function leave() {
  if (uid) {
    await remove(ref(db, `waiting/${uid}`));
    await remove(ref(db, `users/${uid}/room`));
  }
  if (roomId) await set(ref(db, `rooms/${roomId}/state`), "closed");
  if (messageListener) messageListener();
  if (roomListener) roomListener();
  resetUI();
}
$("start").addEventListener("click", async () => {
  try { await findMatch(); }
  catch (e) { console.error(e); setStatus("Setup বা connection error. Firebase config ও rules চেক করো।"); $("start").disabled = false; $("start").textContent = "Start Chat"; }
});
$("next").addEventListener("click", async () => { await leave(); findMatch(); });
$("leave").addEventListener("click", leave);
$("messageForm").addEventListener("submit", async e => {
  e.preventDefault();
  const text = $("messageInput").value.trim();
  if (!text || !roomId || !active) return;
  $("messageInput").value = "";
  await push(ref(db, `rooms/${roomId}/messages`), { sender: uid, text, sentAt: serverTimestamp() });
});
