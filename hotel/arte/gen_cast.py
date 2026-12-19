"""Elenco do Agents Hotel: 24 personagens próprios em pixel art, no mesmo layout do atlas do Pixel Agents.

Cada personagem ocupa 4 linhas de 32 px (baixo, cima, direita, esquerda) com 8 quadros de 16 px:
0-2 andando (1 = parado), 3-4 digitando sentado, 5-6 lendo sentado, 7 sentado.

Uso: py -3 gen_cast.py <pasta art> [outra pasta art]
Grava cast.png, os retratos guest0..23.png e cast.json (nomes para o seletor de aparência).
"""
import json
import sys
from dataclasses import dataclass, field
from pathlib import Path

from PIL import Image

W, H = 16, 32
DIRECTIONS = ("down", "up", "right", "left")
INK = (24, 20, 26)

SKIN = {
    "clara": "#f6d2b4", "rosada": "#eab494", "media": "#d49a72",
    "morena": "#b0754f", "escura": "#83533a", "retinta": "#5e3a29",
}


def rgb(value):
    value = value.lstrip("#")
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def tone(color, k):
    """Clareia (k > 1) ou escurece (k < 1) uma cor."""
    if k >= 1:
        return tuple(min(255, int(c + (255 - c) * (k - 1))) for c in color)
    return tuple(int(c * k) for c in color)


def mix(a, b, t):
    return tuple(int(x + (y - x) * t) for x, y in zip(a, b))


def rim(color, y):
    """Contorno: escurece a cor vizinha; em cabelo muito escuro, clareia para não sumir no fundo."""
    if max(color) < 70 and y < 20:
        return mix(color, (112, 108, 124), .55)
    return mix(color, INK, .72)


class Canvas:
    """Grade de 16x32 com contorno automático na cor escurecida do vizinho (como no Pixel Agents)."""

    def __init__(self):
        self.px = {}

    def put(self, x, y, color):
        if 0 <= x < W and 0 <= y < H and color is not None:
            self.px[(x, y)] = color

    def rect(self, x, y, w, h, color):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.put(xx, yy, color)

    def row(self, y, x0, x1, color):
        self.rect(x0, y, x1 - x0 + 1, 1, color)

    def erase(self, x, y):
        self.px.pop((x, y), None)

    def moved(self, dy):
        out = Canvas()
        for (x, y), c in self.px.items():
            out.put(x, y + dy, c)
        return out

    def mirrored(self):
        out = Canvas()
        for (x, y), c in self.px.items():
            out.put(W - 1 - x, y, c)
        return out

    def image(self):
        im = Image.new("RGBA", (W, H))
        for (x, y), c in self.px.items():
            im.putpixel((x, y), c + (255,))
        for y in range(H):
            for x in range(W):
                if (x, y) in self.px:
                    continue
                near = [self.px.get((x + dx, y + dy)) for dx, dy in ((0, 1), (0, -1), (1, 0), (-1, 0))]
                near = [c for c in near if c]
                if near:
                    im.putpixel((x, y), rim(near[0], y) + (255,))
        return im


# --------------------------------------------------------------------------- cabeça

HEAD = {3: (5, 10), 4: (3, 12), 15: (3, 12)}          # silhueta do cabelo; linhas 5-14 vão de 2 a 13
FACE = {9: (5, 10), 15: (5, 10)}                       # rosto de frente; linhas 10-14 vão de 4 a 11

# Linha em que o rosto começa em cada coluna 4..11 (franja) para cada penteado visto de frente.
BANGS = {
    "curto": [10, 10, 10, 10, 10, 10, 10, 10],
    "bagunçado": [10, 9, 10, 11, 10, 9, 10, 10],
    "repartido": [11, 11, 10, 10, 9, 9, 9, 10],
    "chanel": [10, 10, 10, 10, 10, 10, 10, 10],
    "longo": [11, 10, 9, 9, 9, 9, 10, 11],
    "rabo": [10, 9, 9, 9, 9, 9, 9, 10],
    "coque": [9, 8, 8, 8, 8, 8, 8, 9],
    "coques": [10, 10, 9, 9, 9, 9, 10, 10],
    "black": [10, 10, 10, 10, 10, 10, 10, 10],
    "tranças": [10, 10, 9, 9, 9, 9, 10, 10],
    "joãozinho": [10, 9, 9, 9, 10, 10, 11, 11],
    "penteado": [9, 9, 8, 8, 8, 8, 9, 9],
    "careca": [8, 8, 8, 8, 8, 8, 8, 8],
    "boné": [10, 10, 10, 10, 10, 10, 10, 10],
    "quepe": [10, 10, 10, 10, 10, 10, 10, 10],
    "lenço": [10, 10, 10, 10, 10, 10, 10, 10],
    "dreads": [10, 9, 10, 10, 10, 10, 9, 10],
    "samurai": [9, 9, 9, 9, 9, 9, 9, 9],
}
LONG_DOWN = {"longo": 21, "tranças": 22, "chanel": 15, "dreads": 19, "lenço": 18, "black": 15}


