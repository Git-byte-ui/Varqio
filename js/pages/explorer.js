// Page Explorer (côté investisseur) : deux modes
//   - « Fil »    : flux continu de publications, comme un fil Instagram
//   - « Grille » : recherche et filtres
// Les deux chargent les startups par lots au fil du défilement.
// ------------------------------------------------------------------
// DÉMO : les startups ci-dessous sont fictives, et leurs images sont
// dans assets/startups/. En production, chaque fondateur enverra sa
// propre image (Firebase Storage) et les données viendront de la
// collection publique « profils » (jamais « applications », qui
// contient l'email et d'autres données privées). Exemple :
//
//   import { db } from "../core/firebase.js";
//   import { collection, query, where, orderBy, limit, startAfter, getDocs }
//       from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
//
//   const q = query(collection(db, "profils"),
//       where("typeProfil", "==", "fondateur"),
//       orderBy("dateAjout", "desc"), limit(6), startAfter(dernierDoc));
//
// Il suffira de remplacer chargerLot() par cette requête.
// ------------------------------------------------------------------

const SECTEURS = {
    saas_b2b:              { libelle: "SaaS & B2B",              degrade: ["#0F4310", "#2F6B30"] },
    fintech:               { libelle: "Fintech",                 degrade: ["#22385A", "#4D6E9E"] },
    sante:                 { libelle: "Santé",                   degrade: ["#5A2238", "#9E4D6E"] },
    climat_impact:         { libelle: "Climat & impact",         degrade: ["#0A2F0C", "#4F8A3C"] },
    deeptech_ia:           { libelle: "Deeptech & IA",           degrade: ["#14170F", "#3D4A6B"] },
    commerce_consommation: { libelle: "Commerce & consommation", degrade: ["#6B4A1F", "#B07D3A"] },
    industrie_mobilite:    { libelle: "Industrie & mobilité",    degrade: ["#2B3A42", "#5C7A85"] },
    autre:                 { libelle: "Autre",                   degrade: ["#3A3A3A", "#6E6E6E"] },
};

const STADES = {
    idee: "Idée",
    prototype_mvp: "MVP / prototype",
    premiers_revenus: "Premiers revenus",
    croissance: "Croissance",
};

const TAILLE_LOT = 5;
const DOSSIER_IMAGES = "../../assets/startups/";

// --- Données de démonstration -------------------------------------

function chargerInvestisseur() {
    return {
        nomComplet: "Investisseur démo",
        secteursPreferes: ["saas_b2b", "climat_impact", "deeptech_ia"],
        stadesPreferes: ["prototype_mvp", "premiers_revenus"],
    };
}

