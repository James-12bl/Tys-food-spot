// firebase-config.js
// ============================================
// Firebase Configuration for Ty's Food Spot
// ============================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, collection, doc, getDocs, getDoc, addDoc, setDoc, deleteDoc, updateDoc, onSnapshot, query, orderBy, limit, startAfter } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAPAUXcZLQizbTTHaq4XNiAMuGvJnF-MjU",
  authDomain: "tyfoodspot.firebaseapp.com",
  projectId: "tyfoodspot",
  storageBucket: "tyfoodspot.firebasestorage.app",
  messagingSenderId: "673735500493",
  appId: "1:673735500493:web:73c562e76c58dd646bff84",
  measurementId: "G-1HQ36YLXWX"
};

const app = initializeApp(firebaseConfig);
export let analytics = null;
export const db = getFirestore(app);

function initializeAnalytics() {
  import("https://www.gstatic.com/firebasejs/10.12.0/firebase-analytics.js")
    .then(({ getAnalytics }) => {
      analytics = getAnalytics(app);
    })
    .catch(error => console.warn('Firebase Analytics could not be initialized.', error));
}

if (typeof window !== 'undefined') {
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(initializeAnalytics, { timeout: 5000 });
  } else {
    window.setTimeout(initializeAnalytics, 0);
  }
}

// Collection references
export const mealsRef = collection(db, "meals");
export const galleryRef = collection(db, "gallery");
export const extrasRef = collection(db, "extras");
export const sidesRef = collection(db, "sides");
export const deliveryLocationsRef = collection(db, "deliveryLocations");

export { collection, doc, getDocs, getDoc, addDoc, setDoc, deleteDoc, updateDoc, onSnapshot, query, orderBy, limit, startAfter };