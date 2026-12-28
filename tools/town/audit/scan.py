import sys,json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--js-flags=--max-old-space-size=6000"]); pg=b.new_page(viewport=dict(width=500,height=300)); pg.add_init_script("localStorage.setItem('svc_town_landed','true');localStorage.setItem('svc_town_picked','true');localStorage.setItem('svc_town_quality','\"low\"')")
    pg.on("pageerror",lambda e:print("ERR",str(e)[:300])); pg.set_default_timeout(560000)
    pg.goto("http://localhost:4110/town/100000"); pg.wait_for_function("window.TOWN",timeout=90000,polling=300); pg.evaluate("()=>{TOWN.view.g.draw=()=>{}}"); pg.wait_for_timeout(2500)
    r=pg.evaluate(open('/tmp/town/scan.js').read()); json.dump(r,open('/tmp/town/scan.json','w')); print(r['info']); print({k:len(v) for k,v in r.items() if k!='info'})
