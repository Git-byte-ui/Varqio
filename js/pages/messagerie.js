// Page « Messagerie » : demandes de contact et discussions en temps réel.
//
// Tout part d'Explorer : un investisseur s'intéresse à une startup, le
// fondateur reçoit une demande, et la discussion s'ouvre s'il l'accepte
// (les règles Firestore l'imposent aussi).
// messagerie.html?avec={uid} ouvre directement une discussion.

import { auth, db } from "../core/firebase.js";
import {
    TAILLE_APERCU,
    ecouterConversations,
    estNonLue,
    estVisible,
    idConversation
} from "../core/conversations.js";
import { TYPES_INVESTISSEUR, appliquerCouleur } from "../core/libelles.js";
import { profilPret } from "../core/protectionPage.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
    collection,
    doc,
    getDoc,
    limitToLast,
    onSnapshot,
    orderBy,
    query,
    serverTimestamp,
    updateDoc,
    writeBatch
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const MESSAGES_AFFICHES = 100;

const $ = id => document.getElementById(id);

const page = $("messagerie");
const listeConversations = $("liste-conversations");
const listeContacts = $("liste-contacts");
const rechercheContacts = $("recherche-contacts");
const filMessages = $("fil-messages");
const form = $("formulaire-message");
const champMessage = $("champ-message");
const boutonEnvoyer = $("bouton-envoyer");
const erreur = $("erreur-messagerie");

let uid = null;
let conversations = [];
let conversationsChargees = false;
let autre = null;           // uid de la personne dont la discussion est ouverte
let envoiEnCours = false;
let arreterMessages = null;
let arreterConversations = null;
const contacts = new Map(); // uid -> profil public

// --- Outils --------------------------------------------------------

function creer(balise, classe, texte) {
    const element = document.createElement(balise);
    if (classe) element.className = classe;
    if (texte !== undefined) element.textContent = texte;
    return element;
}

function afficherErreur(texte, error) {
    if (error) console.error(texte, error.code, error);
    erreur.textContent = texte;
    erreur.hidden = !texte;
}

function nomDe(personne) {
    return personne?.nomComplet || "Profil indisponible";
}

function descriptionDe(personne) {
    if (!personne?.typeProfil) return "";
    const role = personne.typeProfil === "fondateur"
        ? ["Fondateur", personne.nomStartup]
        : [TYPES_INVESTISSEUR[personne.typeInvestisseur] ?? "Investisseur"];
    return [...role, personne.ville].filter(Boolean).join(", ");
}

function remplirAvatar(avatar, personne) {
    avatar.textContent = nomDe(personne).charAt(0).toUpperCase();
    appliquerCouleur(avatar, personne?.couleurProfil);
}

function creerAvatar(personne) {
    const avatar = creer("span", "avatar-contact");
    avatar.setAttribute("aria-hidden", "true");
    remplirAvatar(avatar, personne);
    return avatar;
}

