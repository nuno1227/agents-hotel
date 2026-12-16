"""Serve bundled artwork and global GambiarraInfinite/agent events while the IDE panel is open."""
import hmac
import hashlib
import os
import json
import re
import secrets
import shutil
import sqlite3
import subprocess
import sys
import threading
import tempfile
import time
from contextlib import closing
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from monitor import DB
from presence import open_apps, guests

SQL = """
WITH scoped AS (
 SELECT m.*, s.directory FROM session_message m JOIN session_v2 s ON s.id=m.session_id
  WHERE m.time_updated>=?
)
SELECT m.id, m.session_id, j.key, json_extract(j.value,'$.name'),
  coalesce(json_extract(j.value,'$.time.ran'),json_extract(j.value,'$.time.created')),json_extract(j.value,'$.time.completed'),m.time_updated,
  CASE WHEN json_extract(j.value,'$.state.status')='error' THEN 'error' ELSE m.type END, m.directory
 FROM scoped m,json_each(m.data,'$.content') j
 WHERE m.type='assistant' AND json_extract(j.value,'$.type')='tool'
 UNION ALL SELECT id,session_id,0,NULL,NULL,NULL,time_updated,type,directory FROM scoped WHERE type='idle'
 UNION ALL SELECT id,session_id,-1,'Pensando',time_updated,NULL,time_updated,type,directory FROM scoped WHERE type='user'
"""

ART = Path(__file__).resolve().parent / "art"
if not ART.is_dir():
    ART = Path(__file__).resolve().parent / "escritorio-web"
if not ART.is_dir():
    ART = Path(__file__).resolve().parent.parent / "escritorio-web"
# Workspace args are accepted for compatibility but GambiarraInfinite sessions are global.
token = secrets.token_urlsafe(28)
cache, since = {}, 0
known_sessions = {}
last_error = {}
lock = threading.Lock()
spotify_login = {}
spotify_lock = threading.Lock()
AG_DIR = Path.home()/".gemini/antigravity/conversations"
AG_DIRS = [AG_DIR, Path.home()/".gemini/antigravity-ide/conversations"]
STARTED = int(time.time()*1000)
LAYOUT = Path(os.getenv("LOCALAPPDATA", Path.home()))/"Agents Hotel"/"layout.json"

def live_write(at, now):
    return at >= STARTED and 0 <= now-at < 30000

def file_target(source, path):
    stem = path.stem
    if source == "Codex CLI":
        m = re.search(r"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$", stem)
        return m.group(1) if m else stem
    if source == "Claude Code":
        return stem
    if source == "Gemini CLI":
        return stem.removeprefix("session-")
    return stem


def tail_jsonl_state(source, path, now, at):
    if now - at >= 12000:
        return "repouso", "Atividade local"
    try:
        size = path.stat().st_size
        with path.open("rb") as f:
            if size > 8192:
                f.seek(size - 8192)
            chunk = f.read().decode("utf-8", errors="ignore")
    except OSError:
        return "inicio", "Atividade local"
    for line in reversed(chunk.splitlines()):
        line = line.strip()
        if not line.startswith("{"):
            continue
        try:
            obj = json.loads(line)
        except ValueError:
            continue
        if source == "Codex CLI":
            kind = obj.get("type")
            payload = obj.get("payload") if isinstance(obj.get("payload"), dict) else {}
            ptype = payload.get("type")
            if kind == "event_msg" and ptype in ("task_complete", "turn_aborted"):
                return "repouso", "Atividade local"
            if kind == "response_item" and ptype in ("custom_tool_call", "function_call"):
                return "inicio", str(payload.get("name") or "Trabalhando")
            if kind == "response_item" and ptype == "reasoning":
                return "inicio", "Pensando"
            if kind == "response_item" and ptype == "message":
                return "inicio", "Trabalhando"
        elif source == "Claude Code":
            kind = obj.get("type")
            if kind in ("last-prompt", "cost-state", "result"):
                return "repouso", "Atividade local"
            if kind == "assistant":
                msg = obj.get("message") if isinstance(obj.get("message"), dict) else {}
                content = msg.get("content") if isinstance(msg.get("content"), list) else []
                for part in reversed(content):
                    if isinstance(part, dict) and part.get("type") == "tool_use":
                        return "inicio", str(part.get("name") or "Trabalhando")
                return "inicio", "Pensando"
    return "inicio", "Atividade local"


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
            if source in ("Codex CLI", "Claude Code"):
                phase, tool = tail_jsonl_state(source, path, now, at)
            else:
                phase, tool = ("inicio" if now-at < 12000 else "repouso"), "Atividade local"
            result.append(dict(session=sid, source=source, id=f"{sid}:{at}:{phase}:{tool}", activity=phase,
                               tool=tool, at=at, target=file_target(source,path), cwd=""))
    return result

