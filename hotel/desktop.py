import os, sys, subprocess, threading, shutil, json, tempfile, re, hmac, secrets
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from queue import Queue, Empty
ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "hotel/web"
sys.path[:0] = [str(ROOT / "ide"), str(ROOT)]
import host
host.ART = ROOT / "escritorio-web"
DATA = Path(os.getenv("HOTEL_HOME", host.LAYOUT.parent))
ROOMS = ["lobby","maestro","engenheiro","revisor","devops","arquiteto","analista","planejador"]
SECRET = secrets.token_urlsafe(32)
def valid_layout(plan):
    if not isinstance(plan,dict):return False
    cols,rows=plan.get("cols"),plan.get("rows")
    if not all(type(n) is int and 1<=n<=64 for n in (rows,cols)):return False
    tiles,items=plan.get("tiles"),plan.get("furniture")
    return (isinstance(tiles,list) and len(tiles)==rows*cols
            and all(type(tile) is int for tile in tiles)
            and isinstance(items,list) and all(
                isinstance(item,dict) and isinstance(item.get("type"),str)
                and isinstance(item.get("uid"),str)
                and all(type(item.get(key)) is int for key in ("col","row"))
                for item in items))

# Cores das salas no tom Nanquim: parede de tinta, piso de madeira apagada e o canto de estar
# num cinza azulado que muda só um pouco de andar para andar.
def nanquim(tile,color,n):
    if not color: return color
    if tile==0: return {"h":228,"s":18,"b":-100,"c":-55}
    if tile==7: return {"h":28,"s":30,"b":-46,"c":-86}
    if tile==1: return {"h":(205+n*23)%360,"s":14,"b":-38,"c":-80}
    if tile==9: return {"h":228,"s":8,"b":-48,"c":-62}
    return color

# Sofás no vinho apagado da paleta, em vez do rosa do editor original.
SOFA={"h":350,"s":28,"b":-28,"c":-10,"colorize":True}

def layout(role):
    file = DATA / "salas" / (role+".json")
    if file.exists(): return file.read_bytes()
    if role=="lobby" and host.LAYOUT.exists(): return host.LAYOUT.read_bytes()
    plan=json.loads((host.ART/"assets/default-layout-1.json").read_text())
    n=ROOMS.index(role) if role in ROOMS else 8+int.from_bytes(role.encode(),"big")%360
    # Centre the occupied area and leave margins for the editable floor.
    for key in ("tiles","tileColors"):
        offset=5*plan["cols"]
        plan[key]=plan[key][offset:]+plan[key][:offset]
    for i,tile in enumerate(plan["tiles"]):
        plan["tileColors"][i]=nanquim(tile,plan["tileColors"][i],n)
    # Move each work bay as a unit, including its seats and computers.
    for item in plan["furniture"]:
        x,y=item["col"],item["row"]
        if item["type"]=="LARGE_PAINTING" and role in ("engenheiro","planejador","arquiteto"):
            item["type"]="WHITEBOARD"
        if item["type"]=="DOUBLE_BOOKSHELF" and x==7 and role in ("analista","revisor","devops"):
            item["type"]="WHITEBOARD"
        if item["type"]=="HANGING_PLANT" and role=="devops":item["type"]="CLOCK"
        if item["type"].startswith("SOFA") and "color" not in item:item["color"]=dict(SOFA)
        if item["type"]=="SMALL_PAINTING" and role=="maestro":item["type"]="HANGING_PLANT"
        item["row"]-=5
        if 2<=x<=8 and 12<=y<=14:
            if x>=6: item["col"]-=n%2
            if n in (2,4,6,7): item["row"]-=1
        if 3<=x<=7 and 16<=y<=18:
            item["col"]+=(n%8)//3
            if n in (3,5,7): item["row"]-=1
        if x>=13 and 13<=y<=16:
            item["col"]-=n%2
            if n in (1,3,4,7): item["row"]-=1
    return json.dumps(plan).encode()

class HotelServer(host.ThreadingHTTPServer):
    # A webview opens parallel connections for styles, sprites and the engine.
    request_queue_size = 64

