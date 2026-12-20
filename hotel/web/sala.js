// Keep the original editor and furniture engine. Scope storage and occupancy to this floor.
// This embedded room uses the Hotel's own release notes.
// Embedded IDE panels may deny Web Storage. The room renderer also reads
// this flag during startup, before it begins receiving the Hotel's agents.
try {
  localStorage.setItem("gambiarra-agent:seen", "0.7.5")
} catch {
  // Keep preferences in this frame only. Layouts still use the Hotel API.
  const prefs = new Map([["gambiarra-agent:seen", "0.7.5"]])
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => prefs.get(String(key)) ?? null,
      setItem: (key, value) => {
        prefs.set(String(key), String(value))
      },
      removeItem: (key) => {
        prefs.delete(String(key))
      },
      clear: () => prefs.clear(),
      key: (index) => Array.from(prefs.keys())[index] ?? null,
      get length() {
        return prefs.size
      },
    },
  })
}
const floor = new URLSearchParams(location.search).get("floor")
const css = document.createElement("style")
css.textContent =
  ".absolute.left-10.bottom-76.z-30,.absolute.left-10.right-10.bottom-10.z-30:has(.pixel-panel){display:none!important}"
css.textContent += `
:root[data-theme] .pixel-panel{border-radius:14px;border-width:1px;box-shadow:0 5px 18px #10193222}
:root[data-theme] .pixel-panel button{border-radius:8px}
:root[data-theme=light] .pixel-panel{--color-bg:#f6f9ff;--color-border:#c5d4e9;--color-text:#20354f;--color-text-muted:#4d6584;color:#20354f;background:#f6f9ff}
`
css.textContent += `
html[data-hotel-kit] .pixel-panel{--color-bg:var(--surface);--color-border:var(--border);--color-text:var(--text);--color-text-muted:var(--muted);color:var(--text);background:var(--surface);border-color:var(--border)}
`
document.head.append(css)
// Controles da sala no tom do Hotel e em português. As cores do editor original
// (roxo e azul) passam a vir do tema do Hotel; o que só vale para a extensão
// original some, e a etiqueta de versão do editor também.
css.textContent += `
html[data-hotel-kit]{--color-bg:var(--surface);--color-bg-dark:var(--bg);--color-panel:var(--surface-2);--color-panel-hover:var(--hover);--color-border:var(--border);--color-btn-bg:var(--surface-2);--color-btn-hover:var(--hover);--color-accent:var(--action);--color-accent-bright:var(--action);--color-active-bg:var(--selected);--color-text-on-accent:var(--on-action);--color-text:var(--text);--color-text-solid:var(--text);--color-text-muted:var(--muted);--color-text-muted-solid:var(--muted);--color-status-active:var(--action)}
html[data-hotel-kit]{--color-accent:var(--text);--color-accent-bright:var(--text);--color-text-on-accent:var(--bg);--color-status-active:var(--text)}
html[data-hotel-kit] #root :is(button,.pixel-panel,input,label,select),html[data-hotel-kit] #root :is(button,.pixel-panel) *{font-family:"Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;letter-spacing:0}
html[data-hotel-kit] #root button,html[data-hotel-kit] #root button *{font-size:13px;font-weight:600}
html[data-hotel-kit] .pixel-panel,html[data-hotel-kit] .pixel-panel *{font-size:13px}
html[data-hotel-kit] .pixel-panel :is(h1,h2,h3){font-size:16px;font-weight:600;color:var(--text)}
html[data-hotel-kit]{--vignette:none}
html[data-hotel-kit] #root button{border-radius:8px}
html[data-hotel-kit] #root button[title^="Aproximar"],html[data-hotel-kit] #root button[title^="Afastar"]{border-color:var(--border)}
`
const PT = {
  Layout: "Editar sala",
  Settings: "Ajustes",
  "Export Layout": "Exportar sala",
  "Import Layout": "Importar sala",
  "Sound Notifications": "Sons de aviso",
  "Music Player": "Rádio",
  "Always Show Labels": "Sempre mostrar nomes",
  Furniture: "Móveis",
  Floor: "Piso",
  Walls: "Paredes",
  Pets: "Bichos",
  Erase: "Apagar",
  Mood: "Clima",
  "Show Areas": "Mostrar áreas",
  "Song code": "Código da música",
  Copy: "Copiar",
  Play: "Tocar",
  "Hide player": "Esconder rádio",
  "Bring it back from Settings.": "Volte com ele em Ajustes.",
  Town: "Cidade",
  Route: "Estrada",
  Lab: "Laboratório",
  Night: "Noite",
  Orbit: "Órbita",
  Rain: "Chuva",
  Dawn: "Aurora",
  Arcade: "Fliperama",
  "Zoom in (Ctrl+Scroll)": "Aproximar (Ctrl + roda do mouse)",
  "Zoom out (Ctrl+Scroll)": "Afastar (Ctrl + roda do mouse)",
  "Edit office layout": "Editar a sala",
  "Next tune": "Próxima música",
  Mute: "Silenciar",
  "Mute music": "Silenciar",
  Unmute: "Ativar som",
  "Unmute music": "Ativar som",
  "Play music": "Tocar música",
  "Pause music": "Pausar música",
  Pause: "Pausar",
  "Music settings": "Ajustes do rádio",
  Close: "Fechar",
  "Close agent": "Fechar",
  "New agent": "Novo agente",
  Roster: "Personagens",
  "Launch an agent as one of your characters, or edit them": "Escolher ou editar personagens",
  "Terminal unavailable on this server.": "Terminal indisponível aqui.",
  "Place furniture": "Colocar móveis",
  "Paint floor tiles": "Pintar o piso",
  "Paint walls (click to toggle)": "Pintar paredes (clique para alternar)",
  "Place pets": "Colocar bichos",
  "Erase tiles to void": "Apagar pisos",
  "Paste a song code": "Cole um código de música",
  "Song code to play": "Código da música",
  "The office radio's player, bottom of the office": "O rádio da sala, no canto de baixo",
}
// Opções da extensão original que não fazem nada dentro do Hotel.
const UNUSED = new Set([
  "Watch All Sessions",
  "Instant Detection (Hooks)",
  "Skip Permissions",
  "Show Start Directory",
  "Debug View",
])
const ATTRS = ["title", "aria-label", "placeholder"]
function localize(root) {
  if (!root) return
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walker.currentNode; node; node = walker.nextNode()) {
    if (node.nodeType !== Node.TEXT_NODE) continue
    const text = node.nodeValue.trim()
    const parent = node.parentElement
    if (!text || !parent) continue
    if (PT[text]) node.nodeValue = node.nodeValue.replace(text, PT[text])
    else if (UNUSED.has(text)) (parent.closest("label,button") || parent.parentElement).hidden = true
    else if (/^v\d+(\.\d+)+$/.test(text)) parent.closest("div").hidden = true
    else {
      const mood = text.match(/^(\w+) · /)?.[1]
      if (PT[mood]) node.nodeValue = node.nodeValue.replace(mood, PT[mood])
    }
  }
  const elements = root.nodeType === Node.ELEMENT_NODE ? [root, ...root.querySelectorAll("*")] : []
  for (const el of elements) {
    for (const name of ATTRS) {
      const value = el.getAttribute(name)
      if (value && PT[value]) el.setAttribute(name, PT[value])
    }
    if (el.getAttribute("placeholder") === "Absolute asset directory path") el.parentElement.hidden = true
  }
}
new MutationObserver((records) => {
  for (const record of records) {
    if (record.type === "childList") record.addedNodes.forEach((n) => localize(n.nodeType === 1 ? n : n.parentElement))
    else localize(record.type === "characterData" ? record.target.parentElement : record.target)
  }
}).observe(document.documentElement, {
  subtree: true,
  childList: true,
  characterData: true,
  attributes: true,
  attributeFilter: ATTRS,
})
addEventListener("DOMContentLoaded", () => localize(document.body))
// Match each newly spawned actor to its Hotel atlas variant. The room
// renderer stores six base profiles plus alternate clothing separately.
let arrivals = []
const awayNotice = document.createElement("span")
awayNotice.setAttribute("role", "status")
awayNotice.style.cssText =
  "position:fixed;top:56px;left:50%;transform:translateX(-50%);z-index:25;padding:6px 12px;border-radius:999px;background:var(--surface,#201926);border:1px solid var(--border,#31353e);color:var(--muted,#c7cbd3);font:600 12px 'Segoe UI',system-ui,sans-serif;box-shadow:0 4px 14px #0003;pointer-events:none"
