"""Gera a pixel art Nanquim do Agents Hotel: prédio (tower_nanquim.png) e uma sala por andar
(andar_<papel>.png, 108x31, desenhada no lugar do miolo do andar). Uso: py -3 gen_art.py <pasta art> [...]"""
import colorsys
import sys
from pathlib import Path
from PIL import Image

W, H = 108, 31

# Paleta Nanquim de interior: tinta fria nas paredes, nogueira apagada no piso, luz quente só nas lâmpadas.
INK = "#15161b"
WALL = "#1f2230"
WALL_LOW = "#242838"
WALL_LINE = "#2e3344"
PANEL = "#22263a"
LAMP = "#e89c54"
LAMP_DIM = "#3a2f2a"
FLOOR = "#3f322b"
FLOOR_HI = "#54443a"
FLOOR_GAP = "#30261f"
FLOOR_BASE = "#2a211c"
WOOD = "#8a6f55"
WOOD_DK = "#6b5442"
WOOD_HI = "#a48466"
METAL = "#2b2d35"
METAL_HI = "#43464f"
SCREEN = "#12141a"
PAPER = "#ecebe7"
PAPER_DK = "#c9c6bd"
TEAL = "#7fb3a0"
AMBER = "#e2b866"
BLUE = "#8fb0d6"
GREEN = "#8cbf9a"
YELLOW = "#e6c86e"
PINK = "#d9a0a8"
ORANGE = "#d99a6a"
LEAF = "#5f9a6d"
LEAF_DK = "#3d6b4f"
POT = "#6b5a50"
POT_HI = "#8f7a6b"
GOLD = "#e9c98a"


def rgb(c):
    c = c.lstrip("#")
    if len(c) == 6:
        c += "ff"
    return tuple(int(c[i:i + 2], 16) for i in range(0, 8, 2))


