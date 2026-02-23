// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// PASTE YOUR CONFIG HERE
const firebaseConfig = {
    apiKey: "AIzaSyCKnz1hKqRGGACPjDWcuCpyQ4CdX00suz4",
    authDomain: "eej-system.firebaseapp.com",
    projectId: "eej-system",
    storageBucket: "eej-system.firebasestorage.app",
    messagingSenderId: "66374017934",
    appId: "1:66374017934:web:89a4f8fb857c63df41badf",
    measurementId: "G-3ZC05LKSP4"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };
