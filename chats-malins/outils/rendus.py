"""Photographie les chats 3D : icones/chats.webp, accueil.jpg et les icônes.  python3 outils/rendus.py  (pip install playwright pillow)"""
import base64, io, os, sys
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); lire = lambda f: open(os.path.join(R, f)).read()
COUL = ["#DDABC0","#B96C8A","#EFA3E6","#9A86D6","#F3AE75","#E6DB78","#9CC8AC","#8BCBF2","#EC7D72","#4F9AA0"]
JS = """
const photo=(w,h)=>{const {scene,camera,rendu}=v.interne;rendu.setPixelRatio(1);rendu.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();rendu.render(scene,camera);return rendu.domElement.toDataURL('image/png')};
const portrait=(i,h,t)=>{const {plateau,camera,creerChat,humeur,vivre,sol,soleil}=v.interne;plateau.clear();sol.visible=false;const c=creerChat(i);plateau.add(c.g);humeur(c,h);c.leve=-.12;vivre(c,1.2+i);
 const H=c.pose==='couche'?.42:.56;soleil.position.set(-2.4,5,4.5);soleil.shadow.camera.left=soleil.shadow.camera.bottom=-1.5;soleil.shadow.camera.right=soleil.shadow.camera.top=1.5;soleil.shadow.camera.updateProjectionMatrix();
 camera.fov=17;camera.position.set(0,H+1.1,3.9);camera.lookAt(0,H,0);return photo(t,t)};
const accueil=()=>{v.construire(4,[0,0,3,3,4,5,5,7,4,6,2,7,6,6,2,8]);v.maj({chats:[0,2,5,7,8,10,13,15],croix:[],faute:new Set(),exclue:()=>false,zone:[],vise:[],fini:false,contours:false});
 let k=0;const qui=[0,1,2,3,4,5,6,9];const I=v.interne;for(const [i,c] of [...I.chats]){I.plateau.remove(c.g);const d=I.creerChat(qui[k]);d.g.position.copy(c.g.position);d.g.scale.setScalar(1.22);d.leve=-.30;I.vivre(d,k*1.3);if(k===3||k===4)I.humeur(d,'content');I.plateau.add(d.g);k++}
 I.chats.clear();I.sol.visible=true;I.camera.aspect=1.5;I.camera.fov=24;I.fixer(-.22,-.42);I.camera.fov=26.5;I.camera.position.y+=.0;I.etape(1);return photo(1800,1200)};
"""
def img(u): return Image.open(io.BytesIO(base64.b64decode(u.split(",")[1]))).convert("RGBA")
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]); g = b.new_page()
    g.set_content("<div id=h style='width:300px;height:300px'></div>")
    for f in ("js/three.min.js", "js/formes.js", "js/vue3d.js"): g.add_script_tag(content=lire(f))
    g.add_script_tag(content=f"const v=creerVue3D(document.getElementById('h'),{COUL});" + JS)
    T = 192; pl = Image.new("RGBA", (T * 10, T * 4))
    for y, h in enumerate(["", "content", "fache", "dodo"]):
        for i in range(10): pl.paste(img(g.evaluate("([i,h,t])=>portrait(i,h,t)", [i, h, T * 2])).resize((T, T), Image.LANCZOS), (i * T, y * T))
    pl.save(os.path.join(R, "icones/chats.webp"), quality=86, method=6)
    chat = img(g.evaluate("portrait(0,'',1024)"))
    def carre(t, part, arr=False):
        im = Image.new("RGB", (1024, 1024), "#fff"); d = ImageDraw.Draw(im)
        for k, c in enumerate(["#DDABC0", "#F3AE75", "#E6DB78", "#9CC8AC"]): x, y = k % 2 * 522, k // 2 * 522; d.rectangle((x, y, x + 501, y + 501), fill=c)
        s = int(1024 * part); q = chat.resize((s, s), Image.LANCZOS); im.paste(q, ((1024 - s) // 2, (1024 - s) // 2), q); return im.resize((t, t), Image.LANCZOS)
    for nom, t, part in (("icone-180", 180, 1.02), ("icone-192", 192, 1.02), ("icone-512", 512, 1.02), ("icone-masque-512", 512, .80)): carre(t, part).save(os.path.join(R, f"icones/{nom}.png"))
    chat.save(os.path.join(R, "icones/chat-detoure.png"))
    a = img(g.evaluate("accueil()")); f = Image.new("RGBA", a.size, "#FCF0B9"); f.alpha_composite(a); f.convert("RGB").resize((1200, 800), Image.LANCZOS).save(os.path.join(R, "icones/accueil.jpg"), quality=88)
    b.close()
