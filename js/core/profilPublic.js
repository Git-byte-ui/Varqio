// Copie publique du profil : profils/{uid}, lisible par les membres actifs.
//
// Le document users/{uid} reste privé (il contient l'email). Seuls les champs
// ci-dessous sont copiés, et les règles Firestore vérifient qu'ils sont
// identiques à ceux de users/{uid}.

import { db } from "./firebase.js";
import { doc, setDoc } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const CHAMPS_PUBLICS = [
    "typeProfil", "nomComplet", "ville", "couleurProfil", "dateActivation",
    // Fondateur
    "nomStartup", "stadeStartup", "secteurStartup", "presentationProjet", "siteWeb",
    "accroche", "montantRecherche", "tailleEquipe", "traction", "anneeCreation", "imageStartup",
    // Investisseur
    "typeInvestisseur"
];

export async function publierProfil(uid, profil) {
    const donnees = Object.fromEntries(
        CHAMPS_PUBLICS.filter(champ => profil[champ] !== undefined).map(champ => [champ, profil[champ]])
    );

    // Une seule écriture par session tant que rien n'a changé.
    const cle = `varqio-profil-publie-${uid}`;
    const empreinte = JSON.stringify(donnees);
    if (sessionStorage.getItem(cle) === empreinte) return;

    try {
        await setDoc(doc(db, "profils", uid), donnees);
        sessionStorage.setItem(cle, empreinte);
    } catch (error) {
        console.error("Erreur de publication du profil :", error.code, error);
    }
}
