"""Empacota a cena e os sprites locais para o servidor já em execução."""
from pathlib import Path
import base64, json
root = Path(__file__).resolve().parent
art = root / "upstream/webview-ui/public/assets/furniture"
names = "DESK/DESK_FRONT PC/PC_FRONT_ON_1 PC/PC_FRONT_OFF LARGE_PLANT/LARGE_PLANT DOUBLE_BOOKSHELF/DOUBLE_BOOKSHELF CLOCK/CLOCK SOFA/SOFA_FRONT WHITEBOARD/WHITEBOARD"
assets = {name.split("/")[-1]: "data:image/png;base64," + base64.b64encode((art/(name+".png")).read_bytes()).decode() for name in names.split()}
assets["SOFA"] = assets.pop("SOFA_FRONT")
page = (root/"office.html").read_text(encoding="utf8").replace("/*SPRITES*/{}",json.dumps(assets))
(root/"painel.tmp").write_text(page,encoding="utf8")
(root/"painel.tmp").replace(root/"painel.html")
