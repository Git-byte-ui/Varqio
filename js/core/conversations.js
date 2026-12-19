// Fonctions partagées entre la messagerie et la barre de navigation.
//
// conversations/{uidA_uidB} (identifiants triés) :
//   participants, initiateur, statut ("demande" | "acceptee" | "refusee"),
//   dernierMessage { id, auteur, texte, date }, lu { uid: date }

import { db } from "./firebase.js";
import {
    collection,
    doc,
    onSnapshot,
    query,
    serverTimestamp,
    where,
    writeBatch
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

export const TAILLE_APERCU = 140;

export function idConversation(uidA, uidB) {
    return [uidA, uidB].sort().join("_");
}

function enMillisecondes(date) {
    return date?.toMillis?.() ?? 0;
}

// Une demande refusée n'est plus montrée à la personne qui l'a refusée.
export function estVisible(conversation, uid) {
    return conversation.statut !== "refusee" || conversation.initiateur === uid;
}

export function estNonLue(conversation, uid) {
    return estVisible(conversation, uid)
        && conversation.dernierMessage.auteur !== uid
        && enMillisecondes(conversation.dernierMessage.date) > enMillisecondes(conversation.lu?.[uid]);
}

// Un investisseur s'intéresse à une startup : le fondateur reçoit une demande.
export async function envoyerDemande(uid, fondateur, texte) {
    const conversationRef = doc(db, "conversations", idConversation(uid, fondateur));
    const messageRef = doc(collection(conversationRef, "messages"));

    const lot = writeBatch(db);
    lot.set(conversationRef, {
        participants: [uid, fondateur].sort(),
        initiateur: uid,
        statut: "demande",
        dernierMessage: {
            id: messageRef.id,
            auteur: uid,
            texte: texte.slice(0, TAILLE_APERCU),
            date: serverTimestamp()
        },
        lu: { [uid]: serverTimestamp() }
    });
    lot.set(messageRef, { auteur: uid, texte, date: serverTimestamp() });
    await lot.commit();
}

// Possible seulement tant que le fondateur n'a pas répondu.
export async function annulerDemande(conversation) {
    const conversationRef = doc(db, "conversations", conversation.id);
    const lot = writeBatch(db);
    lot.delete(doc(conversationRef, "messages", conversation.dernierMessage.id));
    lot.delete(conversationRef);
    await lot.commit();
}

// Écoute en temps réel les conversations du membre, de la plus récente à la plus ancienne.
export function ecouterConversations(uid, recevoir, signalerErreur) {
    const requete = query(collection(db, "conversations"), where("participants", "array-contains", uid));

    return onSnapshot(requete, resultat => {
        const conversations = resultat.docs
            .map(d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }))
            .sort((a, b) => enMillisecondes(b.dernierMessage.date) - enMillisecondes(a.dernierMessage.date));
        recevoir(conversations);
    }, signalerErreur);
}
