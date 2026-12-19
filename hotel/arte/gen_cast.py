# Gera art/cast.png: 15 personagens próprios do Agents Hotel no mesmo layout do atlas antigo
# (16x32 por quadro; 8 quadros: 0-2 andar, 3-4 digitar sentado, 5-6 ler sentado, 7 sentado;
#  4 linhas por personagem: baixo, cima, direita, esquerda).
import sys
from PIL import Image

W, H = 16, 32
INK = (21, 22, 27, 255)


def hexc(s, a=255):
    s = s.lstrip("#")
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), a)


def shade(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c[:3]) + (255,)


SKIN = ["#f2c9a6", "#e3ac86", "#c98c64", "#a26a48", "#784a33"]


class Grid:
    def __init__(self):
        self.p = {}

    def put(self, x, y, c):
        if 0 <= x < W and 0 <= y < H and c is not None:
            self.p[(x, y)] = c

    def rect(self, x, y, w, h, c):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.put(xx, yy, c)

    def clear(self, x, y):
        self.p.pop((x, y), None)

    def shift(self, dy):
        g = Grid()
        for (x, y), c in self.p.items():
            g.put(x, y + dy, c)
        return g

    def mirror(self):
        g = Grid()
        for (x, y), c in self.p.items():
            g.put(W - 1 - x, y, c)
        return g

    def image(self):
        im = Image.new("RGBA", (W, H))
        for (x, y), c in self.p.items():
            im.putpixel((x, y), c)
        # contorno de 1 px em tinta, como o resto da cena
        out = im.copy()
        for y in range(H):
            for x in range(W):
                if im.getpixel((x, y))[3]:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < W and 0 <= ny < H and im.getpixel((nx, ny))[3] and im.getpixel((nx, ny)) != INK:
                        out.putpixel((x, y), INK)
                        break
        return out


