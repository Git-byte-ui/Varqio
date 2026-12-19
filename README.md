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
- [Fonction serveur activerMembre](#fonction-serveur-activermembre)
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
| Fonction serveur | Cloud Run (Node.js 24), déclenchée par Firestore via Eventarc |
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

La configuration se trouve dans [js/core/firebase.js](js/core/firebase.js) (projet `varqio-834e8`). La clé `apiKey` d'une app web Firebase n'est pas un secret, mais la sécurité repose entièrement sur les **règles Firestore** et les **domaines autorisés** dans la console Firebase (Authentication → Settings → Authorized domains). Pensez à y ajouter `localhost` et votre domaine de production.

## Structure du projet

```
Varqio/
├── index.html                  # Page d'accueil
├── assets/                     # Logos (thème clair / sombre), icônes SVG
├── cloud-functions/            # Code des fonctions serveur (copie de ce qui est déployé sur Google Cloud)
├── css/
│   ├── base/                   # reset, variables (couleurs), typographie, styles globaux
│   ├── components/             # boutons, cartes, formulaires
│   ├── layout/                 # navbar, footer
│   └── pages/                  # un dossier par section, comme pages/
│       ├── accueil/            # accueil, hero-accueil
│       ├── publiques/          # fondateurs, investisseurs, selection, contact (+ hero-*.css)
│       ├── authentification/   # connexion, inscription, styles communs
│       ├── candidatures/       # confirmation d'envoi
│       └── application/        # tableau de bord
├── js/
│   ├── core/                   # Firebase, garde d'accès, navigation connectée
│   ├── ui/                     # composants d'interface réutilisables
│   └── pages/                  # logique propre à une page
├── pages/
│   ├── publiques/              # fondateurs, investisseurs, selection, contact
│   ├── authentification/       # connexion, inscription
│   ├── candidatures/           # confirmation d'envoi de candidature
│   └── application/            # tableau-de-bord (accès protégé)
└── README.md                   # Documentation du projet
```
## Parcours utilisateur et données

```
Inscription (inscription.html)
   │  createUserWithEmailAndPassword
   │  → écrit applications/{uid}  { statut: "en_attente", typeProfil, ... }
   ▼
candidature-envoyee.html
   │
   │  ── revue manuelle par l'équipe Varqio ──
   │     applications/{uid}.statut = "accepte" | "refuse"
   │     si "accepte" : la fonction activerMembre déplace le document
   │     vers users/{uid} avec statut = "actif"
   ▼
Connexion (connexion.html)
   │  users/{uid}.statut === "actif" → redirection vers le dashboard
   │  sinon, vérifie applications/{uid}.statut
   │    en_attente → message d'attente + déconnexion
   │    refuse     → message de refus  + déconnexion
   │    accepte    → activation en cours + déconnexion
   ▼
tableau-de-bord.html
      protectionPage.js vérifie users/{uid}.statut === "actif",
      sinon déconnexion et retour à la connexion
```

Le paramètre d'URL `?profil=fondateur` ou `?profil=investisseur` présélectionne le type de profil sur la page d'inscription.

### Collections Firestore

| Collection     | Document | Champs principaux |
| -------------- | -------- | ----------------- |
| `applications` | `{uid}`  | `typeProfil`, `nomComplet`, `ville`, `adresseEmail`, `lienLinkedIn`, `statut`, `dateCandidature` — plus `nomStartup`, `stadeStartup`, `secteurStartup`, `presentationProjet`, `siteWeb` (fondateur) ou `typeInvestisseur`, `secteursPreferes`, `stadesPreferes`, `ticketHabituel` (investisseur) |
| `users`        | `{uid}`  | Champs de la candidature, `statut` (`"actif"` pour accéder au dashboard), `dateActivation` |
| `profils`      | `{uid}`  | Copie publique de `users` pour Explorer et la messagerie, sans l'email ni le LinkedIn (liste des champs dans [profilPublic.js](js/core/profilPublic.js)) |
| `couvertures`  | `{uid}`  | `image` : image de la startup, réduite en JPEG par le navigateur |
| `conversations` | `{uidA_uidB}` (triés) | `participants`, `initiateur`, `statut` (`demande`, `acceptee`, `refusee`), `dernierMessage`, `lu` ; messages dans la sous-collection `messages` (`auteur`, `texte`, `date`) |

> L'accès au dashboard exige un profil `users/{uid}` avec `statut: "actif"`. Pour accepter un membre, passer le `statut` de sa candidature à `accepte` : la fonction [activerMembre](cloud-functions/activerMembre/index.js), déployée sur Google Cloud, fait le reste.

## Fonction serveur activerMembre

Quand le `statut` d'une candidature passe à `accepte` (ou `actif`), la fonction [activerMembre](cloud-functions/activerMembre/index.js) déplace le document de `applications/{uid}` vers `users/{uid}`, avec `statut: "actif"` et une `dateActivation`.

### Gérer les membres (console Firebase)

| Action | À faire |
| ------ | ------- |
| Accepter une candidature | `applications/{uid}` : `statut` → `accepte` (sans accent ni guillemets) |
| Refuser une candidature | `applications/{uid}` : `statut` → `refuse` (le document ne bouge pas) |
| Suspendre un membre | `users/{uid}` : `statut` → toute autre valeur que `actif`, par exemple `suspendu`, puis supprimer `profils/{uid}` pour le retirer de la recherche |

La fonction ne réagit qu'aux **modifications** : si une candidature est restée en `accepte` sans être déplacée, la remettre à `en_attente`, puis à `accepte`.

### Configuration sur Google Cloud

| Réglage | Valeur |
| ------- | ------ |
| Projet | `varqio-834e8` |
| Service Cloud Run | `activermembre` |
| Région | `europe-west9` (Paris), comme la base Firestore |
| Point d'entrée | `activerMembre` |
| Authentification | Exigée |
| Déclencheur Eventarc | `activermembre-statut` : `google.cloud.firestore.document.v1.updated` sur `applications/{uid}` |

### Modifier la fonction

Un push sur GitHub **ne met pas** la fonction à jour. Après une modification dans `cloud-functions/activerMembre/`, recopier `index.js` et `package.json` dans Cloud Run → `activermembre` → **Source**, puis cliquer sur **Enregistrer et redéployer**.

En cas de problème, afficher les journaux depuis Cloud Shell :

```bash
gcloud run services logs read activermembre --region=europe-west9 --project=varqio-834e8 --limit=30
```

## Scripts JavaScript

| Fichier | Rôle |
| ------- | ---- |
| [firebase.js](js/core/firebase.js) | Initialise Firebase, exporte `auth` et `db` |
| [inscription.js](js/pages/inscription.js) | Formulaire d'inscription (fondateur / investisseur), création du compte et de la candidature |
| [connexion.js](js/pages/connexion.js) | Connexion et routage selon le statut de la candidature |
| [protectionPage.js](js/core/protectionPage.js) | Garde d'accès du dashboard (affichage et redirection ; la sécurité des données vient des règles Firestore, gérées dans la console Firebase : Firestore Database → Règles) |
| [navigationConnectee.js](js/core/navigationConnectee.js) | Remplace « Connexion / Commencer » par un lien vers le dashboard si l'utilisateur est actif |
| [etatNavigation.js](js/core/etatNavigation.js) | Chargé dans le `<head>` : affiche tout de suite le bon bouton de navbar d'après la dernière visite |
| [memoireConnexion.js](js/core/memoireConnexion.js) | Retient si le visiteur est un membre actif (affichage uniquement) |
| [tableauDeBord.js](js/pages/tableauDeBord.js) | Menus déroulants (notifications, profil) et déconnexion |
| [profil.js](js/pages/profil.js) | Page « Mon profil » : affiche `users/{uid}` et enregistre les modifications (champs autorisés uniquement, voir les règles Firestore) |
| [explorer.js](js/pages/explorer.js) | Page « Explorer » : startups des fondateurs inscrits. « Je suis intéressé » (investisseurs seulement) envoie une demande de contact |
| [messagerie.js](js/pages/messagerie.js) | Page « Messagerie » : demandes reçues et discussions en temps réel. `messagerie.html?avec={uid}` ouvre une discussion |
| [conversations.js](js/core/conversations.js) | Écoute des conversations, calcul des non lues, envoi et annulation des demandes |
| [completion.js](js/core/completion.js) | Indicateur « profil complété à X % » |
| [couverture.js](js/core/couverture.js) | Réduction et chargement des images de startups |
| [libelles.js](js/core/libelles.js) | Libellés (secteurs, stades, tickets...) et couleurs de logo |
| [profilPublic.js](js/core/profilPublic.js) | Copie les informations publiques du membre dans `profils/{uid}` |
| [validationFormulaire.js](js/ui/validationFormulaire.js) | Validation et messages d'erreur des formulaires `.signup-form` |
| [formulaireContact.js](js/pages/formulaireContact.js) | Validation du formulaire de contact |
| [selectPersonnalise.js](js/ui/selectPersonnalise.js) | Listes déroulantes personnalisées (`.custom-select`) |
| [boutonMenu.js](js/ui/boutonMenu.js) | Menu mobile de la navbar |
| [afficherMotDePasse.js](js/ui/afficherMotDePasse.js) | Afficher / masquer le mot de passe (connexion) |
| [progressionDefilement.js](js/ui/progressionDefilement.js) | Barre de progression du défilement |
| [apparitionDefilement.js](js/ui/apparitionDefilement.js) | Animations d'apparition (`.reveal`, `.reveal-left`, `.reveal-up`, `.reveal-right`) |
| [processus.js](js/pages/processus.js) | Animation de la section « processus » |
| [points.js](js/pages/points.js) | Points aléatoires de l'illustration « réseau » |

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

Les variables CSS sont définies dans [css/base/variables.css](css/base/variables.css).

## Conventions

- Contenu, identifiants et noms de variables en **français** (`statut`, `champs`, `afficherErreur`…).
- Noms de dossiers et de fichiers en **minuscules** pour le HTML et le CSS (les serveurs d'hébergement distinguent `CSS/` et `css/`), en camelCase pour le JS.
- Dossiers techniques en anglais (`css`, `js`, `assets`, `components`, `layout`, `ui`, `core`), noms liés au site en français (pages, composants, scripts).
- Un fichier CSS par page dans `css/pages/<section>/`, les éléments réutilisables dans `css/components/`, navbar et footer dans `css/layout/`.
- Un fichier JS par fonctionnalité, sans dépendance entre eux hormis `js/core/firebase.js`.
- Chemins relatifs : les pages dans `pages/<dossier>/` remontent de deux niveaux (`../../css/...`) ; `index.html` utilise des chemins directs (`css/...`).

## Points connus à corriger

- Le tableau de bord pointe vers `parametres.html`, qui n'existe pas encore.
