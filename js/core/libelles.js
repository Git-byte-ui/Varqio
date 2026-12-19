// Libellés partagés (mêmes valeurs que le formulaire d'inscription).

export const STADES = {
    idee: "Idée",
    prototype_mvp: "MVP / prototype",
    premiers_revenus: "Premiers revenus",
    croissance: "Croissance"
};

export const SECTEURS = {
    saas_b2b: "SaaS & B2B",
    fintech: "Fintech",
    sante: "Santé",
    climat_impact: "Climat & impact",
    deeptech_ia: "Deeptech & IA",
    commerce_consommation: "Commerce & consommation",
    industrie_mobilite: "Industrie & mobilité",
    autre: "Autre"
};

export const TYPES_INVESTISSEUR = {
    individuel: "Investisseur individuel",
    business_angel: "Business Angel",
    capital_risque: "Fonds de capital-risque",
    investissement_corporate: "Corporate Venture",
    syndicat_investisseurs: "Syndicat d'investisseurs",
    family_office: "Family Office",
    autre: "Investisseur"
};

export const TICKETS = {
    moins_25k: "Moins de 25 000 €",
    "25k_100k": "25 000 € - 100 000 €",
    "100k_500k": "100 000 € - 500 000 €",
    "500k_1m": "500 000 € - 1 M€",
    plus_1m: "Plus de 1 M€",
    aucune_idee: "Je ne sais pas"
};

// Couleurs du logo (la pastille avec les initiales).
export const COULEURS = {
    sauge: { nom: "Sauge", fond: "#D2E5CD", texte: "#0F4310" },
    vert: { nom: "Vert", fond: "#0F4310", texte: "#FFFFFF" },
    bleu: { nom: "Bleu", fond: "#4D6E9E", texte: "#FFFFFF" },
    nuit: { nom: "Bleu nuit", fond: "#22385A", texte: "#FFFFFF" },
    prune: { nom: "Prune", fond: "#7A3B5E", texte: "#FFFFFF" },
    brique: { nom: "Brique", fond: "#9B3F2B", texte: "#FFFFFF" },
    ocre: { nom: "Ocre", fond: "#8A5A1F", texte: "#FFFFFF" },
    encre: { nom: "Noir", fond: "#14170F", texte: "#FFFFFF" }
};

export function couleurDe(cle) {
    return Object.hasOwn(COULEURS, cle ?? "") ? COULEURS[cle] : COULEURS.sauge;
}

export function appliquerCouleur(element, cle) {
    const { fond, texte } = couleurDe(cle);
    element.style.background = fond;
    element.style.color = texte;
}
