import { auth } from "../core/firebase.js";
import { ecouterConversations, estNonLue } from "../core/conversations.js";
import { afficherCompletion } from "../core/completion.js";
import { appliquerCouleur } from "../core/libelles.js";
import { profilPret } from "../core/protectionPage.js";
import { signOut } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

document.addEventListener("DOMContentLoaded", () => {

    // --- Gestion générique des dropdowns ---
    const dropdowns = [
        { bouton: "bouton-notifications", panneau: "panneau-notifications" },
        { bouton: "bouton-profil", panneau: "panneau-profil" },
    ];

    dropdowns.forEach(({ bouton, panneau }) => {
        const boutonEl = document.getElementById(bouton);
        const panneauEl = document.getElementById(panneau);

        if (!boutonEl || !panneauEl) return;

        boutonEl.addEventListener("click", (e) => {
            e.stopPropagation();

            // Ferme les autres dropdowns ouverts
            document.querySelectorAll(".panneau-dropdown.ouvert").forEach((p) => {
                if (p !== panneauEl) p.classList.remove("ouvert");
            });

            panneauEl.classList.toggle("ouvert");
        });
    });

    // Ferme tout dropdown ouvert si on clique ailleurs sur la page
    document.addEventListener("click", () => {
        document.querySelectorAll(".panneau-dropdown.ouvert").forEach((p) => {
            p.classList.remove("ouvert");
        });
    });

    // Empêche la fermeture quand on clique à l'intérieur d'un panneau
    document.querySelectorAll(".panneau-dropdown").forEach((panneau) => {
        panneau.addEventListener("click", (e) => e.stopPropagation());
    });

    // --- Déconnexion ---
    const boutonDeconnexion = document.getElementById("bouton-deconnexion");
    if (boutonDeconnexion) {
        boutonDeconnexion.addEventListener("click", async () => {
            try {
                await signOut(auth);
                window.location.href = "../../index.html";
            } catch (error) {
                console.error("Erreur de déconnexion :", error);
                alert("Impossible de se déconnecter pour le moment.");
            }
        });
    }

    // --- Couleur du logo et avancement du profil ---
    profilPret.then(({ user, profil }) => {
        appliquerCouleur(document.getElementById("avatar-profil"), profil.couleurProfil);

        const completion = document.getElementById("completion-tableau");
        if (completion) afficherCompletion(completion, profil, user.uid);
    });

    // --- Conversations non lues (navigation et tableau de bord) ---
    const lienMessagerie = document.querySelector('.liens-navigation a[href="messagerie.html"]');
    const indicateurMessages = document.getElementById("indicateur-messages");
    let arreterConversations = null;

    function afficherNonLues(nombre) {
        if (indicateurMessages) indicateurMessages.textContent = nombre;

        lienMessagerie?.querySelector(".compteur-messages")?.remove();
        if (!lienMessagerie || nombre === 0) return;

        const compteur = document.createElement("span");
        compteur.className = "compteur-messages";
        compteur.textContent = nombre;
        lienMessagerie.append(compteur);
    }

    // --- Affiche le nom/initiale de l'utilisateur connecté ---
    auth.onAuthStateChanged((user) => {
        arreterConversations?.();
        arreterConversations = null;

        if (user) {
            arreterConversations = ecouterConversations(
                user.uid,
                conversations => afficherNonLues(conversations.filter(c => estNonLue(c, user.uid)).length),
                error => console.error("Erreur de chargement des conversations :", error.code)
            );

            const nomProfil = document.getElementById("nom-profil");
            const avatarProfil = document.getElementById("avatar-profil");

            const nomAffiche = user.displayName || user.email || "Mon profil";

            if (nomProfil) nomProfil.textContent = nomAffiche;
            if (avatarProfil) avatarProfil.textContent = nomAffiche.charAt(0).toUpperCase();
        }
    });

});