// Personagens próprios do Hotel (art/cast.png, o mesmo atlas do prédio). A sala aceita figuras extras
// depois dos seus perfis-base, no mesmo formato: 8 quadros de 16x32 para baixo, cima e direita.
const castURL = new URL("art/cast.png", document.currentScript?.src || location.href).href
let baseProfiles = null,
  castSent = false,
  castCount = 15
const castSprites = new Promise((resolve) => {
  const image = new Image()
  image.onload = () => {
    try {
      const canvas = document.createElement("canvas")
      canvas.width = image.width
      canvas.height = image.height
      const pen = canvas.getContext("2d", { willReadFrequently: true })
      pen.drawImage(image, 0, 0)
      const data = pen.getImageData(0, 0, image.width, image.height).data
      const hex = (n) => n.toString(16).padStart(2, "0")
      const color = (i) =>
        data[i + 3] < 2
          ? ""
          : ("#" + hex(data[i]) + hex(data[i + 1]) + hex(data[i + 2])).toUpperCase() +
            (data[i + 3] >= 255 ? "" : hex(data[i + 3]).toUpperCase())
      const people = []
      for (let k = 0; k < Math.floor(image.height / 128); k++) {
        const set = { down: [], up: [], right: [] }
        ;["down", "up", "right"].forEach((dir, r) => {
          for (let f = 0; f < 8; f++) {
            const frame = []
            for (let y = 0; y < 32; y++) {
              const row = []
              for (let x = 0; x < 16; x++) row.push(color((((4 * k + r) * 32 + y) * image.width + f * 16 + x) * 4))
              frame.push(row)
            }
            set[dir].push(frame)
          }
        })
        people.push(set)
      }
      resolve(people)
    } catch {
      resolve(null)
    }
  }
  image.onerror = () => resolve(null)
  image.src = castURL
})
window.addEventListener(
  "message",
  (event) => {
    if (event.source !== window) return
    const type = event.data?.type
    if (type === "characterProfilesLoaded")
      baseProfiles = Array.isArray(event.data.profiles) ? event.data.profiles.length : null
    if (type === "characterSpritesLoaded" && !event.data.hotelCast) {
      // Troca a lista vazia da sala pelo elenco do Hotel assim que o atlas carregar.
      castSprites.then((people) => {
        if (!people || !baseProfiles) return
        castSent = true
        castCount = people.length
        window.dispatchEvent(
          new MessageEvent("message", {
            data: { type: "characterSpritesLoaded", characters: people, hotelCast: true },
            source: window,
            origin: location.origin,
          }),
        )
      })
    }
    if (type !== "agentCreated" || !arrivals.length) return
    const { palette } = arrivals.shift()
    if (castSent) {
      event.data.palette = baseProfiles + (palette % castCount)
      event.data.repeat = 0
    } else {
      event.data.palette = palette % 6
      event.data.repeat = Math.floor(palette / 6)
    }
  },
  true,
)
const baseFetch = window.fetch.bind(window)
window.fetch = async (url, opts = {}) => {
  if (url === "/layout") return baseFetch("/andar", { ...opts, headers: { ...opts.headers, "X-Sala": floor } })
  if (url === "/sessoes") {
    const rows = parent.hotelGuests(floor)
    const visible = new Set((window.hotelAgents || []).map((a) => a.session))
    arrivals = rows.filter((row) => !visible.has(row.session))
    const label = { cafe: "Na cafeteria", rest: "Em descanso", meeting: "Em reunião" }[parent.hotelAway(floor)]
    if (!awayNotice.isConnected) document.body.append(awayNotice)
    awayNotice.hidden = !!rows.length || !label
    if (!awayNotice.hidden)
      awayNotice.textContent = [parent.hotelProfiles?.[floor]?.name, label].filter(Boolean).join(" · ")
    return Response.json(rows)
  }
  if (url === "/prompt") {
    const { session, message } = JSON.parse(opts.body)
    try {
      return Response.json(await parent.hotelPrompt(floor, session, message))
    } catch (e) {
      return Response.json({ error: e.message }, { status: 400 })
    }
  }
  return baseFetch(url, opts)
}
window.addEventListener("ga-sessions", (e) => {
  window.hotelAgents = e.detail
})

