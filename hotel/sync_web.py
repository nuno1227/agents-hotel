"""Confere se as duas cópias da interface web (Hotel e Torre do Snoopy Code) estão em dia.

A Torre fica em ``packages/app/public/torre`` do Snoopy Code. Passe o caminho como
argumento ou em ``SNOOPY_TORRE``.

    py -3 -m hotel.sync_web <torre>            # só confere
    py -3 -m hotel.sync_web <torre> --fix      # copia do Hotel os arquivos que deviam ser iguais
    py -3 -m hotel.sync_web <torre> --save     # aceita as diferenças atuais dos arquivos adaptados

Arquivos compartilhados precisam ser idênticos. Os adaptados (``ADAPTED``) podem diferir,
mas a quantidade de linhas diferentes fica registrada em ``web/sync-baseline.json``:
se mudar, alguém alterou um lado só.
"""

import difflib
import filecmp
import json
import os
import shutil
import sys
from datetime import date
from pathlib import Path

WEB = Path(__file__).parent / "web"
BASELINE = WEB / "sync-baseline.json"
ADAPTED = {
    "app.js", "concierge.css", "concierge.js", "index.html", "office_canvas.js",
    "rooms.js", "sala.js", "studio.css", "styles.css", "theme.js",
}
HOTEL_ONLY = {"adaptive.css", "adaptive.js", "controls.css", "desk.css", "desk.js", "health.js", "hotel.css", "undo.js", "update.js"}
TORRE_ONLY = {"skill-menu.js", "suite.js"}
TORRE_ONLY_DIRS = ("room/",)


def files(root):
    found = set()
    for folder, _, names in os.walk(root):
        for name in names:
            found.add(Path(folder, name).relative_to(root).as_posix())
    return found


def changed_lines(a, b):
    left = a.read_text(encoding="utf-8").splitlines()
    right = b.read_text(encoding="utf-8").splitlines()
    return sum(1 for line in difflib.unified_diff(left, right, n=0, lineterm="")
               if line[:1] in "+-" and not line.startswith(("+++", "---")))


def main(argv):
    args = [a for a in argv if not a.startswith("--")]
    torre = Path(args[0] if args else os.environ.get("SNOOPY_TORRE", ""))
    if not str(torre) or not (torre / "office_canvas.js").exists():
        sys.exit("Informe a pasta da Torre (packages/app/public/torre) ou defina SNOOPY_TORRE.")

    hotel_files = files(WEB) - {BASELINE.name}
    torre_files = {f for f in files(torre) if not f.startswith(TORRE_ONLY_DIRS)}
    baseline = json.loads(BASELINE.read_text(encoding="utf-8")) if BASELINE.exists() else {}
    problems, counts = [], {}

    for name in sorted(hotel_files & torre_files):
        a, b = WEB / name, torre / name
        if name in ADAPTED:
            counts[name] = changed_lines(a, b) if name.endswith((".js", ".css", ".html")) else 0
            if baseline and counts[name] != baseline.get(name):
                problems.append(f"{name}: {counts[name]} linhas diferentes (registrado: {baseline.get(name)})")
        elif not filecmp.cmp(a, b, shallow=False):
            if "--fix" in argv:
                shutil.copy2(a, b)
                print(f"copiado: {name}")
            else:
                problems.append(f"{name}: devia ser igual nas duas cópias")

    for name in sorted(hotel_files - torre_files - HOTEL_ONLY):
        problems.append(f"{name}: só existe no Hotel")
    for name in sorted(torre_files - hotel_files - TORRE_ONLY):
        problems.append(f"{name}: só existe na Torre")

    if "--save" in argv:
        BASELINE.write_text(json.dumps({"_salvo": str(date.today()), **counts}, indent=2) + "\n", encoding="utf-8")
        print(f"Base salva com {len(counts)} arquivos adaptados.")
        problems = [p for p in problems if "linhas diferentes" not in p]

    for line in problems:
        print("!", line)
    print("Tudo em dia." if not problems else f"{len(problems)} ponto(s) para revisar.")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
