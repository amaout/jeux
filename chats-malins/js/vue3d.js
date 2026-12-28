/* LES CHATS MALINS — la vue en 3D. Elle ne connaît pas les règles : jeu.js lui dit quoi montrer. */

/* Un pelage par région. f : fourrure, r : rayures, taches ou parties blanches, m : museau et ventre, o : yeux,
   motif : 0 uni, 1 tigré, 2 calico, 3 siamois, 4 plastron ; pose : assis, couche ou debout. */
const PELAGES = [
  { f: "#A5A1AB", r: "#5B5664", m: "#F4ECE2", o: "#A9CC46", motif: 1, pose: "assis" },
  { f: "#F29A42", r: "#C2601A", m: "#FFEFD9", o: "#8CC152", motif: 1, pose: "couche" },
  { f: "#3F3748", r: "#3F3748", m: "#51475C", o: "#F7C73A", motif: 0, pose: "assis" },
  { f: "#FFFCF6", r: "#FFFCF6", m: "#FFF6F0", o: "#5DB2E6", motif: 0, pose: "debout" },
  { f: "#FFFAF2", r: "#EE9040", m: "#FFFFFF", o: "#A9CC46", motif: 2, pose: "couche" },
  { f: "#F3E5CC", r: "#5F4538", m: "#F8EEDD", o: "#4FA5EA", motif: 3, pose: "assis" },
  { f: "#3F3748", r: "#FFFFFF", m: "#FFFFFF", o: "#A9CC46", motif: 4, pose: "debout" },
  { f: "#A97F5B", r: "#63402A", m: "#F5E4CB", o: "#F7C73A", motif: 1, pose: "debout" },
  { f: "#8296B2", r: "#8296B2", m: "#A3B3C8", o: "#F7A928", motif: 0, pose: "couche" },
  { f: "#F5C083", r: "#FFFFFF", m: "#FFFFFF", o: "#69BE70", motif: 4, pose: "assis" }
];
const SOCLE = { assis: [0, .665, .045], couche: [0, .445, .225], debout: [0, .665, .235] };   // place de la tête
const QUEUE = {
  assis: [[0, .10, -.27], [.16, .05, -.37], [.34, .06, -.24], [.40, .10, -.02], [.36, .16, .14]],
  couche: [[0, .12, -.37], [-.20, .06, -.44], [-.36, .06, -.28], [-.40, .08, -.06], [-.36, .12, .10]],
  debout: [[0, .42, -.34], [.02, .56, -.45], [.06, .74, -.47], [.13, .90, -.40], [.22, .97, -.30]]
};

