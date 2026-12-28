/* Fabrique la version en un seul fichier :  node outils/assembler.js  ->  Echecs-d-Ivoire.html */
const fs = require("fs"), path = require("path"), R = path.join(__dirname, ".."), lire = f => fs.readFileSync(path.join(R, f), "utf8"), b64 = (f, t) => `data:${t};base64,${fs.readFileSync(path.join(R, f)).toString("base64")}`;
const css = lire("style.css").replace(/url\((polices\/[^)]+)\)/g, (_, f) => `url(${b64(f, "font/woff2")})`).replace("icones/pieces.webp", () => b64("icones/pieces.webp", "image/webp"));
const h = lire("index.html").replace(/<link rel="(manifest|apple-touch-icon)"[^>]*>\n/g, "").replace("icones/icone-192.png", () => b64("icones/icone-192.png", "image/png"))
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${css}</style>`).replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>\n${lire(f)}</script>`);
fs.writeFileSync(path.join(R, "Echecs-d-Ivoire.html"), h); console.log("Echecs-d-Ivoire.html", Math.round(h.length / 1024), "Ko");
