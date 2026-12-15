import { auth, db } from "./firebase.js";
import { memoriserMembre } from "./memoireConnexion.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// Vérifie l'état réel et corrige la navbar si elle n'était plus à jour.
onAuthStateChanged(auth, async user => {
    if (!user) {
        memoriserMembre(false);
        return;
    }

    try {
        const profil = await getDoc(doc(db, "users", user.uid));
        memoriserMembre(profil.exists() && profil.data().statut === "actif");
    } catch (error) {
        console.error("Erreur de vérification du profil :", error);
    }
});
