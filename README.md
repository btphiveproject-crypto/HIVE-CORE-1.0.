# THE HIVE — HIVE CORE 1.0

**Écosystème SaaS professionnel — Plateforme centrale de gestion et d'intelligence**

HIVE CORE est le noyau local-first de l'écosystème THE HIVE. Il fournit les fondations communes aux applications métiers : organisations, identités, utilisateurs, permissions, catalogue de modules, audit, sauvegardes, API et orchestration IA.

## Orientations fondatrices

- **Marché initial :** Gabon.
- **Architecture :** local-first, fonctionnement essentiel sans Internet.
- **Déploiement initial :** Windows Desktop et réseau local.
- **Stratégie :** développer HIVE CORE avant les applications métiers.
- **IA :** moteur central et agents spécialisés par application.
- **Cloud :** optionnel, notamment pour synchronisation et services distants.

## Principes d'architecture

- Applications métiers modulaires et faiblement couplées.
- Isolation logique des données par organisation.
- SQLite pour les installations autonomes ; PostgreSQL pour les déploiements serveur multi-utilisateurs.
- API locale documentée et contrats d'intégration versionnés.
- Sauvegardes chiffrées, audit et restauration testée.
- IA distante facultative ; aucune dépendance Internet pour les fonctions locales essentielles.
- Validation humaine obligatoire pour les opérations sensibles.

## Structure du dépôt

```text
docs/              Documentation produit et technique
core/              Noyau HIVE CORE
services/          API, données, sécurité, audit, sauvegarde
ai/                Orchestrateur et agents IA
shared/            Composants et contrats partagés
applications/      Applications métiers intégrables
tests/             Tests unitaires, intégration, sécurité et E2E
scripts/           Outils de développement et maintenance
installers/        Packaging et installation
```

## Démarrage

Le dépôt est actuellement en phase de fondation. Les choix techniques détaillés et les commandes de démarrage seront ajoutés avec le premier squelette exécutable.

## Documentation

- [Cahier des charges directeur](docs/01-cahier-des-charges.md)
- [Architecture technique](docs/02-architecture-technique.md)
- [Plan de développement](docs/03-roadmap.md)
- [Sécurité et qualité](docs/04-securite-et-qualite.md)

## Statut

**Phase 0 — Cadrage et fondations.** Les fonctionnalités ne sont pas réputées opérationnelles tant qu'elles n'ont pas été implémentées et validées par les tests.


## Lancer la première version desktop

Prérequis : Windows 10/11, Node.js 22.12+ et npm.

```powershell
npm install
npm run check
npm start
```

Pour produire l'installateur Windows :

```powershell
npm run dist
```

Voir [le guide de démarrage développeur](docs/05-demarrage-developpeur.md).

## Socle desktop initial

- Electron avec processus principal et preload séparés.
- Isolation du contexte, sandbox et Node Integration désactivée.
- Interface locale HTML/CSS/JavaScript.
- Navigation de démonstration et tableau de bord initial.
- Packaging Windows NSIS préparé.

Cette version constitue le socle d'interface et de lancement. L'authentification, SQLite, l'API locale, les licences, les sauvegardes et HIVE AI restent à développer et à tester dans les lots suivants.
