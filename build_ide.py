"""Stage only redistributable files and build the local VSIX."""
from pathlib import Path
import shutil
import subprocess
import tempfile

root = Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as tmp:
    stage = Path(tmp)
    shutil.copytree(root/"ide",stage,dirs_exist_ok=True,ignore=shutil.ignore_patterns("__pycache__","*.pyc"))
    shutil.copytree(root/"escritorio-web",stage/"art")
    shutil.copytree(root/"docs",stage/"docs",ignore=shutil.ignore_patterns("*.py","__pycache__"))
    shutil.copytree(root/"escritorio-web",stage/"escritorio-web")
    for item in ("host.py","music_search.py","presence.py"):
        (stage/"ide").mkdir(exist_ok=True)
        shutil.copy(root/"ide"/item,stage/"ide"/item)
    for item in ("desktop.py","panel.py","antigravity.ts","server.ts","preferences.ts","controls.ts","undo.ts","motor/hotel.ts","motor/locks.ts","motor/points.ts","motor/brain.ts","motor/quality.ts","motor/pilot.ts","motor/visual.ts","motor/torre-engine.ts"):
        target=stage/"hotel"/item
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copy(root/"hotel"/item,target)
    shutil.copytree(root/"hotel/web",stage/"hotel/web")
    for src in ["monitor.py","README.md","LICENSE"]:
        shutil.copy(root/src,stage)
    subprocess.run(["npx.cmd","--yes","@vscode/vsce","package","--no-dependencies","--out",str(root/"agents-hotel.vsix")],cwd=stage,check=True)
