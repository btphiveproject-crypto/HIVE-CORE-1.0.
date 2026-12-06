# HIVE CORE — Authentification locale et sessions

## Fonctionnalités livrées

- Configuration initiale unique du propriétaire de plateforme : nom, email et mot de passe.
- Aucun compte, mot de passe ou secret administrateur préinstallé.
- Hachage des mots de passe avec scrypt, sel aléatoire individuel et comparaison à temps constant.
- Connexion avec message d'erreur générique afin de limiter l'énumération de comptes.
- Blocage temporaire de l'adresse email après cinq échecs consécutifs (15 minutes).
- Jetons de session aléatoires de 256 bits ; seul leur SHA-256 est enregistré dans SQLite.
- Expiration des sessions après 12 heures et révocation à la déconnexion.
- Comptes suspendus refusés.
- Le jeton brut reste dans la mémoire du processus principal Electron. Il n'est pas transmis au renderer, ni enregistré dans localStorage.
- Les appels IPC sensibles vérifient que la demande provient du frame principal local.
- Le tableau de bord SQLite exige une session active.

## Migration 4

La table `auth_credentials` contient le sel et le hash du mot de passe.
La table `auth_sessions` contient l'empreinte du jeton, son propriétaire, son expiration et sa révocation.
La table `auth_login_throttles` conserve les compteurs de tentatives et les verrouillages.

Les sessions en mémoire sont volontairement perdues à la fermeture de l'application. Une nouvelle connexion est donc nécessaire après redémarrage. Les sessions expirées ou révoquées sont nettoyées à l'initialisation.

## Première utilisation

1. Installer les dépendances.
2. Lancer `npm start`.
3. Sur l'écran initial, saisir le nom, l'adresse email et un mot de passe d'au moins 12 caractères.
4. Conserver ces identifiants dans un gestionnaire de mots de passe.
5. À la prochaine ouverture, utiliser l'écran de connexion.

La configuration initiale est désactivée dès qu'une première identité existe dans la base. Si le propriétaire perd son mot de passe, une procédure locale de récupération administrée devra être prévue dans un lot séparé ; aucune réinitialisation de sécurité n'est exposée à l'interface à ce stade.

## IPC exposé au renderer

- `getAuthState()`
- `setupOwner(payload)`
- `login(payload)`
- `logout()`
- `getDashboardData()` — protégé par session active
- `getAppInfo()`

Aucune API SQL générique ni aucun jeton de session brut ne sont exposés.

## Vérifications à exécuter sur Windows

```powershell
npm install
npm run check
npm test
npm start
```

Les tests couvrent le premier compte, la force minimale du mot de passe, le hachage, la connexion, l'expiration, la révocation, le verrouillage après échecs et les comptes suspendus. Les tests doivent encore être exécutés localement sur la machine cible.
