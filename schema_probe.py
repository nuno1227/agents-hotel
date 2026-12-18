from pathlib import Path
import os,sqlite3
p=Path(os.environ['APPDATA'])/'ai.larpcode.desktop.dev/xdg/data/opencode/opencode-local.db'
c=sqlite3.connect(p.as_uri()+'?mode=ro',uri=True)
print(c.execute("select type,count(*) from session_message group by type").fetchall())
print(c.execute("select distinct j.key,j.type from (select data from session_message order by rowid desc limit 40) m,json_each(m.data) j where typeof(j.key)='text'").fetchall())
print(c.execute("""select distinct json_extract(x.value,'$.type'), k.key from session_message m,json_each(m.data,'$.content') x,json_each(x.value) k where m.type='assistant' and m.session_id in (select id from session_v2 where lower(directory) like '%pixel-gambiarra')""").fetchall())
