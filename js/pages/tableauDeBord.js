import { auth } from "../core/firebase.js";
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

    // --- Affiche le nom/initiale de l'utilisateur connecté ---
    auth.onAuthStateChanged((user) => {
        if (user) {
            const nomProfil = document.getElementById("nom-profil");
            const avatarProfil = document.getElementById("avatar-profil");

            const nomAffiche = user.displayName || user.email || "Mon profil";

            if (nomProfil) nomProfil.textContent = nomAffiche;
            if (avatarProfil) avatarProfil.textContent = nomAffiche.charAt(0).toUpperCase();
        }
    });

});