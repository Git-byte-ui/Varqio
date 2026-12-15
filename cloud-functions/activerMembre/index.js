// Fonction exécutée sur les serveurs de Google, pas dans le navigateur.
//
// Quand le statut d'une candidature passe à « accepte » (ou « actif »),
// le document applications/{uid} est déplacé vers users/{uid}
// avec le statut « actif ».
//
// Déclencheur : google.cloud.firestore.document.v1.updated
//               sur applications/{uid}

const functions = require("@google-cloud/functions-framework");
const { Firestore, FieldValue } = require("@google-cloud/firestore");

const db = new Firestore();
const STATUTS_ACCEPTES = ["accepte", "actif"];

functions.cloudEvent("activerMembre", async evenement => {
    // subject : « documents/applications/{uid} »
    const [, collection, uid] = (evenement.subject ?? "").split("/");
    if (collection !== "applications" || !uid) return;

    const candidatureRef = db.collection("applications").doc(uid);
    const profilRef = db.collection("users").doc(uid);

    // Transaction : la copie et la suppression réussissent ensemble,
    // ou rien ne change.
    const active = await db.runTransaction(async transaction => {
        const candidature = await transaction.get(candidatureRef);

        if (!candidature.exists) return false;
        if (!STATUTS_ACCEPTES.includes(candidature.data().statut)) return false;

        transaction.set(profilRef, {
            ...candidature.data(),
            statut: "actif",
            dateActivation: FieldValue.serverTimestamp()
        }, { merge: true });
        transaction.delete(candidatureRef);
        return true;
    });

    if (active) console.log(`Membre activé : ${uid}`);
});
