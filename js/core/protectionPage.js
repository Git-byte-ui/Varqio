// Garde d'accès des pages privées.
//
// Ce fichier s'exécute dans le navigateur : il gère l'affichage et les
// redirections, mais un visiteur peut toujours le contourner. Ce sont les
// règles Firestore (console Firebase) qui protègent réellement les données.
// Ne mettez donc jamais de données privées directement dans le HTML ou le JS.
//
// La page doit aussi charger css/base/protection.css, qui la garde masquée
// tant que la classe « page-autorisee » n'est pas présente.

import { auth, db } from "./firebase.js";
import { memoriserMembre } from "./memoireConnexion.js";
import { publierProfil } from "./profilPublic.js";
import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// Résolue avec { user, profil } quand l'accès est validé. Les autres scripts
// s'en servent pour ne pas relire le profil.
let signalerProfil;
export const profilPret = new Promise(resolve => { signalerProfil = resolve; });

const PAGE_CONNEXION = "../authentification/connexion.html";

// replace() : le bouton « Retour » ne ramène pas sur la page privée.
function renvoyerVersConnexion() {
    window.location.replace(PAGE_CONNEXION);
}

onAuthStateChanged(auth, async user => {
    // Masquée par défaut, et de nouveau à la déconnexion.
    document.documentElement.classList.remove("page-autorisee");

    if (!user) {
        memoriserMembre(false);
        renvoyerVersConnexion();
        return;
    }

    try {
        const profil = await getDoc(doc(db, "users", user.uid));

        // La session a changé pendant la vérification : on ignore ce résultat.
        if (auth.currentUser?.uid !== user.uid) return;

        if (!profil.exists() || profil.data().statut !== "actif") {
            memoriserMembre(false);
            await signOut(auth);
            renvoyerVersConnexion();
            return;
        }

        memoriserMembre(true);
        document.documentElement.classList.add("page-autorisee");

        // Rend le membre visible des autres, sans retarder l'affichage.
        publierProfil(user.uid, profil.data());
        signalerProfil({ user, profil: profil.data() });

    } catch (error) {
        // En cas de doute, la page reste masquée.
        console.error("Erreur de vérification du profil :", error.code);
        alert("Impossible de vérifier votre accès. Veuillez réessayer.");
        renvoyerVersConnexion();
    }
});
