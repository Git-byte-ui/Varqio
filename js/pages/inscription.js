
import { auth, db } from "../core/firebase.js";
import {
    createUserWithEmailAndPassword,
    updateProfile
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
    doc,
    setDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const form = document.querySelector("#formulaire-inscription");
const submitButton = form.querySelector('[type="submit"]');

const champs = {
    nom: form.querySelector("#nom-complet"),
    ville: form.querySelector("#ville"),
    email: form.querySelector("#adresse-email"),
    motDePasse: form.querySelector("#mot-de-passe"),
    confirmation: form.querySelector("#confirmation-mot-de-passe"),
    presentation: form.querySelector("#presentation-projet"),
    siteWeb: form.querySelector("#site-web"),
    linkedin: form.querySelector("#lien-linkedin")
};

const profils = form.querySelectorAll('input[name="typeProfil"]');
const founderFields = form.querySelector(".founder-fields");
const investorFields = form.querySelector(".investor-fields");

function supprimerErreur(champ) {
    const groupe = champ.closest(".signup-group");
    if (!groupe) return;

    groupe.querySelector(".error-message")?.remove();
    champ.classList.remove("input-error");
    champ.removeAttribute("aria-invalid");
    champ.removeAttribute("aria-describedby");
}

function afficherErreur(champ, message) {
    supprimerErreur(champ);

    const groupe = champ.closest(".signup-group");
    if (!groupe) return;

    const erreur = document.createElement("span");
    erreur.className = "error-message";
    erreur.textContent = message;
    erreur.id = `${champ.id}-erreur`;

    champ.classList.add("input-error");
    champ.setAttribute("aria-invalid", "true");
    champ.setAttribute("aria-describedby", erreur.id);

    groupe.appendChild(erreur);
}

function obtenirValeurSelect(id) {
    return form.querySelector(`#${id} input[type="hidden"]`)?.value || "";
}

function obtenirCasesCochees(nom) {
    return [...form.querySelectorAll(`input[name="${nom}"]:checked`)]
        .map(caseCochee => caseCochee.value);
}

function afficherProfil(profil) {
    const estFondateur = profil === "fondateur";

    founderFields.hidden = !estFondateur;
    investorFields.hidden = estFondateur;

    founderFields.querySelectorAll("input, textarea, select").forEach(champ => {
        champ.disabled = !estFondateur;
    });

    investorFields.querySelectorAll("input, textarea, select").forEach(champ => {
        champ.disabled = estFondateur;
    });
}

profils.forEach(radio => {
    radio.addEventListener("change", () => {
        afficherProfil(radio.value);
    });
});

const parametres = new URLSearchParams(window.location.search);
const profilURL = parametres.get("profil");

if (profilURL === "fondateur" || profilURL === "investisseur") {
    const choixProfil = form.querySelector(
        `input[name="typeProfil"][value="${profilURL}"]`
    );

    if (choixProfil) {
        choixProfil.checked = true;
    }
}

afficherProfil(form.querySelector('input[name="typeProfil"]:checked').value);

document.querySelectorAll(".password-toggle").forEach(bouton => {
    bouton.addEventListener("click", () => {
        const input = bouton.parentElement.querySelector("input");
        const icone = bouton.querySelector("i");
        const visible = input.type === "password";

        input.type = visible ? "text" : "password";
        bouton.setAttribute("aria-pressed", String(visible));
        bouton.setAttribute(
            "aria-label",
            visible ? "Masquer le mot de passe" : "Afficher le mot de passe"
        );

        icone.classList.toggle("fa-eye", !visible);
        icone.classList.toggle("fa-eye-slash", visible);
    });
});

Object.values(champs).forEach(champ => {
    champ.addEventListener("input", () => supprimerErreur(champ));
});

function validerFormulaire(profil) {
    let valide = true;

    Object.values(champs).forEach(supprimerErreur);

    const email = champs.email.value.trim();
    const motDePasse = champs.motDePasse.value;
    const confirmation = champs.confirmation.value;

    if (!champs.nom.value.trim()) {
        afficherErreur(champs.nom, "Veuillez saisir votre nom complet.");
        valide = false;
    }

    if (!champs.ville.value.trim()) {
        afficherErreur(champs.ville, "Veuillez saisir votre ville.");
        valide = false;
    }

    if (!email) {
        afficherErreur(champs.email, "Veuillez saisir votre adresse e-mail.");
        valide = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        afficherErreur(champs.email, "Veuillez entrer une adresse e-mail valide.");
        valide = false;
    }

    if (motDePasse.length < 8) {
        afficherErreur(champs.motDePasse, "Le mot de passe doit contenir au moins 8 caractères.");
        valide = false;
    }

    if (confirmation !== motDePasse) {
        afficherErreur(champs.confirmation, "Les mots de passe ne correspondent pas.");
        valide = false;
    }

    if (profil === "fondateur") {
        if (!obtenirValeurSelect("stade-startup")) {
            valide = false;
            alert("Veuillez sélectionner le stade de développement.");
        }

        if (!obtenirValeurSelect("secteur-startup")) {
            valide = false;
            alert("Veuillez sélectionner le secteur d'activité.");
        }

        if (!champs.presentation.value.trim()) {
            afficherErreur(champs.presentation, "Veuillez présenter brièvement votre projet.");
            valide = false;
        }
    }

    if (profil === "investisseur") {
        if (!obtenirValeurSelect("type-investisseur")) {
            valide = false;
            alert("Veuillez sélectionner votre type d'investisseur.");
        }

        if (!obtenirValeurSelect("ticket-habituel")) {
            valide = false;
            alert("Veuillez sélectionner votre ticket d'investissement habituel.");
        }
    }

    return valide;
}

function recupererDonnees(profil) {
    const donnees = {
        typeProfil: profil,
        nomComplet: champs.nom.value.trim(),
        ville: champs.ville.value.trim(),
        adresseEmail: champs.email.value.trim(),
        lienLinkedIn: champs.linkedin.value.trim(),
        statut: "en_attente",
        dateCandidature: serverTimestamp()
    };

    if (profil === "fondateur") {
        Object.assign(donnees, {
            nomStartup: form.querySelector('[name="nomStartup"]').value.trim(),
            stadeStartup: obtenirValeurSelect("stade-startup"),
            secteurStartup: obtenirValeurSelect("secteur-startup"),
            presentationProjet: champs.presentation.value.trim(),
            siteWeb: champs.siteWeb.value.trim()
        });
    } else {
        Object.assign(donnees, {
            typeInvestisseur: obtenirValeurSelect("type-investisseur"),
            secteursPreferes: obtenirCasesCochees("secteursPreferes"),
            stadesPreferes: obtenirCasesCochees("stadesPreferes"),
            ticketHabituel: obtenirValeurSelect("ticket-habituel")
        });
    }

    return donnees;
}

form.addEventListener("submit", async event => {
    event.preventDefault();

    const profil = form.querySelector('input[name="typeProfil"]:checked')?.value;

    if (!profil || !validerFormulaire(profil)) return;

    submitButton.disabled = true;
    submitButton.textContent = "Envoi de la candidature...";

    try {
        const email = champs.email.value.trim();
        const motDePasse = champs.motDePasse.value;

        const userCredential = await createUserWithEmailAndPassword(
            auth,
            email,
            motDePasse
        );

        const user = userCredential.user;

        await updateProfile(user, {
            displayName: champs.nom.value.trim()
        });

        const donnees = recupererDonnees(profil);

        await setDoc(doc(db, "applications", user.uid), donnees);

        window.location.href = "../candidatures/candidature-envoyee.html";

    } catch (error) {
        console.error("Erreur d'inscription :", error);
        console.error("Code :", error.code);

        if (error.code === "auth/email-already-in-use") {
            afficherErreur(champs.email, "Cette adresse e-mail possède déjà un compte.");
        } else if (error.code === "auth/invalid-email") {
            afficherErreur(champs.email, "Veuillez entrer une adresse e-mail valide.");
        } else if (error.code === "auth/weak-password") {
            afficherErreur(champs.motDePasse, "Ce mot de passe est trop faible.");
        } else {
            alert("Une erreur est survenue lors de l'envoi de votre candidature. Veuillez réessayer.");
        }

        submitButton.disabled = false;
        submitButton.textContent = "Envoyer ma candidature";
    }
});
