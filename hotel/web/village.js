import { palettes, seed } from "./life.js"

function pixels(c) {
  return (color, x, y, w, h = 1) => {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), w, h)
  }
}
export function trim(c, hotel, x, y, scale, count) {
  const [light, mid, dark, white] = palettes[hotel.facade] || palettes.ink
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  const p = pixels(c)
  // A fachada Nanquim já traz pilastras e cornijas na própria imagem (art déco).
  const deco = !hotel.facade || hotel.facade === "ink"
  for (let i = 0; i < count; i++) {
    const top = 29 + i * 34
    for (const a of [25, 136]) {
      if (!deco) {
        p(dark, a, top, 3, 34)
        p(mid, a, top, 2, 31)
        p(light, a, top, 1, 30)
        p(white, a - 1, top, 5, 2)
      }
      if (hotel.decor === "ivy" || hotel.decor === "flowers") {
        for (let n = 0; n < 8; n++) {
          const ax = a - 1 + Math.round(1.5 * Math.sin(i + n)),
            ay = top + 3 + n * 3
          p("#24504a", ax, ay, 3, 4)
          p("#78b675", ax + (n % 2 ? 2 : -1), ay, 3, 2)
          if (hotel.decor === "flowers" && n % 3 === 0) {
            p("#ff7e92", ax, ay, 3, 3)
            p("#ffde8a", ax + 1, ay + 1, 1)
          }
        }
      }
    }
    if (deco) continue
    p(mid, 28, top + 31, 108, 2)
    p(light, 28, top + 31, 108)
  }
  c.restore()
}
export function venue(c, kind, x, y, scale, t, width = 108) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  const p = pixels(c),
    coffee = kind === "cafe",
    desk = kind === "lobby",
    meeting = kind === "meeting"
  // Nanquim: paredes de tinta, madeira apagada; luz quente só nas lâmpadas.
  const dark = "#15161b",
    rim = "#3a2f2a",
    oak = "#8a6f55",
    gold = "#e9c98a",
    ivory = "#ecebe7"
  p(coffee ? "#2a2523" : desk ? "#22252f" : meeting ? "#1f2533" : "#24222c", 0, 0, width, 31)
  for (let i = 0; i < width; i += 6) p("#fff4c407", i, 0, 3, 22)
  p(dark, 0, 0, width, 2)
  p(rim, 0, 22, width, 9)
  for (let i = 0; i < 3; i++) p(oak, 0, 22 + 3 * i, width)
  for (const x of [5, width - 21]) {
    p(dark, x, 4, 16, 14)
    p("#2c3650", x + 1, 5, 14, 11)
    p("#47536b", x + 1, 12, 14, 4)
    p("#f7df9f", x + 4, 7, 1)
    p(dark, x + 7, 5, 2, 12)
    p(dark, x, 10, 15)
    p(oak, x - 1, 17, 18, 2)
  }
  const m = width / 2
  if (coffee || desk) {
    p(dark, m - 21, 3, 42, 10)
    p(coffee ? "#2f4a45" : "#3a3f4c", m - 20, 4, 40, 8)
    c.fillStyle = ivory
    c.textAlign = "center"
    c.font = "bold 6px monospace"
    c.fillText(coffee ? "CAFÉ" : "HOTEL", m, 10)
    p(dark, m - 28, 18, 56, 9)
    p(oak, m - 26, 20, 52, 6)
    p(gold, m - 28, 18, 56, 2)
    for (let i = -22; i <= 22; i += 5) p(rim, m + i, 21, 2, 5)
    if (coffee) {
      p(dark, m + 10, 10, 12, 8)
      p("#9d9aa8", m + 11, 11, 10, 3)
      p(ivory, m + 14, 15, 4, 3)
      for (let j = 0; j < 3; j++) {
        p(ivory, m - 16 + j * 6, 15, 4, 3)
        p("#fff2deaa", m - 15 + j * 6 + Math.sin(t * 4 + j), 14 - ((t * 4 + j) % 4), 1, 2)
      }
    } else {
      p(gold, m + 10, 16, 7, 2)
      p(gold, m + 12, 14, 3, 2)
      p(dark, m - 21, 11, 11, 7)
      p("#7fb3a0", m - 20, 12, 9, 4)
    }
  } else if (meeting) {
    p(dark, m - 20, 3, 40, 14)
    p("#506d7e", m - 19, 4, 38, 12)
    for (let i = 0; i < 4; i++) {
      p(ivory, m - 16 + i * 9, 6, 6, 4)
      p(gold, m - 16 + i * 9, 12, 4)
    }
    p(dark, m - 32, 20, 64, 7)
    p(oak, m - 31, 19, 62, 5)
    p(gold, m - 31, 23, 62)
    for (let j = -2; j <= 2; j++) p(ivory, m + 10 * j, 20, 6, 2)
  } else {
    for (const x of [m - 28, m + 4]) {
      p(dark, x, 15, 24, 11)
      p("#4a4558", x + 1, 16, 22, 8)
      p("#6e6680", x + 1, 21, 22, 2)
      p(gold, x + 3, 17, 5, 4)
    }
    p(dark, m - 13, 5, 26, 7)
    p(oak, m - 12, 6, 24, 5)
    for (let i = 0; i < 7; i++) p([gold, "#8ab5ad", "#c9a19a"][i % 3], m - 10 + i * 3, 6, 2, 4)
  }
  for (const a of [24, width - 27]) {
    p(dark, a, 1, 1, 5)
    p(gold, a - 2, 6, 5, 3)
    p("#ffdb7524", a - 4, 9, 9, 11)
  }
  // Pots, leaves, shelves and a softly flickering reading lamp.
  for (const a of [4, width - 9]) {
    p(dark, a - 1, 23, 7, 6)
    p("#6b5a50", a, 24, 5, 4)
    p("#8f7a6b", a - 1, 23, 7, 2)
    p("#9ca55b", a + 2, 17, 1, 6)
    for (let j = 0; j < 3; j++) {
      p("#35604c", a - 1 + (j % 2) * 4, 17 + 2 * j, 4, 2)
      p("#8fbc70", a + (j % 2) * 4, 16 + 2 * j, 3)
    }
  }
  for (const a of [24, width - 27]) {
    const glow = c.createRadialGradient(a, 8, 0, a, 8, 14)
    glow.addColorStop(0, "#ffc96a52")
    glow.addColorStop(1, "#fbb54000")
    p(glow, a - 14, 0, 28, 22)
  }
  c.restore()
}
export function cityBlock(c, hotel, x, base, t, active, status, scale = 1) {
  const [light, mid, dark, white] = palettes[hotel.facade] || palettes.ink,
    p = pixels(c)
  const n = seed(hotel.path),
    floors = Math.min(14, hotel.floors),
    top = base - 8 * floors - 12
  const busy = status?.active > 0
  c.save()
  // Reserve sky for the live badge, even when extra floors have been added.
  c.translate(0, base * (1 - scale))
  c.scale(1, scale)
  if (busy) {
    for (let i = 1; i <= 4; i++) p("#ffd68b14", x - 18 - i * 3, top - i * 3, 36 + i * 6, base - top + i * 3)
  }
  p("#21183091", x - 25, base, 50, 3)
  p(dark, x - 18, top, 36, base - top)
  p(mid, x - 17, top, 29, base - top - 1)
  for (let j = 0; j < floors; j++) {
    const y = top + 8 * j
    p(dark, x - 18, y, 36)
    p(light, x - 17, y + 1, 29)
    for (let i = 0; i < 5; i++) {
      const a = x - 15 + i * 7
      p(dark, a, y + 3, 5, 5)
      const glow = (n + i + j * 3 + Math.floor(t * 1.5)) % 9
      p(busy ? (glow < 2 ? "#ffbb5e" : "#fff8c8") : (n + i + j * 3) % 5 === 0 ? white : "#524159", a + 1, y + 3, 3, 4)
      if (busy) p("#ffdb7155", a, y + 2, 5, 6)
      if (hotel.decor === "flowers" || hotel.decor === "ivy")
        p(hotel.decor === "ivy" ? "#5aa27b" : "#ff7d8d", a, y + 6, 5, 2)
    }
  }
  if (n % 3 === 0) {
    p(dark, x + 7, top - 12, 6, 11)
    p(light, x + 6, top - 13, 8, 2)
    for (let j = 0; j < 3; j++) {
      const h = (t * 3 + j * 5) % 15
      p("#fff4dc75", x + 9 + Math.sin(h / 3) * 2, top - 14 - h, 3 + j, 2)
    }
  } else if (n % 3 === 1) {
    for (let j = 0; j < 5; j++) p(mid, x - 18 + 3 * j, top - 3 - j * 2, 30 - j * 5, 3)
    p(white, x - 3, top - 16, 1, 9)
    p(light, x - 2, top - 16, 6, 3)
  } else {
    p(dark, x + 10, top - 13, 1, 10)
    p(white, x + 9, top - 14, 3, 2)
    p(dark, x + 7, top - 10, 7, 1)
  }
  p(dark, x - 20, top - 3, 40, 4)
  p(light, x - 19, top - 3, 38)
  p(dark, x - 11, top - 9, 22, 7)
  p(light, x - 10, top - 8, 20, 5)
  p(dark, x - 8, top - 7, 16, 3)
  for (let i = 0; i < 4; i++) p(white, x - 7 + i * 4, top - 6, 2)
  p(dark, x - 8, base - 10, 13, 10)
  p(white, x - 7, base - 8, 10, 8)
  p(dark, x - 3, base - 8, 2, 8)
  for (let i = 0; i < 8; i++) p(i % 2 ? light : white, x - 18 + 4 * i, base - 12, 4, 4)
  if (active) {
    const y = top - 19 + Math.sin(t * 3) * 1.5
    for (let i = 0; i < 4; i++) p("#ffdc88", x - 4 + i, y + i, 8 - 2 * i)
  }
  for (const a of [x - 25, x + 22]) {
    p("#50313a", a, base - 10, 2, 11)
    p("#254448", a - 3, base - 12, 8, 8)
    p("#48765a", a - 2, base - 15, 6, 8)
    p("#93b774", a - 2, base - 14, 3, 4)
  }
  c.restore()
}
export function sprite(c, img, idx, x, y, dir, frame, scale = 1) {
  if (img?.naturalWidth)
    c.drawImage(
      img,
      frame * 16,
      (4 * idx + dir) * 32,
      16,
      32,
      Math.round(x - 8 * scale),
      Math.round(y - 32 * scale),
      16 * scale,
      32 * scale,
    )
}
