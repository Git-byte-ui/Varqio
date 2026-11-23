import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import { 
    getAuth 
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import { 
    getFirestore 
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "varqio-834e8.firebaseapp.com",
    projectId: "varqio-834e8",
    storageBucket: "varqio-834e8.firebasestorage.app",
    messagingSenderId: "480958783236",
    appId: "1:480958783236:web:5326a0ed4b16de28ffba51"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize services
export const auth = getAuth(app);
export const db = getFirestore(app);