function dateCourte(date) {
    const d = date?.toDate?.();
    if (!d) return "";
    return d.toDateString() === new Date().toDateString()
        ? d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
        : d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

function conversationOuverte() {
    return autre ? conversations.find(c => c.id === idConversation(uid, autre)) : undefined;
}

async function chargerContact(id) {
    if (contacts.has(id)) return;
    try {
        const profil = await getDoc(doc(db, "profils", id));
        contacts.set(id, profil.exists() ? profil.data() : {});
    } catch (error) {
        console.error("Erreur de chargement d'un contact :", error.code, error);
    }
}

// --- Liste des conversations ---------------------------------------

function afficherConversations() {
    const visibles = conversations.filter(c => estVisible(c, uid));
    $("aucune-conversation").hidden = visibles.length > 0;

    listeConversations.replaceChildren(...visibles.map(c => {
        const contact = c.participants.find(p => p !== uid);
        const membre = contacts.get(contact);
        const demandeRecue = c.statut === "demande" && c.initiateur !== uid;

        const bouton = creer("button", "ligne-contact");
        bouton.type = "button";
        bouton.classList.toggle("active", contact === autre);
        bouton.classList.toggle("non-lue", estNonLue(c, uid));
        if (contact === autre) bouton.setAttribute("aria-current", "true");

        const textes = creer("span", "textes-contact");
        const apercu = (c.dernierMessage.auteur === uid ? "Vous : " : "") + c.dernierMessage.texte;
        textes.append(creer("strong", "", nomDe(membre)), creer("span", "apercu-contact", apercu));
        if (demandeRecue) textes.append(creer("span", "etiquette-demande", "Demande de contact"));

        bouton.append(creerAvatar(membre), textes, creer("time", "", dateCourte(c.dernierMessage.date)));
        bouton.addEventListener("click", () => ouvrir(contact));

        const ligne = creer("li");
        ligne.append(bouton);
        return ligne;
    }));
}

// --- Mes contacts : les personnes avec qui la discussion est ouverte ---

function afficherContacts() {
    const recherche = rechercheContacts.value.trim().toLowerCase();
    const trouves = conversations
        .filter(c => c.statut === "acceptee")
        .map(c => c.participants.find(p => p !== uid))
        .map(id => ({ id, personne: contacts.get(id) }))
        .filter(({ personne }) =>
            `${nomDe(personne)} ${descriptionDe(personne)}`.toLowerCase().includes(recherche))
        .sort((a, b) => nomDe(a.personne).localeCompare(nomDe(b.personne), "fr"));

    $("aucun-contact").hidden = trouves.length > 0;
    $("aucun-contact").textContent = recherche
        ? "Aucun contact trouvé."
        : "Vos contacts apparaîtront ici dès qu'une demande sera acceptée.";

    listeContacts.replaceChildren(...trouves.map(({ id, personne }) => {
        const bouton = creer("button", "ligne-contact");
        bouton.type = "button";
        const textes = creer("span", "textes-contact");
        textes.append(creer("strong", "", nomDe(personne)), creer("span", "apercu-contact", descriptionDe(personne)));
        bouton.append(creerAvatar(personne), textes);
        bouton.addEventListener("click", () => {
            basculerContacts(false);
            ouvrir(id);
        });

        const ligne = creer("li");
        ligne.append(bouton);
        return ligne;
    }));
}

function basculerContacts(ouverts) {
    $("vue-mes-contacts").hidden = !ouverts;
    $("vue-conversations").hidden = ouverts;
    if (!ouverts) return;

    rechercheContacts.value = "";
    afficherContacts();
    rechercheContacts.focus();
}

// --- Discussion ----------------------------------------------------

function noteDiscussion(conversation, nom) {
    if (!conversation) {
        return "Aucune discussion ouverte avec cette personne. Les échanges commencent depuis Explorer.";
    }
    if (conversation.statut === "demande" && conversation.initiateur === uid) {
        return `Demande envoyée. Vous pourrez écrire dès que ${nom} l'aura acceptée.`;
    }
    if (conversation.statut === "refusee") {
        return "Cette demande de contact n'a pas été acceptée.";
    }
    return "";
}

function afficherEtat() {
    $("discussion-vide").hidden = Boolean(autre);
    $("discussion").hidden = !autre;
    page.classList.toggle("discussion-ouverte", Boolean(autre));
    if (!autre) return;

    const membre = contacts.get(autre);
    $("discussion-nom").textContent = nomDe(membre);
    $("discussion-description").textContent = descriptionDe(membre);
    remplirAvatar($("discussion-avatar"), membre);

    const c = conversationOuverte();
    form.hidden = c?.statut !== "acceptee";
    $("texte-demande").textContent = `${nomDe(membre)} souhaite échanger avec vous.`;
    $("reponse-demande").hidden = !(c?.statut === "demande" && c.initiateur !== uid);

    const note = noteDiscussion(c, nomDe(membre));
    $("note-discussion").textContent = note;
    $("note-discussion").hidden = !note;
}

function afficherMessages(messages) {
    let jourPrecedent = "";
    const elements = [];

    for (const m of messages) {
        const date = m.date?.toDate?.();
        const jour = date?.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) ?? "";
        if (jour && jour !== jourPrecedent) {
            elements.push(creer("p", "jour-messages", jour));
            jourPrecedent = jour;
        }

        const bulle = creer("div", `bulle ${m.auteur === uid ? "envoyee" : "recue"}`);
        const heure = date?.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) ?? "";
        bulle.append(creer("p", "", m.texte), creer("time", "", heure));
        elements.push(bulle);
    }

    filMessages.replaceChildren(...elements);
    filMessages.scrollTop = filMessages.scrollHeight;
}

async function ouvrir(contact) {
    if (contact === uid) return;

    if (contact !== autre) {
        autre = contact;
        champMessage.value = "";
        filMessages.replaceChildren();
        afficherErreur("");

        arreterMessages?.();
        const requete = query(
            collection(db, "conversations", idConversation(uid, contact), "messages"),
            orderBy("date"),
            limitToLast(MESSAGES_AFFICHES)
        );
        arreterMessages = onSnapshot(requete, resultat => {
            afficherMessages(resultat.docs.map(d => d.data({ serverTimestamps: "estimate" })));
        }, error => afficherErreur("Impossible de charger cette discussion. Veuillez actualiser la page.", error));
    }

    history.replaceState(null, "", `?avec=${encodeURIComponent(contact)}`);
    await chargerContact(contact);
    if (autre !== contact) return;

    afficherEtat();
    afficherConversations();
    filMessages.scrollTop = filMessages.scrollHeight;
    marquerCommeLue();
    if (!form.hidden) champMessage.focus();
}