@dataclass
class Person:
    name: str
    skin: str
    hair: str
    style: str
    top: str
    outfit: str
    bottom: str = "#3b3f4a"
    shoes: str = "#2a2630"
    accent: str = "#ecebe7"
    extras: tuple = ()
    prop: str = "papel"
    skirt: bool = False
    gender: str = "m"
    colors: dict = field(default_factory=dict)

    def __post_init__(self):
        self.sk = rgb(SKIN[self.skin])
        self.hr = rgb(self.hair)
        self.tp = rgb(self.top)
        self.bt = rgb(self.bottom)
        self.sh = rgb(self.shoes)
        self.ac = rgb(self.accent)
        if self.style == "lenço":
            self.hr = self.ac      # o lenço cobre o cabelo

    # ----- cabelo e rosto
    def head(self, g, view, dy):
        hr, light, dark = self.hr, tone(self.hr, 1.28), tone(self.hr, .74)
        style = self.style
        big = style == "black"
        for y in range(3, 16):
            x0, x1 = HEAD.get(y, (2, 13))
            if big:
                x0, x1 = max(1, x0 - 1), min(14, x1 + 1)
            g.row(y + dy, x0, x1, hr)
        if big:
            g.row(2 + dy, 5, 10, hr)
        # mechas claras no alto da cabeça
        for x, y in ((5, 5), (6, 4), (9, 5), (10, 6), (4, 7)):
            g.put(x, y + dy, light)
        if style == "careca":
            for y in range(3, 16):
                x0, x1 = HEAD.get(y, (2, 13))
                g.row(y + dy, x0, x1, self.sk)
            g.put(5, 5 + dy, tone(self.sk, 1.25))
            g.put(6, 4 + dy, tone(self.sk, 1.25))
        if style in ("boné", "quepe", "lenço"):
            self.headwear(g, view, dy)

        if view == "down":
            self.face_front(g, dy, dark)
        elif view == "side":
            self.face_side(g, dy, dark)
        else:
            if style != "careca":
                for y in (12, 13, 14):
                    g.row(y + dy, 3, 12, dark if y == 14 else hr)
        self.hair_extras(g, view, dy, hr, light, dark)

    def face_front(self, g, dy, dark):
        sk, shade = self.sk, tone(self.sk, .86)
        bangs = BANGS[self.style]
        for y in range(9, 16):
            x0, x1 = FACE.get(y, (4, 11))
            for x in range(x0, x1 + 1):
                if y >= bangs[x - 4]:
                    g.put(x, y + dy, shade if y == bangs[x - 4] else sk)
        # olhos grandes com brilho, bochechas e boca
        for x in (5, 9):
            g.rect(x, 12 + dy, 2, 2, INK)
            g.put(x, 13 + dy, (250, 246, 238))
        if self.gender == "f":
            g.put(4, 11 + dy, INK)
            g.put(11, 11 + dy, INK)
        blush = mix(sk, (226, 112, 112), .35)
        g.put(4, 14 + dy, blush)
        g.put(11, 14 + dy, blush)
        g.row(14 + dy, 7, 8, tone(sk, .72))
        if "óculos" in self.extras:
            frame = (120, 118, 112)
            for x in (4, 8):
                g.row(11 + dy, x, x + 3, frame)
                g.put(x, 12 + dy, frame)
                g.put(x + 3, 12 + dy, frame)
        if "barba" in self.extras:
            g.row(14 + dy, 4, 11, dark)
            g.row(15 + dy, 5, 10, dark)
            g.row(14 + dy, 7, 8, tone(self.sk, .72))
        if "bigode" in self.extras:
            g.row(14 + dy, 6, 9, dark)

    def face_side(self, g, dy, dark):
        sk = self.sk
        for y in range(9, 16):
            first = 8 if y < 11 else 7
            for x in range(first, 13 if y < 15 else 12):
                g.put(x, y + dy, sk)
        g.put(13, 13 + dy, sk)                                   # nariz
        g.rect(10, 12 + dy, 1, 2, INK)
        g.put(12, 14 + dy, tone(sk, .72))
        g.put(8, 14 + dy, mix(sk, (226, 112, 112), .35))
        if self.style != "careca":
            g.rect(4, 10 + dy, 4, 5, self.hr)                   # cabelo atrás da orelha
        g.put(7, 12 + dy, tone(sk, .86))                        # orelha
        if self.style not in ("careca", "coque", "penteado"):
            g.row(9 + dy, 8, 12, self.hr)
            g.put(12, 10 + dy, self.hr)
        if self.gender == "f":
            g.put(11, 11 + dy, INK)
        if "óculos" in self.extras:
            frame = (120, 118, 112)
            g.row(11 + dy, 7, 11, frame)
            g.put(9, 12 + dy, frame)
            g.put(11, 12 + dy, frame)
        if "barba" in self.extras:
            g.rect(8, 14 + dy, 5, 2, dark)
        if "bigode" in self.extras:
            g.row(14 + dy, 11, 12, dark)

    def headwear(self, g, view, dy):
        cap = tone(self.ac, 1.0)
        if self.style == "boné":
            for y in range(3, 9):
                x0, x1 = HEAD.get(y, (2, 13))
                g.row(y + dy, x0, x1, cap)
            g.put(7, 5 + dy, tone(cap, 1.4))
            if view == "down":
                g.row(9 + dy, 2, 13, tone(cap, .7))
            elif view == "side":
                g.row(9 + dy, 9, 14, tone(cap, .7))
        if self.style == "quepe":
            g.rect(5, 1 + dy, 6, 3, cap)
            g.row(3 + dy, 5, 10, (233, 201, 138))
            if view == "down":
                g.put(7, 1 + dy, (233, 201, 138))
        if self.style == "lenço":
            for y in range(3, 18):
                x0, x1 = HEAD.get(y, (2, 13))
                if y >= 16:
                    x0, x1 = 3, 12
                g.row(y + dy, x0, x1, cap)
            g.put(5, 5 + dy, tone(cap, 1.25))
            g.put(9, 4 + dy, tone(cap, 1.25))

    def hair_extras(self, g, view, dy, hr, light, dark):
        style = self.style
        if style == "bagunçado":
            for x in (4, 7, 10):
                g.put(x, 2 + dy, hr)
        if style == "coque":
            g.rect(6, 0 + dy, 4, 3, hr)
            g.put(7, 0 + dy, light)
        if style == "samurai":
            g.rect(6, 1 + dy, 4, 2, dark)
        if style == "coques":
            for x in (1, 11):
                g.rect(x, 2 + dy, 4, 3, hr)
                g.put(x + 1, 2 + dy, light)
        if style == "rabo":
            if view == "side":
                g.rect(0, 8 + dy, 3, 7, hr)
                g.put(1, 15 + dy, hr)
            elif view == "up":
                g.rect(6, 15 + dy, 4, 5, hr)
        length = LONG_DOWN.get(style)
        if length:
            for y in range(14, length):
                if view == "down":
                    g.row(y + dy, 1, 3, hr if (y + 1) % 3 else dark)
                    g.row(y + dy, 12, 14, hr if (y + 1) % 3 else dark)
                elif view == "up":
                    g.row(y + dy, 2, 13, hr if y % 2 or style != "tranças" else dark)
                else:
                    g.row(y + dy, 1, 6, hr if (y + 1) % 3 else dark)
            if style == "tranças" and view == "down":
                g.put(2, length + dy, self.ac)
                g.put(13, length + dy, self.ac)

    # ----- corpo
    def body(self, g, view, dy, step=0, arms=True):
        tp, ts = self.tp, tone(self.tp, .8)
        sk = self.sk
        lift = (0, -1, 1)[step]
        if view in ("down", "up"):
            g.row(16 + dy, 5, 10, ts)
            g.row(17 + dy, 3, 12, tp)
            g.rect(4, 18 + dy, 8, 5 if self.skirt else 6, tp)
            if arms:
                left, right = max(0, lift), max(0, -lift)
                g.rect(2, 18 + dy - left, 2, 4, ts)
                g.rect(12, 18 + dy - right, 2, 4, ts)
                g.rect(2, 22 + dy - left, 2, 1, sk)
                g.rect(12, 22 + dy - right, 2, 1, sk)
            if view == "down":
                self.front_details(g, dy)
            else:
                self.back_details(g, dy)
        else:
            g.row(16 + dy, 6, 10, ts)
            g.rect(5, 17 + dy, 6, 6 if self.skirt else 7, tp)
            self.side_details(g, dy)
            if arms:
                swing = (0, 1, -1)[step]
                g.rect(7 + swing, 18 + dy, 2, 4, ts)
                g.rect(7 + swing, 22 + dy, 2, 1, sk)

    def front_details(self, g, dy):
        o, tp, ac = self.outfit, self.tp, self.ac
        white, gold = (236, 235, 231), (233, 201, 138)
        if o == "terno":
            g.rect(7, 17 + dy, 2, 5, white)
            g.rect(7, 18 + dy, 2, 4, ac)
            g.put(6, 17 + dy, white)
            g.put(9, 17 + dy, white)
        elif o == "fraque":
            g.rect(7, 17 + dy, 2, 5, white)
            g.row(17 + dy, 6, 9, gold)
            g.rect(7, 18 + dy, 2, 1, gold)
        elif o == "moletom":
            g.row(16 + dy, 5, 10, tone(tp, .65))
            g.put(6, 18 + dy, white)
            g.put(9, 18 + dy, white)
            g.row(21 + dy, 5, 10, tone(tp, .88))
        elif o == "suéter":
            g.row(17 + dy, 6, 9, tone(tp, .78))
            for x in (5, 8, 10):
                g.put(x, 20 + dy, tone(tp, 1.25))
        elif o == "cardigã":
            g.rect(7, 17 + dy, 2, 6, ac)
            g.put(6, 19 + dy, tone(tp, .65))
            g.put(6, 21 + dy, tone(tp, .65))
        elif o == "colete":
            g.rect(7, 17 + dy, 2, 6, ac)
            g.row(20 + dy, 4, 6, (230, 226, 214))
            g.row(20 + dy, 9, 11, (230, 226, 214))
        elif o == "jaleco":
            g.rect(7, 17 + dy, 2, 6, ac)
            g.put(5, 18 + dy, (139, 138, 133))
            g.rect(9, 20 + dy, 2, 1, tone(tp, .8))
        elif o == "uniforme":
            g.row(17 + dy, 4, 11, gold)
            for y in (19, 21):
                g.put(7, y + dy, gold)
                g.put(8, y + dy, gold)
        elif o == "avental":
            g.rect(5, 19 + dy, 6, 5, ac)
            g.put(5, 18 + dy, ac)
            g.put(10, 18 + dy, ac)
        elif o == "gola alta":
            g.row(16 + dy, 6, 9, tone(tp, .7))
        elif o == "jaqueta":
            g.rect(7, 17 + dy, 2, 6, ac)
            g.put(5, 19 + dy, tone(tp, 1.25))
            g.put(10, 19 + dy, tone(tp, 1.25))
        elif o == "macacão":
            g.rect(5, 19 + dy, 6, 4, self.bt)
            g.rect(5, 17 + dy, 1, 2, self.bt)
            g.rect(10, 17 + dy, 1, 2, self.bt)
            g.put(5, 19 + dy, (233, 201, 138))
            g.put(10, 19 + dy, (233, 201, 138))
        elif o == "camiseta":
            g.row(17 + dy, 6, 9, tone(tp, .82))
        elif o == "camisa":
            g.rect(7, 17 + dy, 2, 6, tone(tp, .85))
            g.row(17 + dy, 6, 9, white)
        if "fone" in self.extras:
            g.row(16 + dy, 5, 10, (93, 95, 102))
            g.put(4, 16 + dy, (232, 156, 84))
            g.put(11, 16 + dy, (232, 156, 84))
        if "crachá" in self.extras:
            g.rect(9, 19 + dy, 2, 2, (236, 235, 231))

    def back_details(self, g, dy):
        if self.outfit == "moletom":
            g.rect(5, 16 + dy, 6, 3, tone(self.tp, .7))
        if self.outfit in ("colete", "macacão"):
            g.row(20 + dy, 4, 11, (230, 226, 214) if self.outfit == "colete" else self.bt)
        if self.outfit == "avental":
            g.put(7, 20 + dy, self.ac)
            g.put(8, 20 + dy, self.ac)

    def side_details(self, g, dy):
        o, ac = self.outfit, self.ac
        if o in ("terno", "fraque", "camisa", "uniforme"):
            g.put(10, 17 + dy, (236, 235, 231) if o != "uniforme" else (233, 201, 138))
        if o in ("jaleco", "cardigã", "jaqueta", "colete"):
            g.rect(10, 17 + dy, 1, 6, ac)
        if o == "avental":
            g.rect(9, 19 + dy, 2, 5, ac)
        if o == "moletom":
            g.rect(5, 16 + dy, 3, 3, tone(self.tp, .7))

    def legs(self, g, view, dy, step=0):
        bt, bs, sh, sk = self.bt, tone(self.bt, .76), self.sh, self.sk
        if self.skirt:
            if view in ("down", "up"):
                g.row(23 + dy, 4, 11, bt)
                g.row(24 + dy, 3, 12, bt)
                g.row(25 + dy, 3, 12, bs)
                l, r = (0, -1, 0)[step], (0, 0, -1)[step]
                g.rect(5, 26 + dy, 2, 2 + l, sk)
                g.rect(9, 26 + dy, 2, 2 + r, sk)
                g.rect(4, 28 + dy + l, 3, 2, sh)
                g.rect(9, 28 + dy + r, 3, 2, sh)
            else:
                g.rect(5, 23 + dy, 6, 2, bt)
                g.rect(4, 25 + dy, 8, 1, bs)
                self.side_feet(g, dy, step, sk)
            return
        if view in ("down", "up"):
            l, r = (0, -1, 0)[step], (0, 0, -1)[step]
            g.row(24 + dy, 4, 11, bt)
            g.rect(4, 25 + dy, 3, 3 + l, bt)
            g.rect(9, 25 + dy, 3, 3 + r, bt)
            g.put(7, 24 + dy, bs)
            g.put(8, 24 + dy, bs)
            g.rect(4, 28 + dy + l, 3, 2, sh)
            g.rect(9, 28 + dy + r, 3, 2, sh)
        else:
            g.rect(6, 24 + dy, 4, 1, bt)
            self.side_feet(g, dy, step, bt)

    def side_feet(self, g, dy, step, leg):
        back, sh = tone(leg, .8), self.sh
        if step == 1:
            g.rect(6, 25 + dy, 4, 3, leg)
            g.rect(6, 28 + dy, 5, 2, sh)
        else:
            front, rear = (9, 5) if step == 0 else (5, 9)
            g.rect(rear, 25 + dy, 2, 3, back)
            g.rect(front, 25 + dy, 2, 3, leg)
            g.rect(rear - 1, 28 + dy, 3, 2, tone(sh, .85))
            g.rect(front, 28 + dy, 3, 2, sh)

    # ----- objetos lidos sentado
    def held(self, g, x, y, beat):
        paper, line = (236, 235, 231), (139, 138, 133)
        kind = self.prop
        if kind == "lupa":
            g.rect(x, y, 5, 5, (159, 183, 196))
            for i in range(5):
                g.put(x + i, y, (93, 95, 102)); g.put(x + i, y + 4, (93, 95, 102))
                g.put(x, y + i, (93, 95, 102)); g.put(x + 4, y + i, (93, 95, 102))
            g.put(x + 1, y + 1, paper)
            g.rect(x + 4, y + 5 - beat, 1, 2, (138, 111, 85))
        elif kind == "tablet":
            g.rect(x, y, 6, 5, (31, 34, 48))
            for i, h in enumerate((1, 2 + beat, 3)):
                g.rect(x + 1 + i, y + 4 - h, 1, h, (140, 191, 154))
        elif kind == "prancheta":
            g.rect(x, y, 6, 6, (138, 111, 85))
            g.rect(x + 1, y + 1, 4, 5, paper)
            g.row(y, x + 2, x + 3, (93, 95, 102))
            g.row(y + 2, x + 2, x + 3, line)
            g.row(y + 4 - beat, x + 2, x + 4, line)
        elif kind == "planta":
            g.rect(x, y + 1, 7, 3, (79, 126, 163))
            g.rect(x, y + 1, 1, 3, (58, 93, 122))
            g.row(y + 2, x + 2, x + 5, (207, 224, 234))
            g.put(x + 4 + beat, y + 2, paper)
        elif kind == "batuta":
            g.rect(x, y + 2, 6, 4, (31, 34, 48))
            g.rect(x + 1, y + 3, 4, 2, paper)
            g.rect(x + 5, y - 1 + beat, 1, 3, paper)
        elif kind == "caneca":
            g.rect(x + 1, y + 2, 4, 4, paper)
            g.put(x + 5, y + 3, paper)
            g.row(y + 2, x + 1, x + 4, (138, 111, 85))
        elif kind == "notebook":
            g.rect(x, y + 1, 6, 4, (93, 95, 102))
            g.rect(x + 1, y + 2, 4, 2, (140, 191, 210) if beat else (110, 160, 190))
        else:
            g.rect(x, y, 6, 6, paper)
            g.row(y + 1 + beat, x + 1, x + 4, line)
            g.row(y + 3, x + 1, x + 3, line)

    # ----- quadros
    def frame(self, direction, f):
        g = Canvas()
        view = "side" if direction in ("right", "left") else direction
        if f <= 2:
            step = 0 if f == 1 else (1 if f == 0 else 2)
            self.legs(g, view, 0, step)
            self.body(g, view, 0, step)
            self.head(g, view, 0)
            if f != 1:
                g = g.moved(-1)
        else:
            beat = f % 2
            sk, sleeve = self.sk, tone(self.tp, .8)
            if view == "down":
                dy = 4
                g.rect(4, 28, 8, 2, self.bt)
                g.rect(4, 30, 3, 2, self.sh)
                g.rect(9, 30, 3, 2, self.sh)
                self.body(g, "down", dy, arms=False)
                self.head(g, "down", dy)
                if f in (3, 4):
                    g.rect(2, 22 + beat, 2, 3, sleeve); g.rect(2, 25 + beat, 2, 1, sk)
                    g.rect(12, 23 - beat, 2, 3, sleeve); g.rect(12, 26 - beat, 2, 1, sk)
                elif f in (5, 6):
                    g.rect(2, 22, 2, 4, sleeve); g.rect(12, 22, 2, 4, sleeve)
                    self.held(g, 5, 22, beat)
                    g.put(4, 25, sk); g.put(11, 25, sk)
                else:
                    g.rect(2, 22, 2, 4, sleeve); g.rect(12, 22, 2, 4, sleeve)
                    g.put(2, 26, sk); g.put(13, 26, sk)
            elif view == "up":
                self.body(g, "up", 0, arms=False)
                g.row(23, 4, 11, self.tp)
                g.row(24, 4, 11, self.bt)
                self.head(g, "up", 0)
                if f in (3, 4):
                    g.rect(1, 18 + beat, 2, 3, sleeve)
                    g.rect(13, 19 - beat, 2, 3, sleeve)
                else:
                    g.rect(2, 18, 2, 5, sleeve)
                    g.rect(12, 18, 2, 5, sleeve)
            else:
                dy = 3
                self.body(g, "side", dy, arms=False)
                g.rect(5, 26, 8, 2, self.bt if not self.skirt else self.bt)
                g.rect(11, 28, 2, 2, self.bt if not self.skirt else sk)
                g.rect(11, 30, 4, 1, self.sh)
                self.head(g, "side", dy)
                if f in (3, 4):
                    g.rect(8, 21, 4, 2, sleeve)
                    g.put(12, 21 + beat, sk)
                elif f in (5, 6):
                    self.held(g, 10, 16, beat)
                    g.rect(8, 21, 2, 2, sleeve)
                    g.put(10, 21, sk)
                else:
                    g.rect(7, 20, 2, 4, sleeve)
                    g.put(8, 24, sk)
        if direction == "left":
            g = g.mirrored()
        return g.image()


