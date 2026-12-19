// Images des startups : couvertures/{uid}, un document par fondateur.
//
// L'image est réduite dans le navigateur avant l'envoi. Elle est gardée à part
// de profils/{uid}, pour que la liste d'Explorer reste légère.

import { db } from "./firebase.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const LARGEUR_MAX = 1200;
const TAILLE_MAX = 300000; // en caractères ; les règles Firestore refusent au-delà de 400 000
const PREFIXE = "data:image/jpeg;base64,";

const cache = new Map();

// version : champ imageStartup du profil, qui change à chaque nouvelle image.
export function chargerCouverture(uid, version) {
    const cle = `${uid}/${version}`;
    if (!cache.has(cle)) {
        const image = getDoc(doc(db, "couvertures", uid)).then(couverture => {
            const valeur = couverture.exists() ? couverture.data().image : "";
            return valeur.startsWith(PREFIXE) ? valeur : null;
        }).catch(error => {
            console.error("Erreur de chargement d'une image :", error.code, error);
            cache.delete(cle);
            return null;
        });
        cache.set(cle, image);
    }
    return cache.get(cle);
}

export async function reduireImage(fichier) {
    const source = await createImageBitmap(fichier);
    const canvas = document.createElement("canvas");
    const contexte = canvas.getContext("2d");

    // Réduit la largeur puis la qualité jusqu'à passer sous la limite.
    for (const largeurMax of [LARGEUR_MAX, 900, 600]) {
        const echelle = Math.min(1, largeurMax / Math.max(source.width, source.height));
        canvas.width = Math.max(1, Math.round(source.width * echelle));
        canvas.height = Math.max(1, Math.round(source.height * echelle));
        contexte.fillStyle = "#FFFFFF"; // le JPEG n'a pas de transparence
        contexte.fillRect(0, 0, canvas.width, canvas.height);
        contexte.drawImage(source, 0, 0, canvas.width, canvas.height);

        for (const qualite of [0.82, 0.7, 0.55]) {
            const image = canvas.toDataURL("image/jpeg", qualite);
            if (image.length <= TAILLE_MAX) return image;
        }
    }
    throw new Error("Image trop lourde");
}