class Hotel(host.Host):
    def log_message(self,*args): pass
    def reply(self,data,status=200,mime="application/json"):
        self.send_response(status)
        self.send_header("Content-Type",mime)
        self.send_header("Cache-Control","no-store")
        self.send_header("Content-Length",str(len(data)))
        try:
            self.end_headers()
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionAbortedError, ConnectionResetError):
            # A closed IDE panel cannot receive a second HTTP error response.
            self.close_connection = True
    def route(self):
        path=urlsplit(self.path).path
        if path=="/entrar/"+host.token:
            self.send_response(302)
            self.send_header("Location","/hotel/index.html#ga="+host.token)
            self.end_headers()
            return
        if path.startswith("/hotel/"):
            file=(WEB/path[7:]).resolve()
            if not file.is_relative_to(WEB) or not file.is_file(): return self.send_error(404)
            return self.reply(file.read_bytes(),200,self.guess_type(str(file)))
        if path=="/sala":
            html=(host.ART/"index.html").read_text(encoding="utf8")
            return self.reply(html.replace("<head>",'<head><link rel="stylesheet" href="/hotel/hotel.css"><script src="/hotel/theme.js"></script><script src="/hotel/sala.js"></script>').encode(),200,"text/html; charset=utf-8")
        if not path.startswith("/api/") and path!="/andar":
            return super().do_GET() if self.command=="GET" else super().do_POST()
        if not hmac.compare_digest(self.headers.get("Authorization",""),"Bearer "+host.token):
            return self.send_error(403)
        try:
            size=int(self.headers.get("Content-Length","0"))
            if not 0<=size<=32000000: return self.send_error(413)
            body=self.rfile.read(size) if self.command=="POST" else None
            if path=="/andar":
                role=self.headers.get("X-Sala")
                if role not in ROOMS and not re.fullmatch(r"extra-[a-z0-9-]{1,32}",role or ""):
                    return self.send_error(400)
                if body is None:return self.reply(layout(role))
                plan=json.loads(body)
                if not valid_layout(plan):
                    return self.reply('{"error":"Layout incompatível com o editor."}'.encode(),400)
                folder=DATA/"salas"
                folder.mkdir(parents=True,exist_ok=True)
                with tempfile.NamedTemporaryFile(dir=folder,delete=False) as f:f.write(body)
                try:os.replace(f.name,folder/(role+".json"))
                finally:Path(f.name).unlink(missing_ok=True)
                return self.reply(b'{"ok":true}')
            if path=="/api/project" and body and json.loads(body).get("browse"):
                q=Queue()
                self.server.pick(q)
                try:selected=q.get(timeout=180)
                except Empty:return self.reply(b'{"error":"Tempo de escolha da pasta esgotado."}',408)
                if not selected:return self.reply(b'{"error":"Selecione uma pasta."}',400)
                body=json.dumps({"path":selected}).encode()
            req=Request(self.server.engine+path,data=body,headers={"Authorization":"Bearer "+SECRET,"Content-Type":"application/json"})
            with urlopen(req,timeout=120) as result:return self.reply(result.read())
        except HTTPError as e:return self.reply(e.read(),e.code)
        except Exception as e:return self.reply(json.dumps({"error":str(e)}).encode(),400)
    do_GET=do_POST=route

def start(stack,pick,cancel=None,*,antigravity=False,project=None):
    work=DATA/"Projetos"
    work.mkdir(parents=True,exist_ok=True)
    # A second engine would restore the same scheduled tasks twice.
    if os.name=="nt":
        import msvcrt
        lock=stack.enter_context((DATA/"hotel.lock").open("a+b"))
        lock.seek(0)
        try: msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
        except OSError: raise RuntimeError("O Hotel já está aberto. Use a janela de controle para reabrir o navegador.")
    def launch(args,env,pattern,label):
        p=subprocess.Popen(args,cwd=work,env={**os.environ,**env},creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0),
          stdout=subprocess.PIPE,stdin=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True,encoding="utf8",errors="replace")
        def close():
            if p.poll() is None:p.terminate()
            try:p.wait(timeout=8)
            except subprocess.TimeoutExpired:
                p.kill()
                p.wait()
            p.stdin.close()
            p.stdout.close()
        stack.callback(close)
        line=Queue()
        def read():
            ready=False
            for output in p.stdout:
                if not ready and (match:=re.search(pattern,output.strip())):
                    line.put(match[0])
                    ready=True
            if not ready:line.put(None)
        threading.Thread(target=read,daemon=True).start()
        for _ in range(180):
            if cancel and cancel.is_set():raise InterruptedError("Inicialização cancelada.")
            try:
                result=line.get(timeout=.25)
                break
            except Empty:continue
        else:raise RuntimeError(f"{label} demorou mais de 45 segundos para iniciar.")
        if result is None:raise RuntimeError(f"{label} encerrou antes de iniciar.")
        return result
    def executable(name,fallback):
        binary=ROOT/"hotel/bin"/(name+".exe")
        if binary.is_file():return binary
        return shutil.which(name+".exe") or fallback
    cli=executable("opencode",Path(os.environ.get("APPDATA",""))/"npm/node_modules/opencode-ai/bin/opencode.exe")
    bun=executable("bun",Path.home()/".bun/bin/bun.exe")
    engine_data=DATA
    agy=""
    if antigravity:
        agy=shutil.which("agy.exe") or str(Path(os.environ["LOCALAPPDATA"])/"agy/bin/agy.exe")
        if not Path(agy).is_file():raise RuntimeError("Instale o Antigravity CLI (agy).")
        engine_data=DATA/"antigravity"
        engine_data.mkdir(exist_ok=True)
        addr=""
    else:
        addr=launch([cli,"serve","--hostname","127.0.0.1","--port","0"],{"OPENCODE_SERVER_PASSWORD":SECRET,"OPENCODE_SERVER_USERNAME":"opencode"},r"http://127\.0\.0\.1:\d+","OpenCode")
    engine_env = {"HOTEL_DATA": str(engine_data), "HOTEL_AGY": agy,
                  "HOTEL_SECRET": SECRET, "HOTEL_AI": addr,
                  "HOTEL_PROJECT": str(project) if project is not None else ""}
    port = int(launch([bun, ROOT/"hotel/server.ts"], engine_env, r"^\d{1,5}$", "Motor do Hotel"))
    http=HotelServer(("127.0.0.1",0),Hotel)
    http.engine=f"http://127.0.0.1:{port}"
    http.pick=pick
    stack.callback(http.server_close)
    threading.Thread(target=http.serve_forever,daemon=True).start()
    stack.callback(http.shutdown)
    return f"http://127.0.0.1:{http.server_port}/entrar/{host.token}"
