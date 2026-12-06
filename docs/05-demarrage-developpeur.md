# Démarrage développeur — Windows

## Prérequis
- Windows 10 ou Windows 11 64 bits.
- Node.js 22.12 ou une version LTS plus récente compatible.
- npm, Git et Visual Studio Code recommandés.

Electron 45.6.1 est la version stable épinglée dans ce premier socle. Vérifier les versions maintenues avant chaque mise à jour majeure : https://releases.electronjs.org/

## 1. Récupérer le projet
```powershell
git clone https://github.com/btphiveproject-crypto/HIVE-CORE-1.0..git
cd HIVE-CORE-1.0.
```

## 2. Vérifier les outils
```powershell
node --version
npm --version
git --version
```

## 3. Installer les dépendances
```powershell
npm install
```
Une connexion Internet est nécessaire pour le premier téléchargement des dépendances.

## 4. Vérifier le code
```powershell
npm run check
```

## 5. Lancer HIVE CORE
```powershell
npm start
```
La fenêtre THE HIVE CORE doit s'ouvrir. Le tableau de bord est une interface de démarrage ; les comptes, données et services ne sont pas encore implémentés.

## 6. Construire l'installateur Windows
```powershell
npm run dist
```
L'installateur NSIS sera généré dans `release/`.

Version décompressée de test :
```powershell
npm run dist:dir
```

## Dépannage
- Si `npm` ou `node` est introuvable, installer Node.js puis rouvrir le terminal.
- Si l'installation Electron échoue, vérifier la connexion, le proxy et les droits d'écriture.
- Ne pas lancer l'application avec des privilèges administrateur sans nécessité.
- Ne jamais publier de fichier `.env`, clé privée, base locale ou sauvegarde dans Git.

## Commandes
| Commande | Action |
|---|---|
| `npm install` | Installer les dépendances |
| `npm start` | Lancer l'application |
| `npm run check` | Vérifier la syntaxe JavaScript |
| `npm run dist` | Générer l'installateur Windows |
| `npm run dist:dir` | Générer une version décompressée |

## Limites de cette première livraison
- Pas encore de base SQLite, authentification, API locale, licence, sauvegarde applicative ni moteur IA.
- Le mode local concerne l'interface desktop ; le téléchargement initial des dépendances et des mises à jour nécessite Internet.