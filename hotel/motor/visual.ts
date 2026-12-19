import { spawn, type ChildProcess } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, realpathSync, statSync } from "node:fs"
import { join } from "node:path"

export type VisualOptions = {
  project: string
  root: string
  /** Only an explicitly selected local preview and an explicitly approved public reference. */
  url?: string
  reference?: string
  /** May execute project code via the local Vite or Next CLI. Never infer this from a prompt. */
  start?: boolean
  signal?: AbortSignal
  /** Untrusted input from the interface. Only explicitly approved local journeys run. */
  journey?: unknown
}
type Evidence = { report: string; images: string[]; ok: boolean; blocked: boolean }
type Step = { action: "visit" | "expect" | "fill" | "click"; target: string; sample?: string }

export function parseJourney(input: unknown): Step[] | undefined {
  if (
    !input ||
    typeof input !== "object" ||
    !("consent" in input) ||
    input.consent !== true ||
    !("steps" in input) ||
    !Array.isArray(input.steps) ||
    !input.steps.length ||
    input.steps.length > 10
  )
    return
  const steps: Step[] = []
  for (const item of input.steps) {
    if (!item || typeof item.target !== "string") return
    const target = item.target.trim()
    if (!target || target.length > 100 || /[\x00-\x1f\x7f]/.test(target)) return
    const action = item.action
    if (action === "visit") {
      if (!/^\/[a-zA-Z0-9_./-]*$/.test(target) || target.includes("//") || target.includes("/.")) return
    } else if (action === "fill") {
      if (!["email", "name", "password", "number", "search"].includes(item.sample)) return
    } else if (action !== "click" && action !== "expect") return
    steps.push({ action, target, ...(action === "fill" ? { sample: item.sample } : {}) })
  }
  return steps.at(-1)?.action === "expect" ? steps : undefined
}
const fail = (report: string): Evidence => ({
  ok: false,
  blocked: true,
  images: [],
  report: "QA visual indisponível. " + report,
})

