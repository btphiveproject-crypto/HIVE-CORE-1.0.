# Guide de gestion publicitaire — THE HIVE

## Configuration retenue
- Hébergement : GitHub Pages, adresse de projet GitHub.
- Régie directe : activée côté interface, avec campagnes publiées manuellement.
- Google AdSense : désactivé jusqu'à la création et la validation du compte.
- Tarification : sur devis ; aucun tarif public n'est inventé ou promis.

## Publication GitHub Pages
Dans le dépôt, ouvrir **Settings → Pages** puis choisir **Deploy from a branch**, branche **main**, dossier **/docs**, et enregistrer. GitHub Pages accepte une source de publication à la racine ou dans `/docs`. Le fichier `index.html` doit être à la racine du dossier publié.

## Adresse du site
Adresse de projet attendue :
`https://btphiveproject-crypto.github.io/HIVE-CORE-1.0./`

Confirmer l'adresse effective dans **Settings → Pages → Visit site** après le premier déploiement. La publication peut prendre plusieurs minutes.

## Vendre une campagne directe
1. Recevoir la demande annonceur et vérifier le contenu, les droits sur les visuels et la destination.
2. Convenir par écrit du format, du prix, de la durée, des dates et des modalités de paiement.
3. Ajouter la campagne au fichier `assets/js/ads-config.js` dans `directAds.campaigns`.
4. Utiliser uniquement des liens de destination HTTPS.
5. Contrôler le rendu mobile et ordinateur, puis publier le commit.
6. Retirer ou remplacer la campagne à la fin de la période convenue.

### Exemple de campagne
```js
"top-banner": {
  label: "PUBLICITÉ",
  title: "Nom de l'annonceur",
  description: "Description courte et exacte de l'offre.",
  destination: "https://exemple.com/",
  cta: "Découvrir"
}
```

Les emplacements disponibles sont `top-banner`, `partner-1`, `partner-2` et `partner-3`. Remplacer `null` par l'objet de campagne pour activer un emplacement. Ne pas ajouter de script tiers non vérifié.

## Google AdSense — activation ultérieure
1. Créer le compte AdSense au nom de l'éditeur réel.
2. Ajouter et vérifier le site en utilisant l'URL GitHub Pages publiée.
3. Suivre les instructions de vérification fournies dans le compte AdSense.
4. Après approbation, renseigner `publisherId` au format `ca-pub-XXXXXXXXXXXXXXXX`, les identifiants numériques des blocs dans `slots`, puis définir `enabled: true`.
5. Publier et vérifier les annonces et le fichier `ads.txt` si AdSense le demande pour ce site.

Ne jamais inventer d'identifiant éditeur ni publier un fichier `ads.txt` avec une ligne éditeur fictive. Les annonces ne sont pas garanties et dépendent de l'approbation, de l'éligibilité et des règles du fournisseur.

## Sécurité et transparence
- Tout contenu sponsorisé doit être clairement identifié.
- Ne jamais placer de secret, mot de passe ou donnée personnelle dans les fichiers publics.
- Les demandes déposées dans GitHub Issues sont publiques : n'y transmettre aucune information confidentielle.
- Les pages de mentions légales et de confidentialité sont des modèles à compléter avec l'identité et les pratiques réelles de l'éditeur.
- Cette version statique ne comprend pas de tableau de bord privé, de paiement en ligne, de facturation, de mesure d'audience ni de ciblage publicitaire.