window.addEventListener("ga-agent-select", (e) => {
  const agent = window.hotelAgents?.find((a) => a.agentId === e.detail)
  if (agent) {
    const doc = parent.document,
      team = doc.getElementById("exec-team")
    team.value = ["lobby", "maestro"].includes(floor) ? "__chefe__" : "@" + floor
    team.dispatchEvent(new Event("input", { bubbles: true }))
    const mode = doc.getElementById("exec-mode")
    if (!["lobby", "maestro", "engenheiro"].includes(floor) && parent.hotelProfiles?.[floor]?.role !== "engenheiro")
      mode.value = "read"
    mode.dispatchEvent(new Event("change"))
    if (agent.target) parent.hotelSelect(agent.target)
    doc.getElementById("exec-prompt").focus()
  }
})

// The room renderer supplies the current layout, walkable tiles and camera.
// Never persist a break in the layout or create artificial agent sessions.
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)")
const breaks = [
  { kind: "coffee", match: /COFFEE|MUG|WATER/, label: "Café" },
  { kind: "chat", match: /TABLE|SOFA/, label: "Conversa" },
  { kind: "rest", match: /SOFA|BENCH|CUSHION/, label: "Zzz" },
  { kind: "read", match: /BOOK|BOARD|PAINTING/, label: "Leitura" },
  { kind: "plant", match: /PLANT/, label: "Regando" },
]
let outing,
  nextBreak = performance.now() + 2300,
  rotation = 0
