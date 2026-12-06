# HIVE CORE — Administration des organisations

## Fonctionnalités intégrées

1. Création d'organisations et liste de leur portefeuille.
2. Fiche organisation : nom, identifiant URL et statut actif/suspendu/archivé.
3. Liste des membres par organisation.
4. Invitation locale d'un membre (identité en attente).
5. Attribution des rôles d'organisation : propriétaire, administrateur, gestionnaire, membre, lecture seule.
6. Suspension/réactivation d'une appartenance et action de suspension globale réservée au droit plateforme `platform.users.manage`.
7. Attribution/retrait des applications du catalogue à une organisation.

## Architecture et sécurité

Les données sont conservées dans SQLite. Les opérations d'écriture sont exécutées dans le processus principal Electron via des IPC ciblés. Chaque opération exige une session valide et vérifie les permissions RBAC. La table `organization_apps` lie les applications aux organisations. Migration 5.

## Limites à connaître

- L'invitation est créée dans la base locale, mais aucun email n'est envoyé.
- Le parcours d'acceptation d'invitation, la définition du mot de passe par l'invité et l'activation de son identité restent à développer.
- L'activation d'une appartenance ne crée pas automatiquement des identifiants de connexion.
- Les rôles système restent réservés à l'administration de plateforme.
- Les applications sont attribuées depuis le catalogue ; leur installation effective et leur licence commerciale sont des lots distincts.
- Les tests doivent être exécutés dans l'environnement Windows/Electron cible avant une mise en production.

## Vérification locale

```powershell
git pull origin main
npm install
npm run check
npm test
npm start
```
