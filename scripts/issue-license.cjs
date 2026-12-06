const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const args=process.argv.slice(2);if(args.length!==1){console.error("Usage: npm run license:issue -- ./licence.json");process.exit(1);}
const root=path.resolve(__dirname,".."),file=path.resolve(args[0]),priv=process.env.HIVE_LICENSE_PRIVATE_KEY||path.join(root,"keys","license-private-key.pem");
const payload=JSON.parse(fs.readFileSync(file,"utf8")),encoded=Buffer.from(JSON.stringify(payload)).toString("base64url");
const signature=crypto.sign(null,Buffer.from(encoded,"utf8"),fs.readFileSync(priv,"utf8")).toString("base64url");
const output=file.replace(/\\.json$/i,"")+".hive-license";fs.writeFileSync(output,encoded+"."+signature,{flag:"wx"});console.log("Licence signée :",output);