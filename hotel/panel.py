"""Run the full local Hotel until its editor tab closes."""
from argparse import ArgumentParser
from contextlib import ExitStack
from pathlib import Path
import sys
import threading

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from hotel.desktop import start

def choose(reply):
    def dialog():
        import tkinter as tk
        from tkinter import filedialog
        root = tk.Tk()
        root.withdraw()
        try:
            reply.put(filedialog.askdirectory(parent=root, mustexist=True))
        finally:
            root.destroy()
    threading.Thread(target=dialog, daemon=True).start()

if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--antigravity", action="store_true")
    parser.add_argument("--project", type=Path)
    args = parser.parse_args()
    with ExitStack() as stack:
        try:
            print(start(stack, choose, antigravity=args.antigravity, project=args.project), flush=True)
        except RuntimeError as error:
            if "já está aberto" in str(error):
                print("busy", flush=True)
            raise
        sys.stdin.buffer.read()