function creerVue3D(hote, couleurs) {
  "use strict";
  const T = THREE;
  let rendu;
  try { rendu = new T.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return null; }
  rendu.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFSoftShadowMap;
  rendu.setClearColor(0, 0);
  hote.append(rendu.domElement);

  const scene = new T.Scene(), camera = new T.PerspectiveCamera(24, 1, .1, 200);
  scene.add(new T.HemisphereLight("#FFFDF7", "#DCC3D6", 1.45));
  const soleil = new T.DirectionalLight("#FFF1D6", 1.75), contre = new T.DirectionalLight("#DCD2FF", .6);
  soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.radius = 5; soleil.shadow.normalBias = .02; soleil.shadow.bias = -.0004;
  scene.add(soleil, soleil.target, contre);

  /* ---------- fourrure : les motifs sont calculés sur la surface, donc toujours nets ---------- */
  const BRUIT = `
    float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float br(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
      return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float bande(float v,float l){return 1.-smoothstep(l*.75,l*1.15,abs(v));}
    vec3 pelage(vec3 p,vec3 n){
      vec3 c=cF; float w=br(p*9.)-.5, x=abs(p.x);
      if(partie==0){                                             // tête
        float museau=1.-smoothstep(.85,1.05,length(vec2(p.x/.125,(p.y+.105)/.082)));museau*=step(.05,p.z);
        float oreille=smoothstep(.15,.19,p.y);
        if(motif==1){
          float s=max(bande(p.x+w*.02,.016),bande(x-.062-p.y*.10+w*.02,.015))*smoothstep(.075,.115,p.y)*(1.-oreille*.0);
          float j=max(bande(p.y+.005-(x-.2)*.35+w*.03,.014),bande(p.y+.075-(x-.2)*.25+w*.03,.014))*smoothstep(.185,.215,x);
          float d=smoothstep(.1,.3,sin(p.y*36.+w*4.))*smoothstep(-.02,-.10,p.z);
          c=mix(c,cR,max(max(s,j),d)*.92);
        }else if(motif==2){
          c=mix(c,cN,smoothstep(.0,.02,p.x-.03+w*.10+max(0.,-.02-p.y)*1.6));
          c=mix(c,cR,smoothstep(.0,.02,-p.x-.045+w*.10+max(0.,.02-p.y)*1.2));
        }else if(motif==3){
          c=mix(c,cR,1.-smoothstep(.55,1.05,length(vec2(p.x/.19,(p.y+.055)/.17))+(1.-step(.0,p.z))));
          c=mix(c,cR,oreille);museau=0.;
        }else if(motif==4){
          c=mix(c,cR,(1.-smoothstep(.0,.018,x-.020-max(0.,.07-p.y)*(p.y<-.04?.75:.42)-(p.y<-.04?-.0363:0.)+w*.02))*step(.0,p.z)*(1.-smoothstep(.15,.17,p.y)));museau=0.;
        }
        c=mix(c,cM,museau);
        vec2 a=vec2(x-(.168+(p.y-.15)*.24),p.y);                  // creux rose des oreilles
        float creux=(1.-smoothstep(.75,1.05,abs(a.x)/max(.001,.064*(1.-(a.y-.13)/.215))))*step(.16,p.y)*smoothstep(.15,.45,n.z);
        c=mix(c,vec3(.93,.47,.47),creux*.9);
        c=mix(c,vec3(.96,.45,.45),.32*(1.-smoothstep(.3,1.,length(vec2((x-.195)/.055,(p.y+.075)/.034))))*step(.0,p.z));
      }else if(partie==1){                                       // corps
        float ventre=(1.-smoothstep(.07,.115,x+w*.03))*smoothstep(.0,.06,p.z)*step(.12,p.y);
        float patte=1.-smoothstep(.075,.095,p.y+w*.02);
        if(motif==1){
          float s=smoothstep(.15,.42,sin((axe>.5?p.z*30.:p.y*30.-p.z*9.)+w*5.))*smoothstep(.055,.10,x+step(p.z,.0)*.2)*smoothstep(.10,.15,p.y);
          c=mix(c,cR,s*.92);c=mix(c,cM,max(ventre,patte));
        }else if(motif==2){
          float a=br(p*5.5+3.),b=br(p*5.5+21.);
          c=mix(c,cR,smoothstep(.54,.57,a)*step(.1,p.y));c=mix(c,cN,smoothstep(.56,.59,b)*step(.1,p.y));
          c=mix(c,cM,max(ventre,patte));
        }else if(motif==3){c=mix(c,cR,1.-smoothstep(.09,.20,p.y));}
        else if(motif==4){c=mix(c,cR,max(ventre,patte));}
        else c=mix(c,cM,ventre*.7);
      }else{                                                     // queue : p.x va de la base (0) au bout (1)
        if(motif==1)c=mix(c,cR,max(smoothstep(.1,.3,sin(p.x*34.)),smoothstep(.84,.88,p.x)));
        else if(motif==2)c=mix(cN,cR,smoothstep(.45,.5,p.x));
        else if(motif==3)c=mix(c,cR,smoothstep(.1,.5,p.x));
        else if(motif==4)c=mix(c,cR,smoothstep(.74,.78,p.x));
      }
      float poil=br(vec3(p.x*95.,p.y*34.,p.z*95.))-.5;
      return c*(1.+poil*.11);
    }`;
  const noir = new T.Color("#443A4C");
  function matiere(p, partie) {
    const m = new T.MeshStandardMaterial({ roughness: .88, metalness: 0 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { cF: { value: new T.Color(p.f) }, cR: { value: new T.Color(p.r) }, cM: { value: new T.Color(p.m) }, cN: { value: noir }, motif: { value: p.motif }, partie: { value: partie }, axe: { value: p.pose === "assis" ? 0 : 1 } });
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\n#ifdef EN_QUEUE\nattribute vec3 rang;\n#endif\nvarying vec3 vP;varying vec3 vN0;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n#ifdef EN_QUEUE\nvP=rang;\n#else\nvP=position;\n#endif\nvN0=normal;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;varying vec3 vN0;uniform vec3 cF,cR,cM,cN;uniform int motif,partie;uniform float axe;" + BRUIT)
        .replace("#include <color_fragment>", "diffuseColor.rgb=pelage(vP,normalize(vN0));")
        .replace("#include <opaque_fragment>", "float bord=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.6);outgoingLight+=(diffuseColor.rgb*.55+.10)*bord*.55;\n#include <opaque_fragment>");
    };
    if (partie === 2) m.defines = { ...m.defines, EN_QUEUE: "" };
    m.customProgramCacheKey = () => "chat" + (partie === 2);
    return m;
  }

  /* ---------- volumes ---------- */
  const octets = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
  const formes = {};
  for (const k in FORMES) {
    const f = FORMES[k], g = new T.BufferGeometry(), p = new Int16Array(octets(f.p)), v = new Float32Array(p.length);
    for (let i = 0; i < p.length; i++) v[i] = p[i] / 32767 * f.s;
    g.setAttribute("position", new T.BufferAttribute(v, 3));
    g.setAttribute("normal", new T.BufferAttribute(new Int8Array(octets(f.n)), 3, true));
    g.setIndex(new T.BufferAttribute(new Uint16Array(octets(f.i)), 1));
    formes[k] = g;
  }
  const gOeil = new T.SphereGeometry(1, 24, 16);
  { const p = gOeil.attributes.position, u = gOeil.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * .5 + .5, p.getY(i) * .5 + .5); }
  const gNez = new T.SphereGeometry(1, 14, 10), gBouche = new T.TorusGeometry(.021, .0052, 6, 12, Math.PI), gFerme = new T.TorusGeometry(.046, .0095, 6, 16, Math.PI), gSourcil = new T.CapsuleGeometry(.010, .075, 4, 8);
  const encre = new T.MeshBasicMaterial({ color: "#2A1C35" }), clair = new T.MeshBasicMaterial({ color: "#FBE9EE" }), mNez = new T.MeshStandardMaterial({ color: "#EE8088", roughness: .35 });
  const gMoust = new T.BufferGeometry();
  { const a = []; for (const s of [-1, 1]) for (const [y, dy] of [[-.075, .035], [-.092, -.005], [-.108, -.05]]) a.push(s * .10, y, .20, s * .36, y + dy, .16); gMoust.setAttribute("position", new T.BufferAttribute(new Float32Array(a), 3)); }
  const mMoust = new T.LineBasicMaterial({ color: "#6A5A72", transparent: true, opacity: .75 });

  function texOeil(couleur, fache) {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d"), d = x.createRadialGradient(64, 84, 8, 64, 64, 60);
    x.fillStyle = "#2A1C35"; x.fillRect(0, 0, 128, 128);
    d.addColorStop(0, "#FFF6C8"); d.addColorStop(.35, couleur); d.addColorStop(1, couleur);
    x.fillStyle = d; x.beginPath(); x.arc(64, 64, 53, 0, 7); x.fill();
    x.fillStyle = "#150C1C"; x.beginPath(); x.ellipse(64, 62, fache ? 13 : 32, 39, 0, 0, 7); x.fill();
    x.fillStyle = "#fff"; x.beginPath(); x.ellipse(80, 43, 14, 16, 0, 0, 7); x.fill(); x.beginPath(); x.arc(47, 82, 6.5, 0, 7); x.fill();
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  const cache = {};
  const outils = i => cache[i] ||= (p => ({ m: [0, 1, 2].map(k => matiere(p, k)), o: new T.MeshBasicMaterial({ map: texOeil(p.o) }), f: new T.MeshBasicMaterial({ map: texOeil(p.o, true) }) }))(PELAGES[i]);

  const NR = 18, NS = 9, iQueue = [];
  for (let r = 0; r < NR; r++) for (let s = 0; s < NS; s++) { const a = r * (NS + 1) + s, b = a + NS + 1; iQueue.push(a, b, a + 1, b, b + 1, a + 1); }
  const V = () => new T.Vector3(), v1 = V(), v2 = V(), v3 = V(), v4 = V();
  function geoQueue() {
    const g = new T.BufferGeometry(), nb = (NR + 1) * (NS + 1), rg = new Float32Array(nb * 3);
    for (let i = 0; i < nb; i++) { rg[i * 3] = Math.floor(i / (NS + 1)) / NR; rg[i * 3 + 1] = i % (NS + 1) / NS; }
    for (const k of ["position", "normal"]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(nb * 3), 3));
    g.setAttribute("rang", new T.BufferAttribute(rg, 3)); g.setIndex(iQueue); return g;
  }
  const cr = (p, t, k) => {                             // courbe de Catmull-Rom
    const n = p.length - 1, f = Math.min(t, .9999) * n, i = Math.floor(f), u = f - i, a = p[Math.max(0, i - 1)][k], b = p[i][k], c = p[i + 1][k], d = p[Math.min(n, i + 2)][k];
    return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
  };
  function plierQueue(c, t) {
    const P = QUEUE[c.pose], pos = c.queue.geometry.attributes.position, nor = c.queue.geometry.attributes.normal, h = c.pose === "debout";
    const pt = (u, o) => { const b = Math.sin(t * 1.7 + c.ph - u * 2.2) * u * u; return o.set(cr(P, u, 0) + (h ? b * .11 : b * .02), cr(P, u, 1) + (h ? 0 : Math.max(0, b) * .10), cr(P, u, 2) + (h ? 0 : b * .03)); };
    for (let r = 0, i = 0; r <= NR; r++) {
      const u = r / NR; pt(u, v1); pt(Math.min(1, u + .02), v2); pt(Math.max(0, u - .02), v3); v2.sub(v3).normalize();
      v3.set(.3, .1, .95).cross(v2).normalize(); v4.copy(v2).cross(v3);
      const e = .050 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (u - .86) / .14), 2))) * (.86 + .3 * u);
      for (let s = 0; s <= NS; s++, i++) {
        const a = s / NS * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), nx = v3.x * x + v4.x * y, ny = v3.y * x + v4.y * y, nz = v3.z * x + v4.z * y;
        nor.setXYZ(i, nx, ny, nz); pos.setXYZ(i, v1.x + nx * e, v1.y + ny * e, v1.z + nz * e);
      }
    }
    pos.needsUpdate = nor.needsUpdate = true;
  }

  function creerChat(i) {
    const p = PELAGES[i], O = outils(i), g = new T.Group(), corps = new T.Group(), tete = new T.Group();
    const poser = (parent, geo, mat, ombre) => { const m = new T.Mesh(geo, mat); m.castShadow = !!ombre; m.receiveShadow = !!ombre; parent.add(m); return m; };
    poser(corps, formes[p.pose], O.m[1], true);
    const queue = poser(corps, geoQueue(), O.m[2], true); queue.frustumCulled = false;
    poser(tete, formes.tete, O.m[0], true);
    const yeux = [], fermes = [], sourcils = [], sombre = p.motif === 0 && p.f === "#3F3748" || p.motif === 4 && p.f === "#3F3748";
    for (const s of [-1, 1]) {
      const y = poser(tete, gOeil, O.o); y.position.set(s * .118, .008, .186); y.scale.set(.066, .074, .032); y.rotation.set(-.03, s * .42, 0); yeux.push(y);
      const bg = sombre || (p.motif === 2 && s > 0) ? clair : encre;
      const f = poser(tete, gFerme, bg); f.position.set(s * .118, .0, .212); f.rotation.y = s * .42; fermes.push(f);
      const q = poser(tete, gSourcil, bg); q.position.set(s * .112, .088, .222); q.rotation.set(-.25, s * .35, s * 1.12 + (s < 0 ? 0 : 0)); q.rotation.z = Math.PI / 2 + s * .42; sourcils.push(q);
      const b = poser(tete, gBouche, p.motif === 3 || p.motif === 0 && sombre ? clair : encre); b.position.set(s * .021, -.103, .240); b.rotation.set(.15, s * .15, Math.PI);
    }
    const nez = poser(tete, gNez, mNez); nez.position.set(0, -.066, .243); nez.scale.set(.023, .016, .013);
    tete.add(new T.LineSegments(gMoust, mMoust));
    tete.position.set(...SOCLE[p.pose]);
    corps.add(tete); g.add(corps);
    const c = { g, corps, tete, queue, yeux, fermes, sourcils, O, i, pose: p.pose, ph: i * 1.7, humeur: null, base: p.pose === "assis" ? .22 : p.pose === "couche" ? -.55 : .62 };
    corps.rotation.y = c.base;
    humeur(c, ""); plierQueue(c, 0);
    return c;
  }
  function humeur(c, h) {
    if (c.humeur === h) return; c.humeur = h;
    const clos = h === "content" || h === "dodo";
    c.yeux.forEach(y => { y.visible = !clos; y.material = h === "fache" ? c.O.f : c.O.o; });
    c.fermes.forEach(f => { f.visible = clos; f.rotation.z = h === "dodo" ? Math.PI : 0; f.position.y = h === "dodo" ? .02 : -.012; });
    c.sourcils.forEach(s => s.visible = h === "fache");
  }
  function vivre(c, t, calme) {                          // respiration, tête, queue, clignement
    const r = Math.sin(t * 2.1 + c.ph), b = calme ? 0 : 1;
    c.corps.scale.set(1 + r * .006 * b, 1 + r * .013 * b, 1 + r * .006 * b);
    const vise = c.regard || 0;
    c.tete.rotation.set((c.leve ?? -.44) + Math.sin(t * .9 + c.ph) * .035 * b, -c.base * .92 + vise + Math.sin(t * .55 + c.ph * 2) * .16 * b, Math.sin(t * .7 + c.ph) * .06 * b);
    const k = (t * .31 + c.ph * .37) % 1, cl = b && k > .97 ? .12 : 1;
    c.yeux.forEach(y => y.scale.y = .074 * cl);
    if (b) plierQueue(c, t);
  }

  /* ---------- plateau ---------- */
  const HC = .17, TC = 1.27, plateau = new T.Group(); scene.add(plateau);
  const gCoussin = new T.RoundedBoxGeometry(.94, .24, .94, 4, .10);
  { const p = gCoussin.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > .02) { const x = p.getX(i) / .47, z = p.getZ(i) / .47; p.setY(i, p.getY(i) + .055 * (1 - x * x) * (1 - z * z)); } gCoussin.computeVertexNormals(); }
  const gX = new T.CapsuleGeometry(.050, .40, 4, 10); gX.rotateZ(Math.PI / 2);
  const mX = new T.MeshStandardMaterial({ color: "#4A3659", roughness: .6 });
  const blanc = new T.MeshStandardMaterial({ color: "#FFFFFF", roughness: .7 }), trait = new T.MeshStandardMaterial({ color: "#3B2A4A", roughness: .8 });
  const sol = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShadowMaterial({ color: "#6E4F6B", opacity: .20 })); sol.rotation.x = -Math.PI / 2; sol.position.y = -.42; sol.receiveShadow = true; scene.add(sol);

  let n = 0, reg = [], coussins = null, bords = null, chats = new Map(), partants = [], croix = new Map(), E = null, haut = [], cible = [], teinte = [], fete = 0;
  const M = new T.Matrix4(), C = new T.Color(), pale = new T.Color("#FFFFFF"), rouge = new T.Color("#D8324C");
  const px = i => i % n - (n - 1) / 2, pz = i => Math.floor(i / n) - (n - 1) / 2;
  const anneaux = [];

  function construire(taille, regions) {
    n = taille; reg = regions; chats.clear(); croix.clear(); partants = []; anneaux.length = 0; fete = 0;
    plateau.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); plateau.clear();
    const bac = new T.Mesh(new T.RoundedBoxGeometry(n + .42, .36, n + .42, 5, .17), blanc); bac.position.y = -.24; bac.castShadow = bac.receiveShadow = true;
    coussins = new T.InstancedMesh(gCoussin, new T.MeshStandardMaterial({ roughness: .85 }), n * n);
    coussins.castShadow = coussins.receiveShadow = true; coussins.frustumCulled = false;
    haut = new Array(n * n).fill(0); cible = haut.slice(); teinte = reg.map(g => new T.Color(couleurs[g]));
    teinte.forEach((c, i) => coussins.setColorAt(i, c));
    bords = new T.Group();
    const barre = (x, z, l, p) => { const b = new T.Mesh(new T.BoxGeometry(l, .10, p), trait); b.position.set(x, .10, z); bords.add(b); };
    for (let i = 0; i < n * n; i++) {
      if (i % n < n - 1 && reg[i] !== reg[i + 1]) barre(px(i) + .5, pz(i), .06, 1.06);
      if (i + n < n * n && reg[i] !== reg[i + n]) barre(px(i), pz(i) + .5, 1.06, .06);
    }
    plateau.add(bac, coussins, bords);
    const d = n * .75; soleil.position.set(-d * .75, d * 1.75, d * .65); soleil.shadow.camera.left = soleil.shadow.camera.bottom = -n * .86; soleil.shadow.camera.right = soleil.shadow.camera.top = n * .86; soleil.shadow.camera.far = d * 5; soleil.shadow.camera.updateProjectionMatrix();
    contre.position.set(d, d * .6, -d);
    E = null; cadrer(); tout();
  }
  function anneau(i, mat) {
    const g = new T.Group();
    for (const [x, z, l, p] of [[0, -.5, 1.08, .08], [0, .5, 1.08, .08], [-.5, 0, .08, 1.08], [.5, 0, .08, 1.08]]) { const b = new T.Mesh(new T.RoundedBoxGeometry(l, .13, p, 2, .035), mat); b.position.set(x, .13, z); g.add(b); }
    g.position.set(px(i), 0, pz(i)); plateau.add(g); anneaux.push(g);
  }
  let rond = null; const mFoyer = new T.MeshStandardMaterial({ color: "#6650B0", roughness: .6 });
  const mRouge = new T.MeshStandardMaterial({ color: "#D8324C", roughness: .6 });

  /* etat : { chats:[…], croix:[…], faute:Set, exclue:i=>bool, zone:[…], vise:[…], fini, contours } */
  function maj(etat) {
    const neuf = !E; E = etat; const t = performance.now() / 1000;
    for (const [i, c] of chats) if (!etat.chats.includes(i)) { chats.delete(i); partants.push({ c, t }); }
    etat.chats.forEach((i, k) => {
      let c = chats.get(i);
      if (!c) {
        c = creerChat(reg[i]); c.t0 = neuf ? -9 : t; c.g.position.set(px(i), HC, pz(i)); c.regard = -px(i) / n * .35;
        plateau.add(c.g); chats.set(i, c);
      }
      if (etat.faute.has(i) && c.humeur !== "fache") c.tf = t;
      c.rang = k; humeur(c, etat.fini ? "content" : etat.faute.has(i) ? "fache" : "");
    });
    for (const [i, x] of croix) if (!etat.croix.includes(i)) { plateau.remove(x); croix.delete(i); }
    for (const i of etat.croix) if (!croix.has(i)) {
      const x = new T.Group(); for (const s of [-1, 1]) { const b = new T.Mesh(gX, mX); b.rotation.y = s * Math.PI / 4; b.castShadow = true; x.add(b); }
      x.position.set(px(i), HC + .035, pz(i)); x.t0 = neuf ? -9 : t; plateau.add(x); croix.set(i, x);
    }
    anneaux.forEach(a => plateau.remove(a)); anneaux.length = 0;
    etat.faute.forEach(i => anneau(i, mRouge)); etat.vise.forEach(i => { if (!etat.faute.has(i)) anneau(i, trait); });
    for (let i = 0; i < n * n; i++) {
      cible[i] = etat.vise.includes(i) ? .14 : etat.zone.includes(i) ? .08 : etat.chats.includes(i) ? -.045 : 0;
      C.copy(teinte[i]); if (etat.exclue(i)) C.lerp(pale, .62); coussins.setColorAt(i, C);
    }
    coussins.instanceColor.needsUpdate = true;
    bords.visible = etat.contours;
    if (etat.fini && !fete) fete = t; if (!etat.fini) fete = 0;
    tout();
  }

  /* ---------- caméra ---------- */
  let az = 0, el = 0, azV = 0, elV = 0, tient = false; const EL = 1.08;
  function cadrer() {
    const e = EL + el, k = n / 2 + .22, dir = v1.set(Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)).clone();
    const coins = []; for (const x of [-k, k]) for (const z of [-k, k]) for (const y of [-.4, HC]) coins.push([x, y, z]);
    for (const x of [-k + .3, k - .3]) coins.push([x, 1.12, -k + .6]);
    const c = V(); let d = n * 3;
    for (let t = 0; t < 7; t++) {                        // recule et recentre jusqu'à remplir juste l'image
      camera.position.copy(c).addScaledVector(dir, d); camera.lookAt(c); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const q of coins) { v2.set(...q).project(camera); x0 = Math.min(x0, v2.x); x1 = Math.max(x1, v2.x); y0 = Math.min(y0, v2.y); y1 = Math.max(y1, v2.y); }
      const h = Math.tan(camera.fov * Math.PI / 360) * d;
      v3.setFromMatrixColumn(camera.matrixWorld, 0); v4.setFromMatrixColumn(camera.matrixWorld, 1);
      c.addScaledVector(v3, (x0 + x1) / 2 * h * camera.aspect).addScaledVector(v4, (y0 + y1) / 2 * h);
      d *= Math.max((x1 - x0) / 2, (y1 - y0) / 2) / .985;
    }
  }
  function taille() {
    const w = hote.clientWidth, h = hote.clientHeight; if (!actif || !w || !h) return;
    rendu.setSize(w, h, false); camera.aspect = w / h; if (n) { cadrer(); tout(); }
  }
  new ResizeObserver(taille).observe(hote);

  const rayon = new T.Raycaster(), dessus = new T.Plane(new T.Vector3(0, 1, 0), -HC), souris = new T.Vector2();
  function caseA(x, y, avecChats) {
    const r = rendu.domElement.getBoundingClientRect(); souris.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); rayon.setFromCamera(souris, camera);
    if (avecChats) {
      let mieux = -1, dist = 1e9;
      for (const [i, c] of chats) for (const [q, R] of [[c.tete.getWorldPosition(v1).clone(), .25], [v1.set(px(i), HC + .22, pz(i)).clone(), .24]]) if (rayon.ray.distanceToPoint(q) < R) { const d = q.distanceTo(camera.position); if (d < dist) { dist = d; mieux = i; } }
      if (mieux >= 0) return mieux;
    }
    if (!rayon.ray.intersectPlane(dessus, v1)) return -1;
    const k = Math.floor(v1.x + n / 2), l = Math.floor(v1.z + n / 2);
    return k < 0 || l < 0 || k >= n || l >= n ? -1 : l * n + k;
  }

  /* ---------- animation ---------- */
  const calme = matchMedia("(prefers-reduced-motion:reduce)"), rebond = u => u >= 1 ? 1 : 1 - Math.exp(-6 * u) * Math.cos(11 * u);
  let actif = false, sale = 2, img = 0;
  const tout = () => { sale = 3; };
  function etape(t) {
    const fixe = calme.matches; let bouge = false;
    if (!tient && (Math.abs(az) > .001 || Math.abs(el) > .001)) { az *= .90; el *= .90; if (Math.abs(az) + Math.abs(el) < .003) az = el = 0; cadrer(); bouge = true; }
    for (let i = 0; i < n * n; i++) { const d = cible[i] - haut[i]; if (Math.abs(d) > .0005) { haut[i] += fixe ? d : d * .2; bouge = true; } M.makeTranslation(px(i), .03 + haut[i], pz(i)); coussins.setMatrixAt(i, M); }
    coussins.instanceMatrix.needsUpdate = true;
    for (const [i, c] of chats) {
      vivre(c, t, fixe);
      const u = fixe ? 1 : Math.min(1, (t - c.t0) / .75); let y = 0, s = 1, e = 1, tour = 0;
      if (u < 1) { bouge = true; const w = Math.min(1, u / .32); y = (1 - w * w) * 1.5; s = Math.min(1, u / .12); if (w >= 1) e = 1 - .30 * Math.exp(-6 * (u - .32) / .68) * Math.cos(15 * (u - .32) / .68); }
      const f = t - (c.tf || -9); if (!fixe && f < .5) { tour = Math.sin(f * 44) * .22 * (1 - f / .5); bouge = true; }
      if (fete && !fixe) { const w = t - fete - c.rang * .08; if (w > 0 && w < 2.1) { const q = w % .7 / .7; y = Math.sin(q * Math.PI) * .55; tour = w < .7 ? q * Math.PI * 2 : 0; e = 1 + Math.sin(q * Math.PI * 2) * .06; } bouge = true; }
      c.g.position.y = HC + haut[i] + y; c.g.scale.set(s * (2 - e) * TC, s * e * TC, s * (2 - e) * TC); c.g.rotation.y = tour;
    }
    partants = partants.filter(p => { const u = fixe ? 1 : (t - p.t) / .22; if (u >= 1) { plateau.remove(p.c.g); p.c.queue.geometry.dispose(); return false; } p.c.g.scale.setScalar(1 - u); p.c.g.position.y = HC + u * .5; bouge = true; return true; });
    for (const x of croix.values()) { const u = fixe ? 1 : Math.min(1, (t - x.t0) / .3); x.scale.setScalar(Math.max(.01, rebond(u))); if (u < 1) bouge = true; }
    return bouge;
  }
  let demande = 0;
  function boucle() {
    if (!actif) return; demande = requestAnimationFrame(boucle); img++;
    const vivant = chats.size && !calme.matches;
    if (sale <= 0 && !(vivant && img % 2)) return;       // au repos : une image sur deux, ou aucune s'il n'y a pas de chat
    if (etape(performance.now() / 1000)) tout();
    rendu.render(scene, camera); if (sale > 0) sale--;
  }
  function activer(oui) { if (oui === actif) return; actif = oui; cancelAnimationFrame(demande); if (oui) { taille(); tout(); boucle(); } }

  return hote.vue3d = {
    foyer(i) { if (rond) plateau.remove(rond); rond = null; if (i >= 0) { anneau(i, mFoyer); rond = anneaux.pop(); } tout(); },
    construire, maj, activer, caseA, toile: rendu.domElement,
    tourner(da, de) { tient = true; az = Math.max(-.75, Math.min(.75, az + da)); el = Math.max(-.40, Math.min(.50, el + de)); cadrer(); tout(); },
    lacher() { tient = false; tout(); },
    /* pour les essais et outils/rendus.py */
    ou(i) { v1.set(px(i), HC, pz(i)).project(camera); const r = rendu.domElement.getBoundingClientRect(); return [r.left + (v1.x + 1) / 2 * r.width, r.top + (1 - v1.y) / 2 * r.height]; },
    interne: { T, scene, camera, rendu, plateau, sol, soleil, contre, creerChat, humeur, vivre, plierQueue, etape, cadrer, chats, fixer(a, e) { az = a; el = e; tient = true; cadrer(); } }
  };
}
