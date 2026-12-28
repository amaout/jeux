/* Fabrique la version en un seul fichier :  node outils/assembler.js  ->  Les-Chats-Malins.html */
const fs = require("fs"), path = require("path"), R = path.join(__dirname, ".."), lire = f => fs.readFileSync(path.join(R, f), "utf8");
const b64 = (f, t) => `data:${t};base64,${fs.readFileSync(path.join(R, f)).toString("base64")}`;
let h = lire("index.html");
h = h.replace(/<link rel="(manifest|apple-touch-icon)"[^>]*>\n/g, "")
  .replace("icones/icone-192.png", () => b64("icones/icone-192.png", "image/png"))
  .replace("icones/accueil.jpg", () => b64("icones/accueil.jpg", "image/jpeg"))
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${lire("style.css").replace("polices/grandstander-700.woff2", b64("polices/grandstander-700.woff2", "font/woff2")).replace("icones/chats.webp", b64("icones/chats.webp", "image/webp"))}</style>`)
  .replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>\n${lire(f)}</script>`);
fs.writeFileSync(path.join(R, "Les-Chats-Malins.html"), h);
console.log("Les-Chats-Malins.html", Math.round(h.length / 1024), "Ko");
