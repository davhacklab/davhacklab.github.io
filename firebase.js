// Firebase does the login only. All data is on our own server, see api-client.js.
import { initializeApp, getApp, getApps } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";

const firebaseConfig = {
    apiKey: "AIzaSyC2EOy4F6MmMDATo8sGCpmK-p2BEor3DeQ",
    authDomain: "hacklab-70033.firebaseapp.com",
    projectId: "hacklab-70033",
    storageBucket: "hacklab-70033.firebasestorage.app",
    messagingSenderId: "583481801792",
    appId: "1:583481801792:web:ba4ab54e541c415187f3a5",
    measurementId: "G-34QB0WY3LW"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
