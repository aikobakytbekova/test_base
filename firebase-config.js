import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  limit,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

// ВСТАВЬ СВОИ КЛЮЧИ ИЗ FIREBASE CONSOLE
const firebaseConfig = {
  apiKey: "AIzaSyAi8XwI0EY985k7gnYe1Sio6GwLfuFT4Kg",
  authDomain: "accounting-portal-8cdf6.firebaseapp.com",
  projectId: "accounting-portal-8cdf6",
  storageBucket: "accounting-portal-8cdf6.firebasestorage.app",
  messagingSenderId: "388654322021",
  appId: "1:388654322021:web:d03eec0c6936ade4ced18c",
  measurementId: "G-JX1JV4V7WQ"
};

let db = null;
let auth = null;
const dot = document.getElementById("fbStatusDot");
const statusText = document.getElementById("fbStatusText");

if (firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("YOUR_")) {
  try {
    const app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    auth = getAuth(app);
    if (dot) dot.classList.add("online");
    if (statusText) statusText.textContent = "Firebase: подключен";
  } catch (err) {
    console.error("Ошибка инициализации Firebase:", err);
    if (statusText) statusText.textContent = "Firebase: ошибка";
  }
} else if (statusText) {
  statusText.textContent = "Firebase: демо-режим";
}

// Вход наставника (Email / Password)
window.loginMentorFirebase = async function (email, password) {
  if (!auth) {
    return { ok: false, reason: "Firebase Auth не инициализирован" };
  }
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return { ok: true, email: cred.user.email };
  } catch (err) {
    console.error("Ошибка входа наставника:", err);
    return { ok: false, reason: err.message };
  }
};

// Выход наставника
window.logoutMentorFirebase = async function () {
  if (!auth) return;
  try {
    await signOut(auth);
  } catch (err) {
    console.error("Ошибка выхода наставника:", err);
  }
};

// Сохранение результата теста в коллекцию quiz_results
window.saveQuizResultToFirebase = async function (payload) {
  if (!db) {
    return { saved: false, reason: "Заполни firebaseConfig в firebase-config.js" };
  }
  try {
    await addDoc(collection(db, "quiz_results"), {
      ...payload,
      createdAt: serverTimestamp()
    });
    if (auth?.currentUser) {
      await window.loadLeaderboardFromFirebase();
    }
    return { saved: true };
  } catch (err) {
    console.error("Ошибка записи в Firestore:", err);
    return { saved: false, reason: err.message };
  }
};

// Загрузка последних 20 результатов (только для авторизованного наставника)
window.loadLeaderboardFromFirebase = async function () {
  const tbody = document.getElementById("leaderboardBody");
  if (!db || !tbody) return;
  if (!auth?.currentUser) {
    tbody.innerHTML = `<tr><td colspan="5" class="muted">Войдите как наставник, чтобы просмотреть журнал.</td></tr>`;
    return;
  }
  try {
    const q = query(
      collection(db, "quiz_results"),
      orderBy("createdAt", "desc"),
      limit(20)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      tbody.innerHTML = `<tr><td colspan="5" class="muted">Пока нет сохраненных результатов.</td></tr>`;
      return;
    }
    tbody.innerHTML = "";
    snap.forEach((doc) => {
      const d = doc.data();
      const dateStr = d.createdAt?.toDate
        ? d.createdAt.toDate().toLocaleString("ru-RU")
        : d.dateClient || "—";
      const levelLabel = d.level ? `Уровень ${d.level}` : "—";
      tbody.innerHTML += `
        <tr>
          <td>${d.fio || "—"}</td>
          <td>${levelLabel}</td>
          <td>${d.score ?? 0} / ${d.total ?? 30}</td>
          <td>${d.percent ?? 0}%</td>
          <td>${dateStr}</td>
        </tr>`;
    });
  } catch (err) {
    console.error("Ошибка чтения Firestore:", err);
    tbody.innerHTML = `<tr><td colspan="5" class="muted">Нет доступа к журналу или ошибка загрузки.</td></tr>`;
  }
};

if (auth) {
  onAuthStateChanged(auth, (user) => {
    if (dot) dot.classList.add("online");
    if (user) {
      if (statusText) statusText.textContent = `Firebase: ${user.email}`;
      if (typeof window.setMentorUI === "function") window.setMentorUI(true, user.email);
      window.loadLeaderboardFromFirebase();
    } else {
      if (statusText) statusText.textContent = "Firebase: гость";
      if (typeof window.setMentorUI === "function") window.setMentorUI(false);
      const tbody = document.getElementById("leaderboardBody");
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="5" class="muted">Журнал скрыт. Войдите как наставник.</td></tr>`;
      }
    }
  });
}
