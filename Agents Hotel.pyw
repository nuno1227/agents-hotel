import os
import tkinter as tk
from tkinter import filedialog,messagebox
from contextlib import ExitStack
import webbrowser
from threading import Thread, Event
from queue import Queue, Empty
from hotel.desktop import start

window=tk.Tk()
window.title("Agents Hotel")
window.configure(bg="#100e12",padx=24,pady=20)
window.resizable(False,False)
tk.Label(window,text="Agents Hotel",font=("Segoe UI Semibold",18),
         fg="#fff5e9",bg="#100e12").pack()
label=tk.Label(window,text="Preparando o hotel…",font=("Segoe UI",10),
               fg="#cfbfc1",bg="#100e12",pady=8)
label.pack()

def action(text,command,primary=False):
    tk.Button(window,text=text,command=command,width=30,pady=7,relief="flat",bd=0,
              bg="#ffbd78" if primary else "#231f25",fg="#100e12" if primary else "#fff5e9",
              activebackground="#402d27",activeforeground="#ffbd78",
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
    action("Encerrar",close)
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
