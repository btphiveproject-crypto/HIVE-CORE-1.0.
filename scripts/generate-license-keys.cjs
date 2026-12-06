const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const root=path.resolve(__dirname,".."),dir=path.join(root,"keys"),pub=path.join(root,"electron","license-public-key.pem"),priv=path.join(dir,"license-private-key.pem");
fs.mkdirSync(dir,{recursive:true});
if(fs.existsSync(priv)||(fs.existsSync(pub)&&fs.readFileSync(pub,"utf8").trim())){console.error("Clés déjà présentes : aucune écriture effectuée.");process.exit(1);}
const kp=crypto.generateKeyPairSync("ed25519");
fs.writeFileSync(priv,kp.privateKey.export({type:"pkcs8",format:"pem"}),{mode:0o600});
fs.writeFileSync(pub,kp.publicKey.export({type:"spki",format:"pem"}),{mode:0o644});
console.log("Clés générées. Conservez keys/license-private-key.pem hors Git et sauvegardez-la de façon chiffrée.");