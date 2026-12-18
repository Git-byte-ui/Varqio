// Page « Mon profil » : affiche et modifie le document users/{uid}.
//
// Seuls les champs listés dans CHAMPS_MODIFIABLES sont envoyés. Les règles
// Firestore refusent toute autre modification (statut, type de profil, email...).

import { auth, db } from "../core/firebase.js";
import {
    onAuthStateChanged,
    updateProfile
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
    doc,
    getDoc,
    updateDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// --- Libellés (mêmes valeurs que le formulaire d'inscription) -------

const STADES = {
    idee: "Idée",
    prototype_mvp: "MVP / prototype",
    premiers_revenus: "Premiers revenus",
    croissance: "Croissance"
};

const SECTEURS = {
    saas_b2b: "SaaS & B2B",
    fintech: "Fintech",
    sante: "Santé",
    climat_impact: "Climat & impact",
    deeptech_ia: "Deeptech & IA",
    commerce_consommation: "Commerce & consommation",
    industrie_mobilite: "Industrie & mobilité",
    autre: "Autre"
};

// Secteurs proposés aux investisseurs à l'inscription.
const SECTEURS_PREFERES = ["saas_b2b", "fintech", "sante", "climat_impact", "deeptech_ia", "autre"];

const TYPES_INVESTISSEUR = {
    individuel: "Investisseur individuel",
    business_angel: "Business Angel",
    capital_risque: "Fonds de capital-risque",
    investissement_corporate: "Corporate Venture",
    syndicat_investisseurs: "Syndicat d'investisseurs",
    family_office: "Family Office",
    autre: "Autre"
};

const TICKETS = {
    moins_25k: "Moins de 25 000 €",
    "25k_100k": "25 000 € - 100 000 €",
    "100k_500k": "100 000 € - 500 000 €",
    "500k_1m": "500 000 € - 1 M€",
    plus_1m: "Plus de 1 M€",
    aucune_idee: "Je ne sais pas"
};

const CHAMPS_MODIFIABLES = {
    communs: ["nomComplet", "ville", "lienLinkedIn"],
    fondateur: ["nomStartup", "stadeStartup", "secteurStartup", "presentationProjet", "siteWeb"],
    investisseur: ["typeInvestisseur", "secteursPreferes", "stadesPreferes", "ticketHabituel"]
};

// --- Éléments ------------------------------------------------------

const $ = id => document.getElementById(id);

const vue = $("vue-profil");
const edition = $("edition-profil");
const form = $("formulaire-profil");
const boutonModifier = $("bouton-modifier");
const boutonEnregistrer = $("bouton-enregistrer");
const message = $("message-profil");

let utilisateur = null;
let profil = null;

// --- Outils --------------------------------------------------------

function lienSur(url) {
    return /^https?:\/\//i.test(url ?? "") ? url : null;
}

function afficherMessage(texte, type = "succes") {
    message.textContent = texte;
    message.className = `message-profil ${type}`;
    message.hidden = false;
}

function remplirSelect(select, options, valeur) {
    select.replaceChildren(new Option("Choisir...", ""));
    for (const [cle, libelle] of Object.entries(options)) {
        select.add(new Option(libelle, cle));
    }
    select.value = valeur ?? "";
}

function remplirCases(conteneur, nom, cles, libelles, cochees = []) {
    conteneur.replaceChildren();
    for (const cle of cles) {
        const label = document.createElement("label");
        const caseACocher = document.createElement("input");
        caseACocher.type = "checkbox";
        caseACocher.name = nom;
        caseACocher.value = cle;
        caseACocher.checked = cochees.includes(cle);
        label.append(caseACocher, " ", libelles[cle]);
        conteneur.append(label);
    }
}

function dateLisible(valeur) {
    const date = valeur?.toDate?.();
    return date
        ? date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })
        : "-";
}

// --- Affichage -----------------------------------------------------

function ajouterInfo(liste, titre, valeur, lien = null) {
    const ligne = document.createElement("div");
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");

    dt.textContent = titre;

    if (lien) {
        const a = document.createElement("a");
        a.href = lien;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = valeur;
        dd.append(a);
    } else {
        dd.textContent = valeur || "Non renseigné";
        if (!valeur) dd.classList.add("vide");
    }

    ligne.append(dt, dd);
    liste.append(ligne);
}

function afficherProfil() {
    const p = profil;
    const nom = p.nomComplet || utilisateur.displayName || "Mon profil";
    const estFondateur = p.typeProfil === "fondateur";

    $("profil-nom").textContent = nom;
    $("profil-avatar").textContent = nom.charAt(0).toUpperCase();
    $("profil-sous-titre").textContent =
        (estFondateur ? "Fondateur" : "Investisseur") + (p.ville ? `, ${p.ville}` : "");

    const liste = $("liste-infos");
    liste.replaceChildren();

    ajouterInfo(liste, "Ville", p.ville);
    ajouterInfo(liste, "LinkedIn", p.lienLinkedIn ? "Voir le profil" : "", lienSur(p.lienLinkedIn));

    if (estFondateur) {
        $("titre-informations").textContent = "Votre startup";
        ajouterInfo(liste, "Startup", p.nomStartup);
        ajouterInfo(liste, "Stade", STADES[p.stadeStartup]);
        ajouterInfo(liste, "Secteur", SECTEURS[p.secteurStartup]);
        ajouterInfo(liste, "Site web", p.siteWeb, lienSur(p.siteWeb));
        ajouterInfo(liste, "Présentation", p.presentationProjet);
    } else {
        $("titre-informations").textContent = "Vos préférences";
        ajouterInfo(liste, "Type d'investisseur", TYPES_INVESTISSEUR[p.typeInvestisseur]);
        ajouterInfo(liste, "Ticket habituel", TICKETS[p.ticketHabituel]);
        ajouterInfo(liste, "Secteurs préférés",
            (p.secteursPreferes ?? []).map(s => SECTEURS[s]).filter(Boolean).join(", "));
        ajouterInfo(liste, "Stades préférés",
            (p.stadesPreferes ?? []).map(s => STADES[s]).filter(Boolean).join(", "));
    }

    $("compte-email").textContent = utilisateur.email ?? "-";
    $("compte-date").textContent = dateLisible(p.dateActivation);
}

