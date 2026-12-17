"""Stage only redistributable files and build the local VSIX."""
from pathlib import Path
from hotel.runtime_files import RUNTIME
import re
import shutil
import subprocess
import tempfile

root = Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as tmp:
    stage = Path(tmp)
    shutil.copytree(root/"ide",stage,dirs_exist_ok=True,ignore=shutil.ignore_patterns("__pycache__","*.pyc"))
    # Ship the images that the bundled README actually uses. Exclude old
    # screenshots, local recordings and drafts from published extensions.
    (stage/"docs").mkdir()
    for name in set(re.findall(r"\((?:\./)?docs/([\w.-]+\.(?:png|webp|jpg))\)",(root/"README.md").read_text(encoding="utf8"))):
        source = root/"docs"/name
        if not source.is_file() or source.is_symlink():
            raise RuntimeError("Imagem do README ausente: "+name)
        shutil.copy(source,stage/"docs"/name)
    shutil.copytree(root/"escritorio-web",stage/"escritorio-web")
    for item in ("host.py","music_search.py","presence.py"):
        (stage/"ide").mkdir(exist_ok=True)
        shutil.copy(root/"ide"/item,stage/"ide"/item)
    for item in (*RUNTIME,"panel.py"):
        target=stage/"hotel"/item
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copy(root/"hotel"/item,target)
    shutil.copytree(root/"hotel/web",stage/"hotel/web")
    shutil.copy(root/"hotel/README.md", stage/"hotel"/"README.md")
    for src in ["monitor.py","README.md","LICENSE"]:
        shutil.copy(root/src,stage)
    subprocess.run(["npx.cmd","--yes","@vscode/vsce@4.1.1","package","--no-dependencies","--out",str(root/"agents-hotel.vsix")],cwd=stage,check=True)
