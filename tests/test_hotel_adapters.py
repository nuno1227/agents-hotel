import os
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "ide"), str(ROOT)]
from host import file_sessions


class HotelAdapters(unittest.TestCase):
    def test_three_sources_active_idle_expired(self):
        with tempfile.TemporaryDirectory() as temp:
            home = Path(temp)
            with patch.dict(os.environ, {"CODEX_HOME": str(home/"codex"), "CLAUDE_CONFIG_DIR": str(home/"claude")}):
                for rel in ("codex/sessions/2026/12/09/rollout-example.jsonl",
                            "claude/projects/demo/example.jsonl",
                            ".gemini/tmp/demo/chats/session-example.json"):
                    path = home / rel
                    path.parent.mkdir(parents=True)
                    path.touch()
                now = int(time.time()*1000)
                rows = file_sessions(now, home)
                self.assertEqual({r["source"] for r in rows}, {"Codex CLI","Claude Code","Gemini CLI"})
                self.assertTrue(all(r["activity"] == "inicio" for r in rows))
                self.assertTrue(all(r["activity"] == "repouso" for r in file_sessions(now+13000, home)))
                self.assertEqual(file_sessions(now+86401000, home), [])
