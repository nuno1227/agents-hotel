const vscode = require("vscode");
const {spawn} = require("node:child_process");
const path = require("node:path");
const readline = require("node:readline");

exports.activate = function (ctx) {
  ctx.subscriptions.push(vscode.commands.registerCommand("gambiarra.open", () =>
    vscode.commands.executeCommand("gambiarra.office.focus")));
  ctx.subscriptions.push(vscode.window.registerWebviewViewProvider("gambiarra.office", {
    resolveWebviewView(view) {
      const w = view.webview;
      w.options = { enableScripts: true, localResourceRoots: [] };
      w.html = "<p>Montando o escritório…</p>";
      const folders = (vscode.workspace.workspaceFolders || []).filter(f => f.uri.scheme === "file").map(f => f.uri.fsPath);
      const child = spawn("py", ["-3","-I",path.join(ctx.extensionPath,"boot.py"),...folders], {windowsHide:true,stdio:["pipe","pipe","ignore"]});
      let disposed = false;
      const stop = () => { disposed = true; child.stdin.end(); };
      view.onDidDispose(stop);
      child.stdin.on("error",()=>{});
      const fail = () => { if (!disposed) w.html = "<p>Não foi possível iniciar o escritório. Verifique se o Python 3 está instalado (py -3) e reabra o painel.</p>"; };
      child.once("error",fail);
      child.once("exit",fail);
      readline.createInterface({input:child.stdout}).once("line", url => {
        if (disposed || !/^http:\/\/127\.0\.0\.1:\d+\/enter\/[\w-]+$/.test(url)) return;
        w.html = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; frame-src ${new URL(url).origin}; style-src 'unsafe-inline'"><style>html,body,iframe{padding:0;margin:0;width:100%;height:100%;border:0;display:block;background:#171624}</style><iframe title="Agents Hotel" allow="autoplay; encrypted-media" src="${url}"></iframe>`;
      });
    }
  },{webviewOptions:{retainContextWhenHidden:true}}));
};
