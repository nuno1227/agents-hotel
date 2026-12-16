"""Smoke test for the embedded extension panel. Requires Edge, Playwright, Bun and agy.
Run with py -3 tests/room_panel.py [extension-root]. No agent requests are sent.
"""
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]

def check(browser, url, scenario):
    page = browser.new_page(viewport={"width":1595, "height":940},color_scheme="dark")
    page.set_default_timeout(30000)
    errors, layouts, loads = [], [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: layouts.append(r.status) if r.url.endswith("/andar") else None)
    if scenario == "storage":
        page.add_init_script("""if(location.pathname==='/sala')
          Object.defineProperty(window,'localStorage',{configurable:true,
            get(){throw new DOMException("Blocked","SecurityError")}})""")
    def single_session(route):
        response = route.fetch()
        state = response.json()
        state["sessions"] = [dict(id="example", title="Conferir versão", agent="torre-devops",
                                  status="done", time_updated=1)]
        route.fulfill(response=response, json=state)
    page.route("**/api/state", single_session)

    def script(route):
        loads.append(1)
        if scenario == "offline" or scenario == "once" and len(loads)==1:
            route.abort()
        else:
            route.continue_()
    page.route("**/assets/index-*.js", script)
    try:
        if scenario == "normal":
            page.goto(url.split("/entrar/")[0]+"/hotel/styles.css")
        page.set_content('<iframe style="width:98vw;height:97vh" src="'+url+'"></iframe>',wait_until="domcontentloaded")
        hotel = page.frame_locator("iframe")
        select = hotel.locator("#hotel-floor")
        select.select_option("devops")
        if scenario == "offline":
            retry = hotel.get_by_role("button",name="Tentar novamente",exact=True)
            expect(retry).to_be_visible(timeout=16000)
            assert len(loads)==2, len(loads)
            page.unroute("**/assets/index-*.js")
            retry.click()
        room = hotel.frame_locator("#hotel-room")
        expect(room.locator("canvas").first).to_be_visible(timeout=18000)
        frame = next(f for f in page.frames if "/sala?" in f.url)
        frame.wait_for_function("Array.isArray(window.hotelAgents)",timeout=10000)
        expect(hotel.locator("#room-loading")).to_be_hidden()
        expect(hotel.locator("#predio-status")).to_contain_text("DevOps · 1 sessão")
        frame.wait_for_function("""() => {
            const canvas = document.querySelector("#root canvas")
            const ctx = canvas.getContext("2d")
            const pixels = ctx.getImageData(0,0,canvas.width,canvas.height).data
            const colors = new Set()
            for (let i=0;i<pixels.length;i+=152) {
                colors.add(pixels[i]*65536+pixels[i+1]*256+pixels[i+2])
                if (colors.size > 32) return true
            }
            return false
        }""",timeout=8000)
        assert layouts == [200],layouts
        assert not errors,errors
        if scenario == "once":
            assert len(loads)==2, len(loads)
        select.select_option("analista")
        select.select_option("")
        expect(hotel.locator("#office-canvas")).to_be_visible()
        expect(hotel.locator("#hotel-room")).to_be_hidden()
        print(scenario,"OK")
    finally:
        page.close()

with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temp:
    project=Path(temp)/"Demo local"
    project.mkdir()
    proc=subprocess.Popen([sys.executable,"-I",str(root/"hotel/panel.py"),"--antigravity","--project",str(project)],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, cwd=root, env={**os.environ,"HOTEL_HOME":str(Path(temp)/"data")},
        creationflags=subprocess.CREATE_NO_WINDOW)
    try:
        url=proc.stdout.readline().decode().strip()
        assert "/entrar/" in url
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel="msedge")
            failures=[]
            for scenario in ["storage","once","offline","normal"]:
                try:
                    check(browser,url,scenario)
                except Exception as exc:
                    failures.append(scenario)
                    print(scenario,str(exc).splitlines()[0][:160])
            browser.close()
            assert not failures,failures
    finally:
        proc.stdin.close()
        proc.wait(timeout=25)