class Char:
    def __init__(self, skin, hair, hair_style, top, style, pants, shoes="#2a2b31", acc=(), prop="paper", extra=None):
        self.skin = hexc(SKIN[skin]) if isinstance(skin, int) else hexc(skin)
        self.hair = hexc(hair)
        self.hs = hair_style
        self.top = hexc(top)
        self.style = style
        self.pants = hexc(pants)
        self.shoes = hexc(shoes)
        self.acc = set(acc)
        self.prop = prop
        self.extra = hexc(extra) if extra else None

    # ---------- cabeça ----------
    def head(self, g, d, y0):
        sk, hr, dk = self.skin, self.hair, shade(self.hair, .72)
        if d in ("down", "up"):
            g.rect(4, y0, 8, 1, sk); g.rect(3, y0 + 1, 10, 9, sk); g.rect(4, y0 + 10, 8, 1, sk)
            if d == "up":
                g.rect(4, y0, 8, 1, hr); g.rect(3, y0 + 1, 10, 9, hr); g.rect(4, y0 + 10, 8, 1, hr)
                if self.hs == "bald":
                    g.rect(4, y0, 8, 4, sk); g.rect(3, y0 + 1, 10, 3, sk)
                if self.hs != "bald":
                    g.rect(4, y0 + 8, 8, 2, dk); g.rect(5, y0 + 1, 3, 1, shade(hr, 1.18))
            else:
                self.face_down(g, y0)
        else:  # perfil virado para a direita
            g.rect(4, y0, 8, 1, sk); g.rect(3, y0 + 1, 10, 9, sk); g.rect(4, y0 + 10, 8, 1, sk)
            if self.hs != "bald":
                g.rect(3, y0, 9, 4, hr); g.rect(3, y0 + 4, 5, 5, hr); g.rect(4, y0 + 9, 3, 1, hr)
                g.put(12, y0 + 1, hr)
            else:
                g.rect(3, y0 + 4, 2, 4, hr)
            g.put(5, y0 + 5, dk)
            g.put(10, y0 + 5, INK); g.put(10, y0 + 6, INK)
            g.put(13, y0 + 6, sk)  # nariz
            g.put(11, y0 + 8, shade(sk, .8))
            if "glasses" in self.acc:
                fr = hexc("#9a9890"); g.rect(9, y0 + 5, 3, 1, fr); g.put(9, y0 + 6, fr); g.put(11, y0 + 6, fr); g.rect(6, y0 + 5, 3, 1, fr)
            if "beard" in self.acc:
                g.rect(8, y0 + 8, 5, 2, hr); g.rect(9, y0 + 10, 3, 1, hr)
        self.hairdo(g, d, y0)

    def face_down(self, g, y0):
        sk, hr = self.skin, self.hair
        if self.hs != "bald":
            g.rect(4, y0, 8, 1, hr); g.rect(3, y0 + 1, 10, 3, hr)
            g.rect(3, y0 + 4, 1, 4, hr); g.rect(12, y0 + 4, 1, 4, hr)
            g.put(4, y0 + 4, hr); g.put(11, y0 + 4, hr)
        for x in (5, 10):
            g.put(x, y0 + 6, INK); g.put(x, y0 + 7, INK)
        g.put(4, y0 + 8, shade(sk, .92)); g.put(11, y0 + 8, shade(sk, .92))
        g.rect(7, y0 + 9, 2, 1, shade(sk, .78))
        if "glasses" in self.acc:
            fr = hexc("#9a9890")
            for x0 in (4, 9):
                g.rect(x0, y0 + 5, 3, 1, fr); g.put(x0, y0 + 6, fr); g.put(x0 + 2, y0 + 6, fr)
                g.put(x0 + 1, y0 + 7, fr)
            g.rect(7, y0 + 5, 2, 1, fr)
        if "beard" in self.acc:
            g.rect(4, y0 + 8, 8, 2, hr); g.rect(5, y0 + 10, 6, 1, hr); g.rect(7, y0 + 9, 2, 1, shade(sk, .78))

    def hairdo(self, g, d, y0):
        hr, dk, hs = self.hair, shade(self.hair, .72), self.hs
        if hs == "bun":
            g.rect(6, y0 - 2, 4, 2, hr); g.put(7, y0 - 2, dk)
        if hs == "ponytail":
            if d == "up":
                g.rect(7, y0 + 10, 2, 5, hr)
            elif d == "side":
                g.rect(1, y0 + 4, 2, 5, hr); g.put(2, y0 + 9, hr)
            else:
                g.put(2, y0 + 5, hr); g.put(2, y0 + 6, hr)
        if hs == "long":
            if d == "down":
                g.rect(2, y0 + 3, 2, 9, hr); g.rect(12, y0 + 3, 2, 9, hr)
            elif d == "up":
                g.rect(3, y0 + 10, 10, 3, hr)
            else:
                g.rect(2, y0 + 3, 4, 9, hr)
        if hs == "curly":
            for x in range(3, 13, 2):
                g.put(x, y0 - 1, hr)
            if d != "up":
                g.put(3, y0 + 8, hr); g.put(12, y0 + 8, hr) if d == "down" else None
        if hs == "slick":
            if d == "down":
                g.put(5, y0 + 1, shade(hr, 1.25)); g.put(6, y0 + 1, shade(hr, 1.25)); g.rect(8, y0 + 3, 4, 1, dk)
            elif d == "side":
                g.rect(4, y0 + 1, 4, 1, shade(hr, 1.25))
        if hs == "cap":
            cap, brim = self.extra or hexc("#3f5a4f"), shade(self.extra or hexc("#3f5a4f"), .7)
            if d == "down":
                g.rect(4, y0 - 1, 8, 1, cap); g.rect(3, y0, 10, 3, cap); g.rect(3, y0 + 3, 10, 1, brim)
                g.put(7, y0 + 1, hexc("#ecebe7"))
            elif d == "up":
                g.rect(4, y0 - 1, 8, 1, cap); g.rect(3, y0, 10, 3, cap); g.rect(6, y0 + 3, 4, 1, brim)
            else:
                g.rect(4, y0 - 1, 7, 1, cap); g.rect(3, y0, 9, 3, cap); g.rect(10, y0 + 3, 4, 1, brim)
        if hs == "bellhop":
            cap, band = self.extra or hexc("#6b2f35"), hexc("#e9c98a")
            x0 = 5 if d != "side" else 5
            g.rect(x0, y0 - 3, 6, 3, cap); g.rect(x0, y0 - 1, 6, 1, band)
            if d == "down":
                g.put(x0 + 3, y0 - 3, band)

    # ---------- corpo em pé ----------
    def torso(self, g, d, y0, arms="side", step=0):
        t, ts, sk = self.top, shade(self.top, .78), self.skin
        st = self.style
        if d in ("down", "up"):
            g.rect(4, y0, 8, 7, t); g.rect(4, y0, 1, 7, ts); g.rect(11, y0, 1, 7, ts)
            ay = (0, -1, 1)[step] if arms == "side" else 0
            if arms == "side":
                g.rect(3, y0 + 1 + max(0, ay), 1, 5, ts); g.rect(12, y0 + 1 + max(0, -ay), 1, 5, ts)
                g.put(3, y0 + 6 + max(0, ay), sk); g.put(12, y0 + 6 + max(0, -ay), sk)
            if d == "down":
                self.front(g, y0)
            else:
                if st == "hoodie":
                    g.rect(5, y0, 6, 2, ts)
                if st == "vest":
                    g.rect(4, y0 + 4, 8, 1, hexc("#d9d7d0"))
        else:
            g.rect(5, y0, 6, 7, t); g.rect(5, y0, 1, 7, ts)
            if st == "hoodie":
                g.rect(5, y0, 3, 2, ts)
            if st == "vest":
                g.rect(5, y0 + 4, 6, 1, hexc("#d9d7d0")); g.rect(9, y0, 2, 7, self.extra or hexc("#3a3f4b"))
            if st in ("tux", "uniform"):
                g.put(10, y0, hexc("#ecebe7"))
            if st == "coat":
                g.rect(9, y0, 2, 8, t)
            if st == "apron":
                g.rect(8, y0 + 2, 3, 6, self.extra or hexc("#5d5f66"))
            if arms == "side":
                ax = (0, 1, -1)[step]
                g.rect(7 + ax, y0 + 1, 2, 5, ts); g.put(7 + ax, y0 + 6, sk); g.put(8 + ax, y0 + 6, sk)
        if st == "turtleneck":
            g.rect(6, y0 - 1, 4, 1, ts)
        if "headphones" in self.acc and d != "side":
            g.rect(5, y0, 6, 1, hexc("#5d5f66")); g.put(4, y0, hexc("#e89c54")); g.put(11, y0, hexc("#e89c54"))
        if "headphones" in self.acc and d == "side":
            g.rect(7, y0, 3, 1, hexc("#5d5f66")); g.put(9, y0, hexc("#e89c54"))

    def front(self, g, y0):
        st, t = self.style, self.top
        white, gold = hexc("#ecebe7"), hexc("#e9c98a")
        if st == "tux":
            g.rect(7, y0, 2, 5, white); g.put(6, y0, gold); g.put(9, y0, gold); g.rect(7, y0, 2, 1, gold)
            g.put(6, y0 + 1, white); g.put(9, y0 + 1, white)
        elif st == "hoodie":
            g.rect(5, y0, 6, 1, shade(t, .7)); g.put(6, y0 + 1, white); g.put(9, y0 + 1, white)
            g.rect(5, y0 + 4, 6, 2, shade(t, .88))
        elif st == "vest":
            inner = self.extra or hexc("#3a3f4b")
            g.rect(7, y0, 2, 7, inner); g.rect(4, y0 + 4, 3, 1, white); g.rect(9, y0 + 4, 3, 1, white)
        elif st == "coat":
            g.rect(7, y0, 2, 7, self.extra or hexc("#3a5d6b")); g.put(6, y0 + 4, shade(t, .7)); g.put(5, y0 + 1, hexc("#8b8a85"))
        elif st == "uniform":
            for yy in (1, 3, 5):
                g.put(7, y0 + yy, gold); g.put(8, y0 + yy, gold)
            g.rect(4, y0, 8, 1, gold)
        elif st == "cardigan":
            g.rect(7, y0, 2, 7, self.extra or hexc("#ecebe7")); g.put(6, y0 + 2, shade(t, .7)); g.put(6, y0 + 4, shade(t, .7))
        elif st == "turtleneck":
            g.rect(6, y0, 4, 1, shade(t, .7))
        elif st == "apron":
            g.rect(5, y0 + 2, 6, 5, self.extra or hexc("#5d5f66")); g.put(5, y0 + 1, shade(t, .7)); g.put(10, y0 + 1, shade(t, .7))
        elif st == "shirt":
            g.rect(7, y0, 2, 1, hexc("#ecebe7")); g.put(7, y0 + 1, self.extra or hexc("#8b8a85"))

    def legs(self, g, d, y0, step=0):
        p, ps, sh = self.pants, shade(self.pants, .75), self.shoes
        if d in ("down", "up"):
            l = (0, -1, 0)[step]; r = (0, 0, -1)[step]
            g.rect(5, y0, 6, 2, p)
            g.rect(5, y0 + 2, 2, 3 + l, p); g.rect(9, y0 + 2, 2, 3 + r, p)
            g.put(7, y0 + 1, ps); g.put(8, y0 + 1, ps)
            g.rect(4, y0 + 5 + l, 3, 2, sh); g.rect(9, y0 + 5 + r, 3, 2, sh)
        else:
            if step == 0:
                g.rect(6, y0, 4, 2, p); g.rect(6, y0 + 2, 2, 3, ps); g.rect(9, y0 + 2, 2, 3, p)
                g.rect(5, y0 + 5, 3, 2, sh); g.rect(9, y0 + 5, 4, 2, sh)
            elif step == 1:
                g.rect(6, y0, 4, 5, p); g.rect(6, y0 + 5, 5, 2, sh)
            else:
                g.rect(6, y0, 4, 2, p); g.rect(5, y0 + 2, 2, 3, p); g.rect(9, y0 + 2, 2, 3, ps)
                g.rect(4, y0 + 5, 3, 2, sh); g.rect(9, y0 + 5, 4, 2, sh)

    # ---------- objetos de leitura ----------
    def held(self, g, d, x, y, beat):
        pr = self.prop
        paper, line, ink = hexc("#ecebe7"), hexc("#8b8a85"), INK
        if pr == "magnifier":
            g.rect(x, y, 4, 4, hexc("#9fb7c4")); g.rect(x, y, 4, 1, hexc("#5d5f66")); g.rect(x, y + 3, 4, 1, hexc("#5d5f66"))
            g.put(x, y + 1, hexc("#5d5f66")); g.put(x + 3, y + 1, hexc("#5d5f66")); g.put(x + 1, y + 1, paper)
            g.rect(x + 3 + beat, y + 4, 1, 2, hexc("#8a6f55"))
        elif pr == "tablet":
            g.rect(x, y, 6, 5, hexc("#1f2230")); g.rect(x + 1, y + 1, 4, 3, hexc("#2e3344"))
            for i, hh in enumerate((1, 2 + beat, 3)):
                g.rect(x + 1 + i, y + 4 - hh, 1, hh, hexc("#8cbf9a"))
        elif pr == "clipboard":
            g.rect(x, y, 6, 6, hexc("#8a6f55")); g.rect(x + 1, y + 1, 4, 5, paper); g.rect(x + 2, y, 2, 1, hexc("#5d5f66"))
            g.rect(x + 2, y + 2, 2, 1, line); g.rect(x + 2, y + 4 - beat, 3, 1, line)
        elif pr == "roll":
            g.rect(x, y + 1, 7, 3, hexc("#4f7ea3")); g.rect(x, y + 1, 1, 3, hexc("#3a5d7a")); g.rect(x + 2, y + 2, 4, 1, hexc("#cfe0ea"))
            g.put(x + 4 + beat, y + 2, paper)
        elif pr == "baton":
            g.rect(x, y + 2, 6, 4, hexc("#1f2230")); g.rect(x + 1, y + 3, 4, 2, paper)
            g.rect(x + 5, y - 1 + beat, 1, 3, paper)
        elif pr == "mug":
            g.rect(x + 1, y + 2, 4, 4, paper); g.put(x + 5, y + 3, paper); g.rect(x + 1, y + 2, 4, 1, hexc("#8a6f55"))
            g.put(x + 2, y + beat, hexc("#ecebe7", 160))
        else:
            g.rect(x, y, 6, 6, paper); g.rect(x + 1, y + 1 + beat, 4, 1, line); g.rect(x + 1, y + 3, 3, 1, line)

    # ---------- quadros ----------
    def frame(self, d, f):
        g = Grid()
        side = d in ("right", "left")
        dd = "side" if side else d
        if f <= 2:  # andando (1 = parado)
            step = (1, 0, 2)[f]
            bob = 0 if f == 1 else -1
            self.legs(g, dd, 23, step if f != 1 else 0)
            self.torso(g, dd, 16, "side", step if f != 1 else 0)
            self.head(g, dd, 5)
            if bob:
                g = g.shift(bob)
        else:  # sentado
            beat = f % 2
            if dd == "down":
                y = 10
                g.rect(4, 27, 8, 2, self.pants); g.rect(4, 29, 3, 2, self.shoes); g.rect(9, 29, 3, 2, self.shoes)
                self.torso(g, "down", y + 11, "none")
                self.head(g, "down", y)
                if f in (3, 4):
                    g.rect(3, 24 + beat, 2, 2, self.skin); g.rect(11, 25 - beat, 2, 2, self.skin)
                elif f in (5, 6):
                    self.held(g, "down", 5, 22, f - 5)
                    g.put(4, 26, self.skin); g.put(11, 26, self.skin)
                else:
                    g.put(3, 25, self.skin); g.put(12, 25, self.skin)
            elif dd == "up":
                self.torso(g, "up", 16, "none")
                g.rect(4, 23, 8, 2, self.pants)
                self.head(g, "up", 5)
                if f in (3, 4):
                    g.rect(2, 18 + beat, 2, 3, shade(self.top, .78)); g.rect(12, 19 - beat, 2, 3, shade(self.top, .78))
                else:
                    g.rect(3, 18, 1, 5, shade(self.top, .78)); g.rect(12, 18, 1, 5, shade(self.top, .78))
            else:
                y = 8
                self.torso(g, "side", y + 11, "none")
                g.rect(5, 26, 7, 2, self.pants); g.rect(10, 28, 2, 1, self.pants); g.rect(10, 29, 4, 1, self.shoes)
                self.head(g, "side", y)
                if f in (3, 4):
                    g.rect(8, 22, 4, 2, shade(self.top, .78)); g.put(12, 22 + beat, self.skin)
                elif f in (5, 6):
                    self.held(g, "side", 10, 17, f - 5); g.put(9, 22, self.skin)
                else:
                    g.rect(7, 21, 2, 4, shade(self.top, .78)); g.put(8, 25, self.skin)
        if d == "left":
            g = g.mirror()
        return g.image()


