
import { auth, db } from "../core/firebase.js";
import {
    onAuthStateChanged,
    signInWithEmailAndPassword,
    signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const form = document.querySelector("#login-form");
const emailInput = form.querySelector("#login-email");
const passwordInput = form.querySelector("#login-password");
const submitButton = form.querySelector('[type="submit"]');

onAuthStateChanged(auth, async user => {
    if (!user) return;

    try {
        const profil = await getDoc(doc(db, "users", user.uid));

        if (profil.exists() && profil.data().statut === "actif") {
            window.location.replace("../application/tableau-de-bord.html");
        }
    } catch (error) {
        console.error("Erreur de vérification du profil :", error);
    }
});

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

function reinitialiserBouton() {
    if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = "Se connecter";
    }
}

[emailInput, passwordInput].forEach(champ => {
    champ.addEventListener("input", () => supprimerErreur(champ));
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
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        let profil;
        let candidature;

        try {
            // Un membre accepté n'a plus de candidature : son document
            // a été déplacé dans « users » (voir cloud-functions/activerMembre).
            profil = await getDoc(doc(db, "users", user.uid));

            if (profil.exists() && profil.data().statut === "actif") {
                window.location.href = "../application/tableau-de-bord.html";
                return;
            }

            candidature = await getDoc(doc(db, "applications", user.uid));
        } catch (error) {
            await signOut(auth);
            throw error;
        }

        if (profil.exists()) {
            await signOut(auth);
            afficherErreur(emailInput, "Votre compte n'est pas actif. Veuillez nous contacter par e-mail.");
            reinitialiserBouton();
            return;
        }

        if (!candidature.exists()) {
            await signOut(auth);
            afficherErreur(emailInput, "Aucune candidature n'est associée à ce compte.");
            reinitialiserBouton();
            return;
        }

        const statut = candidature.data().statut;

        if (statut === "accepte" || statut === "actif") {
            await signOut(auth);
            afficherErreur(emailInput, "Votre compte est en cours d'activation. Veuillez réessayer dans une minute.");
            reinitialiserBouton();
        } else if (statut === "en_attente") {
            await signOut(auth);
            afficherErreur(emailInput, "Votre candidature est encore en cours d'examen. Vous recevrez un e-mail dès qu'une décision aura été prise.");
            reinitialiserBouton();
        } else if (statut === "refuse") {
            await signOut(auth);
            afficherErreur(emailInput, "Votre candidature n'a pas été retenue.");
            reinitialiserBouton();
        } else {
            await signOut(auth);
            afficherErreur(emailInput, "Le statut de votre candidature est invalide. Veuillez nous contacter par e-mail.");
            reinitialiserBouton();
        }

    } catch (error) {
        console.error("Erreur de connexion :", error);
        console.error("Code :", error.code);

        if (error.code === "auth/invalid-credential" || error.code === "auth/wrong-password" || error.code === "auth/user-not-found") {
            afficherErreur(passwordInput, "Email ou mot de passe incorrect.");
        } else if (error.code === "auth/invalid-email") {
            afficherErreur(emailInput, "Veuillez entrer une adresse e-mail valide.");
        } else if (error.code === "auth/too-many-requests") {
            afficherErreur(passwordInput, "Trop de tentatives. Veuillez réessayer plus tard.");
        } else {
            afficherErreur(emailInput, "Impossible de vérifier votre candidature. Veuillez réessayer.");
        }

        reinitialiserBouton();
    }
});
