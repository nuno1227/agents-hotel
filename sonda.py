"""Mostra somente o tipo e o estado das ferramentas recentes do perfil desktop."""
import os
import sqlite3
from pathlib import Path

import argparse
parser = argparse.ArgumentParser()
parser.add_argument("--session", required=True)
args = parser.parse_args()
db = Path(os.environ["APPDATA"]) / "ai.larpcode.desktop.dev/xdg/data/opencode/opencode-local.db"
with sqlite3.connect(db.as_uri() + "?mode=ro", uri=True) as con:
    for tool, status in con.execute("""
        SELECT DISTINCT json_extract(data,'$.tool'), json_extract(data,'$.state.status')
        FROM (SELECT data FROM session_part WHERE session_id=? AND type='tool'
              ORDER BY time_updated DESC LIMIT 100)
    """, (args.session,)):
        print(tool, status)