class Room:
    def __init__(self):
        self.im = Image.new("RGBA", (W, H), rgb(INK))
        self.px = self.im.load()

    def p(self, color, x, y, w=1, h=1):
        c = rgb(color)
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                if 0 <= xx < W and 0 <= yy < H:
                    if c[3] == 255:
                        self.px[xx, yy] = c
                    else:
                        o = self.px[xx, yy]
                        a = c[3] / 255
                        self.px[xx, yy] = tuple(round(o[i] * (1 - a) + c[i] * a) for i in range(3)) + (255,)

    def frame(self, x, y, w, h, fill, border=INK):
        self.p(border, x, y, w, h)
        self.p(fill, x + 1, y + 1, w - 2, h - 2)

    def base(self, lamp=(8, 100)):
        p = self.p
        p(INK, 0, 0, W, 1)
        p(LAMP_DIM, 0, 1, W, 1)
        p(LAMP, lamp[0], 1, lamp[1] - lamp[0], 1)
        p(WALL, 0, 2, W, 12)
        p(WALL_LINE, 0, 14, W, 1)
        p(WALL_LOW, 0, 15, W, 6)
        for x in (27, 54, 81):  # painéis verticais discretos
            p(PANEL, x, 2, 1, 12)
        p(FLOOR_HI, 0, 21, W, 1)
        p(FLOOR, 0, 22, W, 8)
        for i, y in enumerate((24, 27)):
            p(FLOOR_GAP, 0, y, W, 1)
            for x in range(3 + 9 * i, W, 18):
                p(FLOOR_GAP, x, y - 2, 1, 2)
        p(FLOOR_BASE, 0, 30, W, 1)

    def desk(self, x, w=26):
        p = self.p
        p(WOOD_DK, x, 16, w, 3)
        p(WOOD, x, 16, w, 1)
        p(WOOD_HI, x, 15, w, 1)
        p(METAL, x + 1, 19, 1, 4)
        p(METAL, x + w - 2, 19, 1, 4)
        p(WOOD_DK, x + 2, 19, w - 4, 1)

    def monitor(self, x, kind="code"):
        p = self.p
        p(METAL, x, 8, 9, 7)
        p(SCREEN, x + 1, 9, 7, 5)
        p(METAL_HI, x + 3, 15, 3, 1)
        if kind == "code":
            for i, (c, l) in enumerate(((TEAL, 4), (PAPER_DK, 6), (AMBER, 3), (TEAL, 5))):
                p(c, x + 1 + (i % 2), 9 + i, l, 1)
        elif kind == "term":
            p(GREEN, x + 1, 9, 2, 1); p(GREEN, x + 1, 11, 5, 1); p(GREEN, x + 1, 13, 1, 1)
        elif kind == "check":
            for i in range(3):
                p(GREEN, x + 1, 9 + 2 * i, 1, 1); p(PAPER_DK, x + 3, 9 + 2 * i, 4, 1)
        elif kind == "chart":
            for i, h in enumerate((2, 4, 3, 5)):
                p((BLUE, TEAL, YELLOW, GREEN)[i], x + 1 + 2 * i if i < 3 else x + 7, 14 - h, 1, h)
        elif kind == "cube":
            p(BLUE, x + 3, 9, 3, 1); p(BLUE, x + 2, 10, 1, 3); p(BLUE, x + 6, 10, 1, 3); p(BLUE, x + 3, 13, 3, 1)
            p(TEAL, x + 4, 11, 1, 1)
        elif kind == "laptop":
            pass

    def laptop(self, x):
        p = self.p
        p(METAL, x, 11, 8, 4)
        p(SCREEN, x + 1, 12, 6, 2)
        p(TEAL, x + 2, 12, 3, 1)
        p(METAL_HI, x - 1, 15, 10, 1)

    def mug(self, x, color=PAPER):
        self.p(color, x, 13, 2, 2); self.p(PAPER_DK, x + 2, 13, 1, 1)

    def plant(self, x, tall=False):
        p = self.p
        top = 9 if tall else 14
        p(LEAF_DK, x + 2, top + 2, 1, 22 - top)
        for i in range(0, 20 - top, 2):
            p(LEAF_DK, x + (i // 2 % 2) * 3, top + i, 3, 2)
            p(LEAF, x + 1 + (i // 2 % 2) * 2, top + i, 2, 1)
        p(POT, x, 22, 6, 5); p(POT_HI, x - 1, 22, 8, 1); p(INK, x + 1, 27, 4, 1)

    def chair(self, x):
        p = self.p
        p(METAL, x, 18, 6, 1); p(METAL, x + 1, 13, 1, 5); p(METAL, x + 2, 19, 1, 4); p(METAL_HI, x, 23, 5, 1)

    def rug(self, x, w, color="#2d3242", edge="#3a4052"):
        self.p(edge, x, 24, w, 1); self.p(color, x, 25, w, 3); self.p(edge, x, 28, w, 1)


def engenheiro():
    r = Room(); r.base()
    r.frame(4, 3, 22, 10, PAPER, "#3a3f4c")  # quadro branco com diagrama
    r.p(BLUE, 7, 5, 5, 3); r.p(TEAL, 16, 5, 5, 3); r.p(PAPER_DK, 12, 6, 4, 1); r.p(AMBER, 11, 9, 6, 2); r.p(PAPER_DK, 13, 8, 1, 1)
    r.desk(32); r.monitor(34); r.monitor(45); r.mug(55)
    r.desk(66); r.monitor(68); r.monitor(79, "term"); r.mug(89, YELLOW)
    r.chair(42); r.chair(76)
    r.plant(99, tall=True)
    return r


def revisor():
    r = Room(); r.base()
    r.frame(4, 3, 26, 11, "#18231e", "#3a3f4c")  # quadro de testes
    for i in range(4):
        ok = i != 2
        r.p(GREEN if ok else ORANGE, 6, 5 + 2 * i, 2, 1)
        r.p(PAPER_DK, 9, 5 + 2 * i, 12 + (i % 2) * 4, 1)
    r.p(GREEN, 24, 5, 4, 7); r.p("#18231e", 25, 6, 2, 5)  # selo
    r.desk(32); r.monitor(36, "check"); r.p(PAPER, 48, 14, 6, 1); r.p(PAPER_DK, 49, 13, 5, 1)
    r.desk(66); r.monitor(70, "check")
    r.p(METAL_HI, 82, 12, 3, 3); r.p(SCREEN, 83, 13, 1, 1); r.p(WOOD_DK, 85, 15, 2, 1)  # lupa
    r.p("#9fb3c0", 96, 6, 7, 8); r.p("#c9d6e6", 97, 5, 5, 1); r.p(INK, 99, 9, 2, 1); r.p(INK, 98, 10, 1, 1); r.p(INK, 101, 10, 1, 1)  # pote do bug
    r.p(WOOD_DK, 94, 14, 11, 1)
    r.chair(42); r.chair(76)
    return r


def devops():
    r = Room(); r.base(lamp=(6, 80))
    r.frame(4, 3, 24, 10, SCREEN, "#3a3f4c")  # painel de monitoramento
    pts = [9, 8, 9, 7, 8, 6, 7, 5, 6, 6, 5, 4, 5, 6, 5, 4, 3, 4, 5, 4]
    for i, y in enumerate(pts):
        r.p(GREEN, 6 + i, y - 1 + 3, 1, 1)
    r.p(AMBER, 6, 11, 6, 1)
    r.desk(32); r.monitor(34, "term"); r.monitor(45, "term")
    r.desk(60, 20); r.laptop(65)
    for x in (85, 96):  # racks de servidor do chão ao teto
        r.p(METAL, x, 4, 10, 24); r.p(INK, x + 1, 5, 8, 22)
        for y in range(6, 26, 3):
            r.p("#23262e", x + 1, y, 8, 2)
            r.p(GREEN if (x + y) % 2 else AMBER, x + 2, y, 1, 1)
            r.p(GREEN, x + 4, y, 1, 1)
        r.p(METAL_HI, x, 28, 10, 1)
    r.chair(42)
    return r


def arquiteto():
    r = Room(); r.base()
    r.frame(4, 3, 30, 11, "#2f4f7a", "#3a3f4c")  # planta azul
    for x in range(6, 33, 4):
        r.p("#3d5f8c", x, 4, 1, 9)
    for y in range(5, 13, 3):
        r.p("#3d5f8c", 5, y, 28, 1)
    r.p("#c9d6e6", 9, 6, 12, 1); r.p("#c9d6e6", 9, 6, 1, 6); r.p("#c9d6e6", 20, 6, 1, 6); r.p("#c9d6e6", 9, 11, 12, 1)
    r.p("#c9d6e6", 14, 9, 1, 3); r.p("#c9d6e6", 23, 8, 7, 1); r.p("#c9d6e6", 29, 8, 1, 4)
    r.desk(38); r.monitor(42, "cube"); r.p(PAPER, 53, 14, 7, 1)
    # prancheta inclinada
    for i in range(6):
        r.p(PAPER if i < 5 else PAPER_DK, 68 + i, 11 + i, 20 - i * 0, 1)
    r.p(WOOD_DK, 68, 17, 22, 1); r.p(METAL, 70, 18, 1, 5); r.p(METAL, 86, 18, 1, 5)
    r.p(BLUE, 74, 13, 6, 1); r.p(BLUE, 77, 12, 1, 3)
    r.p(POT, 96, 18, 7, 9); r.p(POT_HI, 95, 18, 9, 1)  # cesto de plantas enroladas
    for x, c in ((97, "#c9d6e6"), (99, "#8fb0d6"), (101, PAPER)):
        r.p(c, x, 12, 1, 6)
    r.chair(48)
    return r


def analista():
    r = Room(); r.base()
    r.frame(4, 3, 24, 11, PAPER, "#3a3f4c")  # pôster de gráficos
    for i, h in enumerate((3, 5, 4, 7, 6)):
        r.p((BLUE, TEAL, YELLOW, GREEN, BLUE)[i], 6 + i * 3, 12 - h, 2, h)
    r.p(PAPER_DK, 5, 12, 22, 1)
    r.p(ORANGE, 22, 9, 1, 1); r.p(ORANGE, 23, 8, 1, 1); r.p(ORANGE, 24, 6, 1, 2); r.p(ORANGE, 25, 5, 1, 1)
    r.desk(32); r.monitor(35, "chart"); r.p(PAPER, 47, 13, 6, 2); r.p(PAPER_DK, 48, 12, 5, 1)
    r.desk(64); r.monitor(67, "chart"); r.mug(79)
    r.p(WOOD_DK, 92, 4, 14, 18); r.p(INK, 93, 5, 12, 16)  # estante
    for y in (5, 11, 17):
        r.p(WOOD_DK, 93, y + 5, 12, 1)
        for i, c in enumerate((BLUE, YELLOW, TEAL, PINK, GREEN, PAPER_DK)):
            r.p(c, 94 + i * 2, y + (i % 2), 1, 5 - (i % 2))
    r.chair(42); r.chair(74)
    return r


def planejador():
    r = Room(); r.base()
    r.frame(4, 3, 40, 11, "#d9d7d0", "#3a3f4c")  # quadro de tarefas
    for i, x in enumerate((6, 19, 32)):
        r.p("#9e9b93", x, 4, 10, 1)
        if i < 2:
            r.p("#bcb9b1", x + 11, 5, 1, 8)
    notes = [(6, 6, YELLOW), (10, 6, PINK), (6, 9, BLUE), (19, 6, YELLOW), (23, 9, GREEN), (32, 6, GREEN), (36, 6, GREEN), (32, 9, GREEN)]
    for x, y, c in notes:
        r.p(c, x, y, 3, 2)
    r.frame(92, 4, 12, 11, PAPER, "#3a3f4c")  # calendário
    r.p(ORANGE, 93, 5, 10, 2)
    for y in range(8, 14, 2):
        for x in range(94, 103, 2):
            r.p(PAPER_DK, x, y, 1, 1)
    r.p(INK, 98, 10, 1, 1)
    r.desk(50); r.laptop(53); r.p(YELLOW, 64, 14, 3, 2)
    r.desk(78, 22); r.laptop(84)
    r.chair(58)
    return r


def maestro():
    r = Room(); r.base(lamp=(30, 78))
    r.p("#151a28", 4, 3, 100, 11)  # janela panorâmica com a cidade à noite
    r.p("#3a3f4c", 3, 2, 102, 1); r.p("#3a3f4c", 3, 14, 102, 1)
    for x in (3, 28, 54, 80, 104):
        r.p("#3a3f4c", x, 2, 1, 13)
    for x, y in ((8, 5), (19, 4), (37, 6), (46, 4), (63, 5), (71, 4), (90, 6), (98, 4)):
        r.p(PAPER_DK, x, y, 1, 1)
    sky = [(4, 9), (9, 7), (13, 10), (17, 8), (24, 6), (30, 9), (36, 7), (42, 10), (48, 8), (56, 6), (62, 9), (68, 7), (75, 10), (82, 8), (88, 6), (95, 9), (100, 8)]
    for i, (x, top) in enumerate(sky):
        r.p("#0e1119", x, top, 6, 14 - top)
        for wy in range(top + 1, 13, 2):
            if (x + wy + i) % 3 == 0:
                r.p(GOLD, x + 2, wy, 1, 1)
    r.rug(36, 40, "#2a2e3d", "#3d4253")
    r.p(WOOD_DK, 46, 15, 32, 4); r.p(WOOD_HI, 46, 15, 32, 1)  # mesa do diretor
    r.p(WOOD_DK, 47, 19, 2, 4); r.p(WOOD_DK, 75, 19, 2, 4)
    r.p(GOLD, 50, 12, 1, 3); r.p(GOLD, 48, 11, 5, 1)  # luminária
    r.p(PAPER, 66, 14, 5, 1)
    r.p(METAL, 86, 11, 1, 12); r.p(METAL, 83, 10, 8, 2); r.p(PAPER, 84, 9, 6, 1)  # estante de partitura
    r.p(INK, 85, 9, 1, 1); r.p(INK, 88, 9, 1, 1)
    r.p("#3a3f4c", 8, 17, 16, 5); r.p("#4a4f5e", 8, 16, 16, 2); r.p("#3a3f4c", 7, 17, 2, 6); r.p("#3a3f4c", 23, 17, 2, 6)  # sofá
    r.plant(97, tall=True)
    return r


def lobby():
    r = Room(); r.base()
    r.frame(6, 4, 18, 9, WOOD_DK, "#3a3f4c")  # quadro de chaves
    for i in range(4):
        for j in range(2):
            r.p(GOLD, 8 + i * 4, 6 + j * 4, 1, 2); r.p(GOLD, 8 + i * 4, 6 + j * 4, 2, 1)
    r.frame(44, 4, 20, 8, "#2a2e3d", "#3a3f4c")  # placa do hotel
    r.p(GOLD, 52, 6, 1, 4); r.p(GOLD, 55, 6, 1, 4); r.p(GOLD, 52, 8, 4, 1); r.p(GOLD, 47, 7, 1, 1); r.p(GOLD, 60, 7, 1, 1)
    r.rug(34, 40, "#2d3242", "#3f4557")
    r.p(WOOD_DK, 36, 15, 36, 6); r.p(WOOD_HI, 36, 15, 36, 1); r.p(WOOD, 36, 16, 36, 1)  # balcão
    for x in range(38, 72, 6):
        r.p("#5a4636", x, 17, 3, 3)
    r.p(GOLD, 64, 13, 3, 2); r.p(GOLD, 65, 12, 1, 1)  # sino
    r.p(PAPER, 40, 14, 5, 1)
    r.p("#3a3f4c", 82, 17, 18, 5); r.p("#4a4f5e", 82, 16, 18, 2); r.p("#3a3f4c", 81, 17, 2, 6); r.p("#3a3f4c", 99, 17, 2, 6)  # sofá
    r.plant(3, tall=True); r.plant(102)
    return r


ROOMS = {"engenheiro": engenheiro, "revisor": revisor, "devops": devops, "arquiteto": arquiteto,
         "analista": analista, "planejador": planejador, "maestro": maestro, "lobby": lobby}


# ---------- Prédio em nanquim, com o Natal preservado ----------

def hsl(c):
    r, g, b = (v / 255 for v in c[:3])
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    return h * 360, s, l


def tower(src):
    im = Image.open(src).convert("RGBA")
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            c = px[x, y]
            if not c[3]:
                continue
            hue, s, l = hsl(c)
            festive = y < 30 or y >= 298 or x < 22 or x > 150
            lamp = l > .58 and s > .35 and 25 <= hue <= 62
            green = s > .25 and 80 <= hue <= 170
            red = s > .45 and (hue < 14 or hue > 340) and .25 < l < .7
            snow = l > .78 and s < .5 and 190 <= hue <= 230
            if lamp or snow or (festive and (green or red)) or (green and l < .5):
                continue
            # Tijolo, madeira e tecido viram tinta fria; o resto perde parte da cor.
            warm = hue < 45 or hue > 320
            keep = .12 if warm else .4
            yv = .3 * c[0] + .59 * c[1] + .11 * c[2]
            if x >= 22 and x <= 150 and not (28 <= x <= 135):
                yv = yv * .82  # fachada um pouco mais escura que as salas
            out = [yv + (c[i] - yv) * keep for i in range(3)]
            out[0] -= 3; out[2] += 7
            px[x, y] = tuple(max(0, min(255, round(v))) for v in out) + (c[3],)
    return im


# Fachada art déco: pilastras de pedra caneladas, cornijas com dentículos, platibanda com chevrons,
# lateral com janelas e marquise dourada. Interiores, letreiro e calçada vêm da torre Nanquim.
D_STONE_HI = (226, 220, 206)
D_STONE = (196, 189, 174)
D_STONE_DK = (156, 148, 134)
D_STONE_SH = (104, 99, 94)
D_GOLD = (226, 184, 102)
D_GOLD_DK = (150, 116, 62)
D_INK = (21, 22, 27)
D_SIDE = (36, 38, 51)
D_SIDE_HI = (48, 51, 66)
D_SIDE_DK = (27, 28, 37)
D_WARM = (255, 201, 122)
D_WARM_DK = (196, 138, 84)
D_DIM = (52, 50, 60)


def deco(base):
    im = base.copy()
    px = im.load()

    def put(x, y, c):
        if 0 <= x < im.width and 0 <= y < im.height:
            px[x, y] = tuple(c) + (255,)

    floors = [29 + i * 34 for i in range(8)]
    bottom = 302  # a marquise começa aqui
    # Lateral: parede recuada com duas colunas de janelas por andar e friso em cada laje.
    for y in range(bottom, 321):  # sobra de tijolo atrás da árvore e do poste
        for x in range(142, 154):
            r, g, b, a = px[x, y]
            if a and max(r, g, b) - min(r, g, b) < 14 and 28 < max(r, g, b) < 72:
                put(x, y, D_SIDE_DK if x >= 151 else D_SIDE)
    for y in range(19, bottom):
        for x in range(142, 154):
            c = D_SIDE_DK if x >= 151 else D_SIDE if x > 143 else D_SIDE_HI
            put(x, y, c)
        put(142, y, D_INK)
        put(153, y, D_INK)
    for i, top in enumerate(floors):
        for k, wx in enumerate((145, 148)):
            lit = (i * 7 + k * 3) % 5 not in (1, 4)
            for y in range(top + 6, top + 22):
                for x in (wx, wx + 1):
                    put(x, y, D_WARM if lit else D_DIM)
                put(wx + 2, y, D_INK if lit else D_SIDE_DK)
            if lit:
                for x in (wx, wx + 1):
                    put(x, top + 14, D_WARM_DK)
        for x in range(142, 154):
            put(x, top - 3, D_STONE_DK)
            put(x, top - 2, D_STONE_SH)
    # Cornijas entre andares: pedra clara, dentículos e sombra, um pixel para fora das pilastras.
    for top in floors[1:] + [bottom]:
        for x in range(21, 143):
            put(x, top - 3, D_STONE_HI)
            put(x, top - 2, D_STONE_DK if x % 4 == 0 else D_STONE)
            put(x, top - 1, D_STONE_SH)
        put(20, top - 3, D_INK)
        put(20, top - 2, D_INK)
    # Pilastras caneladas com capitel dourado em cada laje.
    for x0 in (22, 136):
        for y in range(25, bottom - 3):
            for dx, c in enumerate((D_INK, D_STONE_HI, D_STONE, D_STONE_DK, D_STONE, D_STONE_SH)):
                put(x0 + dx, y, c)
        for top in floors:
            for dx in range(1, 5):
                put(x0 + dx, top + 1, D_GOLD)
                put(x0 + dx, top + 2, D_GOLD_DK)
    for y in range(25, bottom):
        put(141, y, D_INK)
    # Platibanda escalonada com chevrons dourados (o festão de dezembro passa na linha 27).
    for y in range(19, 29):
        for x in range(20, 144):
            if y == 19 or y == 28:
                c = D_INK
            elif y == 20:
                c = D_STONE_HI
            elif y in (25, 26):
                c = D_GOLD if y == 25 else D_GOLD_DK
            elif y == 27:
                c = D_STONE_SH
            else:
                d = abs((x - 20) % 8 - 4)
                c = D_GOLD if d == y - 21 else D_GOLD_DK if d == y - 20 else D_STONE_DK if d < y - 21 else D_STONE
            put(x, y, c)
    for y in range(13, 19):  # degrau da coroa nas pontas
        for x in list(range(20, 32)) + list(range(132, 144)):
            put(x, y, D_INK if y == 13 or x in (20, 31, 132, 143) else D_STONE if y > 14 else D_STONE_HI)
        for x in (25, 26, 137, 138):
            put(x, y, D_GOLD if y in (15, 16) else D_STONE_DK if y > 14 else D_STONE_HI)
    for y in range(13, 29):  # cobertura da lateral
        for x in range(142, 154):
            put(x, y, D_INK if y in (13, 28) or x in (142, 153) else D_SIDE_DK if y > 15 else D_STONE_SH)
    for y in range(13, 22):
        for x in range(154, 157):
            px[x, y] = (0, 0, 0, 0)
    # Marquise dourada com lâmpadas no lugar do toldo listrado.
    for y in range(bottom, bottom + 5):
        for x in range(20, 144):
            if y == bottom:
                c = D_GOLD
            elif y == bottom + 4:
                c = D_GOLD_DK
            else:
                c = D_INK
            put(x, y, c)
        put(19, y, D_INK)
        put(144, y, D_INK)
    for x in range(23, 142, 5):
        put(x, bottom + 2, (255, 232, 168))
    return im


def main():
    dirs = [Path(a) for a in sys.argv[1:]]
    src = dirs[0] / "tower.png"
    t = deco(tower(src))
    for d in dirs:
        t.save(d / "tower_nanquim.png")
        for name, make in ROOMS.items():
            make().im.save(d / f"andar_{name}.png")
    # prancha de conferência ampliada (só se a pasta shots existir)
    if not (Path(sys.argv[0]).parent / "shots").is_dir():
        print("ok", [str(d) for d in dirs])
        return
    sheet = Image.new("RGBA", (W * 2 + 6, (H + 4) * 4), rgb(INK))
    for i, make in enumerate(ROOMS.values()):
        sheet.paste(make().im, ((i % 2) * (W + 6), (i // 2) * (H + 4)))
    sheet.resize((sheet.width * 5, sheet.height * 5), Image.NEAREST).save(Path(sys.argv[0]).parent / "shots" / "salas.png")
    t.resize((t.width * 3, t.height * 3), Image.NEAREST).save(Path(sys.argv[0]).parent / "shots" / "tower_nanquim.png")
    print("ok", [str(d) for d in dirs])


if sys.argv[1] != "--interiores":
    main()


# ---------- Interiores (vista de dentro da sala) ----------
INTERIORS = ["office", "penthouse", "extension", "ext_0", "ext_1", "ext_2", "room_devops", "room_revisor",
             "room_engenheiro", "room_arquiteto", "room_analista", "room_planejador", "room_lobby"]


def interior(src):
    """Madeira fica nogueira apagada, tecido vermelho vira tinta, plantas, telas e lâmpadas ficam."""
    im = Image.open(src).convert("RGBA")
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            c = px[x, y]
            hue, s, l = hsl(c)
            lamp = l > .6 and s > .35 and 25 <= hue <= 62
            green = s > .2 and 75 <= hue <= 175
            screen = s > .3 and 160 <= hue <= 200 and l > .35
            if lamp or green or screen:
                continue
            red = s > .35 and (hue < 12 or hue > 330)
            wood = 12 <= hue <= 50
            keep = .14 if red else .38 if wood else .45
            yv = .3 * c[0] + .59 * c[1] + .11 * c[2]
            if wood:
                yv *= .86
            out = [yv + (c[i] - yv) * keep for i in range(3)]
            out[0] -= 2; out[2] += 6
            px[x, y] = tuple(max(0, min(255, round(v))) for v in out) + (c[3],)
    return im


def interiors(source, dirs):
    for name in INTERIORS:
        im = interior(Path(source) / f"{name}.png")
        for d in dirs:
            im.convert("RGB").save(Path(d) / f"{name}.png")
    print("interiores ok")


if sys.argv[1] == "--interiores":
    interiors(sys.argv[2], sys.argv[3:])
