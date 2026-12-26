"""Знімки й відео для розгляду. Кадри рахуються покроково, тому відео плавне на будь-якій відеокарті і НЕ показує справжню швидкість.
python3 tools/film.py stills <тека> [WEB=інша версія]  |  python3 tools/film.py film <файл.mp4> (FFMPEG=/шлях)"""
import sys,os,glob,http.server,threading,functools,base64,subprocess,time
from playwright.sync_api import sync_playwright
what,out=sys.argv[1:3]; only=sys.argv[3:]; root=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); web=os.environ.get('WEB') or root+'/web'
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=web)); threading.Thread(target=s.serve_forever,daemon=True).start()
FULL='{"v":1,"stones":[0,1,2],"finale":true,"memories":[0,1,2],"orbs":[],"blossoms":[],"bonds":{},"visits":1,"pos":null,"mute":true}'
# місце, поворот камери, нахил, відстань — однакові для старої й нової версії
STILL={'valley':"L.tp(1,48);L.cam(Math.PI,.14,7);L.run(1)",'hero':"L.tp(0,40);L.cam(.5,.06,3.2);L.run(1)",'grass':"L.tp(3,45);L.cam(Math.PI+.6,.03,2.6);L.run(1)",'shadow':"L.tp(12,41);L.cam(2.0,.3,8);L.run(1)",'pond':"L.tp(-20,24);L.cam(Math.PI+.75,.2,7);L.run(1)",
 'glide':"L.tp(-2,44);L.draw(20);Object.assign(L.s.P,{x:4,z:52,y:13,grounded:false,airT:1,yaw:Math.PI+.4,vy:-1});L.cam(Math.PI+.5,.22,6);L.live?.(true);L.run(1.1,{hold:true,my:-1,mx:-.35});L.live?.(false)"}
# (секунд, підготовка, що робити щокадру; k — частка сцени від 0 до 1)
FILM=[(4,"L.tp(1,52);L.cam(Math.PI+.25,.13,5.4)","L.rig.yaw-=.004;I={my:-1,mx:Math.sin(k*6)*.35}"),(3.5,"L.tp(3,45);L.cam(Math.PI+1.3,.03,2.5)","L.rig.yaw-=.009;I=k>.45?{my:-.35}:{}"),
 (7,"Object.assign(L.s.P,{x:8,z:58,y:21,vx:0,vy:0,vz:-9,grounded:false,airT:1,yaw:Math.PI+.3});L.cam(Math.PI+.3,.24,5.6)","L.rig.yaw+=k<.55?.0035:-.002;I={hold:true,my:-1,sprint:k>.3&&k<.5}"),(5,"L.tp(-19,27);L.cam(Math.PI+.75,.2,6.4)","L.rig.yaw-=.003;I={my:-1}"),(3.5,"L.tp(12,41);L.cam(1.5,.2,7.5)","L.rig.yaw+=.007;I={}")]
ff=sorted(glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/firefox-*/firefox/Nightly.app/Contents/MacOS/firefox')))[-1]; bad=[]
with sync_playwright() as p:
    b=p.firefox.launch(executable_path=ff,headless=True); g=b.new_page(viewport={'width':1280,'height':720}); g.on('pageerror',lambda e:bad.append(str(e)[:300])); g.on('console',lambda m:m.type=='error' and bad.append(m.text[:300]))
    g.add_init_script('let q=7;Math.random=()=>(q=(q*16807)%2147483647)/2147483647') # однакові іскри в кожному запуску: знімки можна порівнювати попіксельно
    g.add_init_script(f"localStorage['lumi.v1']='{FULL}';localStorage['lumi.quality']='{os.environ.get('Q','high')}'"); g.goto(f'http://127.0.0.1:{s.server_port}/'); g.wait_for_function('window.__lumi',timeout=60000)
    g.evaluate("()=>{const L=__lumi;L.begin();L.hold(true);L.run(9);document.getElementById('hud').style.visibility='hidden'}")
    if what=='stills':
        os.makedirs(out,exist_ok=True)
        for k,js in STILL.items():
            if only and k not in only: continue
            g.evaluate("()=>{const L=__lumi;"+js+(";L.shot()}" if k=='glide' and g.evaluate('!!__lumi.shot') else ";L.draw()}")); g.wait_for_timeout(350); g.screenshot(path=f'{out}/{k}.jpg',type='jpeg',quality=88)
    else:
        e=subprocess.Popen([os.environ['FFMPEG'],'-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-framerate','30','-i','-','-c:v','libx264','-crf','23','-preset','medium','-threads','3','-pix_fmt','yuv420p','-movflags','+faststart',out],stdin=subprocess.PIPE); t=time.time()
        for i,(sec,pre,step) in enumerate(FILM):
            if only and str(i) not in only: continue
            n=int(sec*30); g.evaluate("()=>{const L=__lumi;L.live(false);"+pre+";L.draw(12);L.live(true)}")
            for f in range(0,n,10):
                for d in g.evaluate("([a,z,n])=>{const L=__lumi,c=document.getElementById('view'),o=[];for(let f=a;f<z;f++){const k=f/n;let I;"+step+";L.run(1/30,I);L.shot();o.push(c.toDataURL('image/jpeg',.93).slice(23))}return o}",[f,min(n,f+10),n]): e.stdin.write(base64.b64decode(d))
            print('сцена',i,round(time.time()-t),'с',flush=True)
        e.stdin.close(); e.wait()
    b.close()
print('помилки',bad or 'немає'); sys.exit(bool(bad))
