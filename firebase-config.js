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
const dot = document.getElementById("fbStatusDot");
const statusText = document.getElementById("fbStatusText");

if (firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("YOUR_")) {
  try {
    const app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    dot.classList.add("online");
    statusText.textContent = "Firebase: подключен";
  } catch (err) {
    console.error("Ошибка инициализации Firebase:", err);
    statusText.textContent = "Firebase: ошибка";
  }
} else {
  statusText.textContent = "Firebase: демо-режим";
}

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
    await window.loadLeaderboardFromFirebase();
    return { saved: true };
  } catch (err) {
    console.error("Ошибка записи в Firestore:", err);
    return { saved: false, reason: err.message };
  }
};

// Загрузка последних 20 результатов
window.loadLeaderboardFromFirebase = async function () {
  const tbody = document.getElementById("leaderboardBody");
  if (!db || !tbody) return;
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
      tbody.innerHTML += `
        <tr>
          <td>${d.fio}</td>
          <td>${d.score} / ${d.total}</td>
          <td>${d.percent}%</td>
          <td><b>${d.grade}</b></td>
          <td>${dateStr}</td>
        </tr>`;
    });
  } catch (err) {
    console.error("Ошибка чтения Firestore:", err);
  }
};

window.addEventListener("DOMContentLoaded", () => {
  window.loadLeaderboardFromFirebase();
});