"""Run with python3 tests/offline_browser.py after installing Playwright Chromium."""
import os
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

web = Path(__file__).resolve().parents[1] / "web"
# Legacy worker knows only its own inventory and replies with an unversioned true.
legacy = b"""
self.oninstall=e=>e.waitUntil(caches.open('lumi-old').then(c=>c.add('atlas.html')));
self.onactivate=e=>e.waitUntil(clients.claim());
self.onmessage=e=>e.ports[0].postMessage(true);
"""
class Server(SimpleHTTPRequestHandler):
    phase = "legacy"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(web), **kwargs)

    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        path = self.path.split("?")[0]
        if self.phase == "offline":
            self.close_connection = True
            return
        if self.phase == "broken" and path == "/assets/icons/180.png":
            self.send_error(404)
        elif self.phase == "legacy" and path == "/sw.js":
            self.send_response(200)
            self.send_header("Content-Type", "text/javascript")
            self.end_headers()
            self.wfile.write(legacy)
        elif path == "/site.html":
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write((web / "site.html").read_bytes())
            self.wfile.write(b'<script async data-explicit-opt-in="true" data-deployment-id="dpl_test" src="https://vercel.live/_next-live/feedback/feedback.js"></script>')
        elif self.phase == "different" and path == "/js/main.js":
            self.send_response(200)
            self.send_header("Content-Type", "text/javascript")
            self.end_headers()
            self.wfile.write(b"// another release")
        else:
            try:
                super().do_GET()
            except (BrokenPipeError, ConnectionResetError):
                pass  # Chromium cancels parallel requests on failed install.

