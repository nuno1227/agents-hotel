"""Servidor local do escritório compilado. Iniciar com py -3 escritorio.py."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from painel import ROOT, Panel


class Escritorio(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / "escritorio-web"), **kwargs)

    def do_GET(self):
        if self.path == "/sessoes":
            if not (ROOT / ".pixel-events.jsonl").exists():
                self.send_error(503, "Inicie monitor.py")
                return
            return Panel.do_GET(self)
        super().do_GET()

    def list_directory(self, path):
        self.send_error(404)

    log_message = Panel.log_message


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8767), Escritorio).serve_forever()