function chargerStartups() {
    // nom, fondateur, secteur, stade, ville, accroche, présentation, recherche, équipe, traction, fondée, il y a (jours)
    const lignes = [
        ["Atelier Nuage", "Camille R.", "saas_b2b", "premiers_revenus", "Paris", "Le logiciel qui remplit l'agenda des réparateurs.", "Planification, devis et rappels clients pour les ateliers de réparation indépendants (vélo, électroménager, téléphonie).", "300 k€", 4, "85 ateliers clients", 2024, 4],
        ["Verdiflux", "Hugo M.", "climat_impact", "prototype_mvp", "Lyon", "Chaque litre d'eau gaspillé, détecté en temps réel.", "Capteurs à bas coût qui mesurent la consommation d'eau des bâtiments tertiaires et signalent les fuites.", "500 k€", 5, "3 pilotes en cours", 2025, 9],
        ["Pilule Claire", "Inès B.", "sante", "idee", "Lille", "Les aidants n'ont plus à tout retenir.", "Rappels de traitement et suivi partagé pensés pour les aidants de personnes âgées.", "80 k€", 2, "400 inscrits en liste d'attente", 2026, 2],
        ["Comptarama", "Yanis K.", "fintech", "croissance", "Paris", "La comptabilité des artisans, sans y penser.", "Comptabilité automatisée pour les artisans, connectée directement à leur banque.", "2 M€", 18, "1 200 clients payants", 2022, 30],
        ["Neurolien", "Sarah T.", "deeptech_ia", "prototype_mvp", "Grenoble", "Prévoir la panne avant qu'elle n'arrive.", "Modèles d'IA légers, embarqués sur les machines, pour détecter les pannes industrielles.", "750 k€", 6, "2 industriels partenaires", 2025, 12],
        ["Panier Local", "Lucas D.", "commerce_consommation", "premiers_revenus", "Nantes", "Le marché du samedi, livré en point relais.", "Abonnement de paniers de producteurs locaux, livrés chaque semaine en point relais.", "250 k€", 5, "900 abonnés", 2024, 7],
        ["Roulécolo", "Emma P.", "industrie_mobilite", "prototype_mvp", "Bordeaux", "Votre vélo cargo devient électrique en une heure.", "Kit de conversion qui transforme les vélos cargo classiques en vélos électriques.", "400 k€", 4, "150 précommandes", 2025, 15],
        ["Signa", "Adam L.", "saas_b2b", "prototype_mvp", "Toulouse", "Des devis signés en un clic sur le chantier.", "Signature et suivi des devis pour les PME du bâtiment, depuis un téléphone.", "200 k€", 3, "40 entreprises en bêta", 2025, 1],
        ["Carbonote", "Léa G.", "climat_impact", "premiers_revenus", "Paris", "Le bilan carbone d'un restaurant en 20 minutes.", "Bilan carbone simplifié et plan d'action pour les restaurants.", "350 k€", 4, "120 restaurants", 2024, 20],
        ["Dosio", "Nathan F.", "sante", "prototype_mvp", "Marseille", "Le pilulier qui prévient la famille.", "Pilulier connecté qui alerte les proches en cas d'oubli de traitement.", "600 k€", 5, "Marquage CE en cours", 2024, 25],
        ["Tresorio", "Chloé V.", "fintech", "prototype_mvp", "Lyon", "Les associations voient enfin leur trésorerie à 6 mois.", "Prévision de trésorerie et suivi des subventions pour les associations.", "150 k€", 3, "60 associations testeuses", 2025, 6],
        ["Lexa", "Mehdi A.", "deeptech_ia", "premiers_revenus", "Paris", "La jurisprudence trouvée en quelques secondes.", "Assistant de recherche juridique pour les cabinets d'avocats, entraîné sur le droit français.", "1,2 M€", 8, "35 cabinets clients", 2024, 3],
        ["Seconde Main Pro", "Julie N.", "commerce_consommation", "croissance", "Lille", "L'équipement pro reconditionné, garanti 2 ans.", "Revente d'équipement professionnel reconditionné (cuisine, coiffure, boulangerie).", "3 M€", 25, "4 M€ de ventes en 2025", 2021, 40],
        ["Flotte Verte", "Théo C.", "industrie_mobilite", "premiers_revenus", "Nantes", "Les collectivités passent à l'électrique sans stress.", "Gestion de flottes de véhicules électriques pour les collectivités.", "900 k€", 7, "12 collectivités", 2023, 11],
        ["Kiosque RH", "Manon S.", "saas_b2b", "idee", "Rennes", "Un saisonnier prêt à travailler en 5 minutes.", "Onboarding des saisonniers depuis un téléphone : contrat, documents, consignes.", "100 k€", 2, "5 lettres d'intention", 2026, 5],
        ["Solaria Commun", "Rayan H.", "climat_impact", "idee", "Montpellier", "Le toit du voisin alimente tout le quartier.", "Toitures solaires partagées entre voisins d'un même quartier.", "120 k€", 3, "2 copropriétés intéressées", 2026, 8],
        ["Optiquai", "Zoé L.", "industrie_mobilite", "prototype_mvp", "Le Havre", "Moins d'attente pour les camions dans les ports.", "Optimisation des créneaux de chargement pour les terminaux portuaires.", "650 k€", 5, "1 port en test", 2025, 18],
        ["Mélodie Santé", "Karim B.", "sante", "premiers_revenus", "Strasbourg", "La musique qui apaise en EHPAD.", "Musicothérapie guidée sur tablette pour les résidents d'EHPAD.", "300 k€", 4, "45 établissements", 2023, 13],
        ["Fluxa", "Anaïs D.", "saas_b2b", "croissance", "Paris", "Les marques voient leurs ventes en magasin, au jour le jour.", "Tableaux de bord de ventes pour les marques présentes en grande distribution.", "4 M€", 30, "2,1 M€ de revenus récurrents", 2021, 22],
        ["Bâtiscan", "Louis R.", "deeptech_ia", "idee", "Lyon", "Un drone, et la façade est diagnostiquée.", "Diagnostic de façades par drone et vision par ordinateur.", "250 k€", 3, "Prototype fonctionnel", 2026, 10],
    ];

    const maintenant = Date.now();
    return lignes.map(([nomStartup, nomComplet, secteurStartup, stadeStartup, ville, accroche, presentationProjet,
        montantRecherche, tailleEquipe, traction, anneeCreation, joursDepuis], i) => ({
        id: "demo-" + i,
        nomStartup, nomComplet, secteurStartup, stadeStartup, ville, accroche, presentationProjet,
        montantRecherche, tailleEquipe, traction, anneeCreation,
        image: DOSSIER_IMAGES + identifiant(nomStartup) + ".svg",
        dateAjout: maintenant - joursDepuis * 86400000,
    }));
}