const range = (a, b) => Math.abs(a.col - b.col) + Math.abs(a.row - b.row)
function pauseSocial() {
  outing = null
  nextBreak = performance.now() + 6000
}
document.addEventListener("pointerdown", pauseSocial, true)
document.addEventListener("visibilitychange", pauseSocial)
function gather(room, now) {
  nextBreak = now + 4000
  const idle = (window.hotelAgents || [])
    .filter((a) => a.activity === "repouso")
    .map((a) => room.characters.get(a.agentId))
    .filter((c) => c && !c.isActive && !c.matrixEffect && c.state !== "walk" && room.selectedAgentId !== c.id)
  if (!idle.length) return
  const layout = room.getLayout()
  const preference = { Leitor: "read", Barista: "coffee", Sociável: "chat", Tranquilo: "rest" }[
    parent.hotelProfiles?.[floor]?.habit
  ]
  for (let i = 0; i < breaks.length + 1; i++) {
    const activity =
      i === 0 && preference ? breaks.find((b) => b.kind === preference) : breaks[rotation++ % breaks.length]
    if (activity.kind === "chat" && idle.length < 2) continue
    const furniture = layout.furniture.filter((f) => activity.match.test(f.type))
    if (!furniture.length) continue
    const target = furniture[Math.floor(Math.random() * furniture.length)]
    const spots = room.walkableTiles.filter(
      (tile) =>
        range(tile, target) <= 4 &&
        !Array.from(room.characters.values()).some((c) => c.tileCol === tile.col && c.tileRow === tile.row),
    )
    spots.sort((a, b) => range(a, target) - range(b, target))
    const party = []
    const count = activity.kind === "chat" ? 3 : activity.kind === "coffee" ? 2 : 1
    const shift = Math.floor(rotation / breaks.length) % idle.length
    for (const actor of [...idle.slice(shift), ...idle.slice(0, shift)]) {
      const spot = spots.find(
        (tile) =>
          !party.some((p) => p.spot === tile) &&
          (!party.length || range(party[0].spot, tile) <= 2) &&
          room.walkToTile(actor.id, tile.col, tile.row),
      )
      if (spot) party.push({ actor, spot })
      if (party.length === count) break
    }
    if (!party.length) continue
    if (activity.kind === "chat" && party.length === 1) return
    outing = { activity, party, target, layout, started: now, arrived: 0 }
    return
  }
}
function socialBadge(ctx, x, y, zoom, label) {
  const scale = Math.max(1.4, Math.min(zoom, 3))
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  ctx.scale(scale, scale)
  ctx.font = "bold 7px system-ui"
  const half = Math.ceil(ctx.measureText(label).width / 2) + 3
  ctx.fillStyle = "#3f2929"
  ctx.fillRect(-half - 1, -12, 2 * half + 2, 12)
  ctx.fillStyle = "#fff0c9"
  ctx.fillRect(-half, -11, 2 * half, 10)
  ctx.fillRect(-2, -1, 4, 2)
  ctx.fillRect(-1, 1, 2, 1)
  ctx.fillStyle = "#62372b"
  ctx.textAlign = "center"
  ctx.fillText(label, 0, -3)
  ctx.restore()
}
// Janelas na parede do fundo: mostram o canal e a cidade do prédio, na hora certa do dia. Ficam nos
// trechos de parede sem quadro, relógio ou estante. Móveis do chão e quem passa perto ficam na frente.
let windowPlan = null
function planWindows(room, view) {
  const layout = room.getLayout()
  if (
    windowPlan &&
    windowPlan.layout === layout &&
    windowPlan.furniture === room.furniture &&
    windowPlan.view === view.key
  )
    return windowPlan
  const { cols, rows, tiles } = layout
  const tile = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows ? 255 : tiles[r * cols + c])
  const floor = (t) => t !== 0 && t !== 255
  const items = room.furniture || []
  const pixel = (f, x, y) => {
    const row = f.sprite?.[y - f.y]
    if (!row) return ""
    const col = x - f.x
    return col < 0 || col >= row.length ? "" : row[f.mirrored ? row.length - 1 - col : col]
  }
  const covers = (f, x0, y0, w, h) => {
    const height = f.sprite?.length || 0,
      width = f.sprite?.[0]?.length || 0
    if (f.x >= x0 + w || f.x + width <= x0 || f.y >= y0 + h || f.y + height <= y0) return false
    for (let y = Math.max(y0, f.y); y < Math.min(y0 + h, f.y + height); y++)
      for (let x = Math.max(x0, f.x); x < Math.min(x0 + w, f.x + width); x++) if (pixel(f, x, y)) return true
    return false
  }
  const windows = []
  for (let r = 1; r < rows - 1; r++) {
    // Cada parede contínua ganha até uma janela a cada 5 pisos, espaçadas por igual.
    let run = [],
      found = [],
      length = 0
    const place = () => {
      if (run.length) {
        const count = run.length === 1 ? 1 : Math.floor((run.length + 1) / 3)
        const w = run.length === 1 ? 16 : 32
        const used = count * w + (count - 1) * 16
        let x = run[0] * 16 + Math.floor((run.length * 16 - used) / 2)
        for (let k = 0; k < count; k++, x += w + 16) found.push({ x, y: (r - 1) * 16, w, r })
      }
      run = []
    }
    const close = () => {
      place()
      const max = Math.ceil(length / 5)
      if (found.length <= max) windows.push(...found)
      else
        for (let k = 0; k < max; k++)
          windows.push(found[Math.round(max === 1 ? (found.length - 1) / 2 : (k * (found.length - 1)) / (max - 1))])
      found = []
      length = 0
    }
    for (let c = 0; c <= cols; c++) {
      // Parede do fundo: piso embaixo e parede (não piso) dos dois lados. Ponta de divisória não conta.
      const wall =
        c < cols && tile(c, r) === 0 && floor(tile(c, r + 1)) && !floor(tile(c - 1, r)) && !floor(tile(c + 1, r))
      if (!wall) {
        close()
        continue
      }
      length++
      // Quadro, relógio ou estante na parede ocupa o trecho; planta de chão não.
      const free = !items.some((f) => f.zY <= (r + 1) * 16 + 0.5 && covers(f, c * 16, (r - 1) * 16, 16, 24))
      if (free) run.push(c)
      else place()
    }
  }
  // Camada pronta em pixels da sala: janela, vista, peitoril e o que fica na frente do vidro.
  const layer = document.createElement("canvas")
  layer.width = cols * 16
  layer.height = rows * 16
  const pen = layer.getContext("2d")
  const P = (x, y, w, h, c) => {
    pen.fillStyle = c
    pen.fillRect(x, y, w, h)
  }
  const glow = view.twilight ? "#ffb07a" : view.day ? "#fff4dc" : "#a9b8ff"
  for (const { x, y, w, r } of windows) {
    const g = pen.createLinearGradient(0, (r + 1) * 16, 0, (r + 4) * 16)
    g.addColorStop(0, glow + (view.day ? "22" : "14"))
    g.addColorStop(1, glow + "00")
    pen.fillStyle = g
    pen.beginPath()
    pen.moveTo(x + 2, (r + 1) * 16)
    pen.lineTo(x + w - 2, (r + 1) * 16)
    pen.lineTo(x + w + 6, (r + 4) * 16)
    pen.lineTo(x + 6, (r + 4) * 16)
    pen.closePath()
    pen.fill()
    P(x + 1, y + 3, w - 2, 18, "#0d0e10")
    P(x + 2, y + 4, w - 4, 16, "#8a6d43")
    P(x + 2, y + 4, w - 4, 1, "#e8cf98")
    pen.drawImage(view.canvas, x + 3, view.quay - 13, w - 6, 13, x + 3, y + 5, w - 6, 13)
    // Caixilho e topo escalonado, como a coroa do prédio
    P(x + 3, y + 9, w - 6, 1, "#c9a46f")
    if (w > 16) (P(x + 15, y + 5, 2, 13, "#c9a46f"), P(x + 15, y + 5, 1, 13, "#e8cf98"))
    P(x + w / 2 - 5, y + 1, 10, 2, "#0d0e10")
    P(x + w / 2 - 4, y + 1, 8, 1, "#8a6d43")
    P(x + w / 2 - 4, y + 2, 8, 1, "#c9a46f")
    P(x + w / 2 - 2, y, 4, 1, "#c9a46f")
    P(x + 5, y + 14, 1, 1, "#ffffff38")
    P(x + 6, y + 13, 1, 1, "#ffffff38")
    P(x + 7, y + 12, 1, 1, "#ffffff28")
    P(x, y + 20, w, 1, "#c9a46f")
    P(x, y + 21, w, 1, "#5a4630")
    for (const f of items) {
      if (f.zY <= (r + 1) * 16 + 0.5 || !covers(f, x, y, w, 22)) continue
      for (let py = y; py < y + 22; py++)
        for (let px = x; px < x + w; px++) {
          const color = pixel(f, px, py)
          if (color) P(px, py, 1, 1, color)
        }
    }
  }
  const work = document.createElement("canvas")
  work.width = layer.width
  work.height = layer.height
  windowPlan = { layout, furniture: room.furniture, view: view.key, windows, layer, work }
  return windowPlan
}
function drawWindows(room, ctx, left, top, zoom) {
  const view = parent.hotelWindowView?.(room.getLayout().cols * 16)
  if (!view) return
  const plan = planWindows(room, view)
  if (!plan.windows.length) return
  const pen = plan.work.getContext("2d")
  pen.clearRect(0, 0, plan.work.width, plan.work.height)
  pen.drawImage(plan.layer, 0, 0)
  // Quem está perto da parede continua na frente da janela, com balão e tudo.
  for (const ch of room.characters.values()) pen.clearRect(Math.round(ch.x) - 9, Math.round(ch.y) - 46, 18, 56)
  ctx.save()
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(plan.work, left, top, plan.work.width * zoom, plan.work.height * zoom)
  ctx.restore()
}

