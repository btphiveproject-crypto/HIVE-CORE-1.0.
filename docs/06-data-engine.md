# HIVE CORE — Moteur de données local

## Objectif du lot

Mettre en place un stockage local persistant et alimenter les indicateurs de la page d'accueil depuis SQLite. Ce lot ne met pas encore en place l'authentification, les comptes, les organisations ou les permissions.

## Stockage

- Moteur : SQLite via `better-sqlite3`.
- Emplacement : dossier de données utilisateur Electron, sous `data/hive-core.sqlite`.
- Le fichier de base n'est jamais stocké dans le dépôt Git.
- Mode WAL, clés étrangères activées, délai d'attente SQLite de 5 secondes.
- Les dépendances natives sont reconstruites pour la version d'Electron via le script `postinstall`.

## Schéma initial — migration 1

| Table | Rôle |
|---|---|
| `schema_migrations` | Versionnement des migrations |
| `app_registry` | Catalogue des applications HIVE et état d'installation |
| `audit_events` | Structure initiale des événements d'audit |
| `app_settings` | Paramètres techniques JSON |

Le catalogue est initialisé avec HIVE ERP, HIVE RH, HIVE BTP, HIVE CAD, HIVE CRM et HIVE AI. Ces entrées sont au statut `planned` et ne signifient pas que les applications sont installées.

## Communication Electron

Le processus principal ouvre la base et expose uniquement deux lectures ciblées au renderer :
- `getAppInfo()`
- `getDashboardData()`

Le renderer n'accède jamais directement au fichier SQLite et ne reçoit aucune API SQL générique. L'isolation du contexte, le sandbox et la désactivation de Node Integration sont conservés.

## Tableau de bord

Les indicateurs Applications et État du système, ainsi que la ligne de service SQLite, sont alimentés par une requête agrégée sur la base. Les compteurs Organisations et Utilisateurs restent volontairement non renseignés : ces domaines relèvent des lots identité et multi-organisation.

## Installation et tests

Sur Windows, depuis la racine du dépôt :

```powershell
npm install
npm run check
npm test
npm start
```

Le script de tests utilise Electron-Mocha afin d'exécuter `better-sqlite3` avec l'ABI native d'Electron, et non avec l'ABI du Node système.

## Limites connues

- Pas encore d'authentification ni de gestion des utilisateurs.
- Pas encore d'organisations ni de cloisonnement multi-tenant.
- Pas encore de sauvegarde/restauration applicative.
- Pas encore de synchronisation cloud ou réseau.
- Les tests doivent encore être exécutés sur un poste Windows cible après installation des dépendances.
