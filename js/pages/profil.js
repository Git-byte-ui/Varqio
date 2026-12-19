// Page « Mon profil » : affiche et modifie le document users/{uid}.
//
// Seuls les champs listés dans CHAMPS_MODIFIABLES sont envoyés. Les règles
// Firestore refusent toute autre modification (statut, type de profil, email...).

import { auth, db } from "../core/firebase.js";
import { publierProfil } from "../core/profilPublic.js";
import { afficherCompletion } from "../core/completion.js";
import { chargerCouverture, reduireImage } from "../core/couverture.js";
import { COULEURS, SECTEURS, STADES, TICKETS, TYPES_INVESTISSEUR, appliquerCouleur } from "../core/libelles.js";
import {
    onAuthStateChanged,
    updateProfile
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
    doc,
    getDoc,
    serverTimestamp,
    writeBatch
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// Secteurs proposés aux investisseurs à l'inscription.
const SECTEURS_PREFERES = ["saas_b2b", "fintech", "sante", "climat_impact", "deeptech_ia", "autre"];

const CHAMPS_MODIFIABLES = {
    communs: ["nomComplet", "ville", "lienLinkedIn", "couleurProfil"],
    fondateur: ["nomStartup", "stadeStartup", "secteurStartup", "presentationProjet", "siteWeb",
        "accroche", "montantRecherche", "tailleEquipe", "traction", "anneeCreation"],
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
let nouvelleImage;  // undefined : inchangée, null : à retirer, texte : à enregistrer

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

function remplirCouleurs(couleurActuelle) {
    $("choix-couleurs").replaceChildren(...Object.entries(COULEURS).map(([cle, couleur]) => {
        const label = document.createElement("label");
        const radio = document.createElement("input");
        const pastille = document.createElement("span");
        label.title = couleur.nom;
        radio.type = "radio";
        radio.name = "couleurProfil";
        radio.value = cle;
        radio.checked = cle === couleurActuelle;
        radio.setAttribute("aria-label", couleur.nom);
        radio.addEventListener("change", () => appliquerCouleur($("profil-avatar"), cle));
        pastille.style.background = couleur.fond;
        label.append(radio, pastille);
        return label;
    }));
}

function montrerImage(element, source) {
    element.hidden = !source;
    if (source) element.src = source;
    else element.removeAttribute("src");
}

async function imageActuelle() {
    return profil.imageStartup ? chargerCouverture(utilisateur.uid, profil.imageStartup) : null;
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
    appliquerCouleur($("profil-avatar"), p.couleurProfil);
    afficherCompletion($("completion-profil"), p, utilisateur.uid);
    imageActuelle().then(image => montrerImage($("profil-image"), image));
    $("note-visibilite").textContent = estFondateur
        ? "Les autres membres voient ces informations dans Explorer, sauf votre LinkedIn."
        : "Les autres membres voient votre nom, votre ville et votre type d'investisseur.";
    $("profil-sous-titre").textContent =
        (estFondateur ? "Fondateur" : "Investisseur") + (p.ville ? `, ${p.ville}` : "");

    const liste = $("liste-infos");
    liste.replaceChildren();

    ajouterInfo(liste, "Ville", p.ville);
    ajouterInfo(liste, "LinkedIn", p.lienLinkedIn ? "Voir le profil" : "", lienSur(p.lienLinkedIn));

    if (estFondateur) {
        $("titre-informations").textContent = "Votre startup";
        ajouterInfo(liste, "Startup", p.nomStartup);
        ajouterInfo(liste, "Accroche", p.accroche);
        ajouterInfo(liste, "Stade", STADES[p.stadeStartup]);
        ajouterInfo(liste, "Secteur", SECTEURS[p.secteurStartup]);
        ajouterInfo(liste, "Site web", p.siteWeb, lienSur(p.siteWeb));
        ajouterInfo(liste, "Année de création", p.anneeCreation);
        ajouterInfo(liste, "Montant recherché", p.montantRecherche);
        ajouterInfo(liste, "Taille de l'équipe", p.tailleEquipe);
        ajouterInfo(liste, "Premiers résultats", p.traction);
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

function ouvrirEdition(champ = "nomComplet") {
    const p = profil;

    form.nomComplet.value = p.nomComplet ?? "";
    form.ville.value = p.ville ?? "";
    form.lienLinkedIn.value = p.lienLinkedIn ?? "";
    remplirCouleurs(p.couleurProfil);

    form.querySelectorAll(".groupe-type").forEach(groupe => {
        groupe.hidden = groupe.dataset.type !== p.typeProfil;
    });

    if (p.typeProfil === "fondateur") {
        for (const nom of ["nomStartup", "siteWeb", "presentationProjet", "accroche",
            "montantRecherche", "tailleEquipe", "traction", "anneeCreation"]) {
            form.elements[nom].value = p[nom] ?? "";
        }
        nouvelleImage = undefined;
        $("champ-image").value = "";
        imageActuelle().then(image => {
            if (nouvelleImage === undefined) afficherApercu(image);
        });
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

    const cible = champ === "imageStartup" ? $("champ-image") : form.elements[champ];
    const element = cible instanceof RadioNodeList ? cible[0] : cible;
    (element ?? form.nomComplet).focus();
}

function afficherApercu(image) {
    montrerImage($("apercu-image"), image);
    $("bouton-retirer-image").hidden = !image;
}

async function choisirImage() {
    const fichier = $("champ-image").files[0];
    if (!fichier) return;

    // Une grande photo peut prendre un instant : pas d'enregistrement avant la fin.
    $("champ-image").disabled = true;
    boutonEnregistrer.disabled = true;
    boutonEnregistrer.textContent = "Préparation de l'image...";

    try {
        nouvelleImage = await reduireImage(fichier);
        afficherApercu(nouvelleImage);
        message.hidden = true;
    } catch (error) {
        console.error("Erreur de lecture de l'image :", error);
        $("champ-image").value = "";
        afficherMessage("Cette image ne peut pas être utilisée. Essayez un fichier JPG ou PNG.", "erreur");
    } finally {
        $("champ-image").disabled = false;
        boutonEnregistrer.disabled = false;
        boutonEnregistrer.textContent = "Enregistrer";
    }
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
    if (donnees.anneeCreation && !/^(19|20)\d{2}$/.test(donnees.anneeCreation)) {
        return "L'année de création doit comporter quatre chiffres, par exemple 2024.";
    }
    return null;
}

async function enregistrer(event) {
    event.preventDefault();

    const donnees = lireFormulaire();
    const erreur = erreurFormulaire(donnees);
    if (erreur) {
        afficherMessage(erreur, "erreur");
        message.scrollIntoView({ block: "center" });
        return;
    }

    // N'envoie que ce qui a changé.
    const modifications = {};
    for (const [champ, valeur] of Object.entries(donnees)) {
        if (JSON.stringify(valeur) !== JSON.stringify(profil[champ] ?? (Array.isArray(valeur) ? [] : ""))) {
            modifications[champ] = valeur;
        }
    }

    // imageStartup change à chaque image, pour que les autres pages la rechargent.
    if (profil.typeProfil === "fondateur" && nouvelleImage !== undefined) {
        modifications.imageStartup = nouvelleImage ? String(Date.now()) : "";
    }

    if (Object.keys(modifications).length === 0) {
        fermerEdition();
        return;
    }

    boutonEnregistrer.disabled = true;
    boutonEnregistrer.textContent = "Enregistrement...";

    try {
        const lot = writeBatch(db);
        lot.update(doc(db, "users", utilisateur.uid), {
            ...modifications,
            dateMiseAJour: serverTimestamp()
        });
        if (modifications.imageStartup !== undefined) {
            const couvertureRef = doc(db, "couvertures", utilisateur.uid);
            if (nouvelleImage) lot.set(couvertureRef, { image: nouvelleImage });
            else lot.delete(couvertureRef);
        }
        await lot.commit();

        if (modifications.nomComplet) {
            await updateProfile(utilisateur, { displayName: modifications.nomComplet });
            $("nom-profil").textContent = modifications.nomComplet;
            $("avatar-profil").textContent = modifications.nomComplet.charAt(0).toUpperCase();
        }

        Object.assign(profil, modifications);
        await publierProfil(utilisateur.uid, profil);
        afficherProfil();
        appliquerCouleur($("avatar-profil"), profil.couleurProfil);
        fermerEdition();
        afficherMessage("Votre profil a été mis à jour.");
        window.scrollTo({ top: 0 });

    } catch (error) {
        console.error("Erreur d'enregistrement du profil :", error.code, error);
        afficherMessage("Impossible d'enregistrer vos modifications. Veuillez réessayer.", "erreur");
    } finally {
        boutonEnregistrer.disabled = false;
        boutonEnregistrer.textContent = "Enregistrer";
    }
}

// --- Démarrage -----------------------------------------------------

boutonModifier.addEventListener("click", () => ouvrirEdition());
$("champ-image").addEventListener("change", choisirImage);
$("bouton-retirer-image").addEventListener("click", () => {
    nouvelleImage = null;
    $("champ-image").value = "";
    afficherApercu(null);
});
$("completion-profil").addEventListener("click", event => {
    const lien = event.target.closest("[data-champ]");
    if (!lien) return;
    event.preventDefault();
    ouvrirEdition(lien.dataset.champ);
});
$("bouton-annuler").addEventListener("click", () => {
    message.hidden = true;
    appliquerCouleur($("profil-avatar"), profil.couleurProfil);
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

        // profil.html?modifier=accroche ouvre directement ce champ.
        const champ = new URLSearchParams(location.search).get("modifier");
        if (champ) {
            history.replaceState(null, "", location.pathname);
            ouvrirEdition(champ);
        }
    } catch (error) {
        console.error("Erreur de chargement du profil :", error.code, error);
        afficherMessage("Impossible de charger votre profil. Veuillez actualiser la page.", "erreur");
        boutonModifier.hidden = true;
    }
});
