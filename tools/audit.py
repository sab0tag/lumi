"""Виміри для аудиту: ковзання лап, склад кадру, пам'ять, завантаження. python3 tools/audit.py [файл.json]"""
import sys,os,glob,json,http.server,threading,functools
from playwright.sync_api import sync_playwright
web=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'web')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=web)); threading.Thread(target=s.serve_forever,daemon=True).start()
ff=sorted(glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/firefox-*/firefox/Nightly.app/Contents/MacOS/firefox')))[-1]
JS="""()=>{const L=__lumi,o={slip:{},frame:{}};L.begin();L.hold(true);L.run(9);L.setQuality('low');L.live(true);
const sk=[];L.bunny.root.traverse(m=>{if(m.isSkinnedMesh)sk.push(m)});const B=n=>sk[0].skeleton.bones.find(b=>b.name===n),V=L.bunny.root.position.constructor;
// лапа «на опорі», поки вона нижча за іншу; ідеал — її швидкість відносно землі дорівнює нулю
for(const [name,inp] of [['крок',{my:-.35}],['біг',{my:-1}],['спринт',{my:-1,sprint:true}]]){L.tp(1,50);L.rig.yaw=Math.PI;L.run(1,inp);let p=null,slip=0,body=0,n=0;for(let i=0;i<90;i++){L.run(1/30,inp);L.bunny.root.updateMatrixWorld(true);const f=['footL','footR'].map(k=>new V().setFromMatrixPosition(B(k).matrixWorld));const k=f[0].y<f[1].y?0:1;if(p&&p.k===k){slip+=Math.hypot(f[k].x-p.f[k].x,f[k].z-p.f[k].z);body+=Math.hypot(L.s.P.x-p.x,L.s.P.z-p.z);n++}p={k,f,x:L.s.P.x,z:L.s.P.z}}
o.slip[name]={speed:+(body/n*30).toFixed(2),percent:Math.round(100*slip/body)}}
L.live(false);for(const q of ['low','medium','high']){L.setQuality(q);L.tp(1,48);L.cam(Math.PI,.14,7);L.run(.5);L.draw(20);const i=L.info();o.frame[q]={calls:i.calls,tris:i.triangles}}
const g=new Set,m=new Set;let geo=0,top={};const sc=L.bunny.root.parent;sc.traverse(x=>{if(!x.geometry)return;m.add(x.material);if(!g.has(x.geometry)){g.add(x.geometry);for(const k in x.geometry.attributes)geo+=(x.geometry.attributes[k].array??x.geometry.attributes[k].data.array).byteLength;geo+=x.geometry.index?.array.byteLength??0}if(x.instanceMatrix)geo+=x.instanceMatrix.array.byteLength});
o.geometries=g.size;o.materials=m.size;o.geometryMB=+(geo/1048576).toFixed(1);const e=performance.getEntriesByType('resource');o.requests=e.length;o.worldBuildMs=Math.round(performance.getEntriesByName('світ')[0]?.duration??0);return o}"""
with sync_playwright() as p:
    b=p.firefox.launch(executable_path=ff,headless=True); g=b.new_page(viewport={'width':1280,'height':720}); g.goto(f'http://127.0.0.1:{s.server_port}/'); g.wait_for_function('window.__lumi',timeout=60000); r=g.evaluate(JS); b.close()
print(json.dumps(r,ensure_ascii=False,indent=1)); len(sys.argv)>1 and json.dump(r,open(sys.argv[1],'w'),ensure_ascii=False,indent=1)