function preview(raw: string, remote: boolean) {
  if (!raw || raw.length > 2048 || /[?#@\\\s]/.test(raw)) return
  const u = new URL(raw)
  if (
    u.username ||
    u.password ||
    u.search ||
    u.hash ||
    decodeURIComponent(u.pathname)
      .split("/")
      .some((p) => p.startsWith(".") || /[\\:\0]/.test(p))
  )
    return
  if (remote) {
    if (
      u.protocol !== "https:" ||
      u.port ||
      !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname) ||
      /\.(local|internal|localhost|lan|home)$/i.test(u.hostname)
    )
      return
  } else if (
    u.protocol !== "http:" ||
    !["localhost", "127.0.0.1"].includes(u.hostname) ||
    !u.port ||
    Number(u.port) < 1024
  )
    return
  return u.href
}

// The isolated Python interpreter keeps workspace modules out of the import path.
// No cookies, browser profiles, request headers or page logs are copied into the report.
const runner = String.raw`
import os,sys,json
def finish(report,ok=False,images=None,blocked=True):
    print(json.dumps(dict(ok=ok,report=report,images=images or [],blocked=blocked)),flush=True)
    sys.exit(0)
try:
    from playwright.sync_api import sync_playwright
except ImportError:
    finish("QA visual indisponível. Instale Playwright para Python e Edge ou Chrome.")
import ipaddress,mimetypes,shutil,socket,subprocess,time,signal,http.client
from pathlib import Path
from urllib.parse import unquote,urlsplit
data=json.load(sys.stdin)
project=Path(data["project"])
folder=Path.cwd()
server=None
static="http://hotel.invalid/"
def public_host(url):
    host=urlsplit(url).hostname
    addresses=[ipaddress.ip_address(row[4][0]) for row in socket.getaddrinfo(host,443,proto=socket.IPPROTO_TCP)]
    if not addresses or any(not ip.is_global or ip.is_multicast or ip.is_unspecified for ip in addresses):
        finish("Referência indisponível. Use um endereço HTTPS público.")
    # Pin DNS for this browser. No fallback for redirected hosts or DNS changes.
    ip=next((x for x in addresses if x.version==4),addresses[0])
    return str(ip)

def public_asset(route,u,ip):
    # A local redirect must never lead us into another network. Resolve once,
    # keep TLS name verification, and never follow redirects with this client.
    conn=http.client.HTTPSConnection(u.hostname,timeout=7)
    conn._create_connection=lambda address,*a,**kw:socket.create_connection((ip,443),timeout=7)
    try:
        conn.request(route.request.method,u.path+("?"+u.query if u.query else ""),headers={"User-Agent":"AgentsHotel/1.7"})
        res=conn.getresponse()
        body=res.read(12000001)
        if len(body)>12000000 or 300<=res.status<400:return route.abort()
        headers={k:v for k,v in res.getheaders() if k.lower() in ("content-type","content-encoding","content-security-policy","x-content-type-options")}
        return route.fulfill(status=res.status,headers=headers,body=body)
    finally:conn.close()

def serve_dev():
    global server
    node=shutil.which("node")
    vite=project/"node_modules/vite/bin/vite.js"
    nxt=project/"node_modules/next/dist/bin/next"
    cli=nxt if nxt.is_file() else vite
    if not node or not cli.is_file() or not cli.resolve().is_relative_to(project):
        finish("QA visual indisponível. Inicie o projeto e informe a URL local, ou instale Node e Vite ou Next no projeto.")
    with socket.socket() as s:
        s.bind(("127.0.0.1",0))
        port=s.getsockname()[1]
    args=["dev","--hostname","127.0.0.1"] if cli==nxt else ["--host","127.0.0.1","--strictPort"]
    env={k:v for k,v in os.environ.items() if k.upper() in ("PATH","PATHEXT","SYSTEMROOT","WINDIR","HOME","USERPROFILE","LOCALAPPDATA","APPDATA","TEMP","TMP","COMSPEC")}
    env.update(NEXT_TELEMETRY_DISABLED="1",BROWSER="none")
    server=subprocess.Popen([node,str(cli),*args,"--port",str(port)],cwd=project,env=env,stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0),start_new_session=os.name!="nt")
    for _ in range(120):
        if server.poll() is not None:break
        try:
            with socket.create_connection(("127.0.0.1",port),timeout=.2):
                return "http://127.0.0.1:"+str(port)+"/"
        except OSError:time.sleep(.2)
    finish("QA visual indisponível. O servidor local não iniciou.")

def stop_dev():
    if server and server.poll() is None:
        if os.name=="nt":
            subprocess.run([str(Path(os.environ["SystemRoot"])/"System32/taskkill.exe"),"/PID",str(server.pid),"/T","/F"],
                stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,creationflags=subprocess.CREATE_NO_WINDOW)
        else:os.killpg(server.pid,signal.SIGTERM)
        if server.poll() is None:server.kill()
        server.wait()

def static_file(route,parsed):
    parts=unquote(parsed.path).strip("/").split("/") if parsed.path!="/" else ["index.html"]
    if any(not x or x.startswith(".") or "\\" in x or ":" in x for x in parts):return route.abort()
    file=project.joinpath(*parts).resolve()
    if (not file.is_relative_to(project) or not file.is_file() or file.stat().st_nlink!=1 or file.stat().st_size>12000000
        or file.suffix.lower() not in (".html",".css",".js",".mjs",".png",".svg",".jpg",".jpeg",".gif",".ico",".webp",".avif",".woff",".woff2",".ttf",".otf")):
        return route.fulfill(status=404,body="")
    mime="text/javascript" if file.suffix in (".js",".mjs") else mimetypes.guess_type(file.name)[0] or "application/octet-stream"
    return route.fulfill(body=file.read_bytes(),content_type=mime)

# Always use fresh browser contexts and fictitious values. No user-supplied code,
# arbitrary form values, selectors or external URLs are part of the step language.
samples=dict(email="visitante@example.invalid",name="Visitante Demo",password="Demo!Hotel123",number="2",search="Teste")
def journey(page,address,steps,counts):
    size=len(steps)
    prefix="Agente Usuário · "
    for i,step in enumerate(steps,1):
        action=step["action"]
        label=step["target"]
        name=dict(visit="abrir",click="clicar",fill="preencher",expect="ver")[action]
        where=f"{prefix}{i}/{size} · {name} «{label}»"
        try:
            if action=="visit":
                url=address.scheme+"://"+address.netloc+label
                res=page.goto(url,wait_until="domcontentloaded",timeout=7000)
                if not res or res.status>=400:
                    return where+" · página não abriu",False,False
            elif action=="click":
                item=page.get_by_role("button",name=label,exact=True).or_(page.get_by_role("link",name=label,exact=True))
                try:item.first.wait_for(state="visible",timeout=600)
                except Exception:
                    item=page.get_by_text(label,exact=True)
                item.click(timeout=3300)
            elif action=="fill":
                item=page.get_by_label(label,exact=True).or_(page.get_by_placeholder(label,exact=True))
                item.fill(samples[step["sample"]],timeout=3300)
            else:
                page.get_by_text(label,exact=True).filter(visible=True).first.wait_for(state="visible",timeout=3300)
            page.wait_for_timeout(160)
            if counts["writes"]:
                return where+" · envio bloqueado, use um formulário de teste simulado",False,True
        except Exception as err:
            if counts["writes"]:return where+" · envio bloqueado",False,True
            if "strict mode violation" in str(err):
                reason="rótulo ambíguo, há mais de um elemento"
            elif counts["blocked"]:
                return where+" · recurso bloqueado no ambiente isolado",False,True
            elif action=="expect":reason="texto não apareceu"
            elif action=="fill":reason="campo ausente ou indisponível"
            elif action=="click":reason="controle ausente ou indisponível"
            else:reason="não foi possível navegar"
            return where+" · "+reason,False,False
    return prefix+f"{size}/{size} · confirmado «{steps[-1]['target']}»",True,False

def capture(pw,target,label,reference):
    address=urlsplit(target)
    ip=public_host(target) if reference else None
    rules="MAP * ~NOTFOUND"
    flags=["--host-resolver-rules="+rules,"--no-proxy-server","--disable-background-networking","--disable-quic","--force-webrtc-ip-handling-policy=disable_non_proxied_udp"]
    for channel in ["msedge","chrome",None]:
        try:
            browser=pw.chromium.launch(channel=channel,args=flags,timeout=10000)
            break
        except Exception:pass
    else:finish("QA visual indisponível. Instale Edge ou Chrome.")
    try:
        for w,h in [(1440,900),(390,844)]:
            context=browser.new_context(viewport=dict(width=w,height=h),is_mobile=w<500,device_scale_factor=1,
                accept_downloads=False,service_workers="block",reduced_motion="reduce")
            counts=dict(js=0,assets=0,blocked=0,writes=0)
            steps=None if reference else data.get("steps")
            def inc(key):counts[key]+=1
            def route_request(route):
                req=route.request
                u=urlsplit(req.url)
                if (u.scheme!=address.scheme or u.netloc!=address.netloc or req.method not in ("GET","HEAD")
                    or req.resource_type in ("websocket","eventsource","media")):
                    if req.method not in ("GET","HEAD"):inc("writes")
                    inc("blocked")
                    return route.abort()
                try:
                    if target==static:return static_file(route,u)
                    if reference:return public_asset(route,u,ip)
                    # An isolated first-party preview can redirect only through a
                    # new intercepted request. Never forward arbitrary redirects.
                    res=route.fetch(max_redirects=0,timeout=11000)
                    if 300<=res.status<400:return route.abort()
                    return route.fulfill(response=res)
                except Exception:return route.abort()
            context.route("**/*",route_request)
            context.route_web_socket("**/*",lambda ws:ws.close())
            page=context.new_page()
            page.on("pageerror",lambda e:inc("js"))
            page.on("console",lambda m:inc("js") if m.type=="error" and not m.text.startswith("Failed to load resource") else None)
            page.on("response",lambda r:inc("assets") if r.status>=400 else None)
            page.on("requestfailed",lambda r:inc("assets") if r.resource_type in ("image","script","stylesheet","font","document") else None)
            try:
                response=page.goto(target,wait_until="domcontentloaded",timeout=16000)
                page.wait_for_timeout(850)
                proof,passed,restricted="",True,False
                if steps:
                    proof,passed,restricted=journey(page,address,steps,counts)
                    if not passed:issues.append(label)
                    if restricted:unavailable.append(label)
                width,extra,blank=page.evaluate("""() => {
                    const root=document.documentElement
                    const shown=document.body?.innerText.trim() || [...document.querySelectorAll("img,svg,canvas,video")].some(n=>n.clientWidth&&n.clientHeight)
                    return [root.clientWidth,Math.max(0,root.scrollWidth-root.clientWidth),!shown]
                }""")
                image=label+"-"+str(w)+".png"
                page.screenshot(path=str(folder/image),timeout=6000,animations="disabled",
                    mask=[page.locator('input,textarea,[contenteditable=true],[data-private],[autocomplete*=password]')])
                images.append(image)
                code=response.status if response else 0
                detail=f"{label} {w}×{h} · HTTP {code} · JS {counts['js']} · recursos com falha {counts['assets']} · bloqueados {counts['blocked']}"
                if extra:detail+=f" · excesso horizontal {extra} px"
                if w<500 and width>w:detail+=" · viewport móvel ausente"
                if blank:detail+=" · sem conteúdo reconhecível"
                if proof:detail+=" · "+proof
                if reference and (not 200<=code<300 or blank):unavailable.append(label)
                if not reference and counts["blocked"] and counts["assets"] and not counts["js"]:
                    unavailable.append(label)
                reports.append(detail)
                if not 200<=code<300 or blank or (not reference and (extra or width>w or counts["assets"] or counts["js"])):issues.append(label)
            except Exception:
                issues.append(label)
                unavailable.append(label)
                reports.append(f"{label} {w}×{h} · não foi possível capturar")
            finally:context.close()
    finally:browser.close()

images,reports,issues,unavailable=[],[],[],[]
try:
    address=data.get("url") or (serve_dev() if data.get("start") else static)
    with sync_playwright() as pw:
        capture(pw,address,"projeto",False)
        if data.get("reference"):capture(pw,data["reference"],"referencia",True)
    finish("\n".join(reports),not issues,images,bool(unavailable))
except Exception:
    finish("QA visual indisponível. Confira a página e a instalação do Playwright.",False,images)
finally:
    stop_dev()
`

function stop(child: ChildProcess) {
  if (!child.pid || child.exitCode !== null) return
  if (process.platform === "win32") {
    const exe = join(process.env.SystemRoot || "C:\\Windows", "System32", "taskkill.exe")
    const task = spawn(exe, ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" })
    task.on("error", () => child.kill())
  } else {
    try {
      process.kill(-child.pid, "SIGKILL")
    } catch {
      child.kill()
    }
  }
}

export async function visualCheck(options: VisualOptions): Promise<Evidence> {
  try {
    const signal = options.signal
    if (signal?.aborted) return fail("Inspeção cancelada.")
    const steps = parseJourney(options.journey)
    if (options.journey !== undefined && !steps)
      return fail("Revise o roteiro, confirme o uso de dados fictícios e termine com uma verificação de texto.")
    const url = options.url ? preview(options.url, false) : undefined
    const reference = options.reference ? preview(options.reference, true) : undefined
    if ((options.url && !url) || (options.reference && !reference))
      return fail("Use uma URL local HTTP com porta ou referência pública HTTPS, sem credenciais ou parâmetros.")
    const project = realpathSync(options.project)
    if (!statSync(project).isDirectory()) return fail("Pasta de projeto inválida.")
    const start =
      !url &&
      options.start === true &&
      (existsSync(join(project, "node_modules/vite/bin/vite.js")) ||
        existsSync(join(project, "node_modules/next/dist/bin/next")))
    if (!url && !start && !existsSync(join(project, "index.html")))
      return fail("Informe uma URL local, autorize o servidor ou abra a pasta de index.html.")
    mkdirSync(options.root, { recursive: true })
    const base = join(realpathSync(options.root), "visual")
    mkdirSync(base, { recursive: true, mode: 0o700 })
    if (realpathSync.native(base) !== base) return fail("Pasta de evidências inválida.")
    const cwd = mkdtempSync(join(base, "qa-"))
    const win = process.platform === "win32"
    return await new Promise<Evidence>((resolve) => {
      const child = spawn(win ? "py" : "python3", [...(win ? ["-3"] : []), "-I", "-X", "utf8", "-c", runner], {
        cwd,
        windowsHide: true,
        stdio: ["pipe", "pipe", "ignore"],
        detached: !win,
      })
      const cancel = () => {
        stop(child)
        resolve(fail("Inspeção cancelada."))
      }
      signal?.addEventListener("abort", cancel, { once: true })
      const timeout = setTimeout(
        () => {
          stop(child)
          resolve(fail("Tempo de captura excedido."))
        },
        steps ? 170000 : 125000,
      )
      child.once("close", () => signal?.removeEventListener("abort", cancel))
      let out = ""
      child.stdin.on("error", () => {})
      child.stdout.setEncoding("utf8").on("data", (s) => {
        out += s
      })
      child.on("error", () => {
        clearTimeout(timeout)
        resolve(fail("Verifique a instalação do Python 3."))
      })
      child.on("close", (code) => {
        clearTimeout(timeout)
        try {
          const item = JSON.parse(out)
          if (code || typeof item.report !== "string" || !Array.isArray(item.images)) throw Error()
          const images = item.images.map((name: string) => {
            if (!/^(projeto|referencia)-(390|1440)\.png$/.test(name)) throw Error()
            const file = join(cwd, name)
            if (!statSync(file).isFile() || realpathSync.native(file) !== file) throw Error()
            return file
          })
          const blocked = !!item.blocked || images.length !== (reference ? 4 : 2)
          resolve({ ok: item.ok === true && !blocked, report: item.report, images, blocked })
        } catch {
          resolve(fail("Falha ao obter evidências do navegador."))
        }
      })
      child.stdin.end(JSON.stringify({ project, url, reference, start, steps }))
    })
  } catch {
    return fail("Revise os endereços e as pastas de projeto e evidências.")
  }
}
