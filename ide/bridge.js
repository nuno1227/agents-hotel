const vscode = require("vscode")
const path = require("node:path")

exports.bridge = function (ctx) {
  let panel,
    ready = false,
    selection
  const focus = () => vscode.commands.executeCommand("gambiarra.office.focus")
  function deliver() {
    if (!ready || !selection || !panel) return
    const pending = selection
    selection = undefined
    panel.postMessage({ kind: "selection", ...pending }).then((sent) => {
      if (!sent) vscode.window.showWarningMessage("Abra o Hotel e envie a seleção novamente.")
    })
  }
  ctx.subscriptions.push(
    vscode.commands.registerCommand("gambiarra.selection", async () => {
      const editor = vscode.window.activeTextEditor
      if (!editor || editor.selection.isEmpty) return
      const doc = editor.document,
        range = editor.selection
      const folder = vscode.workspace.getWorkspaceFolder(doc.uri)
      if (!folder || doc.uri.scheme !== "file")
        return vscode.window.showWarningMessage("Abra a pasta deste arquivo no projeto.")
      const text = doc.getText(range)
      if (text.length > 24000) return vscode.window.showWarningMessage("Selecione até 24 mil caracteres.")
      selection = {
        project: folder.uri.fsPath,
        file: path.relative(folder.uri.fsPath, doc.uri.fsPath),
        first: range.start.line + 1,
        last: range.end.line + (range.end.character ? 1 : 0),
        text,
      }
      await focus()
      deliver()
    }),
  )
  return function mount(view, origin, nonce) {
    panel = view.webview
    ready = false
    view.onDidDispose(() => {
      if (panel === view.webview) {
        panel = undefined
        ready = false
        selection = undefined
      }
    })
    const notices = {
      city: "Outro hotel precisa de você. Abra Cidade para ver a pendência.",
      permission: "Um agente aguarda autorização para um comando.",
      gate: "A equipe aguarda sua aprovação.",
      complete: "Pedido concluído.",
      review: "A equipe terminou com pendências. Confira em Tarefas.",
    }
    view.webview.onDidReceiveMessage(async (message) => {
      if (panel !== view.webview) return
      if (message?.kind === "ready") {
        ready = true
        deliver()
        return
      }
      if (!Object.hasOwn(notices, message?.kind)) return
      if (await vscode.window.showInformationMessage("Agents Hotel · " + notices[message.kind], "Abrir Hotel"))
        await focus()
    })
    return `<script nonce="${nonce}">
      const ide = acquireVsCodeApi(), frame = document.querySelector("iframe");
      const hotelOrigin = "${origin}";
      window.addEventListener("message", event => {
        if (event.source === frame.contentWindow && event.origin === hotelOrigin) {
          if (["ready","city","permission","gate","complete","review"].includes(event.data?.kind))
            ide.postMessage({kind:event.data.kind});
        } else if (event.data?.kind === "selection" && event.source !== frame.contentWindow) {
          frame.contentWindow.postMessage(event.data,hotelOrigin);
        }
      });
      frame.addEventListener("load", () => frame.contentWindow.postMessage({kind:"connect"},hotelOrigin));
    </script>`
  }
}
