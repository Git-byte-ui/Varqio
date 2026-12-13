Varqio
  Plateforme française qui met en relation fondateurs et investisseurs</strong>
  au sein d'un réseau privé, accessible sur candidature.

---

## Sommaire

- [Aperçu](#aperçu)
- [Stack technique](#stack-technique)
- [Démarrage rapide](#démarrage-rapide)
- [Structure du projet](#structure-du-projet)
- [Parcours utilisateur et données](#parcours-utilisateur-et-données)
- [Scripts JavaScript](#scripts-javascript)
- [Identité visuelle](#identité-visuelle)
- [Conventions](#conventions)
- [Points connus à corriger](#points-connus-à-corriger)

## Aperçu

Varqio est un site statique (HTML / CSS / JavaScript, sans build) adossé à **Firebase** pour l'authentification et la base de données.

- **Pages publiques** : accueil, fondateurs, investisseurs, sélection, contact.
- **Candidature** : un fondateur ou un investisseur crée un compte et soumet un dossier.
- **Application** : une fois la candidature acceptée et le profil activé, l'utilisateur accède au tableau de bord.

## Stack technique

| Élément          | Choix                                                      |
| ---------------- | ---------------------------------------------------------- |
| Front-end        | HTML, CSS, JavaScript natif (modules ES)                   |
| Auth & données   | Firebase Authentication + Cloud Firestore (SDK v13 via CDN) |
| Icônes           | Font Awesome 6.7.2 (CDN)                                   |
| Polices          | Google Fonts : Inter, Bricolage Grotesque, Manrope        |
| Build            | Aucun — les fichiers sont servis tels quels               |

## Démarrage rapide

Les scripts Firebase sont des **modules ES** importés depuis `gstatic.com` : ouvrir les fichiers en `file://` ne fonctionne pas. Il faut un petit serveur HTTP local.

```bash
git clone <url-du-depot>
cd Varqio

# au choix :
npx serve .                 # Node
python -m http.server 5500  # Python
```

Ou avec VS Code : extension **Live Server** → clic droit sur `index.html` → *Open with Live Server*.

Puis ouvrir `http://localhost:<port>/index.html`.

### Firebase

La configuration se trouve dans [JS/firebase.js](JS/firebase.js) (projet `varqio-834e8`). La clé `apiKey` d'une app web Firebase n'est pas un secret, mais la sécurité repose entièrement sur les **règles Firestore** et les **domaines autorisés** dans la console Firebase (Authentication → Settings → Authorized domains). Pensez à y ajouter `localhost` et votre domaine de production.

## Structure du projet

```
Varqio/
├── index.html                  # Page d'accueil
├── Assets/                     # Logos (thème clair / sombre), icônes SVG
├── CSS/
│   ├── base/                   # reset, variables, typographie, styles globaux
│   ├── Global/                 # couleurs, barre de navigation
│   ├── layout/                 # footer
│   ├── Components/             # boutons, cartes, formulaires
│   └── pages/                  # un fichier par page (+ hero-*.css)
│       └── application/        # styles du tableau de bord
├── JS/                         # un script par fonctionnalité (voir ci-dessous)
├── Pages/
│   ├── publiques/              # fondateurs, investisseurs, selection, contact
│   ├── authentification/       # connexion, signup
│   ├── candidatures/           # confirmation d'envoi de candidature
│   └── application/            # dashboard (accès protégé)
└── VARQIO_GUIDE.md             # Guide de marque et notes du projet
```

## Parcours utilisateur et données

```
Inscription (signup.html)
   │  createUserWithEmailAndPassword
   │  → écrit applications/{uid}  { statut: "en_attente", typeProfil, ... }
   ▼
candidature-envoyee.html
   │
   │  ── revue manuelle par l'équipe Varqio ──
   │     applications/{uid}.statut = "accepte" | "refuse"
   │     users/{uid}.statut        = "actif"   (création du profil)
   ▼
Connexion (connexion.html)
   │  vérifie applications/{uid}.statut
   │    en_attente → message d'attente + déconnexion
   │    refuse     → message de refus  + déconnexion
   │    accepte    → redirection vers le dashboard
   ▼
dashboard.html
      protectionPage.js vérifie users/{uid}.statut === "actif",
      sinon déconnexion et retour à la connexion
```

Le paramètre d'URL `?profil=fondateur` ou `?profil=investisseur` présélectionne le type de profil sur la page d'inscription.

### Collections Firestore

| Collection     | Document | Champs principaux |
| -------------- | -------- | ----------------- |
| `applications` | `{uid}`  | `typeProfil`, `nomComplet`, `ville`, `adresseEmail`, `lienLinkedIn`, `statut`, `dateCandidature` — plus `nomStartup`, `stadeStartup`, `secteurStartup`, `presentationProjet`, `siteWeb` (fondateur) ou `typeInvestisseur`, `secteursPreferes`, `stadesPreferes`, `ticketHabituel` (investisseur) |
| `users`        | `{uid}`  | `statut` (`"actif"` pour accéder au dashboard) |

> ⚠️ L'accès au dashboard exige **les deux** conditions : candidature `accepte` **et** profil `users/{uid}` avec `statut: "actif"`. Accepter une candidature sans créer le profil renverra l'utilisateur à la page de connexion.

## Scripts JavaScript

| Fichier | Rôle |
| ------- | ---- |
| [firebase.js](JS/firebase.js) | Initialise Firebase, exporte `auth` et `db` |
| [signup.js](JS/signup.js) | Formulaire d'inscription (fondateur / investisseur), création du compte et de la candidature |
| [connexion.js](JS/connexion.js) | Connexion et routage selon le statut de la candidature |
| [protectionPage.js](JS/protectionPage.js) | Garde d'accès du dashboard |
| [navigationConnectee.js](JS/navigationConnectee.js) | Remplace « Connexion / Commencer » par un lien vers le dashboard si l'utilisateur est actif |
| [dashboardUI.js](JS/dashboardUI.js) | Menus déroulants (notifications, profil) et déconnexion |
| [formValidation.js](JS/formValidation.js) | Validation et messages d'erreur des formulaires `.signup-form` |
| [contactForm.js](JS/contactForm.js) | Validation du formulaire de contact |
| [customSelect.js](JS/customSelect.js) | Listes déroulantes personnalisées (`.custom-select`) |
| [menuButton.js](JS/menuButton.js) | Menu mobile de la navbar |
| [scrollProgress.js](JS/scrollProgress.js) | Barre de progression du défilement |
| [scrollReveal.js](JS/scrollReveal.js) | Animations d'apparition (`.reveal`, `.reveal-left`, `.reveal-up`, `.reveal-right`) |
| [process.js](JS/process.js) | Animation de la section « processus » |
| [points.js](JS/points.js) | Points aléatoires de l'illustration « réseau » |

Les scripts qui utilisent Firebase doivent être chargés avec `<script type="module">`.

## Identité visuelle

| Rôle               | Valeur                   |
| ------------------ | ------------------------ |
| Vert primaire      | `#0F4310`                |
| Vert foncé         | `#0A2F0C`                |
| Bleu               | `#4D6E9E`                |
| Bleu clair         | `#EDF2FC`                |
| Fond               | `#FAFAFA`                |
| Encre (texte)      | `#14170F`                |
| Texte atténué      | `rgba(20, 23, 15, 0.6)`  |

- **Texte courant** : Inter
- **Titres** : Bricolage Grotesque
- **Alternative** : Manrope

Les variables CSS sont définies dans [CSS/base/variables.css](CSS/base/variables.css) et [CSS/Global/colors.css](CSS/Global/colors.css). Plus de détails dans [VARQIO_GUIDE.md](VARQIO_GUIDE.md).

## Conventions

- Contenu, identifiants et noms de variables en **français** (`statut`, `champs`, `afficherErreur`…).
- Un fichier CSS par page dans `CSS/pages/`, les éléments réutilisables dans `CSS/Components/`.
- Un fichier JS par fonctionnalité, sans dépendance entre eux hormis `firebase.js`.
- Chemins relatifs : les pages dans `Pages/<dossier>/` remontent de deux niveaux (`../../CSS/...`).

## Points connus à corriger

- [dashboardUI.js](JS/dashboardUI.js) importe `firebase-auth` en **10.14.1** alors que le reste du projet utilise **13.4.0** — à aligner pour éviter deux instances du SDK.
- [index.html](index.html) référence `CSS/layout/hero.css`, qui n'existe pas.
- [index.html](index.html) : les liens « Connexion » et « Commencer » utilisent `../../Pages/...`, chemin prévu pour les sous-pages. Cela fonctionne quand le site est servi à la racine d'un domaine, mais casse s'il est hébergé dans un sous-dossier (ex. GitHub Pages `/Varqio/`).
- [CSS/main.css](CSS/main.css) est vide et n'est pas utilisé.
- [protectionPage.js](JS/protectionPage.js) contient des `console.log` de débogage.