# 15 personagens. Índices fixos de função (ver paletteFor no office_canvas.js):
# 0 Maestro, 2 Planejador, 3 Analista, 5 Arquiteto, 6 Barista, 7 Dev, 9 DevOps, 11 QA, 12 Recepção.
CAST = [
    Char(1, "#b9b6ae", "slick", "#16171c", "tux", "#16171c", "#0d0e10", acc=(), prop="baton"),            # 0 Maestro
    Char(0, "#7a4a2c", "short", "#5b6b7d", "shirt", "#3b3f4a", extra="#8b8a85"),                        # 1 equipe
    Char(2, "#2b1d16", "ponytail", "#a98552", "cardigan", "#3b3f4a", extra="#ecebe7", prop="clipboard"),  # 2 Planejador
    Char(3, "#1f1813", "curly", "#4f6f73", "turtleneck", "#2e3344", acc=("glasses",), prop="tablet"),     # 3 Analista
    Char(4, "#141210", "short", "#7d5b69", "shirt", "#2e3344", acc=("beard",), extra="#d9d7d0"),          # 4 equipe
    Char(1, "#cfcac0", "bun", "#1f2026", "turtleneck", "#4a4d57", acc=("glasses",), prop="roll"),         # 5 Arquiteto
    Char(2, "#3a2418", "long", "#d9d7d0", "apron", "#3b3f4a", extra="#6e5a48", prop="mug"),               # 6 Barista
    Char(0, "#5c3a24", "short", "#3a3f4b", "hoodie", "#2a2d36", acc=("headphones",)),                     # 7 Dev
    Char(3, "#e0c27a", "long", "#6d7f63", "shirt", "#3b3f4a", extra="#ecebe7"),                           # 8 equipe
    Char(2, "#24170f", "cap", "#c07a3a", "vest", "#2a2d36", extra="#3a3f4b"),                             # 9 DevOps
    Char(1, "#8a4b2a", "curly", "#4b5d86", "cardigan", "#2e3344", extra="#d9d7d0"),                       # 10 equipe
    Char(0, "#4a3020", "short", "#e6e4df", "coat", "#3b3f4a", acc=("glasses",), extra="#3a5d6b", prop="magnifier"),  # 11 QA
    Char(3, "#18120e", "bellhop", "#6b2f35", "uniform", "#1f2026", extra="#6b2f35", prop="clipboard"),   # 12 Recepção
    Char(4, "#0f0d0c", "bald", "#3f5a4f", "shirt", "#2e3344", acc=("beard",), extra="#d9d7d0"),           # 13 equipe
    Char(0, "#a5452f", "bun", "#8a6f55", "turtleneck", "#3b3f4a"),                                       # 14 equipe
]

if __name__ == "__main__":
    # Uso: py -3 gen_cast.py <pasta art> [outra pasta art]. Grava cast.png e os retratos guest0..14.png.
    from pathlib import Path
    atlas = Image.new("RGBA", (8 * W, 4 * H * len(CAST)))
    for i, ch in enumerate(CAST):
        for r, d in enumerate(("down", "up", "right", "left")):
            for f in range(8):
                atlas.alpha_composite(ch.frame(d, f), (f * W, (4 * i + r) * H))
    for folder in map(Path, sys.argv[1:] or ["."]):
        atlas.save(folder / "cast.png")
        for i in range(len(CAST)):
            atlas.crop((W, 4 * i * H, 2 * W, 4 * i * H + H)).crop((1, 2, 15, 31)).save(folder / f"guest{i}.png")
        print("ok", folder, atlas.size)
