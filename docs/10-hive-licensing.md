# HIVE LICENSING — licences commerciales

## Fonctionnalités livrées
- Registre SQLite de licences par organisation et application.
- Vérification cryptographique Ed25519 du jeton signé.
- Types essai, abonnement et perpétuel; dates de début et d'expiration.
- Limite locale de postes activés; statut actif, suspendu ou révoqué.
- Audit des imports et changements de statut.
- Services IPC sécurisés pour consulter, importer et changer le statut des licences. L'écran d'administration dédié reste à intégrer dans l'interface.

## Génération des clés
Exécuter une seule fois : \`npm run license:keys\`.

Le script crée \`keys/license-private-key.pem\` et \`electron/license-public-key.pem\`. La clé privée ne doit jamais être committée, transmise au client ou embarquée dans l'application. Sauvegardez-la hors ligne et de manière chiffrée. La clé publique est intégrée au binaire; reconstruisez l'application après génération.

## Format du fichier JSON à signer
\`\`\`json
{
  "version": 1,
  "id": "HIVE-LIC-2026-000001",
  "organizationId": "UUID_ORGANISATION",
  "appCode": "HIVE-RH",
  "licenseType": "subscription",
  "issuedAt": "2026-12-07T00:00:00.000Z",
  "startsAt": "2026-12-07T00:00:00.000Z",
  "expiresAt": "2027-12-06T23:59:59.000Z",
  "maxDevices": 5,
  "features": ["employees", "leave", "payroll"]
}
\`\`\`

Signer : \`npm run license:issue -- ./licence-client.json\`. Le fichier produit porte l'extension \`.hive-license\`; transmettez uniquement ce fichier au client.

## Import
Dans HIVE CORE, ouvrir **Licences commerciales**, sélectionner l'organisation, coller le contenu du fichier \`.hive-license\`, puis importer. L'application doit avoir été attribuée à l'organisation au préalable.

## Limites techniques
Ce lot gère le registre et l'import signé hors ligne. Il ne fournit pas encore la révocation distante, le portail de paiement, le renouvellement automatique, la synchronisation des activations entre PC isolés, ni le verrouillage runtime des fonctions de chaque application métier. Le compteur de postes reste local à cette base et ne constitue pas un comptage central anti-duplication. L'horloge système peut être modifiée hors ligne. Ne présentez pas encore ce lot comme une protection anti-fraude complète.
