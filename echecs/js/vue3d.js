/* ÉCHECS D'IVOIRE — la scène en 3D : pièces en ivoire, table en bois rouge.
   Elle ne connaît pas les règles. Cases numérotées de 0 (a1) à 63 (h8).
   Pièces : 1 pion, 2 cavalier, 3 fou, 4 tour, 5 dame, 6 roi ; +8 pour les noirs. */
function creerVue(hote, rappels) {
  "use strict";
  const T = THREE, NOMS = [, "pion", "cavalier", "fou", "tour", "dame", "roi"];
  let rendu;
  try { rendu = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }); } catch (e) { return null; }
  let ratio = Math.min(devicePixelRatio || 1, 2);
  rendu.setPixelRatio(ratio);
  rendu.toneMapping = T.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.02;
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFSoftShadowMap;
  hote.append(rendu.domElement);
  const toile = rendu.domElement, scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, .5, 120);
  const FOND = new T.Color("#160807"); scene.background = FOND; scene.fog = new T.Fog(FOND, 30, 62);

  /* ---------- lumière : une pièce sombre, une grande fenêtre et une lampe chaude ---------- */
  {
    const s = new T.Scene(), panneau = (c, f, x, y, z, l, h) => { const m = new T.Mesh(new T.PlaneGeometry(l, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(f), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.add(new T.Mesh(new T.BoxGeometry(30, 18, 30), new T.MeshBasicMaterial({ color: new T.Color("#4A2A20").multiplyScalar(.42), side: T.BackSide })));
    panneau("#FFF3DF", 9, -9, 7, -3, 6, 7); panneau("#FFE1B4", 5.500, 3, 8.500, 4, 7, 4); panneau("#FFD9B0", 3, 11, 3, -5, 2.500, 8); panneau("#FFE6CC", 1.600, 4, 4, -12, 9, 3);
    const p = new T.PMREMGenerator(rendu); scene.environment = p.fromScene(s, .025).texture; scene.environmentIntensity = .62; p.dispose();
  }
  const cle = new T.DirectionalLight("#FFEBCB", 2.9), appoint = new T.DirectionalLight("#FFC9A0", .55);
  cle.position.set(-7.500, 12.500, 3.500); appoint.position.set(8, 6, 6);
  cle.castShadow = true; cle.shadow.mapSize.set(2048, 2048); cle.shadow.radius = 6; cle.shadow.bias = -.0005; cle.shadow.normalBias = .02;
  Object.assign(cle.shadow.camera, { left: -7.500, right: 7.500, top: 7.500, bottom: -7.500, near: 2, far: 28 });
  scene.add(cle, appoint);

  /* ---------- matières ---------- */
  const BRUIT = `
    float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float b2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
    float fb(vec2 x){return b2(x)*.5+b2(x*2.03+7.1)*.27+b2(x*4.1+3.7)*.15+b2(x*8.3+1.9)*.08;}`;

  function matiereIvoire(noir) {
    const m = new T.MeshPhysicalMaterial({ color: "#FFFFFF", roughness: noir ? .30 : .36, metalness: 0, clearcoat: noir ? .75 : .55, clearcoatRoughness: .20, ior: 1.54 });
    m.onBeforeCompile = s => {
      s.uniforms.cBase = { value: new T.Color(noir ? "#40200F" : "#F6E7C8") }; s.uniforms.cCreux = { value: new T.Color(noir ? "#0D0503" : "#8A5421") }; s.uniforms.cVeine = { value: new T.Color(noir ? "#5E2F16" : "#E4C48E") };
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float ouv;varying float vO;varying vec3 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvO=ouv;vP=position;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vO;varying vec3 vP;uniform vec3 cBase,cCreux,cVeine;" + BRUIT)
        .replace("#include <color_fragment>", `
          float a=atan(vP.x,vP.z);
          float fil=b2(vec2(a*16.+b2(vec2(vP.y*3.,a*2.))*2.5,vP.y*1.6)), nuage=fb(vec2(vP.x+vP.z*.7,vP.y)*3.2);
          vec3 iv=mix(cBase,cVeine,smoothstep(.45,1.,fil)*.38+smoothstep(.45,.8,nuage)*.40);
          float creux=1.-smoothstep(.42,.93,vO); iv=mix(iv,cCreux,creux*${noir ? ".85" : ".72"});
          diffuseColor.rgb=iv;`)
        .replace("#include <aomap_fragment>", "float ao2=mix(.35,1.,smoothstep(.2,.95,vO));reflectedLight.indirectDiffuse*=ao2;reflectedLight.indirectSpecular*=ao2;clearcoatSpecularIndirect*=ao2;")
        .replace("#include <opaque_fragment>", `
          float bord=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.2);
          outgoingLight+=diffuseColor.rgb*vec3(1.,.72,.42)*(${noir ? ".05+bord*.16" : ".07+bord*.20"})*ao2;   // lumière qui traverse l'ivoire
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => "ivoire" + noir;
    return m;
  }
  const ivoires = [matiereIvoire(false), matiereIvoire(true)];

  const reflet = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 0 });
  const taille = new T.Vector2(1, 1);
  const bois = new T.MeshPhysicalMaterial({ color: "#FFFFFF", roughness: .42, clearcoat: .85, clearcoatRoughness: .16 });
  bois.onBeforeCompile = s => {
    s.uniforms.tReflet = { value: reflet.texture }; s.uniforms.uTaille = { value: taille };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vM;varying vec3 vNM;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvM=(modelMatrix*vec4(position,1.)).xyz;vNM=mat3(modelMatrix)*normal;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vM;varying vec3 vNM;uniform sampler2D tReflet;uniform vec2 uTaille;float metal=0.;" + BRUIT + `
      vec3 rouge(vec2 p,float g){                               // veinage : x suit le fil du bois
        float o=fb(vec2(p.x*.30+g*3.1,p.y*1.15+g*7.7));
        float c=.5+.5*sin((p.y*1.5+o*4.2+g)*6.283);
        float f=fb(vec2(p.x*.9+g,p.y*15.+o*6.));
        float pore=smoothstep(.62,.86,b2(vec2(p.x*7.+g*5.,p.y*95.)))*smoothstep(.35,.75,b2(vec2(p.x*2.,p.y*22.+g)));
        vec3 k=mix(vec3(.118,.017,.010),vec3(.265,.043,.022),smoothstep(.05,1.,c*.34+f*.75));
        k=mix(k,vec3(.36,.082,.036),smoothstep(.60,.95,f)*.45);
        return k*(1.-pore*.42);
      }
      vec3 blond(vec2 p,float g){
        float o=fb(vec2(p.x*.35+g*2.7,p.y*1.4+g*5.3)),c=.5+.5*sin((p.y*2.3+o*4.2+g)*6.283),f=fb(vec2(p.x*1.1+g,p.y*17.+o*4.));
        vec3 k=mix(vec3(.500,.300,.145),vec3(.660,.440,.240),smoothstep(.1,.95,c*.35+f*.7));
        return k*(1.-smoothstep(.66,.9,b2(vec2(p.x*6.,p.y*80.+g)))*.18);
      }`)
      .replace("#include <color_fragment>", `
        vec2 q=vM.xz;float pan=floor(q.y/2.35+.5);vec3 k=rouge(q+vec2(pan*5.3,0.),pan*1.7);
        if(vNM.y>.9){
          vec2 a=abs(q);float m=max(a.x,a.y),px=fwidth(m)*.8+.002;
          if(m<4.){
            vec2 c=floor(q+4.);float g=h2(c+3.3),par=mod(c.x+c.y,2.);vec2 r=mod(c.x*3.+c.y*5.+floor(g*4.),2.)<1.?q:q+vec2(0.,.37);
            k=par<.5?blond(r+c*2.1,g*9.):rouge(r*1.15+c*1.7,g*9.)*.98;
            vec2 j=abs(fract(q)-.5);k*=1.-.45*smoothstep(.488-px*.5,.498,max(j.x,j.y));
          }else{
            float ivo=1.-smoothstep(.018,.018+px,abs(m-4.055)),lai=1.-smoothstep(.030,.030+px,abs(m-4.70));
            k*=1.-.35*(1.-smoothstep(0.,.10,m-4.));
            k=mix(k,vec3(.86,.74,.52),ivo);k=mix(k,vec3(.95,.62,.25),lai);metal=lai;
          }
        }
        diffuseColor.rgb=k;`)
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor=metalness+metal*.95;")
      .replace("#include <opaque_fragment>", `
        if(vNM.y>.9){
          vec2 u=gl_FragCoord.xy/uTaille;float d=length(vViewPosition)*.00004;vec4 r=vec4(0.);
          for(int i=0;i<5;i++)for(int j=0;j<3;j++)r+=texture2D(tReflet,u+vec2(float(i)-2.,float(j)-1.)*vec2(1.1,1.6)/900.);r/=15.;
          float fr=.12+.55*pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.5);
          outgoingLight=mix(outgoingLight,r.rgb/max(r.a,.001),r.a*fr);
        }
        #include <opaque_fragment>`);
  };

  /* ---------- table ---------- */
  const table = new T.Group(); scene.add(table);
  const ajoute = (g, y, m = bois) => { const o = new T.Mesh(g, m); o.position.y = y; o.receiveShadow = true; table.add(o); return o; };
  ajoute(new T.RoundedBoxGeometry(13.200, .34, 13.200, 6, .15), -.17); ajoute(new T.RoundedBoxGeometry(12.700, .30, 12.700, 4, .12), -.46); ajoute(new T.BoxGeometry(11.600, 1.300, 11.600), -1.200);
  for (const [x, z] of [[-5.200, -5.200], [5.200, -5.200], [-5.200, 5.200], [5.200, 5.200]]) { const p = ajoute(new T.CylinderGeometry(.55, .34, 9, 24), -6.200); p.position.x = x; p.position.z = z; }
  {                                                       // coordonnées incrustées en ivoire
    const c = document.createElement("canvas"); c.width = 1024; c.height = 128; const x = c.getContext("2d"); x.font = "84px Marcellus, Georgia, serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#F0DDB6";
    const dessine = () => { x.clearRect(0, 0, 1024, 128); x.font = "84px Marcellus, Georgia, serif"; [..."abcdefgh12345678"].forEach((l, i) => x.fillText(l, i * 64 + 32, 68)); t.needsUpdate = true; sale = 3; };
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    const m = new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    for (let i = 0; i < 16; i++) for (const s of [1, -1]) {
      const g = new T.PlaneGeometry(.21, .42), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setX(k, (i + u.getX(k)) / 16);
      const o = new T.Mesh(g, m), r = i % 8 - 3.5; o.rotation.set(-Math.PI / 2, 0, s > 0 ? 0 : Math.PI); o.position.set(i < 8 ? r : -s * 4.38, .003, i < 8 ? s * 4.38 : -r); table.add(o);
    }
    var sale = 3; dessine(); document.fonts?.load("84px Marcellus").then(dessine, () => {});
  }

  /* ---------- volumes ---------- */
  const octets = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, corps = {}, tetes = {};
  for (const k in FORMES.profils) {
    const p = FORMES.profils[k], S = 56, g = new T.LatheGeometry(p.map(q => new T.Vector2(q[0], q[1])), S), a = new Float32Array(g.attributes.position.count);
    for (let i = 0; i < a.length; i++) a[i] = p[i % p.length][2];
    g.setAttribute("ouv", new T.BufferAttribute(a, 1)); corps[k] = g;
  }
  for (const k in FORMES.tetes) {
    const f = FORMES.tetes[k], g = new T.BufferGeometry(), p = new Int16Array(octets(f.p)), v = new Float32Array(p.length); for (let i = 0; i < p.length; i++) v[i] = p[i] / 32767 * f.s;
    g.setAttribute("position", new T.BufferAttribute(v, 3)); g.setAttribute("normal", new T.BufferAttribute(new Int8Array(octets(f.n)), 3, true));
    g.setAttribute("ouv", new T.BufferAttribute(new Uint8Array(octets(f.a)), 1, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(octets(f.i)), 1)); tetes[k] = g;
  }
  const degrade = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), d = x.createRadialGradient(64, 64, 16, 64, 64, 64); d.addColorStop(0, "rgba(12,2,0,.80)"); d.addColorStop(.62, "rgba(12,2,0,.50)"); d.addColorStop(1, "rgba(12,2,0,0)"); x.fillStyle = d; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  const mContact = new T.MeshBasicMaterial({ map: degrade, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), gContact = new T.PlaneGeometry(1.080, 1.080);

  const pieces = new T.Group(), sols = new T.Group(); scene.add(pieces, sols);
  const ECH = 1.06;
  function creerPiece(code) {
    const nom = NOMS[code & 7], noir = code > 8 ? 1 : 0, g = new T.Group();
    for (const x of [corps[nom], tetes[nom]]) if (x) { const m = new T.Mesh(x, ivoires[noir]); m.castShadow = m.receiveShadow = true; g.add(m); }
    g.rotation.y = noir ? 0 : Math.PI; if (nom === "cavalier") g.rotation.y += noir ? .45 : -.45;
    g.scale.setScalar(ECH); pieces.add(g);
    const o = new T.Mesh(gContact, mContact); o.rotation.x = -Math.PI / 2; o.position.y = .002; o.renderOrder = 1; sols.add(o);
    return { g, o, code, anim: null, e: 1 };
  }
  const oter = p => { pieces.remove(p.g); sols.remove(p.o); };

  /* ---------- position ---------- */
  const X = c => c % 8 - 3.5, Z = c => 3.5 - (c >> 3);
  let surCase = new Array(64).fill(null), prises = [[], []], portrait = true, bas = 0;       // bas : 0 blancs en bas, 1 noirs en bas
  function placePrise(camp, k) {                          // les pièces prises attendent sur la table, du côté du preneur
    const s = (camp === bas ? 1 : -1) * (bas ? -1 : 1), t = bas ? -1 : 1;
    return portrait ? [t * (-3.95 + k * .56), s * 5.18] : [t * 5.20 + (k > 7 ? t * .60 : 0), s * (3.900 - (k % 8) * .56)];
  }
  function aller(p, x, z, e, anime, saut) {
    p.but = [x, z, e];
    if (!anime) { p.anim = null; p.g.position.set(x, 0, z); p.g.scale.setScalar(ECH * e); p.e = e; return; }
    const d = Math.hypot(x - p.g.position.x, z - p.g.position.z); if (d < .001 && p.e === e && !p.anim) return;
    p.anim = { x0: p.g.position.x, y0: p.g.position.y, z0: p.g.position.z, e0: p.e, t0: performance.now(), d: Math.min(720, 300 + d * 45), h: saut };
  }
  /* cible : 64 codes ; pris : [codes pris par les blancs, codes pris par les noirs] */
  function synchro(cible, pris, anime) {
    const libres = [], manque = [];
    for (let c = 0; c < 64; c++) { const p = surCase[c]; if (p && p.code !== cible[c]) { libres.push({ p, c }); surCase[c] = null; } if (cible[c] && !surCase[c]) manque.push(c); }
    const reserve = prises.flat(); prises = [[], []];
    const besoin = pris.map(l => l.slice().sort((a, b) => (b & 7) - (a & 7)));
    const garde = new Set(); for (const l of besoin) for (const code of l) { const p = reserve.find(p => p.code === code && !garde.has(p)); if (p) garde.add(p); }
    for (const c of manque) {
      const code = cible[c]; let i = -1, m = 1e9;
      libres.forEach((l, k) => { if (l.p.code === code) { const d = Math.hypot(X(l.c) - X(c), Z(l.c) - Z(c)); if (d < m) { m = d; i = k; } } });
      let p = i >= 0 ? libres.splice(i, 1)[0].p : reserve.find(p => p.code === code && !garde.has(p));
      if (p && i < 0) reserve.splice(reserve.indexOf(p), 1);
      if (!p) { p = creerPiece(code); p.g.position.set(X(c), 0, Z(c)); p.e = anime ? .01 : 1; }
      surCase[c] = p; aller(p, X(c), Z(c), 1, anime, (code & 7) === 2 ? 1.25 : .30);
    }
    besoin.forEach((l, camp) => l.forEach((code, k) => {
      let i = reserve.findIndex(p => p.code === code), p;
      if (i >= 0) p = reserve.splice(i, 1)[0]; else if ((i = libres.findIndex(l => l.p.code === code)) >= 0) p = libres.splice(i, 1)[0].p; else { p = creerPiece(code); }
      const [x, z] = placePrise(camp, k); prises[camp].push(p); aller(p, x, z, .60, anime, 1.7);
    }));
    for (const l of libres) oter(l.p); for (const p of reserve) oter(p);
    sale = 3; lancer();
  }
  const ranger = () => prises.forEach((l, camp) => l.forEach((p, k) => aller(p, ...placePrise(camp, k), .60, false)));

  /* ---------- repères ---------- */
  const marques = new T.Group(); scene.add(marques);
  const plat = (g, c, o) => new T.Mesh(g, new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, toneMapped: false }));
  const gCase = new T.PlaneGeometry(.985, .985), gPoint = new T.CircleGeometry(.135, 32), gAnneau = new T.RingGeometry(.40, .475, 48), gCadre = new T.RingGeometry(.615, .695, 4, 1, Math.PI / 4);
  function marquer({ choix = -1, coups = [], dernier = [], echec = -1, indice = [] }) {
    marques.clear(); const met = (m, c, y = .004) => { m.rotation.x = -Math.PI / 2; m.position.set(X(c), y, Z(c)); m.renderOrder = 2; marques.add(m); };
    for (const c of dernier) met(plat(gCase, "#FFB52E", .34), c);
    if (echec >= 0) met(plat(gCase, "#FF1F0F", .62), echec);
    for (const c of indice) met(plat(gCadre, "#4FE0B0", .95), c, .006);
    if (choix >= 0) met(plat(gCase, "#7BE0A0", .55), choix, .005);
    for (const [c, prise] of coups) met(plat(prise ? gAnneau : gPoint, prise ? "#FF6A3D" : "#B8FFD6", prise ? .95 : .85), c, .007);
    for (let c = 0; c < 64; c++) if (surCase[c]) surCase[c].leve = c === choix;
    sale = 3; lancer();
  }

  /* ---------- caméra ---------- */
  const VUES = { joueur: [0, 1.10, 1], haut: [0, 1.5607, 1], ras: [.55, .40, 1] };
  let az = 0, el = 1.0, zoom = 1, vers = null, marges = [0, 0, 0, 0], azBase = 0;
  function cadrer() {
    const w = hote.clientWidth, h = hote.clientHeight, a = az + azBase, dir = new T.Vector3(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)), c = new T.Vector3(), v = new T.Vector3(), u = new T.Vector3();
    const kx = portrait ? 4.32 : 4.72, kz = portrait ? 4.72 : 4.72, coins = []; for (const x of [-kx, kx]) for (const z of [-kz, kz]) coins.push([x, 0, z]);
    for (const x of [-3.7, 3.7]) for (const z of [-3.5, 3.5]) coins.push([x, 2.02, z]);
    const [mh, md, mb, mg] = marges, uw = Math.max(50, w - mg - md), uh = Math.max(50, h - mh - mb);     // zone laissée libre par l'interface
    let d = 24;
    for (let t = 0; t < 9; t++) {
      camera.position.copy(c).addScaledVector(dir, d); camera.up.set(0, 1, 0); if (el > 1.55) camera.up.set(-Math.sin(a), 0, -Math.cos(a)); camera.lookAt(c); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const q of coins) { v.set(...q).project(camera); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      const H = Math.tan(camera.fov * Math.PI / 360) * d, cx = (mg - md) / w, cy = (mb - mh) / h;
      v.setFromMatrixColumn(camera.matrixWorld, 0); u.setFromMatrixColumn(camera.matrixWorld, 1);
      c.addScaledVector(v, ((x0 + x1) / 2 - cx) * H * camera.aspect).addScaledVector(u, ((y0 + y1) / 2 - cy) * H);
      d *= Math.max((x1 - x0) / 2 / (uw / w), (y1 - y0) / 2 / (uh / h)) * zoom;
    }
    scene.fog.near = d * 1.15; scene.fog.far = d * 2.3; sale = 3; lancer();
  }
  function redim() {
    const w = hote.clientWidth, h = hote.clientHeight; if (!w || !h) return;
    rendu.setPixelRatio(ratio); rendu.setSize(w, h, false); rendu.getDrawingBufferSize(taille); reflet.setSize(taille.x >> 1, taille.y >> 1);
    camera.aspect = w / h; const p = w - marges[1] - marges[3] < (h - marges[0] - marges[2]) * 1.05; if (p !== portrait) { portrait = p; ranger(); } cadrer();
  }
  new ResizeObserver(redim).observe(hote);
  function vue(nom, vite) { const [a, e, z] = VUES[nom]; az = Math.atan2(Math.sin(az), Math.cos(az)); if (vite) { az = a; el = e; zoom = z; vers = null; cadrer(); } else { vers = { a, e, z, b: bas ? Math.PI : 0 }; lancer(); } }
  function orienter(noirsEnBas, vite) { bas = noirsEnBas ? 1 : 0; const b = bas ? Math.PI : 0; if (vite) { azBase = b; ranger(); cadrer(); } else { ranger(); vers = { a: az, e: el, z: zoom, b }; lancer(); } }

  /* ---------- toucher ---------- */
  const rayon = new T.Raycaster(), pt = new T.Vector2(), planS = new T.Plane(new T.Vector3(0, 1, 0), 0), v0 = new T.Vector3();
  function viser(x, y) { const r = toile.getBoundingClientRect(); pt.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); rayon.setFromCamera(pt, camera); }
  function caseA(x, y) {                                  // { sol : case du plateau, pieces : cases des pièces sous le doigt, la plus proche d'abord }
    viser(x, y);
    const sol = rayon.ray.intersectPlane(planS, v0), f = sol ? Math.floor(v0.x + 4) : -1, r = sol ? Math.floor(4 - v0.z) : -1, cs = f < 0 || r < 0 || f > 7 || r > 7 ? -1 : r * 8 + f;
    const H = [, .95, 1.18, 1.35, 1.1, 1.6, 1.85], l = [], b = toile.getBoundingClientRect();
    for (let c = 0; c < 64; c++) if (surCase[c]) {
      const h = H[surCase[c].code & 7] * ECH; let vu = c === cs; for (let k = 0; k < 7 && !vu; k++) vu = rayon.ray.distanceToPoint(pt3.set(X(c), h * (k + .5) / 7, Z(c))) < (k < 2 ? .33 : .20);
      if (vu) { pt3.set(X(c), h * .32, Z(c)).project(camera); l.push([c, Math.hypot((pt3.x - pt.x) * b.width, (pt3.y - pt.y) * b.height)]); }
    }
    return { sol: cs, pieces: l.sort((a, b) => a[1] - b[1]).map(a => a[0]) };
  }
  const pt3 = new T.Vector3(), doigts = new Map(); let geste = null;
  toile.addEventListener("pointerdown", e => {
    if (e.button) return; doigts.set(e.pointerId, [e.clientX, e.clientY]); try { toile.setPointerCapture(e.pointerId); } catch (x) { /* sans importance */ }
    if (doigts.size === 2) { if (geste?.piece) reposer(); const [a, b] = [...doigts.values()]; geste = { pince: Math.hypot(a[0] - b[0], a[1] - b[1]), z: zoom }; return; }
    const q = caseA(e.clientX, e.clientY), p = rappels.saisir(q.pieces); geste = { x: e.clientX, y: e.clientY, p, q, bouge: false, saisir: p >= 0 };
  });
  toile.addEventListener("pointermove", e => {
    if (!doigts.has(e.pointerId) || !geste) return; doigts.set(e.pointerId, [e.clientX, e.clientY]);
    if (geste.pince) { const [a, b] = [...doigts.values()]; if (b) { zoom = Math.max(.45, Math.min(1.7, geste.z * geste.pince / Math.hypot(a[0] - b[0], a[1] - b[1]))); vers = null; cadrer(); } return; }
    if (!geste.bouge) { if (Math.hypot(e.clientX - geste.x, e.clientY - geste.y) < 9) return; geste.bouge = true; if (geste.saisir) { rappels.prendre(geste.p); geste.piece = surCase[geste.p]; geste.piece.anim = null; } }
    if (geste.piece) { viser(e.clientX, e.clientY); if (rayon.ray.intersectPlane(planS, v0)) { geste.piece.g.position.set(Math.max(-5, Math.min(5, v0.x)), .38, Math.max(-5, Math.min(5, v0.z))); geste.piece.tenu = true; sale = 3; lancer(); } }
    else { az -= (e.clientX - geste.x) * .006; el = Math.max(.20, Math.min(1.5607, el + (e.clientY - geste.y) * .005)); geste.x = e.clientX; geste.y = e.clientY; vers = null; cadrer(); }
  });
  function reposer() { const p = geste.piece; p.tenu = false; aller(p, p.but[0], p.but[1], 1, true, 0); geste.piece = null; sale = 3; lancer(); }
  const fin = e => {
    if (!doigts.delete(e.pointerId) || !geste) return; const g = geste;
    if (g.pince) { if (!doigts.size) geste = null; return; }
    if (g.piece) { const but = e.type === "pointerup" ? caseA(e.clientX, e.clientY).sol : -1; g.piece.tenu = false; if (but < 0 || but === g.p || !rappels.lacher(g.p, but)) reposer(); }
    else if (!g.bouge && e.type === "pointerup") rappels.toucher(g.q);
    geste = null;
  };
  for (const t of ["pointerup", "pointercancel"]) toile.addEventListener(t, fin);
  toile.addEventListener("wheel", e => { e.preventDefault(); zoom = Math.max(.45, Math.min(1.7, zoom * Math.exp(e.deltaY * .001))); vers = null; cadrer(); }, { passive: false });
  toile.addEventListener("contextmenu", e => e.preventDefault());

  /* ---------- image : on ne dessine que lorsque quelque chose change ---------- */
  const calme = matchMedia("(prefers-reduced-motion:reduce)"); let demande = 0, avant = 0;
  const lancer = () => { if (!demande) { if (performance.now() - avant > 200) avant = performance.now() - 16; } if (!demande) demande = requestAnimationFrame(image); };
  function etape(t) {
    let bouge = false; const dt = Math.min(.5, (t - avant) / 1000); avant = t;
    if (vers) {
      const k = calme.matches ? 1 : 1 - Math.exp(-8 * dt); let da = vers.a - az, db = vers.b - azBase; az += da * k; azBase += db * k; el += (vers.e - el) * k; zoom += (vers.z - zoom) * k;
      if (Math.abs(da) + Math.abs(db) + Math.abs(vers.e - el) + Math.abs(vers.z - zoom) < .002) { az = vers.a; azBase = vers.b; el = vers.e; zoom = vers.z; vers = null; } const v = vers; cadrer(); vers = v; bouge = true;
    }
    for (const p of [...surCase, ...prises[0], ...prises[1]]) if (p) {
      const a = p.anim;
      if (a) {
        const u = calme.matches ? 1 : Math.min(1, (t - a.t0) / a.d), s = u * u * (3 - 2 * u), [x, z, e] = p.but;
        p.g.position.set(a.x0 + (x - a.x0) * s, a.y0 * (1 - s) + Math.sin(Math.PI * Math.pow(u, .9)) * (a.h || 0), a.z0 + (z - a.z0) * s); p.e = a.e0 + (e - a.e0) * s; p.g.scale.setScalar(ECH * p.e);
        if (u >= 1) { p.anim = null; p.g.position.y = 0; rappels.pose?.(e < 1); } bouge = true;
      } else if (!p.tenu) { const y = p.leve ? .16 : 0, d = y - p.g.position.y; if (Math.abs(d) > .002) { p.g.position.y += calme.matches ? d : d * (1 - Math.exp(-20 * dt)); bouge = true; } else p.g.position.y = y; }
      p.o.position.x = p.g.position.x; p.o.position.z = p.g.position.z; const f = Math.max(.01, 1 - p.g.position.y * 1.1) * p.e; p.o.visible = f > .15; p.o.scale.setScalar(f * ((p.code & 7) === 1 ? .86 : 1));
    }
    return bouge;
  }
  function rendre() {
    // 1. reflet des pièces dans le vernis : la même scène, retournée
    table.visible = marques.visible = sols.visible = false; pieces.scale.y = -1; const b = scene.background, f = scene.fog; scene.background = null; scene.fog = null;
    cle.position.y *= -1; appoint.position.y *= -1; rendu.shadowMap.autoUpdate = false; const o = ivoires.map(m => m.receiveShadow); pieces.traverse(m => { m.receiveShadow = false; });
    rendu.setRenderTarget(reflet); rendu.setClearColor(0, 0); rendu.clear(); rendu.render(scene, camera); rendu.setRenderTarget(null);
    // 2. la vraie image
    pieces.traverse(m => { m.receiveShadow = true; }); cle.position.y *= -1; appoint.position.y *= -1; pieces.scale.y = 1; scene.background = b; scene.fog = f; table.visible = marques.visible = sols.visible = true;
    rendu.shadowMap.autoUpdate = true; rendu.render(scene, camera);
  }
  function image(t) { demande = 0; if (etape(performance.now())) sale = 2; rendre(); if (--sale > 0) lancer(); }

  return hote.vue = {
    toile, synchro, marquer, vue, orienter, caseA,
    marges(h, d, b, g) { marges = [h, d, b, g]; redim(); },
    qualite(r) { ratio = r; redim(); },
    ou(c) { v0.set(X(c), 0, Z(c)).project(camera); const r = toile.getBoundingClientRect(); return [r.left + (v0.x + 1) / 2 * r.width, r.top + (1 - v0.y) / 2 * r.height]; },
    interne: { T, scene, camera, rendu, pieces, table, marques, sols, creerPiece, rendre, etape, cle, regler(a, e, z) { az = a; el = e; zoom = z; vers = null; cadrer(); }, FOND }
  };
}
