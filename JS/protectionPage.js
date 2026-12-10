
import { auth, db } from "./firebase.js";
import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

console.log("Protection du dashboard chargée.");

onAuthStateChanged(auth, async user => {
    console.log("Utilisateur détecté :", user?.uid || "Aucun utilisateur");

    if (!user) {
        console.log("Aucune session active.");
        window.location.href = "../authentification/connexion.html";
        return;
    }

    try {
        const profil = await getDoc(doc(db, "users", user.uid));

        console.log("Document utilisateur trouvé :", profil.exists());

        if (profil.exists()) {
            console.log("Statut du profil :", profil.data().statut);
        }

        if (!profil.exists() || profil.data().statut !== "actif") {
            console.log("Accès refusé : profil inexistant ou inactif.");
            await signOut(auth);
            window.location.href = "../authentification/connexion.html";
            return;
        }

        console.log("Accès autorisé au dashboard.");
        document.documentElement.classList.add("page-autorisee");

    } catch (error) {
        console.error("ERREUR FIRESTORE :", error);
        alert("Erreur pendant la vérification du profil. Consultez la console du navigateur.");
    }
});
