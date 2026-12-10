"""Serve bundled artwork and workspace-scoped events while the IDE panel is open."""
import hmac
import hashlib
import os
import json
import secrets
import sqlite3
from contextlib import closing
import sys
import threading
import tempfile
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
last_error = {}
lock = threading.Lock()
spotify_login = {}
spotify_lock = threading.Lock()
AG_DIR = Path.home()/".gemini/antigravity-ide/conversations"
STARTED = int(time.time()*1000)
LAYOUT = Path(os.getenv("LOCALAPPDATA", Path.home()))/"Agents Hotel"/"layout.json"

def live_write(at, now):
    return at >= STARTED and 0 <= now-at < 30000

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
            if live_write(at, now):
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
        if not live_write(at, now):
            continue
        activity = "inicio" if now-at < 12000 else "repouso"
        rows.append(dict(session="ag:"+sid,source="Antigravity",id=f"{sid}:{at}:{activity}",at=at,tool="Atividade no chat",activity=activity))
    return rows


def snapshot():
    global since
    with lock:
        now = int(time.time()*1000)
        if DB.exists() and now - since >= 800:
            with closing(sqlite3.connect(DB.as_uri()+"?mode=ro", uri=True, timeout=1)) as con:
                for folder in folders:
                    for mid, sid, idx, tool, start, end, updated, kind in con.execute(SQL,(folder,max(STARTED,since-5000))):
                        phases = [("repouso",updated)] if kind=="idle" else [("inicio",start),("fim",end)]
                        if kind=="error":
                            failed = end or updated
                            last_error[sid] = max(last_error.get(sid,0),failed)
                            phases = [("inicio",start),("fim",failed)]
                        for phase, at in phases:
                            if isinstance(at,(int,float)) and at >= cache.get(sid,{}).get("at",0):
                                cache[sid] = dict(session=sid, source="GambiarraInfinite", tool=tool, activity=phase, at=at, id=f"{mid}:{idx}:{phase}")
            since = now
        apps = open_apps()
        events = list(cache.values())
        sessions = [dict(e,errorAt=last_error.get(e["session"],0)) for e in events if live_write(e["at"],now)]
        if events:
            apps.discard("GambiarraInfinite")
        return json.dumps(guests(apps,events,now)+antigravity(now)+file_sessions(now)+sessions).encode()