function fermerDiscussion() {
    autre = null;
    arreterMessages?.();
    arreterMessages = null;
    history.replaceState(null, "", location.pathname);
    afficherEtat();
    afficherConversations();
}

async function marquerCommeLue() {
    const c = conversationOuverte();
    if (!c || document.hidden || !estNonLue(c, uid)) return;

    try {
        await updateDoc(doc(db, "conversations", c.id), { [`lu.${uid}`]: serverTimestamp() });
    } catch (error) {
        console.error("Erreur de lecture de la conversation :", error.code, error);
    }
}

async function envoyer(event) {
    event.preventDefault();

    const texte = champMessage.value.trim();
    const contact = autre;
    if (!texte || conversationOuverte()?.statut !== "acceptee" || envoiEnCours) return;

    const conversationRef = doc(db, "conversations", idConversation(uid, contact));
    const messageRef = doc(collection(conversationRef, "messages"));
    const dernierMessage = {
        id: messageRef.id,
        auteur: uid,
        texte: texte.slice(0, TAILLE_APERCU),
        date: serverTimestamp()
    };

    // Le message et l'aperçu de la conversation sont enregistrés ensemble.
    const lot = writeBatch(db);
    lot.update(conversationRef, { dernierMessage, [`lu.${uid}`]: serverTimestamp() });
    lot.set(messageRef, { auteur: uid, texte, date: serverTimestamp() });

    envoiEnCours = true;
    boutonEnvoyer.disabled = true;
    champMessage.value = "";
    afficherErreur("");

    try {
        await lot.commit();
    } catch (error) {
        if (autre === contact && !champMessage.value) champMessage.value = texte;
        afficherErreur("Votre message n'a pas été envoyé. Veuillez réessayer.", error);
    } finally {
        envoiEnCours = false;
        boutonEnvoyer.disabled = false;
    }
}

async function repondreDemande(statut) {
    const c = conversationOuverte();
    if (!c) return;

    const boutons = $("reponse-demande").querySelectorAll("button");
    boutons.forEach(b => { b.disabled = true; });
    afficherErreur("");

    try {
        await updateDoc(doc(db, "conversations", c.id), { statut, [`lu.${uid}`]: serverTimestamp() });
        if (statut === "refusee" && conversationOuverte()?.id === c.id) fermerDiscussion();
    } catch (error) {
        afficherErreur("Votre réponse n'a pas été enregistrée. Veuillez réessayer.", error);
    } finally {
        boutons.forEach(b => { b.disabled = false; });
    }
}

// --- Démarrage -----------------------------------------------------

$("bouton-contacts").addEventListener("click", () => basculerContacts(true));
$("bouton-retour-liste").addEventListener("click", () => basculerContacts(false));
$("bouton-fermer-discussion").addEventListener("click", fermerDiscussion);
$("bouton-accepter").addEventListener("click", () => repondreDemande("acceptee"));
$("bouton-refuser").addEventListener("click", () => repondreDemande("refusee"));
rechercheContacts.addEventListener("input", afficherContacts);
form.addEventListener("submit", envoyer);
document.addEventListener("visibilitychange", marquerCommeLue);

// Entrée envoie, Maj + Entrée passe à la ligne.
champMessage.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        form.requestSubmit();
    }
});

// Seuls les investisseurs font le premier pas, depuis Explorer.
profilPret.then(({ profil }) => {
    const investisseur = profil.typeProfil === "investisseur";
    $("texte-aucune-conversation").textContent = investisseur
        ? "Aucune conversation pour le moment. Trouvez une startup dans Explorer et dites-lui que vous êtes intéressé."
        : "Aucune conversation pour le moment. Quand un investisseur s'intéressera à votre startup, sa demande apparaîtra ici.";
    $("lien-explorer").hidden = !investisseur;
});

// L'accès à la page est vérifié par protectionPage.js.
onAuthStateChanged(auth, user => {
    arreterConversations?.();
    arreterMessages?.();
    if (!user) return;
    uid = user.uid;

    arreterConversations = ecouterConversations(uid, async recues => {
        conversations = recues;
        await Promise.all(recues.map(c => chargerContact(c.participants.find(p => p !== uid))));

        afficherConversations();
        if (!$("vue-mes-contacts").hidden) afficherContacts();
        if (autre) {
            afficherEtat();
            marquerCommeLue();
        }

        if (!conversationsChargees) {
            conversationsChargees = true;
            const avec = new URLSearchParams(location.search).get("avec");
            // Un uid ne contient que des lettres et des chiffres.
            if (avec && /^[A-Za-z0-9]+$/.test(avec)) ouvrir(avec);
        }
    }, error => afficherErreur("Impossible de charger vos conversations. Veuillez actualiser la page.", error));
});
