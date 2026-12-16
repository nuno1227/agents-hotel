from pathlib import Path
from runtime_files import RUNTIME
import sys, os, shutil, tempfile, subprocess, zipfile
root=Path(__file__).resolve().parents[1]
runtime=Path(sys.executable).parent
import json
version=json.loads((root/"ide/package.json").read_text(encoding="utf8"))["version"]
target=Path.home()/"Desktop"/f"Instalar Agents Hotel {version}.exe"
with tempfile.TemporaryDirectory() as temp:
    data=Path(temp)/"hotel.zip"
    with zipfile.ZipFile(data,"w",compression=zipfile.ZIP_DEFLATED,compresslevel=2) as z:
        for item in ["Agents Hotel.pyw","monitor.py","ide/host.py","ide/music_search.py","ide/presence.py","hotel/README.md",*("hotel/"+file for file in RUNTIME)]:
            z.write(root/item,item)
        for folder in ["hotel/web","escritorio-web"]:
            for f in (root/folder).rglob("*"):
                if f.is_file():z.write(f,f.relative_to(root))
        for f in runtime.rglob("*"):
            rel=f.relative_to(runtime)
            if rel.parts[0] not in ["DLLs","Lib","tcl"] and not (len(rel.parts)==1 and f.suffix in [".dll",".exe",".txt"]):continue
            if {"site-packages","__pycache__","test","tests","idlelib","ensurepip"}&set(rel.parts):continue
            if f.is_file():z.write(f,"runtime/"+rel.as_posix())
        npm=Path(os.environ["APPDATA"])/"npm/node_modules/opencode-ai"
        z.write(npm/"bin/opencode.exe","hotel/bin/opencode.exe")
        z.write(npm/"LICENSE","hotel/bin/LICENSE-opencode")
        z.write(shutil.which("bun.exe"),"hotel/bin/bun.exe")
    subprocess.run([r"C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe","/nologo","/target:winexe","/platform:x64","/r:System.IO.Compression.dll","/r:System.IO.Compression.FileSystem.dll","/resource:"+str(data)+",hotel.zip","/out:"+str(target),str(root/"hotel/Setup.cs")],check=True)
    subprocess.run([target,"--check"],check=True)
    print(target,target.stat().st_size)