def antigravity(now):
    # IDE-wide presence: only filenames and write timestamps, never chat content.
    latest = {}
    for folder in AG_DIRS:
        for db in folder.glob("*.db"):
            try:
                stamp = db.stat().st_mtime
                wal = Path(str(db)+"-wal")
                if wal.exists():
                    stamp = max(stamp,wal.stat().st_mtime)
            except FileNotFoundError:
                continue
            at = int(stamp*1000)
            if at > latest.get(db.stem, 0):
                latest[db.stem] = at
    rows = []
    for sid, at in sorted(latest.items(), key=lambda kv: kv[1], reverse=True)[:8]:
        if not live_write(at, now):
            continue
        activity = "inicio" if now-at < 12000 else "repouso"
        rows.append(dict(session="ag:"+sid,source="Antigravity",target=sid,id=f"{sid}:{at}:{activity}",at=at,tool="Atividade no chat",activity=activity))
    return rows


def find_cli(*names):
    for name in names:
        found = shutil.which(name)
        if found:
            return found
    return None


def gambiarra_cli():
    local = Path(os.getenv("LOCALAPPDATA", Path.home()/"AppData/Local"))
    appdata = Path(os.getenv("APPDATA", Path.home()/"AppData/Roaming"))
    engine_cli = local/"GambiarraInfinite/engine/opencode-cli.exe"
    if engine_cli.exists():
        xdg = appdata/"ai.larpcode.desktop.dev/xdg"
        if not xdg.exists():
            xdg = appdata/"GambiarraInfinite/xdg"
        env = os.environ.copy()
        env["XDG_DATA_HOME"] = str(xdg/"data")
        env["XDG_CONFIG_HOME"] = str(xdg/"config")
        env["XDG_CACHE_HOME"] = str(xdg/"cache")
        env["XDG_STATE_HOME"] = str(xdg/"state")
        return str(engine_cli), env
    cmd_shim = local/"Programs/GambiarraInfinite/gambiarra.cmd"
    if cmd_shim.exists():
        return str(cmd_shim), None
    found = find_cli("gambiarra", "gambiarra.cmd", "opencode", "opencode.cmd")
    return found, None


def known_targets():
    snapshot()
    with lock:
        return dict(known_sessions)


