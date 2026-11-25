import { auth } from "./firebase.js";

import {
    signInWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

const form = document.querySelector("#login-form");

form.addEventListener("submit", async event => {
    event.preventDefault();

    const email = form.querySelector("#login-email").value.trim();
    const password = form.querySelector("#login-password").value;

    if (!email || !password) {
        alert("Veuillez remplir votre email et votre mot de passe.");
        return;
    }

    try {
        const userCredential = await signInWithEmailAndPassword(
            auth,
            email,
            password
        );

        const user = userCredential.user;

        console.log("Connexion réussie :", user.uid);

        alert("Connexion réussie !");

        window.location.href = "../Pages/dashboard.html";

    } catch (error) {
        console.error("Erreur de connexion :", error);
        console.error("Code :", error.code);
        console.error("Message :", error.message);

        if (
            error.code === "auth/invalid-credential" ||
            error.code === "auth/wrong-password" ||
            error.code === "auth/user-not-found"
        ) {
            alert("Email ou mot de passe incorrect.");
        } else if (error.code === "auth/invalid-email") {
            alert("Veuillez entrer une adresse email valide.");
        } else if (error.code === "auth/too-many-requests") {
            alert("Trop de tentatives. Veuillez réessayer plus tard.");
        } else {
            alert(
                "Erreur Firebase : " +
                (error.code || "unknown") +
                "\n" +
                error.message
            );
        }
    }
});
