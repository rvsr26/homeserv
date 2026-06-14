import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBhsbDY_UAQV096O0-YonUL10d67Bz7IHo",
  authDomain: "homeserv-7e7f7.firebaseapp.com",
  projectId: "homeserv-7e7f7",
  storageBucket: "homeserv-7e7f7.firebasestorage.app",
  messagingSenderId: "356770201895",
  appId: "1:356770201895:web:dbafbf2bd7beb64a81a902"
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };
