import os
from pathlib import Path
import tkinter as tk
from tkinter import filedialog,messagebox
from contextlib import ExitStack
import webbrowser
from threading import Thread, Event
from queue import Queue, Empty
from hotel.desktop import start

window=tk.Tk()
window.title("Agents Hotel")
surface="#16181d"
text="#f4f5f7"
accent="#ff9687"
window.configure(bg=surface,padx=24,pady=22)
window.resizable(False,False)
mark=tk.PhotoImage(file=str(Path(__file__).resolve().parent/"hotel/web/art/guest0.png")).zoom(2)
window.iconphoto(True,mark)
tk.Label(window,image=mark,bg=surface).pack()
tk.Label(window,text="Agents Hotel",font=("Segoe UI Semibold",18),
         fg=text,bg=surface).pack()
label=tk.Label(window,text="Preparando o hotel…",font=("Segoe UI",10),
               fg="#c7cbd3",bg=surface,pady=9)
label.pack()

def action(title,command,primary=False):
    tk.Button(window,text=title,command=command,width=31,pady=8,relief="flat",bd=0,
              bg=accent if primary else "#24272f",fg=surface if primary else text,
              activebackground="#343941",activeforeground=accent,
              font=("Segoe UI Semibold",10),cursor="hand2").pack(fill="x",pady=3)

cancel=Event()
results=Queue()
def pick(q):
    window.after(0,lambda:q.put(filedialog.askdirectory(parent=window,mustexist=True)))
def prepare(stack):
    try:results.put(start(stack,pick,cancel,antigravity=os.getenv("AGENTS_HOTEL_HOST")=="antigravity"))
    except Exception as error:results.put(error)
def ready():
    try:
        url=results.get_nowait()
    except Empty:
        window.after(100,ready)
        return
    if isinstance(url,Exception):
        messagebox.showerror("Agents Hotel",str(url),parent=window)
        window.destroy()
        return
    source="Antigravity" if os.getenv("AGENTS_HOTEL_HOST")=="antigravity" else "OpenCode"
    label.config(text=f"Serviço local ativo · {source}")
    action("Abrir hotel",lambda:webbrowser.open(url),primary=True)
    action("Monitor clássico",lambda:webbrowser.open(url.replace("/entrar/","/enter/")))
    def close():
        if messagebox.askyesno("Agents Hotel","Encerrar o hotel e interromper os agentes em execução?"):window.destroy()
    action("Encerrar serviço",close)
    tk.Label(window,text="Pode minimizar esta janela enquanto os agentes trabalham.",
             font=("Segoe UI",9),fg="#c7cbd3",bg=surface,wraplength=235,pady=8).pack()
    window.protocol("WM_DELETE_WINDOW",close)
    window.after(100,lambda:webbrowser.open(url))
with ExitStack() as stack:
    worker=Thread(target=prepare,args=(stack,))
    worker.start()
    window.after(100,ready)
    try:window.mainloop()
    finally:
        cancel.set()
        worker.join()
