import { sprite } from "./village.js"

// Coordinates are in the district's 384 × 166 pixel grid.
export function interior(c, room, people, office, t) {
  const cafe = room === "cafe",
    desk = room === "lobby",
    lounge = room === "rest"
  const ink = "#251c30",
    oak = "#8c4e3e",
    edge = "#df9060",
    cream = "#ffedbd",
    gold = "#ffc567"
  const p = (color, x, y, w, h = 1) => {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), w, h)
  }
  const glow = (x, y, r, color) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, "#ffad5100")
    p(g, x - r, y - r, 2 * r, 2 * r)
  }
  function plank(x, y, w) {
    p(ink, x, y, w, 6)
    p(oak, x + 1, y, w - 2, 4)
    p(edge, x, y, w, 2)
  }
  function plant(x, y, h) {
    p(ink, x - 6, y - 10, 13, 11)
    p("#bc6148", x - 5, y - 9, 11, 8)
    p("#fb9861", x - 7, y - 11, 15, 3)
    p("#664039", x - 4, y - 8, 2, 6)
    for (let i = 0; i < h; i += 4) {
      const a = i % 8 ? 1 : -1
      const u = x + (i === 0 ? 0 : a * 3)
      p("#244448", x, y - 13 - i, 2, 5)
      p("#23433d", u - 5, y - 15 - i, 11, 5)
      p("#448363", u - 4, y - 16 - i, 9, 4)
      p("#91bb6d", u - 4, y - 16 - i, 5, 2)
    }
  }
  function lamp(x, y) {
    p(ink, x, 0, 2, y)
    p(oak, x - 3, y - 5, 8, 6)
    for (let i = 0; i < 5; i++) p(i % 2 ? "#b96540" : "#d17b45", x - 4 - i * 2, y + i * 2, 10 + i * 4, 2)
    p(ink, x - 13, y + 9, 28, 3)
    p(gold, x - 12, y + 10, 26, 2)
    p(cream, x - 3, y + 12, 8, 3)
    glow(x, y + 14, 31, "#ffd06480")
  }
  function cup(x, y) {
    p(ink, x - 5, y - 5, 11, 6)
    p(cream, x - 4, y - 6, 9, 6)
    p("#613039", x - 3, y - 6, 7, 2)
    p(cream, x + 5, y - 5, 3, 4)
    p(oak, x + 5, y - 4, 2, 2)
    for (let j = 0; j < 3; j++) {
      const d = (t * 6 + j * 4) % 12
      p("#fff3c697", x + Math.sin(d * 0.6) * 2, y - 8 - d, 2, 3)
    }
  }
  function books(x, y, w) {
    for (let j = 0; j < w - 4; j += 5) {
      const h = 9 + ((j * 7 + y) % 7)
      p(["#a8544f", "#72a89a", "#bd9458", "#856499", "#ce7050"][(j / 5 + y) % 5], x + j, y - h, 4, h)
      p(cream, x + j, y - h + 2, 3)
    }
    plank(x - 3, y, w + 6)
  }
  // Keep a view of the live sky through three tall windows.
  const wall = lounge ? "#453450" : desk ? "#493041" : "#6a3c3b"
  p(wall, 0, 0, 151, 108)
  p(wall, 338, 0, 46, 108)
  p(wall, 151, 0, 187, 24)
  p(wall, 151, 88, 187, 20)
  for (let i = 0; i < 384; i += 8) if (i < 151 || i >= 338) p("#ffffff08", i, 0, 3, 108)
  for (let j = 0; j < 3; j++) {
    const x = 151 + j * 62
    p("#ccf3ff16", x, 24, 62, 64)
    for (let k = 0; k < 10; k++) p("#fff5d921", x + 4 + k * 2, 62 - k * 3, 3, 12)
    for (const u of [x, x + 60, x + 30]) p(ink, u, 23, 3, 67)
    p(ink, x, 48, 62, 3)
    p(ink, x, 24, 62, 3)
    p("#ffc98588", x + 3, 27, 1, 60)
  }
  plank(145, 87, 199)
  for (const x of [142, 328]) {
    for (let j = 0; j < 4; j++) p(lounge ? "#786093" : "#ab5453", x + 4 * j, 19, 3, 68 - j * 2)
    p(gold, x - 1, 64, 18, 3)
  }
  for (let j = 0; j < 7; j++) {
    p(["#804641", "#935144", "#854841"][j % 3], 0, 106 + j * 9, 384, 8)
    p("#542f36", 0, 114 + j * 9, 384)
    for (let x = (j % 2) * 27; x < 384; x += 59) {
      p("#582f38", x, 106 + j * 9, 1, 8)
      p("#e99a6244", x + 5, 107 + j * 9, 42)
      p("#54273744", x + 17, 111 + j * 9, 12)
    }
  }
  plank(0, 0, 384)
  p(ink, 0, 6, 384, 5)
  p("#ff995b", 0, 11, 384)
  for (let x = 6; x < 384; x += 19) {
    const y = 14 + Math.round(3 * Math.sin(x / 18))
    p(ink, x, 9, 1, y - 8)
    p(cream, x - 1, y, 3, 4)
    glow(x, y, 8, "#ffbd6099")
  }
  for (let i = 0; i < 5; i++) {
    const j = i * 2
    p([ink, "#ae674f", cream, "#6c404a", lounge ? "#645073" : "#98444b"][i], 129 + j, 122 + i, 224 - j * 2, 37 - i * 2)
  }
  for (let x = 143; x < 342; x += 12)
    for (const y of [130, 151]) {
      p("#eaaf7766", x, y, 5)
      p("#eaaf7766", x + 2, y - 1, 1, 3)
    }
  if (lounge) {
    p(ink, 13, 23, 72, 85)
    p("#372433", 17, 27, 64, 78)
    for (const y of [46, 68, 91]) books(21, y, 54)
    for (let i = 0; i < 5; i++) p(i % 2 ? "#88483c" : "#985445", 88, 53 + i * 11, 52, 10)
    plank(84, 50, 60)
    p(ink, 95, 69, 38, 38)
    p("#461f29", 98, 72, 32, 32)
    for (let i = 0; i < 14; i++) {
      const h = 6 + Math.floor(15 * Math.abs(Math.sin(i * 7 + t * 3)) * Math.sin(i * 0.23))
      p("#e15c32", 100 + 2 * i, 101 - h, 2, h)
      p("#ffbc4a", 100 + 2 * i, 102 - h * 0.65, 2, Math.ceil(h * 0.65))
    }
    plank(90, 104, 48)
    glow(115, 97, 49, "#ff934576")
    plant(96, 50, 12)
    p(ink, 110, 24, 25, 24)
    p("#c08666", 112, 26, 21, 20)
    p("#3e3c65", 114, 28, 17, 16)
    p(cream, 120, 30, 5, 5)
    p("#836098", 114, 39, 17, 5)
    for (const x of [157, 245]) {
      p(ink, x, 88, 85, 38)
      p("#654469", x + 2, 90, 81, 31)
      for (let i = 0; i < 2; i++) {
        p("#966288", x + 4 + i * 39, 92, 37, 20)
        p("#e0969b", x + 4 + i * 39, 93, 37, 2)
      }
      p("#cf8193", x + 3, 109, 79, 9)
      p("#f8aba6", x + 3, 109, 79, 2)
      for (const a of [x, x + 76]) {
        p("#573553", a, 103, 9, 20)
        p("#aa6e86", a, 103, 9, 4)
      }
    }
    lamp(202, 23)
    lamp(284, 23)
  } else {
    p(ink, 11, 23, 122, 57)
    p("#372738", 14, 26, 116, 50)
    p("#bb8050", 46, 26, 55, 34)
    p("#20383d", 48, 28, 51, 30)
    c.textAlign = "center"
    c.font = "bold 9px monospace"
    c.fillStyle = cream
    c.fillText(cafe ? "CAFÉ" : "HOTEL", 73, 41)
    for (let i = 0; i < 3; i++) {
      p("#8bb0a0", 54, 45 + 4 * i, 17 + i * 4)
      p(gold, 89, 45 + 4 * i, 4)
    }
    for (const x of [18, 105])
      for (const y of [42, 60]) {
        for (let j = 0; j < 3; j++) {
          p(j % 2 ? cream : "#cf795c", x + j * 8, y - 8, 6, 8)
          p(gold, x + j * 8, y - 9, 6, 2)
        }
        plank(x - 2, y, 26)
      }
    p(ink, 14, 66, 34, 23)
    p("#b8af9f", 16, 68, 30, 19)
    p("#483942", 18, 74, 25, 12)
    p("#ff9965", 20, 70, 5, 2)
    p("#628783", 28, 70, 12, 2)
    sprite(c, office.atlas, cafe ? 6 : office.paletteFor("lobby"), 75, 104, 0, 1, 2)
    plank(3, 87, 140)
    p(ink, 6, 93, 134, 36)
    p(oak, 8, 93, 130, 32)
    for (let x = 10; x < 136; x += 7) p("#663335", x, 94, 2, 30)
    p(edge, 8, 122, 130, 2)
    if (cafe) {
      cup(31, 86)
      cup(78, 86)
      for (const x of [47, 111]) {
        p(ink, x - 9, 134, 18, 3)
        p("#352338", x - 2, 118, 4, 17)
        p(ink, x - 12, 113, 24, 8)
        p("#b95343", x - 11, 112, 22, 6)
        p("#ff9661", x - 10, 112, 20, 2)
      }
      p(ink, 92, 68, 43, 20)
      p("#58717a", 94, 70, 39, 16)
      for (let i = 0; i < 4; i++) {
        p("#c77e39", 95 + i * 9, 80, 8, 5)
        p("#ffcb77", 97 + i * 9, 78, 5, 4)
      }
      p("#ffffff72", 94, 71, 39, 2)
      p("#ffffff40", 100, 72, 4, 13)
    } else {
      p(gold, 109, 81, 14, 6)
      p(cream, 114, 78, 4, 3)
      for (let i = 0; i < 5; i++) {
        p(edge, 165 + i * 31, 95, 21, 24)
        p(ink, 168 + i * 31, 98, 15, 17)
        p(gold, 179 + i * 31, 107, 2, 2)
      }
    }
    for (const x of [29, 114, 199, 284]) lamp(x, 22)
  }
  plant(357, 115, 35)
  plant(18, 148, 21)
  plant(138, 136, 17)
  if (!desk) {
    for (const x of [180, 220, 264, 304])
      if (cafe) {
        p(ink, x - 2, 116, 5, 16)
        p(ink, x - 10, 131, 21, 3)
        p("#c87251", x - 12, 111, 25, 7)
        p(gold, x - 12, 111, 25, 2)
      }
    people.forEach((person, i) => {
      const x = [180, 220, 264, 304][i],
        y = lounge ? 120 : 127
      const dir = person.habit === "Conversa" ? (i % 2 ? 3 : 2) : 0
      const read = person.habit === "Leitura"
      c.save()
      c.beginPath()
      c.rect(x - 17, y - 64, 34, 58)
      c.clip()
      sprite(c, office.atlas, person.idx, x, y, dir, read ? 5 + (Math.floor(t * 2) % 2) : 1, 2)
      c.restore()
      for (const leg of [-7, 2]) {
        p("#43334a", x + leg, y - 8, 6, 6)
        p(ink, x + leg, y - 3, 7, 4)
        p("#845963", x + leg, y - 3, 5)
      }
      if (read) {
        p("#493246", x - 10, y - 21, 20, 13)
        p(cream, x - 9, y - 20, 18, 10)
        p("#bf8d73", x, y - 20, 1, 10)
        for (const a of [-7, 2]) for (let k = 0; k < 3; k++) p("#875957", x + a, y - 18 + 3 * k, 5)
      }
      if (cafe) cup(x + 7, y - 11 + Math.sin(t * 2 + i) * 3)
      if (person.habit === "Pausa") {
        c.fillStyle = cream
        c.font = "bold 9px monospace"
        c.fillText("z", x + 15, y - 40 + Math.sin(t * 2) * 2)
      }
    })
    for (const x of [199, 284]) {
      p(ink, x - 19, 135, 4, 12)
      p(ink, x + 15, 135, 4, 12)
      plank(x - 24, 129, 48)
      cup(x - 9, 128)
      if (lounge) booksFlat(x + 4, 128)
      else {
        p(cream, x + 2, 126, 15, 2)
        p("#f1ad56", x + 5, 122, 10, 4)
      }
    }
  }
  function booksFlat(x, y) {
    p("#392741", x, y - 6, 17, 6)
    p("#eaaf77", x, y - 5, 15, 3)
    p("#c95c5c", x + 2, y - 8, 16, 3)
  }
  // Sleeping ginger cat in the foreground.
  const y = 149 + Math.round(Math.sin(t * 2))
  p("#412435", 62, 150, 34, 4)
  p("#d4763f", 66, y - 7, 24, 8)
  p("#ffac57", 69, y - 9, 17, 6)
  p("#ffb668", 63, y - 10, 12, 10)
  p("#ffaf62", 63, y - 13, 3, 5)
  p("#ffaf62", 72, y - 13, 3, 5)
  p(ink, 65, y - 6, 3)
  p(ink, 70, y - 6, 3)
  p(cream, 69, y - 3, 3, 2)
  p("#f99549", 87, y - 3, 8, 4)
  p(cream, 94, y - 4, 4, 4)
}
