# Architecture technique — HIVE CORE 1.0

## 1. Principes

Architecture modulaire, local-first, orientée services internes et contrats versionnés. Le premier déploiement cible Windows Desktop. Le système doit pouvoir évoluer vers un serveur d'entreprise sur réseau local.

## 2. Couches

1. **Présentation :** interface HTML, CSS et JavaScript.
2. **Application :** modules CORE et logique métier.
3. **Services :** authentification, permissions, audit, licences, notifications, API.
4. **Données :** base relationnelle, fichiers et sauvegardes.
5. **Infrastructure :** poste Windows, réseau local, serveur optionnel.

## 3. Socle technologique proposé

| Domaine | Technologie de référence |
|---|---|
| UI | HTML5, CSS3, JavaScript |
| Desktop | Electron |
| Runtime | Node.js |
| API locale | Express |
| Base autonome | SQLite |
| Base serveur multi-utilisateurs | PostgreSQL |
| API | REST, versionnée |
| Temps réel | WebSocket si nécessaire |
| Tests | Vitest et Playwright |
| Versionnage | Git / GitHub |
| IA locale | Adaptateur vers moteur local compatible |
| IA distante | Adaptateur fournisseur, facultatif |

Les versions exactes seront figées lors de l'initialisation du projet. Les dépendances devront être maintenues et auditées.

## 4. Données

Les entités centrales prévues comprennent : Organization, User, Membership, Role, Permission, RolePermission, Application, ApplicationInstallation, License, AuditEvent, BackupJob et SystemSetting.

Chaque table métier liée à une entreprise doit porter un identifiant d'organisation et appliquer les contrôles d'accès correspondants. Les identifiants doivent être stables et uniques.

## 5. Stockage et déploiement

- SQLite convient à un poste autonome ou à un usage local limité.
- PostgreSQL est recommandé pour un serveur partagé par plusieurs postes.
- Les fichiers doivent être stockés hors du répertoire du code et référencés par des métadonnées.
- Ne jamais synchroniser des fichiers SQLite actifs par simple copie entre postes.
- La synchronisation future doit utiliser des opérations versionnées, des identifiants uniques et une résolution explicite des conflits.

## 6. Contrats d'intégration

Chaque application métier devra déclarer un manifeste contenant son identifiant, sa version, la version minimale de CORE, ses permissions, ses dépendances, ses migrations et ses points d'intégration. Les applications ne doivent pas lire directement les tables internes d'une autre application.

## 7. IA

HIVE AI comprend un orchestrateur central et des agents spécialisés. Les fournisseurs locaux et distants sont encapsulés derrière des adaptateurs. Les données transmises à un service distant doivent être autorisées et minimisées. Les actions sensibles sont soumises à confirmation humaine.

## 8. Évolution

L'architecture commence sous forme de monolithe modulaire pour réduire la complexité opérationnelle. Les frontières de modules et contrats doivent permettre une extraction ultérieure de services si la charge et les besoins le justifient.
