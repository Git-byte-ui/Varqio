
import { auth, db } from "./firebase.js";
import {
    createUserWithEmailAndPassword,
    updateProfile,
    deleteUser
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
    doc,
    setDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const form = document.querySelector("#formulaire-inscription");

document.querySelectorAll(".password-toggle").forEach(button => {
    button.addEventListener("click", () => {
        const container = button.closest(".password-container");
        const input = container.querySelector("input");
        const icon = button.querySelector("i");
        const isHidden = input.type === "password";

        input.type = isHidden ? "text" : "password";
        icon.classList.toggle("fa-eye", !isHidden);
        icon.classList.toggle("fa-eye-slash", isHidden);
        button.setAttribute("aria-label", isHidden ? "Masquer le mot de passe" : "Afficher le mot de passe");
        button.setAttribute("aria-pressed", String(isHidden));
    });
});

if (form) {
    form.addEventListener("submit", async event => {
        event.preventDefault();

        const formData = new FormData(form);
        const email = formData.get("adresseEmail")?.trim();
        const password = formData.get("motDePasse");
        const confirmation = formData.get("confirmationMotDePasse");
        const nomComplet = formData.get("nomComplet")?.trim();
        const ville = formData.get("ville")?.trim();
        const typeProfil = formData.get("typeProfil");

        if (!email || !password || !confirmation || !nomComplet || !ville || !typeProfil) {
            alert("Veuillez remplir tous les champs obligatoires.");
            return;
        }

        if (password.length < 8) {
            alert("Votre mot de passe doit contenir au moins 8 caractères.");
            return;
        }

        if (password !== confirmation) {
            alert("Les deux mots de passe ne correspondent pas.");
            return;
        }

        if (typeProfil === "fondateur") {
            if (!formData.get("stadeStartup") || !formData.get("secteurStartup") || !formData.get("presentationProjet")?.trim()) {
                alert("Veuillez compléter les informations de votre projet.");
                return;
            }
        }

        if (typeProfil === "investisseur") {
            if (!formData.get("typeInvestisseur") || !formData.get("ticketHabituel")) {
                alert("Veuillez compléter les informations de votre profil investisseur.");
                return;
            }
        }

        const donnees = Object.fromEntries(formData.entries());

        donnees.nomComplet = nomComplet;
        donnees.ville = ville;
        donnees.secteursPreferes = formData.getAll("secteursPreferes");
        donnees.stadesPreferes = formData.getAll("stadesPreferes");

        delete donnees.motDePasse;
        delete donnees.confirmationMotDePasse;

        if (typeProfil === "fondateur") {
            delete donnees.typeInvestisseur;
            delete donnees.secteursPreferes;
            delete donnees.stadesPreferes;
            delete donnees.ticketHabituel;
        } else {
            delete donnees.nomStartup;
            delete donnees.stadeStartup;
            delete donnees.secteurStartup;
            delete donnees.presentationProjet;
            delete donnees.siteWeb;
        }

        let utilisateurCree = null;
        const bouton = form.querySelector('[type="submit"]');

        if (bouton) bouton.disabled = true;

        try {
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            utilisateurCree = userCredential.user;

            await updateProfile(utilisateurCree, {
                displayName: nomComplet
            });

            await setDoc(doc(db, "applications", utilisateurCree.uid), {
                ...donnees,
                uid: utilisateurCree.uid,
                adresseEmail: utilisateurCree.email,
                statut: "en_attente",
                dateCandidature: serverTimestamp()
            });

            alert("Votre candidature a bien été envoyée !");
            window.location.href = "../Pages/candidature-envoyee.html";

        } catch (error) {
            console.error("Erreur Firebase :", error);
            console.error("Code :", error.code);
            console.error("Message :", error.message);

            if (error.code === "auth/email-already-in-use") {
                alert("Cette adresse email possède déjà un compte.");
            } else if (error.code === "auth/weak-password") {
                alert("Votre mot de passe est trop faible.");
            } else if (error.code === "auth/invalid-email") {
                alert("Votre adresse email n'est pas valide.");
            } else if (error.code === "permission-denied" || error.code === "firestore/permission-denied") {
                alert("Une erreur de permission est survenue. Veuillez réessayer.");
            } else {
                alert("Une erreur est survenue lors de l'envoi de votre candidature. Veuillez réessayer.");
            }

            if (utilisateurCree) {
                try {
                    await deleteUser(utilisateurCree);
                } catch (deleteError) {
                    console.error("Impossible de supprimer le compte créé :", deleteError);
                }
            }

            if (bouton) bouton.disabled = false;
        }
    });
}
