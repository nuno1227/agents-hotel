const vscode = require("vscode")
const { spawn } = require("node:child_process")
const fs = require("node:fs")
const path = require("node:path")
const readline = require("node:readline")

exports.activate = function (ctx) {
  const isAntigravity = /antigravity/i.test(vscode.env.appName + " " + vscode.env.uriScheme)
  if (isAntigravity) {
    ctx.environmentVariableCollection.replace("AGENTS_HOTEL_HOST", "antigravity")
    ctx.environmentVariableCollection.description = "Usar os modelos do Antigravity nos novos terminais do Hotel."
  }
  let classicMonitor
  const bridge = require("./bridge").bridge(ctx)
  function mount(view, full) {
    const w = view.webview
    w.options = { enableScripts: true, localResourceRoots: [] }
    const root = ctx.extensionPath
    const css = fs.readFileSync(path.join(root, "hotel", "web", "hotel.css"), "utf8")
    w.html = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
      <style>${css}</style><div id="hotel-arrival" role="status"><strong>Agents Hotel</strong></div>`
    const folders = (vscode.workspace.workspaceFolders || [])
      .filter((f) => f.uri.scheme === "file")
      .map((f) => f.uri.fsPath)
    const antigravity = full && isAntigravity
    const args = full ? [path.join(root, "hotel", "panel.py")] : [path.join(root, "boot.py"), ...folders]
    if (full) {
      const activeFile = vscode.window.activeTextEditor?.document.uri
      const activeFolder = activeFile && vscode.workspace.getWorkspaceFolder(activeFile)
      const project = activeFolder?.uri.scheme === "file" ? activeFolder.uri.fsPath : folders[0]
      if (project) args.push("--project", project)
    }
    if (antigravity) args.push("--antigravity")
    const child = spawn("py", ["-3", "-I", ...args], {
      cwd: root,
      windowsHide: true,
      stdio: ["pipe", "pipe", "ignore"],
    })
    let disposed = false,
      busy = false,
      missing = ""
    view.onDidDispose(() => {
      disposed = true
      child.stdin.end()
    })
    child.stdin.on("error", () => {})
    const fail = () => {
      if (!disposed)
        w.html = missing
          ? "<p>Dependências ausentes ou fora do PATH — " + missing + ". Instale e reabra a janela.</p>"
          : busy
            ? "<p>O Hotel já está aberto. Use a janela ativa ou encerre-a antes de abrir outra.</p>"
            : antigravity
              ? "<p>Não foi possível iniciar o Hotel. Confira Python 3 com Tk, Bun e o Antigravity CLI (agy). Execute agy login e agy models no terminal e reabra a aba.</p>"
              : "<p>Não foi possível iniciar. Confira Python 3 com Tk, Bun e OpenCode no PATH e reabra a aba.</p>"
    }
    child.once("error", (err) => {
      if (err.code === "ENOENT") missing = "Python 3 (py)"
      fail()
    })
    child.once("exit", fail)
    readline.createInterface({ input: child.stdout }).once("line", (url) => {
      if (disposed) return
      const nonce = require("node:crypto").randomBytes(18).toString("hex")
      if (/^missing:[A-Za-z, ]+$/.test(url)) {
        missing = url.slice(8)
        fail()
        return
      }
      if (url === "busy") {
        busy = true
        fail()
        return
      }
      if (!/^http:\/\/127\.0\.0\.1:\d+\/(enter|entrar)\/[\w-]+$/.test(url)) return fail()
      w.html = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; frame-src ${new URL(url).origin}; style-src 'unsafe-inline'"><style>body.vscode-dark,body.vscode-high-contrast{color-scheme:dark}body.vscode-light,body.vscode-high-contrast-light{color-scheme:light}iframe{color-scheme:inherit}html,body,iframe{padding:0;margin:0;width:100%;height:100%;border:0;display:block;background:var(--vscode-editor-background)}</style><iframe title="Agents Hotel" allow="autoplay; encrypted-media" src="${url}"></iframe>${full ? bridge(view, new URL(url).origin, nonce) : ""}`
    })
  }
  ctx.subscriptions.push(
    vscode.commands.registerCommand("gambiarra.open", () => vscode.commands.executeCommand("gambiarra.office.focus")),
    vscode.commands.registerCommand("gambiarra.monitor", () => {
      if (classicMonitor) return classicMonitor.reveal()
      classicMonitor = vscode.window.createWebviewPanel(
        "agentsHotelClassic",
        "Agents Hotel · Monitor clássico",
        vscode.ViewColumn.Active,
        { retainContextWhenHidden: true },
      )
      classicMonitor.onDidDispose(() => {
        classicMonitor = undefined
      })
      mount(classicMonitor, false)
    }),
    vscode.window.registerWebviewViewProvider(
      "gambiarra.office",
      {
        resolveWebviewView(view) {
          mount(view, true)
        },
      },
      { webviewOptions: { retainContextWhenHidden: true } },
    ),
  )
}
