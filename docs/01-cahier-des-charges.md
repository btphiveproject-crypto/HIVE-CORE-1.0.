# Cahier des charges directeur — THE HIVE / HIVE CORE 1.0

## 1. Vision

THE HIVE est un écosystème de logiciels professionnels organisé autour d'une plateforme centrale de gestion et d'intelligence. HIVE CORE constitue le noyau commun qui permet d'administrer les organisations, les utilisateurs, les accès, les applications et les services transversaux.

## 2. Orientations validées

| Axe | Décision |
|---|---|
| Marché initial | Gabon |
| Architecture | Local-first, fonctionnement hors ligne |
| Premier produit | HIVE CORE |
| IA | IA centrale + agents spécialisés |
| Environnement initial | Windows Desktop et réseau local |
| Cloud | Facultatif, pour les fonctions qui le nécessitent |

## 3. Objectifs du produit

1. Administrer plusieurs organisations de manière isolée.
2. Gérer les identités, utilisateurs, rôles et permissions.
3. Enregistrer et administrer les applications installées.
4. Fournir des services communs aux applications métiers.
5. Assurer l'audit, la sauvegarde et la restauration.
6. Exposer une API locale documentée.
7. Permettre l'ajout d'un moteur IA central et d'agents spécialisés.
8. Préparer l'intégration progressive des logiciels THE HIVE existants.

## 4. Périmètre fonctionnel CORE 1.0

- Tableau de bord d'administration.
- Organisations et paramètres d'organisation.
- Comptes et authentification.
- Utilisateurs, rôles et permissions.
- Catalogue et activation des applications.
- Licences locales et état de validité.
- Journal d'audit.
- Sauvegarde et restauration.
- API locale.
- Point d'entrée HIVE AI.
- Paramètres système et diagnostic.

## 5. Profils

- Super administrateur de l'éditeur.
- Administrateur d'organisation.
- Responsable informatique.
- Directeur / superviseur.
- Responsable de service.
- Collaborateur.
- Invité à accès limité.

L'accès aux données d'une organisation doit être contrôlé et cloisonné. Le rôle d'administration de l'éditeur ne doit pas ouvrir automatiquement l'accès aux données métier privées des clients.

## 6. Exigences non fonctionnelles

- Les fonctions locales essentielles restent disponibles sans Internet.
- Les opérations critiques sont journalisées.
- Les mots de passe sont hachés avec un algorithme adapté, jamais stockés en clair.
- Les sauvegardes peuvent être chiffrées et leur restauration est vérifiable.
- Les migrations de données sont versionnées.
- Les mises à jour sont vérifiées et peuvent être annulées.
- Les interfaces sont accessibles, cohérentes et adaptées aux écrans desktop.
- Les données sont isolées par organisation.
- Les fonctions sensibles exigent une permission explicite et, si nécessaire, une confirmation humaine.

## 7. Hors périmètre du premier MVP

Les applications métiers complètes (ERP, RH, BTP, CAD, CRM, Finance, Stock, etc.) ne sont pas développées dans le premier lot CORE. Le noyau doit d'abord fournir les contrats et services permettant leur intégration ultérieure.

## 8. Critères d'acceptation

Une fonctionnalité est livrable uniquement si elle est implémentée, documentée, testée et démontrable. Une maquette d'interface seule ne constitue pas une fonctionnalité terminée.
