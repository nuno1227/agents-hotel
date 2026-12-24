"""Run with py -3 -m hotel.test_interface. Uses Bun, Playwright and Edge or Chrome, offline."""
from contextlib import ExitStack
from pathlib import Path
import os
import shutil
from tempfile import TemporaryDirectory
from unittest.mock import patch

from playwright.sync_api import sync_playwright
from hotel import desktop


def check():
    bun = shutil.which("bun")
    assert bun, "Instale o Bun para o teste do painel."
    with TemporaryDirectory(ignore_cleanup_errors=True) as tmp, ExitStack() as stack:
        data = Path(tmp)
        project = data / "Projetos"
        project.mkdir()
        (project / "models.ts").write_text(r'console.log("demo\tExemplo")')
        stack.enter_context(patch.object(desktop, "DATA", data))
        with patch.object(shutil, "which", lambda name: bun if name in ("agy.exe", "bun.exe") else None):
            url = desktop.start(stack, None, antigravity=True, project=project)

        pw = stack.enter_context(sync_playwright())
        chrome = Path(os.environ.get("PROGRAMFILES", "")) / "Google/Chrome/Application/chrome.exe"
        browser = pw.chromium.launch(executable_path=str(chrome)) if chrome.is_file() else pw.chromium.launch(channel="msedge")
        stack.callback(browser.close)
        page = browser.new_page(locale="pt-BR", reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))

        # Exercise the script policy of the integrated, production web UI.
        def apply_policy(route):
            response = route.fetch()
            headers = {**response.headers, "content-security-policy": "script-src 'self' 'wasm-unsafe-eval'"}
            route.fulfill(response=response, headers=headers)

        page.route("**/hotel/index.html", apply_policy)
        page.goto(url)
        page.wait_for_function("document.querySelectorAll('#exec-model option').length === 2")
        assert page.locator(".brand-logo").evaluate("img => img.naturalWidth > 0")
        assert page.evaluate("Array.from(document.styleSheets).some(s=>s.href?.endsWith('/lobby.css'))")
        for width, height in [(1440, 900), (990, 415), (640, 355), (360, 740)]:
            page.set_viewport_size(dict(width=width, height=height))
            # Measure the new viewport after resize observers have updated the lift.
            page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))")
            outside = page.locator("button:visible,select:visible,textarea:visible").evaluate_all("""
                nodes => nodes.filter(node => {
                    const r = node.getBoundingClientRect()
                    return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1
                }).map(node => node.id || node.textContent.slice(0, 30))
            """)
            assert not outside, (width, height, outside)
        page.set_viewport_size(dict(width=1440, height=900))
        page.locator("#options-toggle").click()
        page.locator("#run-options .btn-primary[data-close-options]").click()
        assert not page.locator("#run-options").is_visible()
        page.locator("#routine-edit").evaluate("dialog => dialog.showModal()")
        page.locator("#routine-edit [data-close-options]").click()
        assert not page.locator("#routine-edit").is_visible()
        field = page.locator("#exec-prompt")
        field.fill("Linha")
        field.press("End")
        field.press("Shift+Enter")
        assert field.input_value() == "Linha\n"
        assert page.locator('.tab[data-tab="grafo"]').count() == 0  # editor de Equipes removido
        for tab in ["tarefas", "atividade", "workspace", "predio"]:
            page.locator(f'.tab[data-tab="{tab}"]').click()
            assert page.locator("#view-" + tab).is_visible()
        # O motor não conhece a Cafeteria: a atualização seguinte não pode fechar o andar.
        # Sem WebGL 2 ela abre na janela da Cidade, então não há andar para conferir.
        if page.evaluate("!!document.createElement('canvas').getContext('webgl2')"):
            page.locator("#hotel-floor").select_option("cafe")
            page.wait_for_timeout(4500)
            assert page.locator("#hotel-floor").input_value() == "cafe"
            assert page.locator("#btn-sala-pixel").is_hidden() and page.locator(".fala-3d").is_hidden()
            page.keyboard.press("Escape")
            page.wait_for_function("document.getElementById('hotel-floor').value === ''")
        assert not errors, errors
        print("Interface, tamanhos, ajustes e pedido multilinha OK")


if __name__ == "__main__":
    check()
