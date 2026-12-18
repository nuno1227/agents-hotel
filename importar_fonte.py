"""Importação inicial: copia apenas arquivos versionados da base, com adaptações locais."""
import subprocess
from pathlib import Path
from shutil import copy2

root = Path(__file__).resolve().parent
base = root / "upstream"
for item in subprocess.check_output(["git", "-C", str(base), "ls-files", "-z"]).decode().split("\0"):
    if not item:
        continue
    destino = root / "fonte" / item
    destino.parent.mkdir(parents=True, exist_ok=True)
    copy2(base / item, destino)
