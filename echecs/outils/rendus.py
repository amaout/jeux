"""Photographie les pièces : icones/pieces.webp et les icônes.  python3 outils/rendus.py  (pip install playwright pillow)"""
import base64, io, os
from PIL import Image
from playwright.sync_api import sync_playwright
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); lire = lambda f: open(os.path.join(R, f)).read()
JS = """const V=creerVue(document.getElementById('h'),{});const I=V.interne,{T,scene,camera,rendu,pieces,table,sols,marques}=I;
const photo=(w,h)=>{rendu.setPixelRatio(1);rendu.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();rendu.render(scene,camera);return rendu.domElement.toDataURL('image/png')};
const piece=(c,w,h)=>{pieces.clear();table.visible=sols.visible=marques.visible=false;scene.background=null;scene.fog=null;rendu.setClearColor(0,0);const p=I.creerPiece(c);if((c&7)==2)p.g.rotation.y=1.05;I.cle.position.set(-5,9,6);
 camera.fov=16;const H=[,.52,.66,.74,.60,.87,1.0][c&7];camera.position.set(0,H+1.7,H*7.6);camera.lookAt(0,H*.99,0);return photo(w,h)};
const icone=t=>{const v=piece(2,8,8);table.visible=sols.visible=true;pieces.clear();sols.clear();const p=I.creerPiece(2);p.g.rotation.y=1.0;p.g.position.set(.5,0,.5);p.o.position.set(.5,.002,.5);scene.background=I.FOND;camera.fov=20;camera.position.set(.5,2.7,5.6);camera.lookAt(.5,.56,.5);pieces.traverse(m=>m.receiveShadow=true);return photo(t,t)};"""
img = lambda u: Image.open(io.BytesIO(base64.b64decode(u.split(",")[1]))).convert("RGBA")
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]); g = b.new_page(); g.set_content("<div id=h style='width:200px;height:250px'></div>")
    for f in ("js/three.min.js", "js/formes.js", "js/vue3d.js"): g.add_script_tag(content=lire(f))
    g.add_script_tag(content=JS); W, H = 160, 200; pl = Image.new("RGBA", (W * 6, H * 2))
    for k in (0, 1):
        for t in range(1, 7): pl.paste(img(g.evaluate("([c,w,h])=>piece(c,w,h)", [t + 8 * k, W * 2, H * 2])).resize((W, H), Image.LANCZOS), ((t - 1) * W, k * H))
    pl.save(os.path.join(R, "icones/pieces.webp"), quality=88, method=6); a = img(g.evaluate("icone(1024)")).convert("RGB")
    for n, t in (("icone-180", 180), ("icone-192", 192), ("icone-512", 512), ("icone-masque-512", 512)): a.resize((t, t), Image.LANCZOS).save(os.path.join(R, f"icones/{n}.png"))
    b.close()