server = ThreadingHTTPServer(("127.0.0.1", 0), Server)
threading.Thread(target=server.serve_forever, daemon=True).start()
origin = f"http://127.0.0.1:{server.server_port}"
ready = "async () => await (await import('/js/offline.js')).ready"
has_main = "async () => !!await caches.match('/js/main.js')"
story = "[localStorage.getItem('lumi.v1'), localStorage.getItem('lumi.v2')]"
with tempfile.TemporaryDirectory() as profile, sync_playwright() as pw:
    def launch():
        ctx = pw.chromium.launch_persistent_context(
            profile, executable_path=os.environ.get("CHROME"), has_touch=True,
            args=["--enable-unsafe-swiftshader", *os.environ.get("CHROME_ARGS", "").split()], viewport={"width": 390, "height": 844})
        page = ctx.pages[0]
        page.route("https://vercel.live/**", lambda route: route.abort())
        page.set_default_timeout(120000)
        page.add_init_script("""localStorage.setItem('lumi.quality','low'); window.titleSeen = false;
          requestAnimationFrame(function watch(){
            if(document.querySelector('#title')?.checkVisibility({opacityProperty:true,visibilityProperty:true}))
              window.titleSeen = true;
            requestAnimationFrame(watch);
          })""")
        return ctx, page

    ctx, p = launch()
    p.goto(origin + "/atlas.html")
    p.evaluate("async()=>{await navigator.serviceWorker.ready}")
    Server.phase = "broken"
    p.goto(origin + "/site.html")
    p.evaluate("""async()=>{const r=await navigator.serviceWorker.ready; await r.update();
      if(r.installing) await new Promise(resolve=>r.installing.addEventListener('statechange',resolve))}""")
    p.reload()
    print("failed update", p.evaluate(ready), p.evaluate("async()=>await caches.keys()"))
    assert not p.evaluate(ready)
    assert not p.locator("#offline").inner_text()
    assert p.evaluate("async()=>!!await caches.match('/atlas.html') && !await caches.match('/site.html')")
    Server.phase = "current"
    p.evaluate("async()=>{await (await navigator.serviceWorker.ready).update()}")
    p.wait_for_function("document.getElementById('offline').textContent.length > 0")
    p.reload()
    p.evaluate("""async()=>{for(let i=0; i<100; ++i){
      if(!(await caches.keys()).includes('lumi-old')) return;
      await new Promise(r=>setTimeout(r,100));
    } throw Error('old cache still present')}""")
    assert p.evaluate("async()=>!(await (await caches.match('/site.html')).text()).includes('vercel.live')")
    assert p.evaluate(ready)
    print("current worker OK")
    p.evaluate("localStorage.setItem('lumi.v1', JSON.stringify({v:1,visits:3,stones:[0]}))")
    before = p.evaluate(story)
    p.locator('a[href^="atlas"]').tap()
    p.wait_for_url("**/atlas.html*")
    p.locator("#back").tap()
    p.wait_for_url("**/site.html")
    assert p.evaluate(story) == before
    p.goto(origin + "/atlas.html?at=valley")
    with p.expect_navigation(url="**/index.html?from=atlas"):
        p.locator("#back").tap()
    p.wait_for_selector("body.playing")
    p.wait_for_function("localStorage.getItem('lumi.v2') !== null")
    assert p.evaluate("async () => (await import('./js/save.js')).load().visits") == 4
    assert p.evaluate(story)[0] == before[0]
    p.goto(origin + "/site.html")
    before = p.evaluate(story)
    # A chapter reset commits at the v2 generation change, before legacy cleanup.
    p.evaluate("""() => {
      localStorage['lumi.lake.v1'] = JSON.stringify({v:1,visits:7,got:[1,0,0]});
      localStorage['lumi.lake.nest.v1'] = '[32,0]';
    }""")
    p.goto(origin + "/map.html?m=lake&from=atlas")
    p.wait_for_function("window.__lumi?.on")
    p.evaluate("""async () => {
      const L = window.__lumi;
      L.hold(true);
      document.querySelector('#menu').click();
      await L.X.persist();
      const {setItem, removeItem} = Storage.prototype;
      Storage.prototype.setItem = function(k,v) {
        if(k==='lumi.lake.v2' && JSON.parse(v).raw===null) throw Error('quota');
        setItem.call(this,k,v);
      };
      const again = document.querySelector('#again');
      await again.onclick();
      await again.onclick();
      Storage.prototype.setItem = setItem;
      Storage.prototype.removeItem = function(k) {
        if(k==='lumi.lake.v1') throw Error('interrupted');
        removeItem.call(this,k);
      };
    }""")
    assert "Не вдалося скинути" in p.locator("#pP").inner_text()
    assert p.evaluate("__lumi.G.got[0]") == 1
    p.locator("#again").click()
    p.wait_for_function("window.__lumi.on")
    assert "Главу скинуто" in p.locator("#save-conflict").inner_text()
    assert p.evaluate("__lumi.G.got") == [0, 0, 0]
    assert p.evaluate("async()=>{__lumi.G.got[1]=1; return await __lumi.X.persist()}")
    p.goto(origin + "/site.html")
    assert p.evaluate("""async()=>{
      const s=await import('./js/save.js'), m=await import('./js/lake.js');
      return [localStorage.getItem('lumi.lake.v1'),s.loadMap('lake',m.lakeState).got,s.loadLakeNest()];
    }""") == [None, [0, 1, 0], [32, 0]]
    print("chapter reset, retry and cleanup OK")
    print("back OK")
    p.evaluate("sessionStorage.setItem('lumi.guest.v1','1')")
    p.goto(origin + "/map.html?m=lake")
    p.wait_for_url("**/index.html*")
    p.wait_for_selector("body.playing.walk")
    assert not p.evaluate("window.titleSeen")
    assert p.evaluate("sessionStorage.getItem('lumi.guest.v1')") == "1"
    assert p.evaluate(story) == before
    print("back and guest OK")
    p.goto(origin + "/site.html")
    assert p.evaluate(ready)
    p.evaluate("async()=>{for(const k of await caches.keys()) await (await caches.open(k)).delete('/js/main.js')}")
    Server.phase = "different"
    p.reload()
    assert not p.evaluate(ready)
    assert not p.evaluate(has_main)
    assert p.evaluate("async()=>!(await (await caches.match('/site.html')).text()).includes('vercel.live')")
    p.evaluate("""async()=>{const c=await caches.open((await caches.keys())[0]);
      await c.put('/js/main.js',new Response('',{headers:{'Content-Type':'text/javascript'}}))}""")
    p.reload()
    assert not p.evaluate(ready)
    assert not p.locator("#offline").inner_text()
    assert p.evaluate("async()=>await (await caches.match('/js/main.js')).text()") == ""
    print("empty module and invalid repair rejected")
    Server.phase = "offline"
    ctx.set_offline(True)
    p.locator("#guest").tap()
    p.wait_for_url("**/index.html*")
    p.wait_for_function("document.querySelector('#start')?.disabled === false")
    p.get_by_text("Спробувати ще раз").wait_for()
    assert p.evaluate(story) == before
    Server.phase = "current"
    ctx.set_offline(False)
    p.evaluate("""async()=>{for(let i=0; i<100; ++i){
      if((await (await caches.match('/js/main.js'))?.text())?.length) return;
      await new Promise(r=>setTimeout(r,100));
    } throw Error('main.js not restored')}""")
    p.get_by_text("Спробувати ще раз").tap()
    p.wait_for_selector("body.playing.walk")
    assert not p.evaluate("window.titleSeen")
    assert p.evaluate(story) == before
    print("repair and retry OK")
    ctx.close()
    server.shutdown()
    server.server_close()
    ctx, p = launch()
    ctx.set_offline(True)
    p.goto(origin + "/site.html")
    assert p.evaluate(ready)
    p.locator("#guest").tap()
    p.wait_for_selector("body.playing.walk")
    assert not p.evaluate("window.titleSeen")
    assert p.evaluate(story) == before
    ctx.close()
    print("offline restart OK")