// --- Modification --------------------------------------------------

function ouvrirEdition() {
    const p = profil;

    form.nomComplet.value = p.nomComplet ?? "";
    form.ville.value = p.ville ?? "";
    form.lienLinkedIn.value = p.lienLinkedIn ?? "";

    form.querySelectorAll(".groupe-type").forEach(groupe => {
        groupe.hidden = groupe.dataset.type !== p.typeProfil;
    });

    if (p.typeProfil === "fondateur") {
        form.nomStartup.value = p.nomStartup ?? "";
        form.siteWeb.value = p.siteWeb ?? "";
        form.presentationProjet.value = p.presentationProjet ?? "";
        remplirSelect(form.stadeStartup, STADES, p.stadeStartup);
        remplirSelect(form.secteurStartup, SECTEURS, p.secteurStartup);
    } else {
        remplirSelect(form.typeInvestisseur, TYPES_INVESTISSEUR, p.typeInvestisseur);
        remplirSelect(form.ticketHabituel, TICKETS, p.ticketHabituel);
        remplirCases($("cases-secteurs"), "secteursPreferes", SECTEURS_PREFERES, SECTEURS, p.secteursPreferes);
        remplirCases($("cases-stades"), "stadesPreferes", Object.keys(STADES), STADES, p.stadesPreferes);
    }

    message.hidden = true;
    vue.hidden = true;
    edition.hidden = false;
    boutonModifier.hidden = true;
    form.nomComplet.focus();
}

function fermerEdition() {
    vue.hidden = false;
    edition.hidden = true;
    boutonModifier.hidden = false;
}

function lireFormulaire() {
    const donnees = {};
    const champs = [...CHAMPS_MODIFIABLES.communs, ...CHAMPS_MODIFIABLES[profil.typeProfil]];

    for (const champ of champs) {
        if (champ === "secteursPreferes" || champ === "stadesPreferes") {
            donnees[champ] = [...form.querySelectorAll(`input[name="${champ}"]:checked`)].map(c => c.value);
        } else {
            donnees[champ] = form.elements[champ].value.trim();
        }
    }
    return donnees;
}

function erreurFormulaire(donnees) {
    if (!donnees.nomComplet) return "Veuillez saisir votre nom complet.";
    if (donnees.lienLinkedIn && !lienSur(donnees.lienLinkedIn)) {
        return "Le lien LinkedIn doit commencer par https://";
    }
    if (donnees.siteWeb && !lienSur(donnees.siteWeb)) {
        return "Le site web doit commencer par https://";
    }
    return null;
}

async function enregistrer(event) {
    event.preventDefault();

    const donnees = lireFormulaire();
    const erreur = erreurFormulaire(donnees);
    if (erreur) {
        afficherMessage(erreur, "erreur");
        return;
    }

    // N'envoie que ce qui a changé.
    const modifications = {};
    for (const [champ, valeur] of Object.entries(donnees)) {
        if (JSON.stringify(valeur) !== JSON.stringify(profil[champ] ?? (Array.isArray(valeur) ? [] : ""))) {
            modifications[champ] = valeur;
        }
    }

    if (Object.keys(modifications).length === 0) {
        fermerEdition();
        return;
    }

    boutonEnregistrer.disabled = true;
    boutonEnregistrer.textContent = "Enregistrement...";

    try {
        await updateDoc(doc(db, "users", utilisateur.uid), {
            ...modifications,
            dateMiseAJour: serverTimestamp()
        });

        if (modifications.nomComplet) {
            await updateProfile(utilisateur, { displayName: modifications.nomComplet });
            $("nom-profil").textContent = modifications.nomComplet;
            $("avatar-profil").textContent = modifications.nomComplet.charAt(0).toUpperCase();
        }

        Object.assign(profil, modifications);
        afficherProfil();
        fermerEdition();
        afficherMessage("Votre profil a été mis à jour.");

    } catch (error) {
        console.error("Erreur d'enregistrement du profil :", error.code, error);
        afficherMessage("Impossible d'enregistrer vos modifications. Veuillez réessayer.", "erreur");
    } finally {
        boutonEnregistrer.disabled = false;
        boutonEnregistrer.textContent = "Enregistrer";
    }
}

// --- Démarrage -----------------------------------------------------

boutonModifier.addEventListener("click", ouvrirEdition);
$("bouton-annuler").addEventListener("click", () => {
    message.hidden = true;
    fermerEdition();
});
form.addEventListener("submit", enregistrer);

// L'accès est vérifié par protectionPage.js ; ici on charge seulement les données.
onAuthStateChanged(auth, async user => {
    if (!user) return;
    utilisateur = user;

    try {
        const snapshot = await getDoc(doc(db, "users", user.uid));
        if (!snapshot.exists()) return;

        profil = snapshot.data();
        afficherProfil();
        boutonModifier.hidden = false;
    } catch (error) {
        console.error("Erreur de chargement du profil :", error.code, error);
        afficherMessage("Impossible de charger votre profil. Veuillez actualiser la page.", "erreur");
        boutonModifier.hidden = true;
    }
});