const socialFrame = (room, ctx, left, top, zoom, editing) => {
  if (editing || document.hidden || reducedMotion.matches) {
    if (outing) pauseSocial()
    return
  }
  const now = performance.now()
  if (!outing) {
    if (now >= nextBreak) gather(room, now)
    return
  }
  const { party, activity, target, layout, started } = outing
  if (
    layout !== room.getLayout() ||
    now - started > 20000 ||
    party.some(
      ({ actor }) =>
        actor.isActive ||
        room.characters.get(actor.id) !== actor ||
        actor.matrixEffect ||
        actor.id === room.selectedAgentId,
    )
  ) {
    pauseSocial()
    return
  }
  const ready = party.filter(
    ({ actor, spot }) => actor.state === "idle" && actor.tileCol === spot.col && actor.tileRow === spot.row,
  )
  for (const { actor } of ready) actor.wanderTimer = 2
  if (ready.length !== party.length) return
  if (!outing.arrived) outing.arrived = now
  const elapsed = (now - outing.arrived) / 1000
  if (elapsed > 6) {
    pauseSocial()
    for (const { actor } of party) if (actor.seatId) room.sendToSeat(actor.id)
    return
  }
  const speaker = Math.floor(elapsed / 1.5) % party.length
  party.forEach(({ actor, spot }, index) => {
    const other =
      activity.kind === "chat" && party.length > 1
        ? party[index === speaker ? (index + 1) % party.length : speaker].spot
        : target
    const dx = other.col - spot.col,
      dy = other.row - spot.row
    actor.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 1) : dy > 0 ? 0 : 3
    const x = left + actor.x * zoom,
      y = top + actor.y * zoom
    if (speaker === index) {
      const label =
        activity.kind === "chat"
          ? ["Oi!", "Tudo bem?", "Tudo!", "Até já!"][Math.floor(elapsed / 1.5) % 4]
          : activity.label
      // Draw above the nearest head to avoid covering a teammate in the row behind.
      const highest = Math.min(...party.filter((p) => Math.abs(p.actor.x - actor.x) < 20).map((p) => p.actor.y))
      socialBadge(ctx, x, top + (highest - 25) * zoom, zoom, label)
    }
    if (activity.kind === "coffee" || activity.kind === "plant") {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(zoom, zoom)
      const sip = activity.kind === "coffee" && Math.sin(elapsed * 3) > 0
      ctx.fillStyle = activity.kind === "coffee" ? "#ffce7a" : "#74c9e2"
      ctx.fillRect(3, sip ? -13 : -10, 5, 4)
      ctx.fillRect(8, sip ? -12 : -9, 1, 2)
      ctx.fillStyle = activity.kind === "coffee" ? "#fff0d5" : "#8adeff"
      for (let k = 0; k < 3; k++) {
        if (activity.kind === "coffee")
          ctx.fillRect(5 + Math.round(Math.sin(elapsed * 3 + k)), (sip ? -14 : -11) - k, 1, 1)
        else ctx.fillRect(8 + k, -8 + Math.floor((elapsed * 6 + k) % 5), 1, 1)
      }
      ctx.restore()
    }
  })
}
window.hotelSocialFrame = (room, ctx, left, top, zoom, editing) => {
  if (!editing)
    try {
      drawWindows(room, ctx, left, top, zoom)
    } catch {
      // Sem a vista do prédio, a sala segue sem janelas.
    }
  socialFrame(room, ctx, left, top, zoom, editing)
}

