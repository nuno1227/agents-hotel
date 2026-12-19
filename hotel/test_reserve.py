"""Offline ACP smoke test. Run with py -3 -m hotel.test_reserve."""
from contextlib import ExitStack
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from urllib.request import Request, urlopen
import json
import shutil
import time

from hotel import desktop


def main():
    bun = shutil.which("bun") or str(Path.home()/".bun/bin/bun.exe")
    with TemporaryDirectory(ignore_cleanup_errors=True) as tmp, ExitStack() as stack:
        data = Path(tmp)
        stack.enter_context(patch.object(desktop, "DATA", data))
        work = data/"Projetos"
        work.mkdir()
        (work/"models.ts").write_text(r'console.log("demo\tMain\nbackup\tBackup")')
        fixture = Path(__file__).with_name("antigravity.test.ts").read_text(encoding="utf8")
        worker = fixture.split("const fixture = ")[1].split(chr(96))[1]
        worker = worker.replace('[{modelId:"demo"}]', '[{modelId:"demo"},{modelId:"backup"}]')
        worker = worker.replace('promptId=id', """
          if(model==="demo"){emit({id,error:{code:429,message:"Slow down"}});continue}
          promptId=id""")
        (work/"acp.ts").write_text(worker,encoding="utf8")
        with patch.object(shutil,"which",lambda name: bun if name in ("agy.exe","bun.exe") else None):
            url = desktop.start(stack,None,antigravity=True,project=work)
        base, key = url.split("/entrar/")

        def api(route="state",body=None):
            request = Request(base+"/api/"+route,
                              data=json.dumps(body).encode() if body is not None else None,
                              headers={"Authorization":"Bearer "+key,"Content-Type":"application/json"})
            with urlopen(request,timeout=15) as response:
                return json.load(response)

        for _ in range(100):
            if api()["hotel"]["models"]:
                break
            time.sleep(.1)
        assert api("diagnostics")["catalog"] == 2
        api("desk",dict(project=str(work), backup="antigravity/backup"))
        result = api("run",dict(project=str(work), team="@analista", mode="read",
                               prompt="Teste", model="antigravity/demo", memory=False))
        for _ in range(100):
            run = next(r for r in api()["graph_runs"] if r["id"] == result["run"]["id"])
            if not run["active"]:
                break
            time.sleep(.1)
        assert run["steps"]["analista"]["output"] == "backup plan", run["error"]
        assert any(t.get("model")=="antigravity/backup" for t in run["timings"])
        print("ACP 429 -> backup OK")


if __name__ == "__main__":
    main()
