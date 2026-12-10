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
    for src in ["monitor.py","README.md","fonte/LICENSE"]:
        shutil.copy(root/src,stage)
    subprocess.run(["npx.cmd","--yes","@vscode/vsce","package","--no-dependencies","--allow-missing-repository","--out",str(root/"gambiarra-agent.vsix")],cwd=stage,check=True)
