// Indicateur « profil complété à X % » (tableau de bord et page profil).
// Tous ces champs sont facultatifs : une étape passée compte comme terminée
// (users/{uid}.etapesIgnorees). Le bloc disparaît à 100 %.

import { db } from "./firebase.js";
import {
    arrayUnion,
    doc,
    serverTimestamp,
    updateDoc
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const CHAMPS = {
    communs: {
        ville: "Votre ville",
        lienLinkedIn: "Votre LinkedIn",
        couleurProfil: "La couleur de votre logo"
    },
    fondateur: {
        nomStartup: "Le nom de votre startup",
        imageStartup: "Une image",
        accroche: "Une phrase d'accroche",
        presentationProjet: "La présentation du projet",
        secteurStartup: "Le secteur",
        stadeStartup: "Le stade",
        montantRecherche: "Le montant recherché",
        tailleEquipe: "La taille de l'équipe",
        traction: "Vos premiers résultats",
        anneeCreation: "L'année de création",
        siteWeb: "Votre site web"
    },
    investisseur: {
        typeInvestisseur: "Votre type d'investisseur",
        ticketHabituel: "Votre ticket habituel",
        secteursPreferes: "Vos secteurs préférés",
        stadesPreferes: "Vos stades préférés"
    }
};

const SUGGESTIONS = 4;

function calculerCompletion(profil) {
    // Les champs propres au type d'abord : ce sont les plus utiles.
    const champs = Object.entries({ ...CHAMPS[profil.typeProfil], ...CHAMPS.communs });
    const ignorees = profil.etapesIgnorees ?? [];
    const manquants = champs.filter(([champ]) => !profil[champ]?.length && !ignorees.includes(champ));
    return {
        pourcent: Math.round((champs.length - manquants.length) / champs.length * 100),
        manquants
    };
}

async function passerEtape(conteneur, profil, uid, champ) {
    const boutons = conteneur.querySelectorAll("button");
    boutons.forEach(b => { b.disabled = true; });

    try {
        await updateDoc(doc(db, "users", uid), {
            etapesIgnorees: arrayUnion(champ),
            dateMiseAJour: serverTimestamp()
        });
        profil.etapesIgnorees = [...(profil.etapesIgnorees ?? []), champ];
        afficherCompletion(conteneur, profil, uid);
        conteneur.querySelector("button")?.focus();
    } catch (error) {
        console.error("Erreur d'enregistrement de l'étape :", error.code, error);
        conteneur.querySelector(".texte-completion p").textContent =
            "Cette étape n'a pas pu être passée. Veuillez réessayer.";
        boutons.forEach(b => { b.disabled = false; });
    }
}

export function afficherCompletion(conteneur, profil, uid) {
    const { pourcent, manquants } = calculerCompletion(profil);
    conteneur.hidden = manquants.length === 0;
    if (conteneur.hidden) return;

    conteneur.innerHTML = `
        <div class="texte-completion">
            <h2>Votre profil est complété à ${pourcent} %</h2>
            <p>Un profil complet inspire confiance. Tout est facultatif : passez ce qui ne vous concerne pas.</p>
        </div>
        <div class="jauge-completion" role="progressbar" aria-label="Profil complété"
             aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pourcent}">
            <span style="width:${pourcent}%"></span>
        </div>
        <div class="suggestions-completion"></div>`;

    conteneur.querySelector(".suggestions-completion").append(
        ...manquants.slice(0, SUGGESTIONS).map(([champ, libelle]) => {
            const lien = document.createElement("a");
            lien.href = `profil.html?modifier=${champ}`;
            lien.dataset.champ = champ;
            lien.textContent = `+ ${libelle}`;

            const passer = document.createElement("button");
            passer.type = "button";
            passer.textContent = "Passer";
            passer.setAttribute("aria-label", `Passer : ${libelle}`);
            passer.addEventListener("click", () => passerEtape(conteneur, profil, uid, champ));

            const suggestion = document.createElement("span");
            suggestion.className = "suggestion";
            suggestion.append(lien, passer);
            return suggestion;
        })
    );
}
