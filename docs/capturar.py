"""Capturas reproduzíveis com sessões de exemplo; requer Playwright e Edge."""
import functools
import json
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

docs = Path(__file__).resolve().parent
handler = functools.partial(SimpleHTTPRequestHandler,directory=str(docs.parent/"escritorio-web"))
server = ThreadingHTTPServer(("127.0.0.1",0),handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="msedge")
    page = browser.new_page(viewport={"width":1080,"height":670})
    page.add_init_script("localStorage.setItem('gambiarra-agent:seen','99.0')")
    rows = [dict(session=name,id=name,activity=phase,tool=tool) for name,phase,tool in
            [('Leitura','inicio','read'),('Pausa','repouso',None),('Console','inicio','shell')]]
    page.route("**/sessoes",lambda r:r.fulfill(json=rows))
    page.goto(f"http://127.0.0.1:{server.server_port}")
    page.locator("canvas").first.wait_for()
    page.wait_for_timeout(2500)
    page.screenshot(path=str(docs/"escritorio.png"))
    page.get_by_text("Settings",exact=True).first.click(timeout=5000)
    page.screenshot(path=str(docs/"ajustes.png"))
    browser.close()
server.shutdown()
