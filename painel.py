from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parent

class Panel(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/":
            body = (ROOT/"painel.html").read_bytes()
            mime = "text/html; charset=utf-8"
        elif self.path == "/sessoes":
            sessions = {}
            with (ROOT/".pixel-events.jsonl").open(encoding="utf8") as stream:
                for line in stream:
                    try:
                        e = json.loads(line)
                        if e["at"] >= sessions.get(e["session"], {}).get("at", 0):
                            sessions[e["session"]] = e
                    except (ValueError, KeyError):
                        continue
            body = json.dumps(list(sessions.values())).encode()
            mime = "application/json"
        else:
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)
    def log_message(self, *args):
        pass

if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8765), Panel).serve_forever()
