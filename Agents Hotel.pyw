"""Abre o hotel no navegador local; fechar a janela de controle encerra o serviço."""
import sys
import threading
import tkinter as tk
import webbrowser
from pathlib import Path
root = Path(__file__).resolve().parent
sys.path.insert(0,str(root/"ide"))
import host

host.ART = root/"escritorio-web"
host.folders = [Path.cwd().as_posix()]
server = host.ThreadingHTTPServer(("127.0.0.1",0),host.Host)
threading.Thread(target=server.serve_forever,daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/enter/{host.token}"
window = tk.Tk()
window.title("Agents Hotel")
tk.Label(window,text="O hotel está aberto no navegador local.",padx=20,pady=12).pack()
tk.Button(window,text="Abrir hotel",command=lambda:webbrowser.open(url)).pack()
tk.Button(window,text="Encerrar",command=window.destroy).pack(pady=8)
window.after(100,lambda:webbrowser.open(url))
window.mainloop()
server.shutdown()
server.server_close()