# Índices fixos usados pelo código: 0 Maestro, 2 Planejamento, 3 Análise, 5 Arquitetura, 6 Cafeteria,
# 7 Desenvolvimento, 9 DevOps, 11 Qualidade, 12 Recepção. Variações por função em ROLE_CAST (office_canvas.js).
CAST = [
    Person("Maestro", "rosada", "#b9b6ae", "penteado", "#1b1c22", "fraque", "#1b1c22", "#0f0f12", prop="batuta", extras=("bigode",)),
    Person("Ana", "clara", "#6b4129", "chanel", "#4b5d86", "terno", "#2e3344", accent="#c8c3b8", skirt=True, gender="f", prop="notebook"),
    Person("Planejadora", "morena", "#2b1d16", "rabo", "#b8904f", "cardigã", "#3b3f4a", accent="#ecebe7", gender="f", prop="prancheta"),
    Person("Analista", "escura", "#1d1612", "black", "#4f7377", "suéter", "#2e3344", extras=("óculos",), prop="tablet"),
    Person("Bruno", "media", "#3a2619", "curto", "#8c4a4f", "camisa", "#2e3344", extras=("barba",)),
    Person("Arquiteta", "rosada", "#d8d2c6", "coque", "#202128", "gola alta", "#4a4d57", extras=("óculos",), gender="f", prop="planta"),
    Person("Barista", "media", "#4a2a1a", "longo", "#d9d7d0", "avental", "#3b3f4a", accent="#6e5a48", skirt=True, gender="f", prop="caneca"),
    Person("Dev", "clara", "#6b4a2c", "bagunçado", "#3c414d", "moletom", "#2a2d36", extras=("fone",), prop="notebook"),
    Person("Dev", "rosada", "#17141a", "longo", "#5d5470", "moletom", "#2a2d36", extras=("fone",), gender="f", prop="notebook"),
    Person("DevOps", "morena", "#24170f", "boné", "#3a3f4b", "colete", "#2a2d36", accent="#c27c3a"),
    Person("DevOps", "retinta", "#141012", "tranças", "#3a3f4b", "colete", "#2a2d36", accent="#c27c3a", gender="f"),
    Person("Qualidade", "clara", "#a6492f", "joãozinho", "#e9e7e2", "jaleco", "#3b3f4a", accent="#3a5d6b", extras=("óculos",), gender="f", prop="lupa"),
    Person("Carregador", "escura", "#18120e", "quepe", "#6e3036", "uniforme", "#1f2026", accent="#6e3036", prop="prancheta"),
    Person("Recepcionista", "clara", "#2e2018", "coque", "#6e3036", "uniforme", "#1f2026", skirt=True, gender="f", prop="prancheta"),
    Person("Hugo", "retinta", "#0f0d0c", "careca", "#3f5a4f", "camisa", "#2e3344", extras=("barba",)),
    Person("Nina", "escura", "#1b1410", "black", "#b8904f", "camiseta", "#5d4636", skirt=True, gender="f"),
    Person("Seu Jorge", "media", "#cfcac0", "penteado", "#5f6b55", "suéter", "#3b3f4a", extras=("óculos", "bigode")),
    Person("Lia", "clara", "#b88a9c", "joãozinho", "#4f6f8f", "jaqueta", "#2e3344", accent="#2e3f55", gender="f"),
    Person("Caio", "rosada", "#d9b86a", "repartido", "#f0eee8", "terno", "#2e3344", accent="#3d5a80"),
    Person("Samira", "morena", "#000000", "lenço", "#7d5b69", "cardigã", "#2e3344", accent="#4f7a78", gender="f"),
    Person("Kenji", "rosada", "#15121a", "samurai", "#6d7f63", "camiseta", "#3b3f4a"),
    Person("Dona Célia", "rosada", "#e8e4dc", "chanel", "#8a5a6a", "cardigã", "#3b3f4a", accent="#d9d7d0", skirt=True, gender="f", extras=("óculos",)),
    Person("Malik", "retinta", "#1c1410", "dreads", "#4b5d86", "moletom", "#2a2d36"),
    Person("Bia", "clara", "#3b2516", "coques", "#d8a7a0", "macacão", "#4f6f8f", gender="f"),
]


def build():
    atlas = Image.new("RGBA", (8 * W, 4 * H * len(CAST)))
    for i, person in enumerate(CAST):
        for r, direction in enumerate(DIRECTIONS):
            for f in range(8):
                atlas.alpha_composite(person.frame(direction, f), (f * W, (4 * i + r) * H))
    return atlas


if __name__ == "__main__":
    atlas = build()
    names = [p.name for p in CAST]
    for folder in map(Path, sys.argv[1:] or ["."]):
        atlas.save(folder / "cast.png")
        for i in range(len(CAST)):
            atlas.crop((W, 4 * i * H, 2 * W, 4 * i * H + H)).crop((1, 1, 15, 31)).save(folder / f"guest{i}.png")
        (folder / "cast.json").write_text(json.dumps(names, ensure_ascii=False), encoding="utf-8")
        print("ok", folder, atlas.size, len(CAST))