class Host(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=str(ART),**kwargs)

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/spotify.html" and urlsplit(self.path).query:
            from urllib.parse import parse_qs
            callback = parse_qs(urlsplit(self.path).query)
            if "code" in callback or "error" in callback:
                with spotify_lock:
                    if (not spotify_login or spotify_login["expires"] < time.monotonic()
                            or not hmac.compare_digest(callback.get("state", [""])[0].encode(), spotify_login["state"].encode())
                            or spotify_login.get("result")):
                        return self.send_error(400, "Login expired")
                    spotify_login["result"] = {k: callback[k][0] for k in ("code","error") if k in callback}
                self.send_response(303)
                self.send_header("Location", "/spotify.html#concluido")
                self.send_header("Cache-Control","no-store")
                self.end_headers()
                return
        if path == "/enter/"+token:
            self.send_response(302)
            self.send_header("Set-Cookie",f"ga_{self.server.server_port}={token}; Path=/; HttpOnly; SameSite=None; Secure; Partitioned")
            self.send_header("Location","/#ga="+token)
            self.end_headers()
        elif path in ("/sessoes","/layout","/musicas"):
            expected = f"ga_{self.server.server_port}={token}"
            if not hmac.compare_digest(self.headers.get("Authorization",""),"Bearer "+token) and not any(hmac.compare_digest(s.strip(),expected) for s in self.headers.get("Cookie","").split(";")):
                return self.send_error(403)
            try:
                if path == "/musicas":
                    from urllib.parse import parse_qs
                    from music_search import search_audio
                    query = parse_qs(urlsplit(self.path).query).get("q", [""])[0].strip()
                    if not 1 <= len(query) <= 200:
                        return self.send_error(400)
                    try:
                        data = json.dumps(search_audio(query)).encode()
                    except (OSError, ValueError, KeyError):
                        return self.send_error(503)
                else:
                    data = snapshot() if path == "/sessoes" else LAYOUT.read_bytes()
            except FileNotFoundError:
                data = b"null"
            except OSError:
                return self.send_error(500)
            except sqlite3.Error:
                return self.send_error(503)
            self.send_response(200)
            self.send_header("Content-Type","application/json")
            self.send_header("Cache-Control","no-store")
            self.end_headers()
            self.wfile.write(data)
        else:
            super().do_GET()

    def do_POST(self):
        if self.path in ("/spotify/login","/spotify/result"):
            from urllib.parse import urlencode
            import re, webbrowser
            origin = f"http://127.0.0.1:{self.server.server_port}"
            session_cookie = f"ga_{self.server.server_port}={token}"
            cookie_ok = (self.headers.get("Origin") == origin and
                         any(hmac.compare_digest(c.strip(),session_cookie) for c in self.headers.get("Cookie","").split(";")))
            if not cookie_ok and not hmac.compare_digest(self.headers.get("Authorization",""),"Bearer "+token):
                return self.send_error(403)
            if self.path == "/spotify/login":
                try:
                    size = int(self.headers.get("Content-Length","0"))
                    if not 0 < size < 1024: return self.send_error(400)
                    p = json.loads(self.rfile.read(size))
                    if not all(re.fullmatch(regex,p[k]) for k,regex in (
                        ("client","[a-fA-F0-9]{32}"),("challenge","[A-Za-z0-9_-]{43}"),("state","[A-Za-z0-9_-]{64}"))): return self.send_error(400)
                except (ValueError,TypeError,KeyError):
                    return self.send_error(400)
                with spotify_lock:
                    spotify_login.clear()
                    spotify_login.update(state=p["state"],expires=time.monotonic()+300)
                url = "https://accounts.spotify.com/authorize?" + urlencode(dict(client_id=p["client"],
                    response_type="code", redirect_uri=f"http://127.0.0.1:{self.server.server_port}/spotify.html",
                    state=p["state"],code_challenge_method="S256",code_challenge=p["challenge"],
                    scope="streaming user-read-email user-read-private user-modify-playback-state user-read-playback-state"))
                try:
                    opened = webbrowser.open(url)
                except (OSError,webbrowser.Error):
                    opened = False
                result = {"url":url,"opened":opened}
            else:
                with spotify_lock:
                    if spotify_login.get("expires",0) < time.monotonic(): return self.send_error(410)
                    result = spotify_login.pop("result",{})
                    if result: spotify_login.clear()
            self.send_response(200)
            self.send_header("Content-Type","application/json")
            self.send_header("Cache-Control","no-store")
            self.end_headers()
            self.wfile.write(json.dumps(result).encode())
            return
        if urlsplit(self.path).path == "/spotify/open":
            if not hmac.compare_digest(self.headers.get("Authorization",""),"Bearer "+token):
                return self.send_error(403)
            from urllib.parse import parse_qs, urlencode
            import webbrowser
            q = parse_qs(urlsplit(self.path).query).get("q", [""])[0][:200]
            url = f"http://127.0.0.1:{self.server.server_port}/spotify.html?" + urlencode({"q": q})
            if not webbrowser.open(url):
                return self.send_error(503)
            self.send_response(204)
            self.end_headers()
            return
        if self.path != "/layout":
            return self.send_error(404)
        if not hmac.compare_digest(self.headers.get("Authorization",""),"Bearer "+token):
            return self.send_error(403)
        try:
            size = int(self.headers.get("Content-Length","0"))
            if not 0 < size <= 4*1024*1024:
                return self.send_error(413)
            body = self.rfile.read(size)
            layout = json.loads(body)
            if not isinstance(layout,dict) or not isinstance(layout.get("tiles"),list) or not isinstance(layout.get("furniture"),list):
                return self.send_error(400)
            LAYOUT.parent.mkdir(parents=True,exist_ok=True)
            with tempfile.NamedTemporaryFile(dir=LAYOUT.parent,delete=False) as f:
                tmp = Path(f.name)
                f.write(body)
            try:
                os.replace(tmp,LAYOUT)
            finally:
                tmp.unlink(missing_ok=True)
        except (ValueError, RecursionError):
            return self.send_error(400)
        except OSError:
            return self.send_error(500)
        self.send_response(204)
        self.end_headers()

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
