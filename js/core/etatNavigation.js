// Chargé dans le <head>, avant l'affichage de la page : montre tout de suite
// le bon bouton (Dashboard ou Connexion) d'après la dernière visite.
// Simple confort d'affichage, sans aucun rôle de sécurité : c'est
// navigationConnectee.js qui vérifie ensuite auprès de Firebase.
// Script classique (pas type="module"), sinon il s'exécuterait trop tard.
try {
    if (localStorage.getItem("varqio-membre") === "1") {
        document.documentElement.classList.add("membre-connecte");
    }
} catch {
    // Stockage désactivé : la page garde l'affichage « visiteur ».
}
