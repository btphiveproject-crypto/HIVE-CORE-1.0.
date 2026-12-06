# HIVE CORE — Administration des organisations (socle)

## Opérations disponibles dans le processus principal

- Lister les organisations visibles par l'utilisateur connecté.
- Créer une organisation ; l'opération exige la permission système `platform.organizations.create`.
- Lister les membres d'une organisation ; l'opération exige `organization.read` dans cette organisation.
- Inviter un membre ; l'opération exige `organization.members.manage`.
- La création d'une organisation attribue son créateur au rôle `org_owner`.
- Une invitation crée une identité `pending` et une appartenance `invited`, avec le rôle initial `member`.
- Les requêtes sont exécutées dans le processus principal Electron ; aucune API SQL générique n'est exposée au renderer.

## Isolation multi-organisation

Les listes sont filtrées par l'organisation demandée et par les permissions de l'utilisateur connecté. Un membre ordinaire ne peut pas consulter les membres d'une autre organisation. Le rôle système propriétaire peut consulter toutes les organisations via le droit global existant.

## Limites fonctionnelles actuelles

Cette livraison ajoute les services de données et les points IPC protégés. Les écrans graphiques d'administration, l'envoi d'invitations par email, l'acceptation d'une invitation, l'activation du compte invité, la modification des rôles, la suspension/réactivation et l'attribution des applications restent à réaliser dans les lots suivants. Une invitation ne crée donc pas encore un compte capable de se connecter.

## Vérification

Sur Windows, après récupération du dépôt :

```powershell
npm install
npm run check
npm test
npm start
```

Le test ajouté vérifie la visibilité des membres et le refus d'accès inter-organisation. Les tests doivent encore être exécutés sur la machine cible.