// « Roulécolo » → « roulecolo », « Seconde Main Pro » → « seconde-main-pro »
function identifiant(nom) {
    return nom.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
        .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

// Simule un appel réseau : renvoie le lot suivant après un court délai.
function chargerLot(liste, depart) {
    return new Promise(resolve => {
        setTimeout(() => resolve(liste.slice(depart, depart + TAILLE_LOT)), 300);
    });
}

// --- État ------------------------------------------------------------

const investisseur = chargerInvestisseur();
const startups = chargerStartups();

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
    generation: 0,
    grille: { affichees: 0, enCours: false },
    fil: { affichees: 0, enCours: false },
};

// Démo : intérêts et sauvegardes gardés dans le navigateur.
// En production : collections Firestore « interets » et « sauvegardes ».
function ensembleStocke(cle) {
    const ensemble = new Set(JSON.parse(localStorage.getItem(cle) || "[]"));
    ensemble.basculer = id => {
        ensemble.has(id) ? ensemble.delete(id) : ensemble.add(id);
        localStorage.setItem(cle, JSON.stringify([...ensemble]));
        return ensemble.has(id);
    };
    return ensemble;
}
const interets = ensembleStocke("varqio-demo-interets");
const sauvegardes = ensembleStocke("varqio-demo-sauvegardes");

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

// Les textes viennent des utilisateurs : toujours les échapper.
function echapper(texte) {
    const div = document.createElement("div");
    div.textContent = texte ?? "";
    return div.innerHTML;
}

