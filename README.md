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

Le socle desktop, le moteur SQLite, le modèle multi-organisation/RBAC et l'authentification locale et services IPC d'administration des organisations sont implémentés. Les tests et la validation sur Windows restent à exécuter.

## Licences commerciales

Le registre de licences signées Ed25519 est intégré. Consultez [la documentation HIVE LICENSING](docs/10-hive-licensing.md) avant de générer vos clés. La clé privée ne doit jamais être déposée sur GitHub.

## Licences commerciales

Le moteur de licences signées Ed25519 et les outils locaux de génération/signature sont intégrés au socle. Consultez [la documentation HIVE LICENSING](docs/10-hive-licensing.md). La clé privée doit rester hors Git et ne jamais être intégrée à l'application.

## Documentation

- [Administration des organisations — interface et permissions](docs/09-administration-organisations-ui.md)

- [Administration des organisations](docs/08-administration-organisations.md)

- [Cahier des charges directeur](docs/01-cahier-des-charges.md)
- [Architecture technique](docs/02-architecture-technique.md)
- [Plan de développement](docs/03-roadmap.md)
- [Sécurité et qualité](docs/04-securite-et-qualite.md)

## Statut

**Phase 1 — Socle desktop, data engine, organisations/RBAC et authentification locale.** La première configuration propriétaire, la connexion, la déconnexion, les sessions locales et le tableau de bord protégé sont intégrés. Les tests et la validation sur un poste Windows restent à effectuer.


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

Cette version constitue le socle d'interface et de lancement. Le modèle des organisations, des identités, des permissions RBAC et l'authentification locale sont présents. Les écrans d'administration, l'API métier, les licences, les sauvegardes et HIVE AI restent à développer.


## Moteur de données

Voir [la note technique du moteur SQLite](docs/06-data-engine.md).
