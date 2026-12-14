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
label=tk.Label(window,text="Preparando o hotel…",padx=36,pady=16)
label.pack()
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
    label.config(text="Agents Hotel aberto • serviço local")
    tk.Button(window,text="Abrir hotel",command=lambda:webbrowser.open(url)).pack()
    tk.Button(window,text="Monitor clássico",command=lambda:webbrowser.open(url.replace("/entrar/","/enter/"))).pack(pady=6)
    def close():
        if messagebox.askyesno("Agents Hotel","Encerrar o hotel e interromper os agentes em execução?"):window.destroy()
    tk.Button(window,text="Encerrar",command=close).pack(pady=8)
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
