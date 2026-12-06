# Sécurité, qualité et validation

## Sécurité minimale

- Hachage des mots de passe avec Argon2id ou mécanisme équivalent maintenu.
- Sessions protégées et expiration configurable.
- Contrôle d'accès côté service, jamais uniquement dans l'interface.
- Cloisonnement systématique par organisation.
- Validation des entrées et protection contre les injections.
- Secrets exclus du dépôt et fournis par configuration sécurisée.
- Chiffrement des sauvegardes et des communications réseau.
- Journal d'audit pour les actions sensibles.
- Mises à jour signées ou vérifiées par empreinte.
- Politique de conservation et suppression des données documentée.

## Qualité

- Tests unitaires pour la logique métier.
- Tests d'intégration pour les API et la base.
- Tests E2E pour les parcours critiques.
- Analyse des dépendances et vérification des vulnérabilités.
- Migrations testées sur base vierge et base existante.
- Sauvegarde et restauration testées avant chaque version stable.

## Critères de recette CORE 1.0

1. Créer une organisation et son administrateur.
2. Créer des utilisateurs et affecter des rôles.
3. Vérifier qu'un utilisateur ne peut pas accéder à une autre organisation.
4. Installer et activer un module de test.
5. Consulter les événements d'audit.
6. Effectuer une sauvegarde et restaurer sur un environnement propre.
7. Utiliser les fonctions locales sans connexion Internet.
8. Vérifier les permissions sur chaque endpoint API.
9. Tester l'installation, la mise à jour et la désinstallation.
10. Produire un rapport de tests et de sécurité.

## Gouvernance

Les décisions d'architecture importantes doivent être consignées dans des Architecture Decision Records (ADR). Toute modification de schéma doit inclure une migration et des tests. Toute fonctionnalité sensible doit être validée avant livraison.
