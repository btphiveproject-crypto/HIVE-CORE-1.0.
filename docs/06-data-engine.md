# HIVE CORE — Moteur de données local

## Objectif du lot

Mettre en place un stockage local persistant, le modèle multi-organisation et le contrôle d'accès RBAC, puis alimenter les indicateurs de la page d'accueil depuis SQLite. L'authentification locale et les sessions sont décrites dans le lot 3 (migration 4).

## Stockage

- Moteur : SQLite via `better-sqlite3`.
- Emplacement : dossier de données utilisateur Electron, sous `data/hive-core.sqlite`.
- Le fichier de base n'est jamais stocké dans le dépôt Git.
- Mode WAL, clés étrangères activées, délai d'attente SQLite de 5 secondes.
- Les dépendances natives sont reconstruites pour la version d'Electron via le script `postinstall`.

## Schéma de données — migrations 1 à 4

| Table | Rôle |
|---|---|
| `schema_migrations` | Versionnement des migrations |
| `app_registry` | Catalogue des applications HIVE et état d'installation |
| `audit_events` | Structure initiale des événements d'audit |
| `app_settings` | Paramètres techniques JSON |
| `organizations` | Organisations et états |
| `users` | Identités de comptes, sans secret d'authentification à ce stade |
| `roles` / `permissions` | Rôles système et organisation, catalogue des droits |
| `role_permissions` | Association des rôles et permissions |
| `user_system_roles` | Rôles globaux de plateforme |
| `organization_memberships` | Appartenance et rôle d'un utilisateur par organisation |

Le catalogue est initialisé avec HIVE ERP, HIVE RH, HIVE BTP, HIVE CAD, HIVE CRM et HIVE AI. Ces entrées sont au statut `planned` et ne signifient pas que les applications sont installées.

La migration v2 ajoute les tables d'organisation, d'identité et de RBAC. La migration v3 ajoute les garde-fous de portée des rôles (system vs organization), y compris pour les changements de rôle ultérieurs. La migration v4 ajoute les identifiants de connexion, les sessions et les verrouillages anti-bruteforce.

## Communication Electron

Le processus principal ouvre la base et expose uniquement des appels ciblés au renderer :
- `getAppInfo()`
- `getDashboardData()` (session active obligatoire)
- `getAuthState()`, `setupOwner()`, `login()` et `logout()` (authentification locale)

Le renderer n'accède jamais directement au fichier SQLite et ne reçoit aucune API SQL générique. L'isolation du contexte, le sandbox et la désactivation de Node Integration sont conservés.

## Tableau de bord

Les indicateurs Applications et État du système, ainsi que la ligne de service SQLite, sont alimentés par une requête agrégée sur la base. Les compteurs Organisations et Utilisateurs sont maintenant alimentés par les tables locales. Ils comptent les organisations et identités actives.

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

- Pas encore de récupération de compte, de réinitialisation de mot de passe ou de gestion des invitations.
- Les opérations d'administration métier restent à relier aux contrôles RBAC dans leurs services dédiés.
- Le cloisonnement multi-tenant est défini dans les services d'accès et doit être appliqué à chaque nouveau service métier.
- Pas encore de sauvegarde/restauration applicative.
- Pas encore de synchronisation cloud ou réseau.
- Les tests doivent encore être exécutés sur un poste Windows cible après installation des dépendances.


---

# HIVE CORE — Organisations, identités et permissions

## Objectif

Cette étape ajoute le modèle multi-organisation et un contrôle d'accès basé sur les rôles (RBAC). Elle prépare les identités des utilisateurs, sans encore implémenter leur authentification.

## Migration SQLite v2

| Table | Rôle |
|---|---|
| `organizations` | Entités clientes / organisations |
| `users` | Identités de compte (email normalisé, nom, état) |
| `roles` | Rôles système et rôles d'organisation |
| `permissions` | Catalogue des autorisations |
| `role_permissions` | Permissions accordées à chaque rôle |
| `user_system_roles` | Rôles globaux de plateforme |
| `organization_memberships` | Appartenance d'un utilisateur à une organisation |

Les clés étrangères, contraintes d'unicité et index sont définis dans la migration. Une identité utilisateur peut appartenir à plusieurs organisations, avec un rôle distinct dans chacune.

## Rôles initiaux

- `platform_owner` : rôle système de gestion de la plateforme.
- `org_owner` : propriétaire d'une organisation.
- `org_admin` : administrateur d'organisation.
- `manager` : gestionnaire.
- `member` : membre standard.
- `read_only` : lecture seule.

Le catalogue de permissions utilise des codes explicites tels que `platform.organizations.create`, `organization.read` et `organization.members.manage`.

## Contrôle d'accès

Le service `hasPermission` vérifie les droits globaux puis les droits accordés par une appartenance active à l'organisation ciblée. La création d'organisation est protégée par `platform.organizations.create`. L'invitation d'un membre exige `organization.members.manage` dans l'organisation concernée.

Les identifiants utilisateurs créés par ce lot restent au statut `pending` et les appartenances au statut `invited`. Aucun mot de passe ni session n'est créé ici.

## Cloisonnement multi-organisation

La fonction `listOrganizationsForUser` retourne uniquement les organisations actives auxquelles l'utilisateur appartient, sauf si son rôle système lui accorde `platform.organizations.read_all`.

Les services doivent toujours recevoir l'organisation ciblée et contrôler les permissions dans ce périmètre. Ne jamais faire confiance à un identifiant d'organisation fourni par le renderer sans vérification côté processus principal.

## Sécurité et limites

- Aucun compte administrateur par défaut n'est créé.
- Aucun mot de passe n'est stocké.
- Les opérations de création ne sont pas encore exposées au renderer : elles seront reliées à l'authentification et à une session vérifiée dans l'étape identité.
- L'authentification, la récupération de compte, les sessions et la protection anti-bruteforce restent à développer.
- Les tests doivent être exécutés sur la version Electron cible après installation des dépendances natives.
