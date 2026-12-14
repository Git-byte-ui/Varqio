import { auth, db } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const connexionLink = document.querySelector("#connexion-link");
const inscriptionLink = document.querySelector("#inscription-link");
const dashboardLink = document.querySelector("#dashboard-link");

onAuthStateChanged(auth, async user => {
    if (!user) return;

    try {
        const profil = await getDoc(doc(db, "users", user.uid));

        if (profil.exists() && profil.data().statut === "actif") {
            connexionLink.style.display = "none";
            inscriptionLink.style.display = "none";
            dashboardLink.style.display = "";
        }

    } catch (error) {
        console.error("Erreur de vérification du profil :", error);
    }
});
