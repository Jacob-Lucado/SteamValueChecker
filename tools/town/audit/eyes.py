import sys,json,math
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
J=json.load(open('/home/claude/steamvaluechecker/public/town/world/island.json')); which=sys.argv[1]; hour=float(sys.argv[2]) if len(sys.argv)>2 else 13
if which.startswith('p'): L=[(p['id'],p['x'],p['z'],None,max(p['r']*.55,26)) for p in J['places']]; k=int(which[1:]); L=L[k*11:k*11+11]
elif which=='u': L=None
else: L=[tuple(json.loads(q)) for q in sys.argv[3:]]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]); pg=b.new_page(viewport=dict(width=640,height=360)); pg.add_init_script("localStorage.setItem('svc_town_landed','true');localStorage.setItem('svc_town_picked','true');localStorage.setItem('svc_town_quality','\"low\"')")
    pg.on("pageerror",lambda e:print("ERR",str(e)[:300])); pg.goto("http://localhost:4110/town/100000"); pg.wait_for_function("window.TOWN",timeout=90000,polling=300)
    pg.evaluate("async h=>{const g=TOWN.view.g,d=g.draw;g.draw=o=>{if(window.full){window.full=false;d.call(g,o)}};window.zz=ms=>new Promise(r=>setTimeout(r,ms));TOWN.X.boarding=false;TOWN.panels.close();TOWN.send({t:'chat',text:'/god'});await zz(300);TOWN.send({t:'adm',a:'sky',hour:h,wx:'clear'});const s=document.createElement('style');s.textContent='.hud,.chat,.log,.tags,.banner,.ways,.comp,.cross,.botl,.botr,.topl,.topr{display:none!important}';document.head.append(s);window.U=(await import('/town/under.js')).UNDER;window.LH=(await import('/town/land.js')).height}",hour)
    if L is None: L=[(u['name'],u['x'],u['z'],u['y'],u['rx']*.7) for u in pg.evaluate("U")]
    S=Image.new('RGB',(3*640,((len(L)+2)//3)*360)); 
    for i,(n,x,z,y,d) in enumerate(L):
        a=2.4 if y is None else 1.2
        pg.evaluate("async ([x,z,y,d,a])=>{const T=TOWN,X=x+Math.sin(a)*d,Z=z+Math.cos(a)*d;const Y=y===null?Math.max(LH(X,Z),0)+d*.42:y+1;T.mover.put(X,Y,Z);await zz(1300);if(y===null)T.mover.put(X,Y,Z);T.look(a,y===null?-.32:-.05);await zz(500);if(y===null)T.mover.put(X,Y,Z);window.full=true;await zz(900)}",[x,z,y,d,a]); pg.screenshot(path='/tmp/town/o/e.png'); im=Image.open('/tmp/town/o/e.png').convert('RGB'); ImageDraw.Draw(im).text((8,8),n,fill='white',stroke_width=2,stroke_fill='black',font_size=22); S.paste(im,((i%3)*640,(i//3)*360))
    S.save(f'/tmp/town/o/eyes_{which}.jpg',quality=82)
