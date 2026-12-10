"""Monitor local do GambiarraInfinite. Execute com py -3 monitor.py."""
import json
import os
import sqlite3
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DB = Path(os.environ["APPDATA"]) / "ai.larpcode.desktop.dev/xdg/data/opencode/opencode-local.db"
OUT = ROOT / ".pixel-events.jsonl"
SQL = """
WITH scoped AS (
 SELECT m.* FROM session_message m JOIN session_v2 s ON s.id=m.session_id
  WHERE replace(s.directory,char(92),'/')=? COLLATE NOCASE AND m.time_updated>=?
)
SELECT m.id, m.session_id, j.key, json_extract(j.value,'$.name'),
  coalesce(json_extract(j.value,'$.time.ran'),json_extract(j.value,'$.time.created')),json_extract(j.value,'$.time.completed'),m.time_updated,
  CASE WHEN json_extract(j.value,'$.state.status')='error' THEN 'error' ELSE m.type END
 FROM scoped m,json_each(m.data,'$.content') j
 WHERE m.type='assistant' AND json_extract(j.value,'$.type')='tool'
 UNION ALL SELECT id,session_id,0,NULL,NULL,NULL,time_updated,type FROM scoped WHERE type='idle'
 UNION ALL SELECT id,session_id,-1,'Pensando',time_updated,NULL,time_updated,type FROM scoped WHERE type='user'
"""

def main():
    con = sqlite3.connect(DB.as_uri() + "?mode=ro", uri=True)
    seen = set()
    if OUT.exists():
        with OUT.open(encoding="utf8") as f:
            for line in f:
                try:
                    seen.add(json.loads(line)["id"])
                except (ValueError, KeyError):
                    continue
    since = 0
    while True:
        stamp = int(time.time()*1000)
        events = []
        for mid, sid, idx, tool, start, end, updated, kind in con.execute(SQL,(ROOT.as_posix(),since)):
            phases = [("repouso",updated)] if kind=="idle" else [("inicio",start),("fim",end)]
            for phase, at in phases:
                if not isinstance(at,(int,float)):
                    continue
                key = f"{mid}:{idx}:{phase}"
                if key not in seen:
                    events.append(dict(id=key,at=at,session=sid,activity=phase,tool=tool))
        if events:
            with OUT.open("a",encoding="utf8") as f:
                for e in sorted(events,key=lambda x:x["at"]):
                    f.write(json.dumps(e)+"\n")
                    seen.add(e["id"])
        if "--once" in sys.argv:
            print("Eventos novos:",len(events))
            return
        since = stamp-5000
        time.sleep(1)

if __name__=="__main__":
    main()