def dispatch_prompt(item, message):
    source = item.get("source")
    session = str(item.get("session") or "").strip()
    target = str(item.get("target") or session).strip()
    cwd = item.get("cwd") or os.getcwd()
    if not target:
        raise ValueError("Sessão sem identificador.")
    is_desktop = session.startswith("desktop:")
    if not Path(cwd).exists():
        cwd = os.getcwd()
    env = None
    if source == "GambiarraInfinite":
        exe, env = gambiarra_cli()
        if not exe:
            raise FileNotFoundError("CLI do GambiarraInfinite não encontrada.")
        if is_desktop:
            cmd = [exe, "run", "--continue", "--", message]
        else:
            cmd = [exe, "run", "--session", target, "--", message]
        wait = False
    elif source == "Codex CLI":
        exe = find_cli("codex", "codex.cmd")
        if not exe:
            raise FileNotFoundError("CLI do Codex não encontrada no PATH.")
        cmd = [exe, "queue", "--thread", target, "--message", message]
        wait = True
    elif source == "Claude Code":
        exe = find_cli("claude", "claude.cmd")
        if not exe:
            raise FileNotFoundError("CLI do Claude não encontrada no PATH.")
        cmd = [exe, "--resume", target, "-p", "--", message]
        wait = False
    elif source == "Gemini CLI":
        exe = find_cli("gemini", "gemini.cmd")
        if not exe:
            raise FileNotFoundError("CLI do Gemini não encontrada no PATH.")
        cmd = [exe, "--resume", target, "-p", "--", message]
        wait = False
    elif source in ("Antigravity", "Antigravity App"):
        exe = find_cli("agy", "agy.exe", "agy.cmd")
        if not exe:
            raise FileNotFoundError("CLI do Antigravity (agy) não encontrada no PATH.")
        if is_desktop:
            cmd = [exe, "--continue", "-p", message]
        else:
            cmd = [exe, "--resume", target, "-p", message]
        wait = False
    elif source == "Codex App":
        raise ValueError("Presença apenas da janela; envie uma mensagem na conversa para liberar o canal.")
    else:
        raise ValueError("Esta fonte não suporta envio de prompt.")
    try:
        if wait:
            proc = subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True, timeout=15,
                                  creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            if proc.returncode != 0:
                err = (proc.stderr or proc.stdout or "").strip()
                raise RuntimeError(err[-400:] or f"Falha ao enviar ({proc.returncode}).")
            return {"ok": True, "source": source, "target": target, "channel": item.get("channel"), "queued": True}
        proc = subprocess.Popen(cmd, cwd=cwd, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except FileNotFoundError as e:
        raise FileNotFoundError(f"Comando não encontrado: {cmd[0]}") from e
    return {"ok": True, "pid": proc.pid, "source": source, "target": target, "channel": item.get("channel"), "queued": False}


def mark_promptable(items):
    for item in items:
        source = item.get("source")
        session = str(item.get("session") or "")
        target = item.get("target") or (session.removeprefix("ag:") if session.startswith("ag:") else session)
        if source == "GambiarraInfinite":
            is_desktop = session.startswith("desktop:")
            exe, _ = gambiarra_cli()
            item["promptable"] = bool(exe)
            item["target"] = "última sessão" if is_desktop else session
            item["channel"] = "gambiarra"
            if not exe:
                item["promptHint"] = "CLI do GambiarraInfinite não encontrada."
        elif source == "Codex CLI":
            exe = find_cli("codex", "codex.cmd")
            item["promptable"] = bool(target and exe)
            item["channel"] = "codex"
            if target and not exe:
                item["promptHint"] = "CLI do Codex não encontrada no PATH."
        elif source == "Claude Code":
            exe = find_cli("claude", "claude.cmd")
            item["promptable"] = bool(target and exe)
            item["channel"] = "claude"
            if target and not exe:
                item["promptHint"] = "CLI do Claude não encontrada no PATH."
        elif source == "Gemini CLI":
            exe = find_cli("gemini", "gemini.cmd")
            item["promptable"] = bool(target and exe)
            item["channel"] = "gemini"
            if target and not exe:
                item["promptHint"] = "CLI do Gemini não encontrada no PATH."
        elif source in ("Antigravity", "Antigravity App"):
            exe = find_cli("agy", "agy.exe", "agy.cmd")
            is_desktop = session.startswith("desktop:")
            item["target"] = "última conversa" if is_desktop else target
            item["promptable"] = bool(exe)
            item["channel"] = "agy"
            if not exe:
                item["promptHint"] = "CLI do Antigravity (agy) não encontrada no PATH."
        elif source == "Codex App":
            item["promptable"] = False
            item["channel"] = "none"
            item["promptHint"] = "Presença apenas da janela; envie uma mensagem na conversa para liberar o canal."
        else:
            item["promptable"] = False
            item["channel"] = None
            item["promptHint"] = "Esta fonte não expõe canal local de prompt."
    return items


def snapshot():
    global since
    with lock:
        now = int(time.time()*1000)
        if DB.exists() and now - since >= 800:
            with closing(sqlite3.connect(DB.as_uri()+"?mode=ro", uri=True, timeout=1)) as con:
                for mid, sid, idx, tool, start, end, updated, kind, cwd in con.execute(SQL,(max(STARTED,since-5000),)):
                    phases = [("repouso",updated)] if kind=="idle" else [("inicio",start),("fim",end)]
                    if kind=="error":
                        failed = end or updated
                        last_error[sid] = max(last_error.get(sid,0),failed)
                        phases = [("inicio",start),("fim",failed)]
                    for phase, at in phases:
                        if isinstance(at,(int,float)) and at >= cache.get(sid,{}).get("at",0):
                            cache[sid] = dict(session=sid, source="GambiarraInfinite", tool=tool, activity=phase, at=at,
                                              id=f"{mid}:{idx}:{phase}", cwd=cwd or "", target=sid)
            since = now
        apps = open_apps()
        events = list(cache.values())
        sessions = [dict(e,errorAt=last_error.get(e["session"],0)) for e in events if live_write(e["at"],now)]
        if events:
            apps.discard("GambiarraInfinite")
        items = mark_promptable(guests(apps,events,now)+antigravity(now)+file_sessions(now)+sessions)
        for item in items:
            key = (item.get("source"), item.get("session"))
            known_sessions[key] = item
        return json.dumps(items).encode()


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
        path = urlsplit(self.path).path
        expected = f"ga_{self.server.server_port}={token}"
        authed = hmac.compare_digest(self.headers.get("Authorization",""),"Bearer "+token) or any(hmac.compare_digest(s.strip(),expected) for s in self.headers.get("Cookie","").split(";"))
        if path == "/prompt":
            if not authed:
                return self.send_error(403)
            raw = self.rfile.read(min(int(self.headers.get("Content-Length","0") or 0), 65536))
            try:
                body = json.loads(raw.decode("utf-8"))
            except (ValueError, UnicodeDecodeError):
                return self.send_error(400)
            session = str(body.get("session") or "").strip()
            source = str(body.get("source") or "").strip()
            message = str(body.get("message") or "").strip()
            if not session or not source or not message:
                return self.send_error(400)
            if len(message) > 8000:
                return self.send_error(413)
            item = known_targets().get((source, session))
            if not item:
                data = json.dumps({"ok": False, "error": "Sessão não encontrada (pode ter saído). Atualize e tente de novo."}, ensure_ascii=False).encode("utf-8")
                self.send_response(404)
                self.send_header("Content-Type","application/json; charset=utf-8")
                self.send_header("Cache-Control","no-store")
                self.send_header("Content-Length",str(len(data)))
                self.end_headers()
                return self.wfile.write(data)
            try:
                result = dispatch_prompt(item, message)
                status = 200
            except (ValueError, FileNotFoundError, RuntimeError) as e:
                result = {"ok": False, "error": str(e), "source": source, "target": item.get("target")}
                status = 400
            except Exception:
                result = {"ok": False, "error": "Falha interna ao enviar prompt."}
                status = 500
            data = json.dumps(result, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type","application/json; charset=utf-8")
            self.send_header("Cache-Control","no-store")
            self.send_header("Content-Length",str(len(data)))
            self.end_headers()
            return self.wfile.write(data)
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
