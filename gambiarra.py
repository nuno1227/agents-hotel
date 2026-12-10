"""Gambiarra Agent: terminal, janela nativa e acompanhamento de processos."""
import argparse
import json
import os
import sqlite3
import subprocess
import sys
import time
from pathlib import Path
from uuid import uuid4

ROOT = Path(__file__).resolve().parent
LEDGER = ROOT / ".pixel-events.jsonl"
DB = ROOT / ".gambiarra-cli.db"


class Office:
    def __init__(self):
        self.offset = 0
        self.sessions = {}

    def snapshot(self):
        if LEDGER.exists():
            with LEDGER.open("rb") as stream:
                if self.offset > LEDGER.stat().st_size:
                    self.sessions.clear()
                    self.offset = 0
                stream.seek(self.offset)
                for line in stream:
                    if not line.endswith(b"\n"):
                        break
                    self.offset += len(line)
                    try:
                        e = json.loads(line)
                        key, at = e["session"], int(e["at"])
                        if at >= self.sessions.get(key, (0,))[0]:
                            phase = {"inicio": "usando", "fim": "concluiu", "repouso": "repouso"}[e["activity"]]
                            self.sessions[key] = at, f"Gambiarra {key[-6:]}", f"{phase} {e['tool'] or ''}".strip()
                    except (ValueError, KeyError, TypeError):
                        continue
        rows = list(self.sessions.values())
        if DB.exists():
            with sqlite3.connect(DB) as db:
                rows.extend(db.execute("select at, name, state from runs order by at desc limit 30"))
        return sorted(rows, reverse=True)


def run(argv):
    if not argv:
        raise SystemExit("Uso: gambiarra.py run EXECUTAVEL [argumentos]")
    key = uuid4().hex
    with sqlite3.connect(DB) as db:
        db.execute("create table if not exists runs(id text primary key, at integer, name text, state text)")
        db.execute("insert into runs values(?,?,?,?)", (key, time.time_ns()//1000000, Path(argv[0]).name, "executando"))
    code = 1
    try:
        code = subprocess.call(argv)
    except OSError as err:
        print(err, file=sys.stderr)
        code = 127
    except KeyboardInterrupt:
        code = 130
    finally:
        with sqlite3.connect(DB) as db:
            db.execute("update runs set state=?, at=? where id=?", (f"saida {code}", time.time_ns()//1000000, key))
    return code


def clean(value):
    return "".join(c for c in value if c.isprintable())


def terminal(office, once):
    live = sys.stdout.isatty() and not once
    if live and os.name == "nt":
        os.system("")  # Enable ANSI in the Windows console.
    while True:
        rows = office.snapshot()
        print(("\033[H\033[2J" if live else "") + "GAMBIARRA AGENT | Escritorio\n")
        for _, name, state in rows:
            face = "[-.-]" if state == "repouso" else "[o.o]"
            print(f" {face}  {clean(name):24} {clean(state)}")
        if not rows:
            print("Aguardando o monitor ou um comando iniciado com run.")
        if not live:
            return
        time.sleep(1)


def native(office):
    import tkinter as tk
    win = tk.Tk()
    win.title("Gambiarra Agent")
    stage = tk.Canvas(win, width=760, height=480, bg="#29263c", highlightthickness=0)
    stage.pack(fill="both", expand=True)
    desk = tk.PhotoImage(file=str(ROOT/"escritorio-web/assets/furniture/DESK/DESK_FRONT.png")).zoom(2)
    def rect(x,y,w,h,color):
        stage.create_rectangle(x,y,x+w,y+h,fill=color,outline="")
    def draw():
        stage.delete("all")
        rows = office.snapshot()
        cols = max(1, stage.winfo_width()//175)
        stage.create_text(18,20,text=f"GAMBIARRA AGENT   /   {len(rows)} sessoes",anchor="w",fill="#d1c3ff",font=("Consolas",14,"bold"))
        if not rows:
            stage.create_text(18,60,text="Aguardando atividade...",anchor="w",fill="white")
        for i, (_, name, state) in enumerate(rows):
            x, y = 82+(i%cols)*175, 72+(i//cols)*132
            active = state.startswith(("usando", "executando"))
            dy = int(time.monotonic()*2)%2*2 if active else 0
            stage.create_image(x,y+29,image=desk)
            rect(x-11,y-6+dy,22,18,"#e8ac87")
            rect(x-12,y-10+dy,24,8,"#594357")
            rect(x-12,y+12+dy,24,14,"#8b83e8" if active else "#6e9594")
            rect(x-5,y+2+dy,3,2,"#29263c")
            rect(x+5,y+2+dy,3,2,"#29263c")
            stage.create_text(x,y+63,text=clean(name)[:23],fill="white")
            stage.create_text(x,y+82,text=clean(state)[:25],fill="#bdc2d9")
        stage.configure(scrollregion=stage.bbox("all"))
        win.after(500,draw)
    stage.bind("<MouseWheel>",lambda e:stage.yview_scroll(-int(e.delta/120),"units"))
    draw()
    win.mainloop()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="mode")
    commands.add_parser("terminal").add_argument("--once", action="store_true")
    commands.add_parser("janela")
    commands.add_parser("run").add_argument("argv", nargs=argparse.REMAINDER)
    args = parser.parse_args()
    try:
        if args.mode == "run":
            sys.exit(run(args.argv))
        elif args.mode == "janela":
            native(Office())
        else:
            terminal(Office(), getattr(args, "once", False))
    except KeyboardInterrupt:
        pass