function normaliser(texte) {
    return (texte || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function initiales(nom) {
    return nom.split(/\s+/).map(m => m[0]).join("").slice(0, 2).toUpperCase();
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

function depuis(date) {
    const jours = Math.round((Date.now() - date) / 86400000);
    if (jours <= 1) return "Ajoutée aujourd'hui";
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
    [...new Set(startups.map(s => s.ville))].sort().forEach(ville => {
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
            const texte = normaliser([s.nomStartup, s.nomComplet, s.accroche, s.presentationProjet, s.ville].join(" "));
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
    etat.generation++; // les chargements encore en cours seront ignorés

    const n = etat.resultats.length;
    el.compteur.textContent = `${n} startup${n > 1 ? "s" : ""} trouvée${n > 1 ? "s" : ""}`;
    el.aucun.hidden = n > 0;

    const actifs = nombreFiltresActifs();
    el.resumeFiltres.innerHTML = actifs
        ? `${n} startup${n > 1 ? "s" : ""} · ${actifs} filtre${actifs > 1 ? "s" : ""} actif${actifs > 1 ? "s" : ""} · <button type="button" class="lien-filtres" data-aller="grille">modifier</button>`
        : `${n} startups à découvrir · <button type="button" class="lien-filtres" data-aller="grille"><i class="fa-solid fa-sliders"></i> Recherche et filtres</button>`;

    el.grille.innerHTML = "";
    Object.assign(etat.grille, { affichees: 0, enCours: false });
    el.fil.innerHTML = "";
    Object.assign(etat.fil, { affichees: 0, enCours: false });

    chargerSuite("grille");
    chargerSuite("fil");
}

// --- Rendu ---------------------------------------------------------------

function etiquettesHTML(s) {
    return `
        <span class="etiquette">${echapper(secteur(s).libelle)}</span>
        <span class="etiquette etiquette-stade">${echapper(STADES[s.stadeStartup] || "")}</span>`;
}

function logoHTML(s, classe = "") {
    const [a, b] = secteur(s).degrade;
    return `<span class="logo-startup ${classe}" style="--degrade-a:${a};--degrade-b:${b}">${echapper(initiales(s.nomStartup))}</span>`;
}

function chiffresHTML(s, classe = "") {
    return `
        <dl class="chiffres ${classe}">
            <div><dt>Recherche</dt><dd>${echapper(s.montantRecherche)}</dd></div>
            <div><dt>Équipe</dt><dd>${s.tailleEquipe} pers.</dd></div>
            <div><dt>Traction</dt><dd>${echapper(s.traction)}</dd></div>
        </dl>`;
}

// Carte de la grille
function carteHTML(s) {
    return `
        <article class="carte-startup apparition" data-id="${echapper(s.id)}" tabindex="0" role="button"
                 aria-label="Voir la fiche de ${echapper(s.nomStartup)}">
            <div class="vignette">
                <img src="${echapper(s.image)}" alt="" loading="lazy">
                ${correspond(s) ? `<span class="badge-criteres badge-clair"><i class="fa-solid fa-check"></i> Vos critères</span>` : ""}
            </div>
            <div class="contenu-carte">
                <div class="haut-carte">
                    ${logoHTML(s)}
                    <div>
                        <h3>${echapper(s.nomStartup)}</h3>
                        <p class="fondateur-startup">par ${echapper(s.nomComplet)} · ${echapper(s.ville)}</p>
                    </div>
                </div>
                <p class="presentation-startup">${echapper(s.accroche)}</p>
                <div class="etiquettes">${etiquettesHTML(s)}</div>
                <div class="bas-carte">
                    <span class="date-ajout">${depuis(s.dateAjout)}</span>
                    <span class="statut-interet">${interets.has(s.id) ? `<i class="fa-solid fa-heart"></i> Intéressé` : ""}</span>
                </div>
            </div>
        </article>`;
}

// Publication du fil
function publicationHTML(s) {
    const interesse = interets.has(s.id);
    const garde = sauvegardes.has(s.id);
    return `
        <article class="publication apparition" data-id="${echapper(s.id)}">
            <header class="entete-publication">
                ${logoHTML(s)}
                <div class="identite-publication">
                    <strong>${echapper(s.nomStartup)}</strong>
                    <span>${echapper(s.nomComplet)} · ${echapper(s.ville)}</span>
                </div>
                ${correspond(s) ? `<span class="badge-criteres"><i class="fa-solid fa-check"></i> Vos critères</span>` : ""}
            </header>

            <div class="image-publication" data-double-clic>
                <img src="${echapper(s.image)}" alt="" loading="lazy" draggable="false">
                <span class="stade-image">${echapper(STADES[s.stadeStartup] || "")}</span>
                <i class="fa-solid fa-heart coeur-eclat" aria-hidden="true"></i>
            </div>

            <div class="actions-publication">
                <button type="button" class="action ${interesse ? "actif" : ""}" data-action="interet"
                        aria-pressed="${interesse}" title="Je suis intéressé">
                    <i class="fa-${interesse ? "solid" : "regular"} fa-heart"></i>
                    <span>${interesse ? "Intéressé" : "Intéressé ?"}</span>
                </button>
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
                <p class="accroche">${echapper(s.accroche)}</p>
                <p class="presentation-fil">${echapper(s.presentationProjet)}</p>
                ${chiffresHTML(s)}
                <div class="etiquettes">${etiquettesHTML(s)}</div>
                <span class="date-ajout">${depuis(s.dateAjout)} · fondée en ${s.anneeCreation}</span>
            </div>
        </article>`;
}

// --- Chargement par lots (défilement infini) ----------------------------

const VUES = {
    grille: { conteneur: () => el.grille, sentinelle: () => el.sentinelleGrille, rendu: carteHTML, fin: ".fin-liste" },
    fil:    { conteneur: () => el.fil,    sentinelle: () => el.sentinelleFil,    rendu: publicationHTML, fin: ".fin-fil" },
};

async function chargerSuite(mode) {
    const v = VUES[mode];
    const e = etat[mode];
    if (e.enCours || e.affichees >= etat.resultats.length) return majSentinelle(mode);

    e.enCours = true;
    majSentinelle(mode);

    const generation = etat.generation;
    const lot = await chargerLot(etat.resultats, e.affichees);
    if (generation !== etat.generation) return; // les filtres ont changé entre-temps

    v.conteneur().insertAdjacentHTML("beforeend", lot.map(v.rendu).join(""));
    e.affichees += lot.length;
    e.enCours = false;
    majSentinelle(mode);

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
    v.sentinelle().querySelector(".chargement").hidden = !e.enCours;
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
                    <img src="${echapper(s.image)}" alt="">
                    <span><strong>${echapper(s.nomStartup)}</strong>${echapper(secteur(s).libelle)}</span>
                </button>
            </li>`).join("")
        : `<li class="vide-gardees">Touchez <i class="fa-regular fa-bookmark"></i> sur une startup pour la retrouver ici.</li>`;
}

// --- Actions (communes aux deux modes) ----------------------------------

function basculerInteret(id) {
    const s = trouver(id);
    const actif = interets.basculer(id);
    toast(actif
        ? `${s.nomComplet} sera prévenu de votre intérêt pour ${s.nomStartup}.`
        : `Intérêt retiré pour ${s.nomStartup}.`);
    majAffichage(id);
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
    const interesse = interets.has(id);
    const garde = sauvegardes.has(id);
    const selecteur = CSS.escape(id);

    document.querySelectorAll(`.publication[data-id="${selecteur}"]`).forEach(p => {
        const bI = p.querySelector('[data-action="interet"]');
        bI.classList.toggle("actif", interesse);
        bI.setAttribute("aria-pressed", interesse);
        bI.querySelector("i").className = `fa-${interesse ? "solid" : "regular"} fa-heart`;
        bI.querySelector("span").textContent = interesse ? "Intéressé" : "Intéressé ?";

        const bS = p.querySelector('[data-action="sauvegarde"]');
        bS.classList.toggle("actif", garde);
        bS.setAttribute("aria-pressed", garde);
        bS.querySelector("i").className = `fa-${garde ? "solid" : "regular"} fa-bookmark`;
    });

    document.querySelectorAll(`.carte-startup[data-id="${selecteur}"] .statut-interet`).forEach(span => {
        span.innerHTML = interesse ? `<i class="fa-solid fa-heart"></i> Intéressé` : "";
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

    const interesse = interets.has(s.id);
    el.contenuFiche.dataset.id = s.id;
    el.contenuFiche.innerHTML = `
        <img class="image-fiche" src="${echapper(s.image)}" alt="">

        <div class="entete-fiche">
            ${logoHTML(s, "grand")}
            <div>
                <h2>${echapper(s.nomStartup)}</h2>
                <p>par ${echapper(s.nomComplet)} · ${echapper(s.ville)} · fondée en ${s.anneeCreation}</p>
            </div>
        </div>

        <div class="etiquettes">
            ${etiquettesHTML(s)}
            ${correspond(s) ? `<span class="badge-criteres"><i class="fa-solid fa-check"></i> Correspond à vos critères</span>` : ""}
        </div>

        <p class="accroche accroche-fiche">${echapper(s.accroche)}</p>

        <h4>Le projet</h4>
        <p class="texte-fiche">${echapper(s.presentationProjet)}</p>

        ${chiffresHTML(s, "chiffres-fiche")}

        <h4>Comment ça marche</h4>
        <p class="texte-fiche">
            Si vous êtes intéressé, ${echapper(s.nomComplet)} est prévenu et peut accepter la mise en relation.
            La messagerie s'ouvre seulement quand les deux côtés sont d'accord.
        </p>

        <button type="button" class="bouton-interet ${interesse ? "actif" : ""}" data-action="interet">
            ${interesse
                ? `<i class="fa-solid fa-heart"></i> Intérêt envoyé · Annuler`
                : `<i class="fa-regular fa-heart"></i> Je suis intéressé`}
        </button>
    `;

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
            if (!interets.has(id)) eclatCoeur(publication);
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
    if (!image) return;
    const publication = image.closest(".publication");
    eclatCoeur(publication);
    if (!interets.has(publication.dataset.id)) basculerInteret(publication.dataset.id);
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
remplirVilles();
afficherCriteres();
afficherGardees();
changerMode(etat.mode);
rafraichir();
