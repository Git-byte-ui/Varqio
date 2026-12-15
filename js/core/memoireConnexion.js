// Retient si le visiteur est un membre actif, pour l'affichage de la navbar
// (voir etatNavigation.js et la classe « membre-connecte » dans navbar.css).
export function memoriserMembre(estMembre) {
    document.documentElement.classList.toggle("membre-connecte", estMembre);

    try {
        if (estMembre) {
            localStorage.setItem("varqio-membre", "1");
        } else {
            localStorage.removeItem("varqio-membre");
        }
    } catch {
        // Stockage désactivé : on s'en passe.
    }
}
