// Page Explorer : les startups des fondateurs inscrits, en deux modes
//   - « Fil »    : flux continu de publications, comme un fil Instagram
//   - « Grille » : recherche et filtres
//
// Les startups viennent de la collection publique « profils ». Elles sont lues
// en une fois, puis affichées par lots au fil du défilement.
// « Je suis intéressé » (investisseurs seulement) envoie une demande de contact
// au fondateur : voir js/core/conversations.js et la messagerie.

import { db } from "../core/firebase.js";
import { profilPret } from "../core/protectionPage.js";
import { chargerCouverture } from "../core/couverture.js";
import { annulerDemande, ecouterConversations, envoyerDemande } from "../core/conversations.js";
import { SECTEURS as LIBELLES_SECTEURS, STADES, couleurDe } from "../core/libelles.js";
import {
    collection,
    getDocs,
    limit,
    query,
    where
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// Dégradé de l'image par défaut, quand le fondateur n'en a pas ajouté.
const DEGRADES = {
    saas_b2b: ["#0F4310", "#2F6B30"],
    fintech: ["#22385A", "#4D6E9E"],
    sante: ["#5A2238", "#9E4D6E"],
    climat_impact: ["#0A2F0C", "#4F8A3C"],
    deeptech_ia: ["#14170F", "#3D4A6B"],
    commerce_consommation: ["#6B4A1F", "#B07D3A"],
    industrie_mobilite: ["#2B3A42", "#5C7A85"],
    autre: ["#3A3A3A", "#6E6E6E"],
};

const SECTEURS = Object.fromEntries(Object.entries(LIBELLES_SECTEURS)
    .map(([cle, libelle]) => [cle, { libelle, degrade: DEGRADES[cle] }]));

const TAILLE_LOT = 5;
const STARTUPS_MAX = 200;

// --- Données ---------------------------------------------------------

let uid = null;
let estInvestisseur = false;
let investisseur = { secteursPreferes: [], stadesPreferes: [] };
let startups = [];
let sauvegardes = new Set();

// uid du fondateur -> conversation (demande, acceptee ou refusee)
let demandes = new Map();
const envoisEnCours = new Set();

async function chargerStartups() {
    const resultat = await getDocs(query(
        collection(db, "profils"),
        where("typeProfil", "==", "fondateur"),
        limit(STARTUPS_MAX)
    ));
    return resultat.docs.map(d => {
        const p = d.data();
        return {
            ...p,
            id: d.id,
            nomComplet: p.nomComplet || "Fondateur",
            nomStartup: p.nomStartup || `Projet de ${p.nomComplet || "fondateur"}`,
            dateAjout: p.dateActivation?.toMillis?.() ?? 0,
        };
    });
}

// --- État ------------------------------------------------------------

const etat = {
    // ?mode=grille ou ?mode=fil dans l'adresse, sinon le dernier mode utilisé
    mode: ["fil", "grille"].find(m => m === new URLSearchParams(location.search).get("mode"))
        || localStorage.getItem("varqio-explorer-mode") || "fil",
    recherche: "",
    secteurs: new Set(),
    stades: new Set(),
    ville: "",
    tri: "pertinence",
    seulementCriteres: false,
    resultats: [],
    grille: { affichees: 0 },
    fil: { affichees: 0 },
};

// Les startups gardées restent dans ce navigateur.
function ensembleStocke(cle) {
    const ensemble = new Set(JSON.parse(localStorage.getItem(cle) || "[]"));
    ensemble.basculer = id => {
        ensemble.has(id) ? ensemble.delete(id) : ensemble.add(id);
        localStorage.setItem(cle, JSON.stringify([...ensemble]));
        return ensemble.has(id);
    };
    return ensemble;
}

// --- Éléments ---------------------------------------------------------

const $ = id => document.getElementById(id);
const el = {
    explorer: $("explorer"),
    boutonsMode: document.querySelectorAll(".bouton-mode"),
    vueGrille: $("vue-grille"),
    vueFil: $("vue-fil"),
    recherche: $("recherche"),
    secteurs: $("filtre-secteur"),
    stades: $("filtre-stade"),
    ville: $("filtre-ville"),
    tri: $("tri"),
    criteres: $("filtre-criteres"),
    criteresFil: $("filtre-criteres-fil"),
    reinitialiser: $("reinitialiser"),
    compteur: $("compteur"),
    grille: $("grille"),
    aucun: $("aucun-resultat"),
    aucunFil: $("aucun-fil"),
    sentinelleGrille: $("sentinelle-grille"),
    fil: $("fil"),
    sentinelleFil: $("sentinelle-fil"),
    resumeFiltres: $("resume-filtres"),
    criteresInvestisseur: $("criteres-investisseur"),
    pucesFil: $("puces-fil"),
    listeGardees: $("liste-gardees"),
    fiche: $("fiche"),
    contenuFiche: $("contenu-fiche"),
    fermerFiche: $("fermer-fiche"),
    toast: $("toast"),
};

// --- Outils ---------------------------------------------------------------

// Les textes viennent des utilisateurs : toujours les échapper, guillemets
// compris, car ils servent aussi dans des attributs HTML.
const ENTITES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
function echapper(texte) {
    return String(texte ?? "").replace(/[&<>"']/g, c => ENTITES[c]);
}

function normaliser(texte) {
    return (texte || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function initiales(nom) {
    return nom.trim().split(/\s+/).map(m => m[0] ?? "").join("").slice(0, 2).toUpperCase();
}

const secteur = s => SECTEURS[s.secteurStartup] || SECTEURS.autre;
const trouver = id => startups.find(s => s.id === id);

function score(s) {
    let n = 0;
    if (investisseur.secteursPreferes.includes(s.secteurStartup)) n += 2;
    if (investisseur.stadesPreferes.includes(s.stadeStartup)) n += 1;
    return n;
}

const correspond = s => score(s) === 3;

const statutDemande = id => demandes.get(id)?.statut ?? "aucune";

function depuis(date) {
    if (!date) return "";
    const jours = Math.floor((Date.now() - date) / 86400000);
    if (jours < 1) return "Ajoutée aujourd'hui";
    if (jours === 1) return "Ajoutée hier";
    if (jours < 7) return `Ajoutée il y a ${jours} jours`;
    const semaines = Math.round(jours / 7);
    return `Ajoutée il y a ${semaines} semaine${semaines > 1 ? "s" : ""}`;
}

let minuterieToast;
function toast(message) {
    el.toast.textContent = message;
    el.toast.classList.add("visible");
    clearTimeout(minuterieToast);
    minuterieToast = setTimeout(() => el.toast.classList.remove("visible"), 2200);
}

// --- Filtres ----------------------------------------------------------

// Les puces de la grille et celles de la colonne du fil partagent le même
// état : cliquer l'une met l'autre à jour.
function creerPuces(conteneur, groupe, options, ensemble) {
    Object.entries(options).forEach(([valeur, info]) => {
        const puce = document.createElement("button");
        puce.type = "button";
        puce.className = "puce";
        puce.dataset.groupe = groupe;
        puce.dataset.valeur = valeur;
        puce.textContent = typeof info === "string" ? info : info.libelle;
        puce.setAttribute("aria-pressed", "false");
        puce.addEventListener("click", () => {
            ensemble.has(valeur) ? ensemble.delete(valeur) : ensemble.add(valeur);
            synchroniserPuces();
            rafraichir();
        });
        conteneur.appendChild(puce);
    });
}

function synchroniserPuces() {
    const ensembles = { secteur: etat.secteurs, stade: etat.stades };
    document.querySelectorAll(".puce").forEach(p => {
        p.setAttribute("aria-pressed", String(ensembles[p.dataset.groupe].has(p.dataset.valeur)));
    });
}

function remplirVilles() {
    [...new Set(startups.map(s => s.ville).filter(Boolean))].sort().forEach(ville => {
        el.ville.add(new Option(ville, ville));
    });
}

function filtrer() {
    const recherche = normaliser(etat.recherche);

    const resultat = startups.filter(s => {
        if (etat.secteurs.size && !etat.secteurs.has(s.secteurStartup)) return false;
        if (etat.stades.size && !etat.stades.has(s.stadeStartup)) return false;
        if (etat.ville && s.ville !== etat.ville) return false;
        if (etat.seulementCriteres && !correspond(s)) return false;
        if (recherche) {
            const texte = normaliser([s.nomStartup, s.nomComplet, s.accroche, s.presentationProjet, s.ville].filter(Boolean).join(" "));
            if (!texte.includes(recherche)) return false;
        }
        return true;
    });

    const tris = {
        pertinence: (a, b) => score(b) - score(a) || b.dateAjout - a.dateAjout,
        recent: (a, b) => b.dateAjout - a.dateAjout,
        nom: (a, b) => a.nomStartup.localeCompare(b.nomStartup, "fr"),
    };
    return resultat.sort(tris[etat.tri]);
}

function nombreFiltresActifs() {
    return etat.secteurs.size + etat.stades.size + (etat.ville ? 1 : 0)
        + (etat.seulementCriteres ? 1 : 0) + (etat.recherche ? 1 : 0);
}

// Recalcule les résultats et repart du début dans les deux modes.
function rafraichir() {
    etat.resultats = filtrer();

    const n = etat.resultats.length;
    el.compteur.textContent = `${n} startup${n > 1 ? "s" : ""} trouvée${n > 1 ? "s" : ""}`;
    el.aucun.hidden = el.aucunFil.hidden = n > 0;
    const [titre, texte] = startups.length
        ? ["Aucune startup ne correspond.", "Essayez d'élargir vos filtres ou de modifier votre recherche."]
        : ["Pas encore de startup.", "Les projets apparaîtront ici dès que les premiers fondateurs auront rejoint le réseau."];
    [el.aucun, el.aucunFil].forEach(vide => {
        vide.querySelector("h3").textContent = titre;
        vide.querySelector("p").textContent = texte;
    });

    const actifs = nombreFiltresActifs();
    el.resumeFiltres.innerHTML = actifs
        ? `${n} startup${n > 1 ? "s" : ""}, ${actifs} filtre${actifs > 1 ? "s" : ""} actif${actifs > 1 ? "s" : ""}. <button type="button" class="lien-filtres" data-aller="grille">Modifier</button>`
        : `${n} startup${n > 1 ? "s" : ""} à découvrir. <button type="button" class="lien-filtres" data-aller="grille"><i class="fa-solid fa-sliders"></i> Recherche et filtres</button>`;

    el.grille.innerHTML = "";
    Object.assign(etat.grille, { affichees: 0 });
    el.fil.innerHTML = "";
    Object.assign(etat.fil, { affichees: 0 });

    chargerSuite("grille");
    chargerSuite("fil");
}

// --- Rendu ---------------------------------------------------------------

function etiquettesHTML(s) {
    return [
        SECTEURS[s.secteurStartup] && `<span class="etiquette">${echapper(secteur(s).libelle)}</span>`,
        STADES[s.stadeStartup] && `<span class="etiquette etiquette-stade">${echapper(STADES[s.stadeStartup])}</span>`,
    ].filter(Boolean).join("");
}

function logoHTML(s, classe = "") {
    const { fond, texte } = couleurDe(s.couleurProfil);
    return `<span class="logo-startup ${classe}" style="background:${fond};color:${texte}">${echapper(initiales(s.nomStartup))}</span>`;
}

// Image par défaut : les initiales sur la couleur du secteur.
function imageParDefaut(s) {
    const [a, b] = secteur(s).degrade;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice">
        <defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
        <rect width="800" height="500" fill="url(#g)"/>
        <text x="400" y="262" fill="#fff" fill-opacity=".9" font-family="sans-serif" font-size="130" font-weight="700"
              text-anchor="middle" dominant-baseline="middle">${echapper(initiales(s.nomStartup))}</text></svg>`;
    return "data:image/svg+xml," + encodeURIComponent(svg);
}

// L'image du fondateur remplace celle par défaut une fois chargée.
function imageHTML(s, classe = "") {
    const aCharger = s.imageStartup ? `data-couverture="${echapper(s.id)}"` : "";
    return `<img class="${classe}" src="${echapper(imageParDefaut(s))}" ${aCharger} alt="" draggable="false">`;
}

function chargerImages(conteneur) {
    conteneur.querySelectorAll("img[data-couverture]").forEach(async img => {
        const id = img.dataset.couverture;
        img.removeAttribute("data-couverture");
        const image = await chargerCouverture(id, trouver(id).imageStartup);
        if (image) img.src = image;
    });
}

function auteurHTML(s) {
    return echapper([s.nomComplet, s.ville].filter(Boolean).join(", "));
}

function datesHTML(s) {
    const dates = [depuis(s.dateAjout), s.anneeCreation && `fondée en ${s.anneeCreation}`].filter(Boolean).join(", ");
    return echapper(dates.charAt(0).toUpperCase() + dates.slice(1));
}

// Les chiffres sont facultatifs : seuls ceux qui sont remplis s'affichent.
function chiffresHTML(s, classe = "") {
    const chiffres = [
        ["Recherche", s.montantRecherche],
        ["Équipe", s.tailleEquipe && `${s.tailleEquipe} pers.`],
        ["Traction", s.traction],
    ].filter(([, valeur]) => valeur);
    if (!chiffres.length) return "";
    return `
        <dl class="chiffres ${classe}">
            ${chiffres.map(([titre, valeur]) => `<div><dt>${titre}</dt><dd>${echapper(valeur)}</dd></div>`).join("")}
        </dl>`;
}

// Bouton d'intérêt, selon l'avancement de la demande.
const BOUTONS_INTERET = {
    aucune:   { icone: "fa-regular fa-heart",   fil: "Intéressé ?",     fiche: "Je suis intéressé" },
    demande:  { icone: "fa-solid fa-heart",     fil: "Demande envoyée", fiche: "Demande envoyée (annuler)" },
    acceptee: { icone: "fa-solid fa-message",   fil: "Discuter",        fiche: "Ouvrir la discussion" },
    refusee:  { icone: "fa-regular fa-heart",   fil: "Non retenue",     fiche: "Demande non retenue" },
};

function statutHTML(id) {
    const statut = statutDemande(id);
    if (statut === "aucune") return "";
    return `<i class="${BOUTONS_INTERET[statut].icone}"></i> ${BOUTONS_INTERET[statut].fil}`;
}

// Carte de la grille
function carteHTML(s) {
    return `
        <article class="carte-startup apparition" data-id="${echapper(s.id)}" tabindex="0" role="button"
                 aria-label="Voir la fiche de ${echapper(s.nomStartup)}">
            <div class="vignette">
                ${imageHTML(s)}
                ${correspond(s) ? `<span class="badge-criteres badge-clair"><i class="fa-solid fa-check"></i> Vos critères</span>` : ""}
            </div>
            <div class="contenu-carte">
                <div class="haut-carte">
                    ${logoHTML(s)}
                    <div>
                        <h3>${echapper(s.nomStartup)}</h3>
                        <p class="fondateur-startup">par ${auteurHTML(s)}</p>
                    </div>
                </div>
                <p class="presentation-startup">${echapper(s.accroche || s.presentationProjet)}</p>
                <div class="etiquettes">${etiquettesHTML(s)}</div>
                <div class="bas-carte">
                    <span class="date-ajout">${depuis(s.dateAjout)}</span>
                    <span class="statut-interet">${statutHTML(s.id)}</span>
                </div>
            </div>
        </article>`;
}

// Publication du fil
function publicationHTML(s) {
    const statut = statutDemande(s.id);
    const garde = sauvegardes.has(s.id);
    return `
        <article class="publication apparition" data-id="${echapper(s.id)}">
            <header class="entete-publication">
                ${logoHTML(s)}
                <div class="identite-publication">
                    <strong>${echapper(s.nomStartup)}</strong>
                    <span>${auteurHTML(s)}</span>
                </div>
                ${correspond(s) ? `<span class="badge-criteres"><i class="fa-solid fa-check"></i> Vos critères</span>` : ""}
            </header>

            <div class="image-publication" data-double-clic>
                ${imageHTML(s)}
                ${STADES[s.stadeStartup] ? `<span class="stade-image">${echapper(STADES[s.stadeStartup])}</span>` : ""}
                <i class="fa-solid fa-heart coeur-eclat" aria-hidden="true"></i>
            </div>

            <div class="actions-publication">
                ${estInvestisseur ? `
                <button type="button" class="action ${statut === "aucune" || statut === "refusee" ? "" : "actif"}" data-action="interet">
                    <i class="${BOUTONS_INTERET[statut].icone}"></i>
                    <span>${BOUTONS_INTERET[statut].fil}</span>
                </button>` : ""}
                <button type="button" class="action" data-action="fiche" title="Voir la fiche">
                    <i class="fa-regular fa-file-lines"></i>
                    <span>Fiche</span>
                </button>
                <button type="button" class="action action-garder ${garde ? "actif" : ""}" data-action="sauvegarde"
                        aria-pressed="${garde}" title="Garder pour plus tard">
                    <i class="fa-${garde ? "solid" : "regular"} fa-bookmark"></i>
                </button>
            </div>

            <div class="corps-publication">
                ${s.accroche ? `<p class="accroche">${echapper(s.accroche)}</p>` : ""}
                ${s.presentationProjet ? `<p class="presentation-fil">${echapper(s.presentationProjet)}</p>` : ""}
                ${chiffresHTML(s)}
                <div class="etiquettes">${etiquettesHTML(s)}</div>
                <span class="date-ajout">${datesHTML(s)}</span>
            </div>
        </article>`;
}

// --- Chargement par lots (défilement infini) ----------------------------

const VUES = {
    grille: { conteneur: () => el.grille, sentinelle: () => el.sentinelleGrille, rendu: carteHTML, fin: ".fin-liste" },
    fil:    { conteneur: () => el.fil,    sentinelle: () => el.sentinelleFil,    rendu: publicationHTML, fin: ".fin-fil" },
};

function chargerSuite(mode) {
    const v = VUES[mode];
    const e = etat[mode];
    if (e.affichees >= etat.resultats.length) return majSentinelle(mode);

    const lot = etat.resultats.slice(e.affichees, e.affichees + TAILLE_LOT);
    v.conteneur().insertAdjacentHTML("beforeend", lot.map(v.rendu).join(""));
    e.affichees += lot.length;
    majSentinelle(mode);
    if (etat.mode === mode) chargerImages(v.conteneur());

    // Si la page n'est pas encore remplie, on charge le lot suivant.
    requestAnimationFrame(() => {
        const r = v.sentinelle().getBoundingClientRect();
        if (etat.mode === mode && r.top < window.innerHeight + 400) chargerSuite(mode);
    });
}

function majSentinelle(mode) {
    const v = VUES[mode];
    const e = etat[mode];
    const fini = e.affichees >= etat.resultats.length;
    v.sentinelle().querySelector(".chargement").hidden = fini;
    v.sentinelle().querySelector(v.fin).hidden = !(fini && etat.resultats.length > 0);
}

const observateur = new IntersectionObserver(entrees => {
    entrees.forEach(entree => {
        if (!entree.isIntersecting) return;
        const mode = entree.target === el.sentinelleFil ? "fil" : "grille";
        if (etat.mode === mode) chargerSuite(mode);
    });
}, { rootMargin: "600px 0px" });

observateur.observe(el.sentinelleGrille);
observateur.observe(el.sentinelleFil);

// --- Colonne de droite du fil -----------------------------------------------

function afficherCriteres() {
    el.criteresInvestisseur.innerHTML = [
        ...investisseur.secteursPreferes.map(v => `<span class="etiquette">${echapper(SECTEURS[v]?.libelle || v)}</span>`),
        ...investisseur.stadesPreferes.map(v => `<span class="etiquette etiquette-stade">${echapper(STADES[v] || v)}</span>`),
    ].join("");
}

function afficherGardees() {
    const liste = [...sauvegardes].map(trouver).filter(Boolean);
    el.listeGardees.innerHTML = liste.length
        ? liste.map(s => `
            <li>
                <button type="button" class="gardee" data-ouvrir="${echapper(s.id)}">
                    ${imageHTML(s)}
                    <span><strong>${echapper(s.nomStartup)}</strong>${echapper(secteur(s).libelle)}</span>
                </button>
            </li>`).join("")
        : `<li class="vide-gardees">Touchez <i class="fa-regular fa-bookmark"></i> sur une startup pour la retrouver ici.</li>`;
    chargerImages(el.listeGardees);
}

// --- Actions (communes aux deux modes) ----------------------------------

async function basculerInteret(id) {
    if (!estInvestisseur || envoisEnCours.has(id)) return;

    const s = trouver(id);
    const statut = statutDemande(id);

    if (statut === "acceptee") {
        window.location.href = `messagerie.html?avec=${encodeURIComponent(id)}`;
        return;
    }
    if (statut === "refusee") {
        toast(`${s.nomComplet} n'a pas donné suite à votre demande.`);
        return;
    }

    envoisEnCours.add(id);
    try {
        // L'affichage est mis à jour par l'écoute des conversations.
        if (statut === "demande") {
            await annulerDemande(demandes.get(id));
            toast(`Demande annulée pour ${s.nomStartup}.`);
        } else {
            await envoyerDemande(uid, id, `Bonjour, ${s.nomStartup} m'intéresse et j'aimerais échanger avec vous.`);
            toast(`Demande envoyée à ${s.nomComplet}. Vous pourrez discuter dès son accord.`);
        }
    } catch (error) {
        console.error("Erreur d'envoi de la demande :", error.code, error);
        toast("Votre demande n'a pas pu être enregistrée. Veuillez réessayer.");
    } finally {
        envoisEnCours.delete(id);
    }
}

function basculerSauvegarde(id) {
    const s = trouver(id);
    const actif = sauvegardes.basculer(id);
    toast(actif ? `${s.nomStartup} est gardée pour plus tard.` : `${s.nomStartup} retirée de vos startups gardées.`);
    majAffichage(id);
    afficherGardees();
}

// Met à jour tous les endroits où la startup est affichée.
function majAffichage(id) {
    const statut = statutDemande(id);
    const bouton = BOUTONS_INTERET[statut];
    const garde = sauvegardes.has(id);
    const selecteur = CSS.escape(id);

    document.querySelectorAll(`.publication[data-id="${selecteur}"]`).forEach(p => {
        const bI = p.querySelector('[data-action="interet"]');
        if (bI) {
            bI.classList.toggle("actif", statut === "demande" || statut === "acceptee");
            bI.querySelector("i").className = bouton.icone;
            bI.querySelector("span").textContent = bouton.fil;
        }

        const bS = p.querySelector('[data-action="sauvegarde"]');
        bS.classList.toggle("actif", garde);
        bS.setAttribute("aria-pressed", garde);
        bS.querySelector("i").className = `fa-${garde ? "solid" : "regular"} fa-bookmark`;
    });

    document.querySelectorAll(`.carte-startup[data-id="${selecteur}"] .statut-interet`).forEach(span => {
        span.innerHTML = statutHTML(id);
    });

    if (el.fiche.open && el.contenuFiche.dataset.id === id) ouvrirFiche(id);
}

function eclatCoeur(publication) {
    const coeur = publication.querySelector(".coeur-eclat");
    coeur.classList.remove("anime");
    void coeur.offsetWidth; // relance l'animation
    coeur.classList.add("anime");
}

// --- Fiche détaillée --------------------------------------------------

function ouvrirFiche(id) {
    const s = trouver(id);
    if (!s) return;

    const statut = statutDemande(s.id);
    const site = /^https?:\/\//i.test(s.siteWeb ?? "") ? s.siteWeb : null;
    el.contenuFiche.dataset.id = s.id;
    el.contenuFiche.innerHTML = `
        ${imageHTML(s, "image-fiche")}

        <div class="entete-fiche">
            ${logoHTML(s, "grand")}
            <div>
                <h2>${echapper(s.nomStartup)}</h2>
                <p>par ${auteurHTML(s)}${s.anneeCreation ? `, fondée en ${echapper(s.anneeCreation)}` : ""}</p>
            </div>
        </div>

        <div class="etiquettes">
            ${etiquettesHTML(s)}
            ${correspond(s) ? `<span class="badge-criteres"><i class="fa-solid fa-check"></i> Correspond à vos critères</span>` : ""}
        </div>

        ${s.accroche ? `<p class="accroche accroche-fiche">${echapper(s.accroche)}</p>` : ""}

        ${s.presentationProjet ? `<h4>Le projet</h4><p class="texte-fiche">${echapper(s.presentationProjet)}</p>` : ""}

        ${chiffresHTML(s, "chiffres-fiche")}

        ${site ? `<p class="texte-fiche"><a class="lien-site" href="${echapper(site)}" target="_blank" rel="noopener noreferrer">Voir le site web</a></p>` : ""}

        ${estInvestisseur ? `
        <h4>Comment ça marche</h4>
        <p class="texte-fiche">
            Si vous êtes intéressé, ${echapper(s.nomComplet)} reçoit votre demande et peut l'accepter.
            La messagerie s'ouvre seulement quand les deux côtés sont d'accord.
        </p>

        <button type="button" class="bouton-interet ${statut === "aucune" ? "" : "actif"}" data-action="interet"
                ${statut === "refusee" ? "disabled" : ""}>
            <i class="${BOUTONS_INTERET[statut].icone}"></i> ${BOUTONS_INTERET[statut].fiche}
        </button>` : ""}
    `;
    chargerImages(el.contenuFiche);

    if (!el.fiche.open) el.fiche.showModal();
}

// --- Changement de mode -------------------------------------------------

function changerMode(mode) {
    etat.mode = mode;
    localStorage.setItem("varqio-explorer-mode", mode);
    el.explorer.dataset.mode = mode;
    el.vueGrille.hidden = mode !== "grille";
    el.vueFil.hidden = mode !== "fil";
    el.boutonsMode.forEach(b => b.setAttribute("aria-selected", String(b.dataset.mode === mode)));
    chargerSuite(mode);
    chargerImages(VUES[mode].conteneur());
}

// --- Événements ---------------------------------------------------------

el.boutonsMode.forEach(b => b.addEventListener("click", () => changerMode(b.dataset.mode)));

let minuterieRecherche;
el.recherche.addEventListener("input", () => {
    clearTimeout(minuterieRecherche);
    minuterieRecherche = setTimeout(() => {
        etat.recherche = el.recherche.value.trim();
        rafraichir();
    }, 200);
});

el.ville.addEventListener("change", () => { etat.ville = el.ville.value; rafraichir(); });
el.tri.addEventListener("change", () => { etat.tri = el.tri.value; rafraichir(); });

[el.criteres, el.criteresFil].forEach(caseACocher => {
    caseACocher.addEventListener("change", () => {
        etat.seulementCriteres = caseACocher.checked;
        el.criteres.checked = el.criteresFil.checked = etat.seulementCriteres;
        rafraichir();
    });
});

el.reinitialiser.addEventListener("click", () => {
    Object.assign(etat, { recherche: "", ville: "", tri: "pertinence", seulementCriteres: false });
    etat.secteurs.clear();
    etat.stades.clear();
    el.recherche.value = "";
    el.ville.value = "";
    el.tri.value = "pertinence";
    el.criteres.checked = el.criteresFil.checked = false;
    synchroniserPuces();
    rafraichir();
});

// Grille : clic ou Entrée sur une carte
el.grille.addEventListener("click", e => {
    const carte = e.target.closest(".carte-startup");
    if (carte) ouvrirFiche(carte.dataset.id);
});
el.grille.addEventListener("keydown", e => {
    const carte = e.target.closest(".carte-startup");
    if (carte && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        ouvrirFiche(carte.dataset.id);
    }
});

// Fil : boutons d'action
el.fil.addEventListener("click", e => {
    const bouton = e.target.closest("[data-action]");
    const publication = e.target.closest(".publication");
    if (!bouton || !publication) return;

    const id = publication.dataset.id;
    const actions = {
        interet: () => {
            if (statutDemande(id) === "aucune") eclatCoeur(publication);
            basculerInteret(id);
        },
        sauvegarde: () => basculerSauvegarde(id),
        fiche: () => ouvrirFiche(id),
    };
    actions[bouton.dataset.action]?.();
});

// Fil : double-clic sur l'image = intéressé (comme un « j'aime »)
el.fil.addEventListener("dblclick", e => {
    const image = e.target.closest("[data-double-clic]");
    if (!image || !estInvestisseur) return;
    const publication = image.closest(".publication");
    if (statutDemande(publication.dataset.id) !== "aucune") return;
    eclatCoeur(publication);
    basculerInteret(publication.dataset.id);
});

// Liens divers : vers la grille, retour en haut, ouvrir une startup gardée
document.addEventListener("click", e => {
    const lien = e.target.closest("[data-aller], [data-ouvrir]");
    if (!lien) return;
    if (lien.dataset.ouvrir) return ouvrirFiche(lien.dataset.ouvrir);
    if (lien.dataset.aller === "grille") {
        changerMode("grille");
        window.scrollTo({ top: 0 });
        el.recherche.focus();
    } else if (lien.dataset.aller === "haut") {
        window.scrollTo({ top: 0, behavior: "smooth" });
    }
});

// Fiche
el.contenuFiche.addEventListener("click", e => {
    if (e.target.closest('[data-action="interet"]')) basculerInteret(el.contenuFiche.dataset.id);
});
el.fermerFiche.addEventListener("click", () => el.fiche.close());
el.fiche.addEventListener("click", e => { if (e.target === el.fiche) el.fiche.close(); });

// --- Démarrage ---------------------------------------------------------------

creerPuces(el.secteurs, "secteur", SECTEURS, etat.secteurs);
creerPuces(el.stades, "stade", STADES, etat.stades);
creerPuces(el.pucesFil, "secteur", SECTEURS, etat.secteurs);

// Première réponse attendue avant l'affichage, puis mises à jour en temps réel.
function suivreDemandes() {
    return new Promise((resolve, reject) => {
        ecouterConversations(uid, conversations => {
            const precedentes = demandes;
            demandes = new Map(conversations.map(c => [c.participants.find(p => p !== uid), c]));
            new Set([...precedentes.keys(), ...demandes.keys()]).forEach(id => {
                if (precedentes.get(id)?.statut !== demandes.get(id)?.statut) majAffichage(id);
            });
            resolve();
        }, reject);
    });
}

async function demarrer() {
    const { user, profil } = await profilPret;
    uid = user.uid;
    estInvestisseur = profil.typeProfil === "investisseur";
    investisseur = {
        secteursPreferes: profil.secteursPreferes ?? [],
        stadesPreferes: profil.stadesPreferes ?? [],
    };
    sauvegardes = ensembleStocke(`varqio-gardees-${uid}`);
    document.querySelectorAll("[data-investisseur]").forEach(bloc => { bloc.hidden = !estInvestisseur; });

    try {
        [startups] = await Promise.all([chargerStartups(), estInvestisseur ? suivreDemandes() : null]);
    } catch (error) {
        console.error("Erreur de chargement des startups :", error.code, error);
        $("erreur-explorer").hidden = false;
        document.querySelectorAll(".vue").forEach(vue => { vue.hidden = true; });
        return;
    }

    remplirVilles();
    afficherCriteres();
    afficherGardees();
    changerMode(etat.mode);
    rafraichir();
}

demarrer();
