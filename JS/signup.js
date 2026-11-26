
import { auth } from "./firebase.js";
import {
    signInWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

const form = document.querySelector("#login-form");

const emailInput = form.querySelector("#login-email");
const passwordInput = form.querySelector("#login-password");
const submitButton = form.querySelector('[type="submit"]');

function supprimerErreur(champ) {
    const groupe = champ.closest(".login-group, .login-grp-pw");
    if (!groupe) return;

    groupe.querySelector(".error-message")?.remove();
    champ.classList.remove("input-error");
    champ.removeAttribute("aria-invalid");
    champ.removeAttribute("aria-describedby");
}

function afficherErreur(champ, message) {
    supprimerErreur(champ);

    const groupe = champ.closest(".login-group, .login-grp-pw");
    if (!groupe) return;

    const erreur = document.createElement("span");
    erreur.className = "error-message";
    erreur.textContent = message;
    erreur.id = `${champ.id}-erreur`;

    champ.classList.add("input-error");
    champ.setAttribute("aria-invalid", "true");
    champ.setAttribute("aria-describedby", erreur.id);

    groupe.appendChild(erreur);
}

[emailInput, passwordInput].forEach(champ => {
    champ.addEventListener("input", () => {
        supprimerErreur(champ);
    });
});

form.addEventListener("submit", async event => {
    event.preventDefault();

    supprimerErreur(emailInput);
    supprimerErreur(passwordInput);

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    let valide = true;

    if (!email) {
        afficherErreur(emailInput, "Veuillez saisir votre adresse e-mail.");
        valide = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        afficherErreur(emailInput, "Veuillez entrer une adresse e-mail valide.");
        valide = false;
    }

    if (!password) {
        afficherErreur(passwordInput, "Veuillez saisir votre mot de passe.");
        valide = false;
    }

    if (!valide) return;

    if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "Connexion en cours...";
    }

    try {
        const userCredential = await signInWithEmailAndPassword(
            auth,
            email,
            password
        );

        const user = userCredential.user;

        console.log("Connexion réussie :", user.uid);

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
            afficherErreur(passwordInput, "Email ou mot de passe incorrect.");
        } else if (error.code === "auth/invalid-email") {
            afficherErreur(emailInput, "Veuillez entrer une adresse e-mail valide.");
        } else if (error.code === "auth/too-many-requests") {
            afficherErreur(passwordInput, "Trop de tentatives. Veuillez réessayer plus tard.");
        } else {
            afficherErreur(passwordInput, "Une erreur est survenue. Veuillez réessayer.");
        }

        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent = "Se connecter";
        }
    }
});