// Ao abrir, a sala ganha o maior zoom inteiro que cabe na área visível. Depois
// disso, o zoom é de quem usa (+ e −).
let fitted = false
async function fitRoom(layout) {
  if (fitted || !layout?.cols || !layout?.rows) return
  fitted = true
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const label = () =>
    [...document.querySelectorAll("#root span")].find((s) => /^\d+(\.\d+)?x$/.test(s.textContent.trim()))
  const button = (name) => document.querySelector(`#root button[title^="${name}"]`)
  for (let i = 0; i < 50 && !(label() && button("Aproximar") && document.querySelector("#root canvas")); i++)
    await wait(100)
  const canvas = document.querySelector("#root canvas")
  if (!canvas || !label()) return
  // Mede só a parte ocupada da planta; o vazio em volta (tile 255) não conta.
  let [left, top, right, bottom] = [layout.cols, layout.rows, -1, -1]
  layout.tiles?.forEach((t, i) => {
    if (t === 255) return
    const col = i % layout.cols,
      row = Math.floor(i / layout.cols)
    ;[left, top, right, bottom] = [Math.min(left, col), Math.min(top, row), Math.max(right, col), Math.max(bottom, row)]
  })
  if (right < 0) return
  const tile = 16 * (devicePixelRatio || 1)
  const width = (canvas.width - 40) / ((right - left + 1) * tile)
  const height = (canvas.height - 170 * (devicePixelRatio || 1)) / ((bottom - top + 1) * tile)
  const target = Math.min(6, Math.floor(Math.min(width, height)))
  for (let step = 0; step < 8; step++) {
    const zoom = parseFloat(label().textContent)
    if (!zoom || zoom >= target) break
    button("Aproximar")?.click()
    await wait(60)
  }
}
const roomFetch = window.fetch
window.fetch = async (url, opts = {}) => {
  const res = await roomFetch(url, opts)
  if (url === "/layout" && !opts.body && res.ok)
    res
      .clone()
      .json()
      .then(fitRoom)
      .catch(() => {})
  return res
}
