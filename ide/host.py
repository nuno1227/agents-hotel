"""Serve bundled artwork and workspace-scoped events while the IDE panel is open."""
import hmac
import hashlib
import os
import json
import secrets
import sqlite3
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from monitor import DB, SQL
from presence import open_apps, guests

ART = Path(__file__).resolve().parent / "art"
folders = [Path(s).resolve().as_posix() for s in sys.argv[1:]]
token = secrets.token_urlsafe(28)
cache, since = {}, 0
lock = threading.Lock()
AG_DIR = Path.home()/".gemini/antigravity-ide/conversations"

def file_sessions(now, home=None):
    home = home or Path.home()
    specs = [
        ("Claude Code",Path(os.getenv("CLAUDE_CONFIG_DIR",home/".claude"))/"projects","*/*.jsonl"),
        ("Codex CLI",Path(os.getenv("CODEX_HOME",home/".codex"))/"sessions","*/*/*/rollout-*.jsonl"),
        ("Gemini CLI",home/".gemini/tmp","*/chats/session-*.json"),
    ]
    result = []
    for source, root, pattern in specs:
        found = []
        for path in root.glob(pattern):
            try:
                at = int(path.stat().st_mtime*1000)
            except OSError:
                continue
            if now-at < 86400000:
                found.append((at,path))
        for at,path in sorted(found,reverse=True)[:8]:
            sid = source+":"+hashlib.sha256(str(path).encode()).hexdigest()[:16]
            phase = "inicio" if now-at < 12000 else "repouso"
            result.append(dict(session=sid,source=source,id=f"{sid}:{at}:{phase}",activity=phase,tool="Atividade local",at=at))
    return result

def antigravity(now):
    # IDE-wide presence: only filenames and write timestamps, never chat content.
    recent = []
    for db in AG_DIR.glob("*.db"):
        try:
            stamp = db.stat().st_mtime
            wal = Path(str(db)+"-wal")
            if wal.exists():
                stamp = max(stamp,wal.stat().st_mtime)
        except FileNotFoundError:
            continue
        recent.append((int(stamp*1000),db.stem))
    rows = []
    for at, sid in sorted(recent,reverse=True)[:8]:
        if rows and now-at > 86400000:
            break
        activity = "inicio" if now-at < 12000 else "repouso"
        rows.append(dict(session="ag:"+sid,source="Antigravity",id=f"{sid}:{at}:{activity}",at=at,tool="Atividade no chat",activity=activity))
    return rows


def snapshot():
    global since
    with lock:
        now = int(time.time()*1000)
        if DB.exists() and now - since >= 800:
            with sqlite3.connect(DB.as_uri()+"?mode=ro", uri=True, timeout=1) as con:
                for folder in folders:
                    for mid, sid, idx, tool, start, end, updated, kind in con.execute(SQL,(folder,max(0,since-5000))):
                        phases = [("repouso",updated)] if kind=="idle" else [("inicio",start),("fim",end)]
                        for phase, at in phases:
                            if isinstance(at,(int,float)) and at >= cache.get(sid,{}).get("at",0):
                                cache[sid] = dict(session=sid, tool=tool, activity=phase, at=at, id=f"{mid}:{idx}:{phase}")
            since = now
        apps = open_apps()
        events = list(cache.values())
        sessions = [] if "GambiarraInfinite" in apps else events
        return json.dumps(guests(apps,events,now)+antigravity(now)+file_sessions(now)+sessions).encode()


class Host(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=str(ART),**kwargs)

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/enter/"+token:
            self.send_response(302)
            self.send_header("Set-Cookie",f"ga_{self.server.server_port}={token}; Path=/; HttpOnly; SameSite=None; Secure; Partitioned")
            self.send_header("Location","/#ga="+token)
            self.end_headers()
        elif path == "/sessoes":
            expected = f"ga_{self.server.server_port}={token}"
            if not hmac.compare_digest(self.headers.get("Authorization",""),"Bearer "+token) and not any(hmac.compare_digest(s.strip(),expected) for s in self.headers.get("Cookie","").split(";")):
                return self.send_error(403)
            try:
                data = snapshot()
            except sqlite3.Error:
                return self.send_error(503)
            self.send_response(200)
            self.send_header("Content-Type","application/json")
            self.send_header("Cache-Control","no-store")
            self.end_headers()
            self.wfile.write(data)
        else:
            super().do_GET()

    def list_directory(self,path):
        return self.send_error(404)

    def log_message(self,*args):
        pass


if __name__=="__main__":
    server = ThreadingHTTPServer(("127.0.0.1",0),Host)
    # Parent closes stdin when the view or extension host goes away.
    def lifetime():
        sys.stdin.buffer.read()
        server.shutdown()
    threading.Thread(target=lifetime,daemon=True).start()
    print(f"http://127.0.0.1:{server.server_port}/enter/{token}",flush=True)
    server.serve_forever()
