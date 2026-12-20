// Prédio, Maestro Orbital e Sala (portado de characters.ts + tileMap.ts)

import { world, amenities, palettes } from "./life.js"
import { trim, venue, sprite } from "./village.js"
import { needsReview } from "./delivery.js"

// Índices em art/cast.png (gerado por hotel/arte/gen_cast.py). A primeira figura de cada função é a
// padrão; as outras entram quando mais de um especialista trabalha no mesmo andar.
const ROLE_CAST = {
  lobby: [12, 13],
  planejador: [2],
  analista: [3],
  arquiteto: [5],
  engenheiro: [7, 8],
  devops: [9, 10],
  revisor: [11],
}
const EXTRA_CAST = [1, 4, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]
const TOWER_W = 164
const TOWER_H = 348
const FLOOR_TOP = 29
const FLOOR_STEP = 34
const FLOOR_COUNT = 8
const DOOR_TIME = 0.18
const WALK_IN_TIME = 0.78
const STOP_TIME = DOOR_TIME + WALK_IN_TIME + 0.12
const TOWER_LEFT = 28
const TOWER_RIGHT = 135

const TILE_SIZE = 16
const COLS = 18
const ROWS = 11
const ORIGIN_X = 17
const ORIGIN_Y = 39

const WALK_SPEED = 48.0
const WALK_FRAME_DUR = 0.15
const TYPE_FRAME_DUR = 0.3
const WANDER_PAUSE_MIN = 1.5
const WANDER_PAUSE_MAX = 7.0
const SEAT_REST_MIN = 6.0
const SEAT_REST_MAX = 15.0

const DOWN = 0,
  UP = 1,
  RIGHT = 2,
  LEFT = 3

const BLOCKED = new Set([
  ...[1, 2, 3].flatMap((r) => [1, 2, 3, 5, 6, 7, 9, 10, 11].map((c) => `${c},${r}`)),
  ...[6, 7].flatMap((r) => [1, 2, 3, 5, 6, 7, 9, 10, 11].map((c) => `${c},${r}`)),
  ...[1, 2, 3, 4, 7, 8, 9].map((r) => `13,${r}`),
  "14,1",
  "14,2",
  ...[3, 4, 5, 6, 7].flatMap((r) => [15, 16].map((c) => `${c},${r}`)),
  "17,9",
  "17,10",
  "0,9",
  "0,10",
])

const WALKABLE = []
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    if (!BLOCKED.has(`${c},${r}`)) WALKABLE.push([c, r])
  }
}

const SEAT_TILES = [
  [2, 4],
  [6, 4],
  [10, 4],
  [2, 9],
  [6, 9],
  [10, 9],
]

const READING_TOOLS = new Set([
  "read",
  "read_file",
  "grep",
  "glob",
  "list",
  "view_file",
  "find_by_name",
  "grep_search",
  "search",
])

// Geometry and pixel stamps from Agents Hotel's ThoughtPuff.tsx.
const PUFF_STAMPS = {
  "Hmm…": [".......", ".......", ".....ii", "..ii.ii", "i.ii...", "i......", "......."],
  Editando: [".....rr", "....irr", "...iai.", "..iai..", ".iai...", ".ai....", "ii....."],
  Lendo: [".......", "iii.iii", "iaiiiai", "iaaiaai", "iaaiaai", "iiiiiii", "...i..."],
  Buscando: [".iii...", "ia..i..", "i...i..", "i...i..", ".iiii..", ".....ii", "......i"],
  Rodando: ["iiiiiii", "irrrrri", "ii....i", "i.i...i", "ii..aai", "i.....i", "iiiiiii"],
  Ativo: ["..ii...", ".iaai..", "..ii...", ".iiii..", "iaaaai.", "iiiiii.", "......."],
  "Oi!": [".......", ".rr.rr.", "rrrrrrr", "rrrrrrr", ".rrrrr.", "..rrr..", "...r..."],
  Erro: ["..rr...", "..rr...", "..rr...", "..rr...", ".......", "..rr...", "......."],
}
const PUFF_COLORS = ["#514354", "#dac6bb", "#fff4d9"]
const PUFF_BODY = [
  "M6 0h5v1h4v1h2v2h2v2h1v4h-2v2h-3v1H6v-1H3v-1H1V9H0V5h2V3h3V1h1zM4 13h4v3H4zM1 16h2v2H1z",
  "M6 2h6v1h4v2h2v2h1v2h-2v2h-3v1H7v-1H4v-1H2V6h1V4h3zM5 14h2v1H5z",
  "M7 1h3v1h4v1h2v2h2v3h-2v2h-3v1H7v-1H4V9H2V6h1V4h3V2h1z",
].map((d) => new Path2D(d))
const PUFF_CAP = [
  "M14 1h2v1h1v2h2v2h1v4h-2v2h-3v1h-1z",
  "M14 2h2v2h1v1h1v2h1v2h-2v2h-3z",
  "M14 2h1v1h1v2h2v3h-2v2h-2z",
].map((d) => new Path2D(d))

function drawThoughtPuff(ctx, x, y, tool, symbol) {
  const t = typeof tool === "string" ? tool.toLowerCase() : ""
  const caption =
    symbol === "hello"
      ? "Oi!"
      : symbol
        ? "Erro"
        : !t
          ? "Hmm…"
          : /search|grep|glob|find/.test(t)
            ? "Buscando"
            : READING_TOOLS.has(t)
              ? "Lendo"
              : /edit|write|patch/.test(t)
                ? "Editando"
                : /shell|bash|run|terminal/.test(t)
                  ? "Rodando"
                  : "Ativo"
  ctx.save()
  ctx.translate(Math.round(x - 8), Math.round(y - 27))
  ctx.scale(1.6, 1.6)
  ctx.font = "5.2px 'Segoe UI', sans-serif"
  const extra = Math.ceil(ctx.measureText(caption).width) + 2
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, 14, 18)
  ctx.clip()
  PUFF_BODY.forEach((path, i) => {
    ctx.fillStyle = PUFF_COLORS[i]
    ctx.fill(path)
  })
  ctx.restore()
  PUFF_COLORS.forEach((color, i) => {
    ctx.fillStyle = color
    ctx.fillRect(14, i ? 2 : 1, extra, [12, 10, 9][i])
    ctx.save()
    ctx.translate(extra, 0)
    ctx.fill(PUFF_CAP[i])
    ctx.restore()
  })
  ctx.textAlign = "left"
  ctx.textBaseline = "middle"
  ctx.fillStyle = PUFF_COLORS[0]
  ctx.fillText(caption, 14.5, 7)
  PUFF_STAMPS[caption].forEach((line, dy) =>
    [...line].forEach((pixel, dx) => {
      if (pixel === ".") return
      ctx.fillStyle = { i: "#554352", a: "#d99c52", r: "#c47479" }[pixel]
      ctx.fillRect(6 + dx, 3 + dy, 1, 1)
    }),
  )
  ctx.restore()
}

function toolBadge(tool) {
  if (typeof tool !== "string" || !tool) return null
  const t = tool.toLowerCase()
  if (READING_TOOLS.has(t)) return { reading: true, label: "Lendo" }
  if (t.includes("bash") || t.includes("shell") || t.includes("run")) return { reading: false, label: "Executando" }
  if (t.includes("task")) return { reading: false, label: "Delegando" }
  if (t.includes("edit") || t.includes("write")) return { reading: false, label: "Editando" }
  return { reading: false, label: "Em ação" }
}

// Fonte bitmap 3x5: letras nítidas em qualquer escala, sem antialias.
const PIXEL_FONT = {
  A: "010101111101101",
  B: "110101110101110",
  C: "011100100100011",
  D: "110101101101110",
  E: "111100110100111",
  F: "111100110100100",
  G: "011100101101011",
  H: "101101111101101",
  I: "111010010010111",
  J: "001001001101010",
  K: "101101110101101",
  L: "100100100100111",
  M: "101111111101101",
  N: "110101101101101",
  O: "010101101101010",
  P: "110101110100100",
  Q: "010101101110011",
  R: "110101110101101",
  S: "011100010001110",
  T: "111010010010010",
  U: "101101101101111",
  V: "101101101101010",
  W: "101101111111101",
  X: "101101010101101",
  Y: "101101010010010",
  Z: "111001010100111",
  " ": "000000000000000",
  "-": "000000111000000",
}
function drawPixelText(ctx, text, cx, y, s, color, shadow) {
  const chars = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split("")
  const x0 = Math.round(cx - ((chars.length * 4 - 1) * s) / 2)
  for (const [pass, c] of [
    [1, shadow],
    [0, color],
  ]) {
    if (!c) continue
    ctx.fillStyle = c
    chars.forEach((ch, i) => {
      const g = PIXEL_FONT[ch] || PIXEL_FONT[" "]
      for (let p = 0; p < 15; p++) {
        if (g[p] === "1")
          ctx.fillRect(x0 + (i * 4 + (p % 3) + pass) * s, Math.round(y) + (Math.floor(p / 3) + pass) * s, s, s)
      }
    })
  }
}

function tileCenter(c, r) {
  return [ORIGIN_X + c * TILE_SIZE, ORIGIN_Y + r * TILE_SIZE]
}

function findPath(sc, sr, ec, er) {
  if (sc === ec && sr === er) return []
  if (BLOCKED.has(`${ec},${er}`) || ec < 0 || ec >= COLS || er < 0 || er >= ROWS) return []
  const visited = new Set([`${sc},${sr}`])
  const parent = new Map()
  const queue = [[sc, sr]]
  while (queue.length) {
    const [cc, cr] = queue.shift()
    if (cc === ec && cr === er) {
      const path = []
      let cur = `${ec},${er}`
      while (cur !== `${sc},${sr}`) {
        const [pc, pr] = cur.split(",").map(Number)
        path.unshift([pc, pr])
        cur = parent.get(cur)
      }
      return path
    }
    for (const [dc, dr] of [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ]) {
      const nc = cc + dc,
        nr = cr + dr
      const k = `${nc},${nr}`
      if (visited.has(k) || nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS || BLOCKED.has(k)) continue
      visited.add(k)
      parent.set(k, `${cc},${cr}`)
      queue.push([nc, nr])
    }
  }
  return []
}

function hashId(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

// Janelas da parede de cada sala (x da moldura, em pixels da arte de 312x208), uma de cada lado da placa.
const ROOM_WINDOWS = [78, 218]

export class OfficeCanvas {
  constructor(canvas, { onEnterFloor, onSelectAgent, onLiftChange }) {
    this.canvas = canvas
    this.ctx = canvas.getContext("2d")
    this.onEnterFloor = onEnterFloor
    this.onSelectAgent = onSelectAgent

    this.floors = {}
    this.order = []
    this._rawSessions = []
    this.sessions = []
    this.role = null
    this.selectedId = null
    this.hoveredHit = null
    this.cast = new Map()
    this.actors = new Map()
    this.hitboxes = []
    this.zoom = this.targetZoom = 1
    this.lastTime = performance.now()
    this.elapsed = 0
    this.run = null
    this.squad = null
    this.onLiftChange = onLiftChange
    this.waiting = new Map()
    this.dispatched = new Set()
    this.weather = "auto"
    this.attention = false
    this.highlightRole = null
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)")
    this.chefeCast = 0 // o Maestro de fraque
    this._chefe = {
      x: 156,
      y: 132,
      state: "sit",
      dir: DOWN,
      frame: 7,
      frameTimer: 0,
      pauseTimer: 3.5,
      waypoints: [],
    }

    this.imgs = {}
    for (const name of [
      "tower",
      "office",
      "penthouse",
      "extension",
      "working",
      "working0",
      "working1",
      "working2",
      "motion",
      "guest0",
      "room_devops",
      "room_revisor",
      "room_engenheiro",
      "room_arquiteto",
      "room_analista",
      "room_planejador",
      "room_lobby",
      "ext_0",
      "ext_1",
      "ext_2",
      "tower_nanquim",
      "cast",
      "andar_engenheiro",
      "andar_revisor",
      "andar_devops",
      "andar_arquiteto",
      "andar_analista",
      "andar_planejador",
      "andar_maestro",
      "andar_lobby",
    ]) {
      const im = new Image()
      im.src = `./art/${name}.png`
      this.imgs[name] = im
    }

    this._bindEvents()
    this._loop = this._loop.bind(this)
    this._wake = () => {
      clearTimeout(this._timer)
      if (!this._raf && !document.hidden) this._raf = requestAnimationFrame(this._loop)
    }
    this._size = new ResizeObserver(this._wake)
    this._size.observe(canvas)
    this._theme = new MutationObserver(this._wake)
    this._theme.observe(document.documentElement, {
      attributeFilter: ["data-oc-static", "data-theme", "data-hotel-kit"],
    })
    document.addEventListener("visibilitychange", this._wake)
    this.reducedMotion.addEventListener("change", this._wake)
    for (const image of Object.values(this.imgs)) image.onload = this._wake
    this._wake()
  }

  destroy() {
    clearTimeout(this._timer)
    cancelAnimationFrame(this._raf)
    this._size.disconnect()
    this._theme.disconnect()
    document.removeEventListener("visibilitychange", this._wake)
    this.reducedMotion.removeEventListener("change", this._wake)
    for (const image of Object.values(this.imgs)) image.onload = null
  }

  // Personagens próprios do Hotel (art/cast.png). O atlas antigo fica como reserva.
  get atlas() {
    const cast = this.imgs.cast
    return cast?.complete && cast.naturalWidth ? cast : this.imgs.motion
  }

  // Quantas figuras o atlas tem (4 linhas de 32 px cada); o atlas reserva tem 15.
  get castSize() {
    return Math.max(1, Math.floor(this.atlas.naturalHeight / 128) || 15)
  }

  // Recebe todas as execuções (inclusive as encerradas). Quando uma execução que estava ativa termina:
  // todos os testes passando = fogos no telhado; algum teste falhando = Qualidade pisca por 2 minutos.
  noteRuns(runs) {
    const live = new Set(runs.filter((r) => r.active).map((r) => r.id))
    for (const id of this._live || []) {
      if (live.has(id)) continue
      const run = runs.find((r) => r.id === id)
      if (!run) continue
      const checks = run.checks || []
      const passed =
        checks.length > 0 &&
        checks.every((c) => ["passed", "skipped"].includes(c.status)) &&
        checks.some((c) => c.status === "passed")
      if (passed && !run.error && !needsReview(run)) this.fireworksAt = this.elapsed
      this.failedUntil = checks.some((c) => c.status === "failed") ? performance.now() + 120000 : 0
      this._wake()
    }
    this._live = live
  }

  setQueue(count) {
    const next = Math.max(0, Math.min(5, count | 0))
    if (next !== this.queueCount) {
      this.queueCount = next
      this._wake()
    }
  }

  get still() {
    return this.reducedMotion.matches || document.documentElement.hasAttribute("data-oc-static")
  }

  floorNumber(role) {
    const i = this.order.indexOf(role)
    return i < 0 ? "—" : String(this.order.length - i).padStart(2, "0")
  }

  set highlightRole(value) {
    this._highlightRole = value
    this._wake?.()
  }

  get highlightRole() {
    return this._highlightRole
  }

  activity(person, role) {
    const actor = this.actors.get(person.id)
    if (person.status === "failed" || person.tool_status === "error") return "error"
    if ((this.attention || this.run?.awaiting) && role === "maestro") return "attention"
    if (person.status === "waiting") return "attention"
    if (person.status !== "trabalhando") return actor?.celebrateUntil > performance.now() ? "done" : "idle"
    const job = window.hotelProfiles?.[role]?.role || role
    if (/test|check|lint/i.test(person.tool || "")) return "test"
    if (job === "devops" || /shell|command|bash|terminal/i.test(person.tool || "")) return "terminal"
    if (job === "arquiteto" || job === "planejador") return "plan"
    if (job === "revisor") return "review"
    if (
      job === "analista" ||
      job === "planejador" ||
      job === "arquiteto" ||
      (job !== "engenheiro" && toolBadge(person.tool)?.reading)
    )
      return "read"
    return "code"
  }

  _normalizeSessions(raw) {
    const chefeList = []
    const others = []
    for (const s of raw || []) {
      if (this.groupOf(s) === "maestro") chefeList.push(s)
      else others.push(s)
    }
    const baseChefe = chefeList.find((s) => s.status === "trabalhando") ||
      chefeList[0] || {
        id: "__chefe__",
        agent: "torre-chefe",
        title: "Chefe",
        status: "em espera",
        tool: null,
        answer: "Aguardando um pedido.",
      }
    const chefe =
      this.run?.active && this.run?.planning
        ? { ...baseChefe, status: "trabalhando", tool: baseChefe.tool || "plan" }
        : baseChefe
    return [chefe, ...others]
  }

  setRun(run) {
    this._wake()
    if (run?.id !== this.run?.id || !run?.active) {
      this.waiting.clear()
      this.dispatched.clear()
      this.handoffs = []
      this.squad = null
    }
    if (run?.active && run.id !== this.run?.id) this.arrivalTime = this.elapsed
    this.run = run
    this.sessions = this._normalizeSessions(this._rawSessions)
    this._syncActors()
    // A discussion happens at one table, not at each speaker's work desk.
    if (!run?.active || ["__meeting__", "__round__"].includes(run.team)) return

    // Track the step, not its temporary session ID, across status refreshes.
    const active = new Map()
    if (run.planning) active.set("maestro", { role: "maestro", person: this.sessions[0] })
    for (const [role, step] of Object.entries(run.steps || {})) {
      if (step.status !== "running") continue
      // Animate actual dependency transitions only. A poll or a session ID
      // replacement must never dispatch another envelope.
      if (!this.still && !this.dispatched.has(role) && !this.waiting.has(role)) {
        const to = this.order.indexOf(role)
        for (const dep of step.deps || []) {
          const from = this.order.indexOf(dep)
          if (from < 0 || to < 0 || run.steps[dep]?.status !== "done") continue
          const queue = (this.handoffs ??= [])
          if (!queue.some((h) => h.from === from && h.to === to)) {
            queue.push({ from, to, at: this.elapsed + queue.length * 0.23 })
          }
        }
      }
      const workers = (step.workers || []).filter((worker) => worker.status === "running")
      for (const entry of workers.length ? workers : [step]) {
        const key = entry === step ? role : role + ":" + entry.idx
        const person = this.sessions.find(
          (s) => s.tripKey === key && s.tripRun === run.id && s.status === "trabalhando",
        )
        if (person) active.set(key, { role, person })
      }
    }
    // A temporary session may acquire its real ID while the lift is moving.
    if (this.squad?.unloading) {
      const next = active.get(this.squad.key)?.person
      if (next) {
        this.squad.id = next.id
        this.squad.floor = this.groupOf(next)
      } else {
        this.squad.unloading = false
      }
    }
    for (const key of this.waiting.keys()) {
      if (!active.has(key)) this.waiting.delete(key)
    }
    for (const [key, { role, person }] of active) {
      const floor = this.groupOf(person)
      const trip = { key, role, floor, id: person.id }
      if (this.waiting.has(key) || !this.dispatched.has(key)) this.waiting.set(key, trip)
    }
    this.dispatched = new Set(active.keys())
    this._advanceLift(false)
  }

  _advanceLift(notify = true) {
    const instant = this.still
    const current = this.squad
    if (current?.unloading && !instant && this.elapsed - current.t0 < current.travel + STOP_TIME) return
    if (current) current.unloading = false
    if (!this.waiting.size) return
    const next = instant ? [...this.waiting.values()].at(-1) : this.waiting.values().next().value
    if (instant) this.waiting.clear()
    else this.waiting.delete(next.key)
    const from = current?.floor || "lobby"
    const order = this.order
    const distance = Math.abs(order.indexOf(from) - order.indexOf(next.floor))
    const travel = instant ? 0 : Math.min(0.96, 0.32 + distance * 0.12)
    this.squad = { ...next, from, travel, t0: this.elapsed, unloading: !instant }
    if (notify) this.onLiftChange?.()
  }

  paletteFor(role) {
    if (role === "maestro") return this.chefeCast
    const chosen = window.hotelProfiles?.[role]?.palette
    if (Number.isInteger(chosen) && chosen >= 0 && chosen < this.castSize) return chosen
    return ROLE_CAST[role]?.[0] ?? hashId(role) % this.castSize
  }

  // Quem trabalha junto no mesmo andar: primeiro as variações da função, depois figuras avulsas.
  castFor(role, slot) {
    const first = this.paletteFor(role)
    if (!slot) return first
    const options = [first, ...(ROLE_CAST[role] || []).filter((i) => i !== first), ...EXTRA_CAST]
    return options[slot % options.length] % this.castSize
  }

  cycleChefeCast() {
    this._wake()
    this.chefeCast = (this.chefeCast + 1) % this.castSize
    const chefe = this.sessions[0]
    if (chefe) this.cast.set(chefe.id, this.chefeCast)
    return this.chefeCast
  }

  setState({ floors, sessions }) {
    this._wake()
    this.floors = { ...floors, ...amenities }
    this.order = Object.keys(this.floors).sort((a, b) => Number(a === "lobby") - Number(b === "lobby"))
    this._rawSessions = sessions || []
    this.sessions = this._normalizeSessions(this._rawSessions)
    // Session history is not a staffing list. Keep the same representative
    // across idle time, temporary IDs, custom profiles and successive runs.
    this.cast.clear()
    const counts = new Map()
    for (const person of this.sessions) {
      const role = this.groupOf(person)
      const worker = person.status === "trabalhando"
      const slot = worker ? counts.get(role) || 0 : 0
      if (worker) counts.set(role, slot + 1)
      this.cast.set(person.id, this.castFor(role, slot))
    }
    this._syncActors()
  }

  enterFloor(role) {
    this._wake()
    const rect = !this.role && role && !this.still ? this.floorRects?.[role] : null
    this.dive = rect ? { rect, pan: { ...this.pan }, zoom: this.zoom, t0: performance.now() } : null
    this.pan = { x: 0, y: 0 }
    this.role = role || null
    this.zoom = this.targetZoom = 1
    this.hoveredHit = null
  }

  selectAgent(sid) {
    this._wake()
    this.selectedId = sid
  }

  changeZoom(delta) {
    this._wake()
    this.targetZoom = delta ? Math.min(3, Math.max(0.5, this.targetZoom + delta)) : 1
    if (!delta) this.pan = { x: 0, y: 0 }
    this.onZoom?.(this.targetZoom)
  }

  groupOf(s) {
    const role = (s.agent || "").replace(/^torre-/, "")
    if (role === "projetista") return "engenheiro"
    if (role === "chefe") return "maestro"
    return this.floors[role] ? role : "lobby"
  }

  // The embedded rooms use this same roster. The session drawer keeps all
  // entries, but a completed job should not leave another employee behind.
  membersFor(role) {
    const rows = this.byGroup?.get(role) || []
    const sessions = role === "lobby" ? rows.filter((s) => s.agent === "torre-lobby") : rows
    const away = this.residents?.find((a) => a.id === role && a.room !== role)
    const meetingId = away?.room === "meeting" ? this.meeting?.run?.id : null
    const active = sessions.filter((s) => s.status === "trabalhando" && (!meetingId || s.tripRun !== meetingId))
    if (active.length || away || !sessions.length) return active
    const recent =
      sessions.find((s) => this.actors.get(s.id)?.celebrateUntil > performance.now()) ||
      sessions.reduce((a, b) => ((b.time_updated || 0) > (a.time_updated || 0) ? b : a))
    return [recent]
  }

  _syncActors() {
    const byGroup = new Map()
    for (const s of this.sessions) {
      const g = this.groupOf(s)
      if (!byGroup.has(g)) byGroup.set(g, [])
      byGroup.get(g).push(s)
    }
    this.byGroup = byGroup
    const alive = new Set()
    for (const list of byGroup.values()) {
      list.forEach((s, i) => {
        alive.add(s.id)
        const isBusy = s.status === "trabalhando"
        const sx = [49, 112, 175][i % 3]
        const sy = 111 + 72 * Math.floor(i / 3)
        const [sc, sr] = SEAT_TILES[i % 6]
        if (!this.actors.has(s.id)) {
          this.actors.set(s.id, {
            id: s.id,
            sc,
            sr,
            sx,
            sy,
            col: sc,
            row: sr,
            x: sx,
            y: sy,
            state: isBusy ? "type" : "idle",
            dir: UP,
            frame: 0,
            frameTimer: 0,
            moveProgress: 0,
            path: [],
            isActive: isBusy,
            seatTimer: 0,
            wanderTimer: 0.4 + Math.random() * 2.0,
            wanderCount: 0,
            wanderLimit: 3 + Math.floor(Math.random() * 4),
            celebrateUntil: 0,
          })
        } else {
          const act = this.actors.get(s.id)
          act.sc = sc
          act.sr = sr
          act.sx = sx
          act.sy = sy
          if (act.isActive && !isBusy) act.seatTimer = -1
          if (act.isActive && ["done", "succeeded"].includes(s.status)) {
            act.celebrateUntil = performance.now() + 2200
          } else if (isBusy || s.status === "failed") act.celebrateUntil = 0
          act.isActive = isBusy
        }
      })
    }
    for (const k of [...this.actors.keys()]) {
      if (!alive.has(k)) this.actors.delete(k)
    }
  }

  _updateActor(ch, dt) {
    ch.frameTimer += dt

    if (ch.state === "type") {
      if (ch.frameTimer >= TYPE_FRAME_DUR) {
        ch.frameTimer %= TYPE_FRAME_DUR
        ch.frame = (ch.frame + 1) % 2
      }
      if (!ch.isActive) {
        if (ch.seatTimer > 0) {
          ch.seatTimer -= dt
          return
        }
        ch.seatTimer = 0
        ch.state = "idle"
        ch.frame = 0
        ch.frameTimer = 0
        ch.wanderTimer = WANDER_PAUSE_MIN + Math.random() * (WANDER_PAUSE_MAX - WANDER_PAUSE_MIN)
        ch.wanderCount = 0
        ch.wanderLimit = 3 + Math.floor(Math.random() * 4)
      }
      return
    }

    if (ch.state === "idle") {
      ch.frame = 0
      if (ch.isActive) {
        const path = findPath(ch.col, ch.row, ch.sc, ch.sr)
        if (path.length) {
          ch.path = path
          ch.moveProgress = 0
          ch.state = "walk"
          ch.frame = 0
          ch.frameTimer = 0
        } else {
          ch.state = "type"
          ch.dir = UP
          ch.x = ch.sx
          ch.y = ch.sy
          ch.frame = 0
          ch.frameTimer = 0
        }
        return
      }
      ch.wanderTimer -= dt
      if (ch.wanderTimer <= 0) {
        if (ch.wanderCount >= ch.wanderLimit) {
          const path = findPath(ch.col, ch.row, ch.sc, ch.sr)
          if (path.length) {
            ch.path = path
            ch.moveProgress = 0
            ch.state = "walk"
            ch.frame = 0
            ch.frameTimer = 0
            return
          }
        }
        const [tc, tr] = WALKABLE[Math.floor(Math.random() * WALKABLE.length)]
        const path = findPath(ch.col, ch.row, tc, tr)
        if (path.length) {
          ch.path = path
          ch.moveProgress = 0
          ch.state = "walk"
          ch.frame = 0
          ch.frameTimer = 0
          ch.wanderCount++
        }
        ch.wanderTimer = WANDER_PAUSE_MIN + Math.random() * (WANDER_PAUSE_MAX - WANDER_PAUSE_MIN)
      }
      return
    }

    if (ch.state === "walk") {
      if (ch.frameTimer >= WALK_FRAME_DUR) {
        ch.frameTimer %= WALK_FRAME_DUR
        ch.frame = (ch.frame + 1) % 4
      }
      if (!ch.path.length) {
        if (ch.col === ch.sc && ch.row === ch.sr) {
          ch.x = ch.sx
          ch.y = ch.sy
          ch.dir = UP
          ch.state = "type"
          if (!ch.isActive) ch.seatTimer = SEAT_REST_MIN + Math.random() * (SEAT_REST_MAX - SEAT_REST_MIN)
          ch.wanderCount = 0
        } else {
          const [cx, cy] = tileCenter(ch.col, ch.row)
          ch.x = cx
          ch.y = cy
          ch.state = "idle"
          ch.wanderTimer = WANDER_PAUSE_MIN + Math.random() * (WANDER_PAUSE_MAX - WANDER_PAUSE_MIN)
        }
        ch.frame = 0
        ch.frameTimer = 0
        return
      }
      const [nc, nr] = ch.path[0]
      ch.dir = nc > ch.col ? RIGHT : nc < ch.col ? LEFT : nr > ch.row ? DOWN : UP
      ch.moveProgress += (WALK_SPEED / TILE_SIZE) * dt
      const [fx, fy] = tileCenter(ch.col, ch.row)
      const [tx, ty] = tileCenter(nc, nr)
      const t = Math.min(ch.moveProgress, 1)
      ch.x = fx + (tx - fx) * t
      ch.y = fy + (ty - fy) * t
      if (ch.moveProgress >= 1) {
        ch.col = nc
        ch.row = nr
        ch.x = tx
        ch.y = ty
        ch.path.shift()
        ch.moveProgress = 0
      }
      if (
        ch.isActive &&
        (!ch.path.length || ch.path[ch.path.length - 1][0] !== ch.sc || ch.path[ch.path.length - 1][1] !== ch.sr)
      ) {
        const path = findPath(ch.col, ch.row, ch.sc, ch.sr)
        if (path.length) {
          ch.path = path
          ch.moveProgress = 0
        }
      }
    }
  }

  _bindEvents() {
    let drag
    let moved = false
    this.canvas.tabIndex = 0
    const label = "Hotel. Use as setas para escolher um personagem e Enter para abrir."
    this.canvas.setAttribute("aria-label", label)
    this.canvas.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return
      const move = ["ArrowDown", "ArrowRight"].includes(e.key) ? 1 : ["ArrowUp", "ArrowLeft"].includes(e.key) ? -1 : 0
      if (!move && e.key !== "Enter" && e.key !== " ") return
      const actors = this.hitboxes.filter((h) => h.kind === "facade-agent" || h.kind === "seat")
      if (!actors.length) return
      e.preventDefault()
      const i = actors.findIndex((h) => h.id === this.hoveredHit?.id)
      if (!move && i >= 0) {
        this.onSelectAgent(actors[i].id, actors[i].role || this.role)
        return
      }
      const item = actors[i < 0 ? (move < 0 ? actors.length - 1 : 0) : (i + move + actors.length) % actors.length]
      this.hoveredHit = item
      const name = this.sessions.find((row) => row.id === item.id)?.title || "Agente"
      this.canvas.setAttribute(
        "aria-label",
        name + " · " + (this.floors[item.role || this.role]?.[0] || "Hotel") + ". Enter para abrir.",
      )
      this._wake()
    })
    this.canvas.addEventListener("blur", () => {
      this.canvas.setAttribute("aria-label", label)
      this.hoveredHit = null
      this._wake()
    })
    this.canvas.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || !e.isPrimary) return
      const { x, y } = this.pan || { x: 0, y: 0 }
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x, y }
      moved = false
      this.canvas.setPointerCapture(e.pointerId)
    })
    this.canvas.addEventListener("pointermove", (e) => {
      if (drag?.id !== e.pointerId) return
      const dx = e.clientX - drag.sx,
        dy = e.clientY - drag.sy
      if (!moved && Math.hypot(dx, dy) < 5) return
      moved = true
      this.hoveredHit = null
      this.canvas.style.cursor = "grabbing"
      this.pan = { x: drag.x + dx, y: drag.y + dy }
      this._wake()
    })
    this.canvas.addEventListener("lostpointercapture", () => {
      drag = null
      this.canvas.style.cursor = "grab"
    })
    this.canvas.addEventListener("mousemove", (e) => {
      if (drag && moved) return
      const rect = this.canvas.getBoundingClientRect()
      const mx = e.clientX - rect.left
      const my = e.clientY - rect.top
      let hit = null
      for (let i = this.hitboxes.length - 1; i >= 0; i--) {
        const hb = this.hitboxes[i]
        if (mx >= hb.x && mx <= hb.x + hb.w && my >= hb.y && my <= hb.y + hb.h) {
          hit = hb
          break
        }
      }
      if (hit?.id !== this.hoveredHit?.id) this._wake()
      this.hoveredHit = hit
      this.canvas.style.cursor = hit ? "pointer" : "grab"
    })
    this.canvas.addEventListener("mouseleave", () => {
      this.hoveredHit = null
      this._wake()
    })

    this.canvas.addEventListener("click", (e) => {
      if (moved) {
        moved = false
        return
      }
      const rect = this.canvas.getBoundingClientRect()
      const mx = e.clientX - rect.left
      const my = e.clientY - rect.top
      for (let i = this.hitboxes.length - 1; i >= 0; i--) {
        const hb = this.hitboxes[i]
        if (mx >= hb.x && mx <= hb.x + hb.w && my >= hb.y && my <= hb.y + hb.h) {
          if (hb.kind === "facade-agent") {
            this.onSelectAgent(hb.id, hb.role)
            return
          }
          if (hb.kind === "floor") {
            this.onEnterFloor(hb.id)
            return
          }
          if (hb.kind === "seat") {
            this.onSelectAgent(hb.id, this.role)
            return
          }
          return
        }
      }
    })

    this.canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault()
        const delta = e.deltaY < 0 ? 0.12 : -0.12
        this.changeZoom(delta)
      },
      { passive: false },
    )

    this.canvas.addEventListener("dblclick", () => {
      this.changeZoom(0)
    })
  }

  _updateChefe(dt, isBusy) {
    const c = this._chefe
    c.frameTimer += dt
    const atDesk = Math.abs(c.x - 156) < 1 && Math.abs(c.y - 132) < 1

    if (isBusy) {
      if (atDesk) {
        c.x = 156
        c.y = 132
        c.waypoints = []
        c.state = "type"
        c.dir = UP
        if (c.frameTimer >= TYPE_FRAME_DUR) {
          c.frameTimer %= TYPE_FRAME_DUR
          c.frame = c.frame === 3 ? 4 : 3
        } else if (c.frame !== 3 && c.frame !== 4) {
          c.frame = 3
        }
        return
      }
      if (c.state !== "walk" || !c.waypoints.length || c.waypoints[c.waypoints.length - 1][1] !== 132) {
        c.waypoints =
          Math.abs(c.x - 156) < 1
            ? [[156, 132]]
            : [
                [156, 148],
                [156, 132],
              ]
        c.state = "walk"
        c.frame = 0
        c.frameTimer = 0
      }
    }

    if (c.state === "type") {
      c.state = "sit"
      c.dir = DOWN
      c.frame = 7
      c.pauseTimer = 4.0 + Math.random() * 4.0
      c.frameTimer = 0
      return
    }

    if (c.state === "sit") {
      c.dir = DOWN
      c.frame = 7
      c.pauseTimer -= dt
      if (c.pauseTimer <= 0) {
        const tx = 110 + Math.random() * 90
        c.waypoints = [
          [156, 148],
          [tx, 148],
        ]
        c.state = "walk"
        c.frame = 0
        c.frameTimer = 0
      }
      return
    }

    if (c.state === "idle") {
      c.dir = DOWN
      c.frame = 1
      c.pauseTimer -= dt
      if (c.pauseTimer <= 0) {
        if (Math.random() < 0.5) {
          const tx = 110 + Math.random() * 90
          c.waypoints = [[tx, 148]]
        } else {
          c.waypoints = [
            [156, 148],
            [156, 132],
          ]
        }
        c.state = "walk"
        c.frame = 0
        c.frameTimer = 0
      }
      return
    }

    if (c.state === "walk") {
      if (c.frameTimer >= WALK_FRAME_DUR) {
        c.frameTimer %= WALK_FRAME_DUR
        c.frame = (c.frame + 1) % 4
      }
      if (!c.waypoints.length) {
        if (atDesk) {
          c.x = 156
          c.y = 132
          c.state = "sit"
          c.dir = DOWN
          c.frame = 7
          c.pauseTimer = 4.0 + Math.random() * 4.0
        } else {
          c.state = "idle"
          c.dir = DOWN
          c.frame = 1
          c.pauseTimer = 2.5 + Math.random() * 3.0
        }
        c.frameTimer = 0
        return
      }
      const [tx, ty] = c.waypoints[0]
      const dx = tx - c.x
      const dy = ty - c.y
      const dist = Math.hypot(dx, dy)
      if (dist <= 40 * dt) {
        c.x = tx
        c.y = ty
        c.waypoints.shift()
      } else {
        if (Math.abs(dx) >= Math.abs(dy)) c.dir = dx >= 0 ? RIGHT : LEFT
        else c.dir = dy >= 0 ? DOWN : UP
        c.x += (dx / dist) * 40 * dt
        c.y += (dy / dist) * 40 * dt
      }
    }
  }

  _loop(now) {
    this._raf = null
    if (document.hidden || this.canvas.hidden || !this.canvas.offsetWidth) return
    const still = this.still
    const dt = Math.min(0.1, Math.max(0.004, (now - this.lastTime) / 1000))
    this.lastTime = now
    if (this.targetZoom !== this.zoom) {
      const gap = this.targetZoom - this.zoom
      this.zoom = still || Math.abs(gap) < 0.001 ? this.targetZoom : this.zoom + gap * (1 - Math.exp(-22 * dt))
    }
    if (!still) this.elapsed += dt
    if (this.squad?.unloading || this.waiting.size) this._advanceLift()

    if (this.role === "maestro" && !still) {
      const chefe = this.sessions[0]
      this._updateChefe(dt, chefe?.status === "trabalhando")
    } else if (this.role && !still) {
      for (const s of this.sessions) {
        if (this.groupOf(s) === this.role && this.actors.has(s.id)) {
          this._updateActor(this.actors.get(s.id), dt)
        }
      }
    }
    this._render()
    // ResizeObserver resumes a hidden tab or floor. Idle lights need only 10 fps.
    if (still) {
      // A static success badge expires even when no state update follows it.
      const next = Math.min(
        ...Array.from(this.actors.values(), (a) => (a.celebrateUntil > now ? a.celebrateUntil : Infinity)),
      )
      if (Number.isFinite(next)) this._timer = setTimeout(this._wake, next - now)
      return
    }
    if (this.zoom !== this.targetZoom || this.squad?.unloading || this.role) this._wake()
    else {
      const active =
        this.sky?.weather === "rain" ||
        this.elapsed - (this.fireworksAt ?? -99) < 5 ||
        this.failing ||
        this.sessions.some((s) => s.status === "trabalhando" || this.actors.get(s.id)?.celebrateUntil > now)
      this._timer = setTimeout(this._wake, active ? 25 : 84)
    }
  }

  _drawActorFrame(idx, dir, frame, x, y, scale) {
    const atlas = this.atlas
    if (!atlas.complete || !atlas.naturalWidth) return
    const sx = frame * 16
    const sy = (4 * idx + dir) * 32
    const dw = 16 * scale
    const dh = 32 * scale
    this.ctx.drawImage(atlas, sx, sy, 16, 32, Math.round(x - dw / 2), Math.round(y - dh), dw, dh)
  }

  // The façade is a narrow strip. Keep the actors inside their own bays and
  // use the same moving anchor for the sprite, held objects and hit testing.
  _drawBreak(ctx, idx, x, y, sp, scale, floorIndex, slot, paired, place) {
    const time = this.still ? 0 : (this.elapsed + floorIndex * 5 + Math.floor(slot / 2) * 7) % 30
    const side = slot % 2 ? -1 : 1
    const chatting = paired && time >= 3 && time < 11
    const coffee = place === "cafe" || (!place && time >= 13 && time < 18)
    const resting = place === "rest" || (!place && time >= 22 && time < 27)
    const offset = paired ? 2.5 : 4
    const distance = Math.max(0, Math.min(1, (time - 1) / 2, (13 - time) / 2))
    const walking = distance > 0 && distance < 1
    const dir = walking || chatting ? ((time < 11 ? side : -side) > 0 ? RIGHT : LEFT) : DOWN
    const frame = walking ? [0, 1, 2, 1][Math.floor(time * 6) % 4] : 1
    x += distance * side * offset * scale
    this._drawActorFrame(idx, dir, frame, x, y + (resting ? sp : 0), sp)
    if (idx % 3 === 1) {
      ctx.fillStyle = "#ffbe6d"
      ctx.fillRect(x - 3 * sp, y - 11 * sp, 6 * sp, sp)
    }
    if (idx % 3 === 2) {
      ctx.fillStyle = "#8dbad8"
      ctx.fillRect(x - 4 * sp, y - 9 * sp, 2 * sp, 3 * sp)
    }
    ctx.save()
    ctx.translate(Math.round(x), Math.round(y))
    ctx.scale(sp, sp)
    if (chatting && slot % 2 === Math.floor(time / 1.6) % 2) {
      ctx.fillStyle = "#49322e"
      ctx.fillRect(-6, -28, 12, 6)
      ctx.fillStyle = "#fff3d0"
      ctx.fillRect(-5, -27, 10, 4)
      ctx.fillRect(-2, -23, 2, 2)
      ctx.fillStyle = "#5c3526"
      for (let k = 0; k < 3; k++) ctx.fillRect(-3 + 3 * k, -25 - (k === Math.floor(time * 4) % 3 ? 1 : 0), 1, 1)
    } else if (coffee) {
      const cupY = Math.sin(time * 3) > 0 ? -10 : -8
      ctx.fillStyle = "#7c4336"
      ctx.fillRect(1, cupY, 6, 4)
      ctx.fillStyle = "#ffdf9d"
      ctx.fillRect(1, cupY + 1, 5, 3)
      ctx.fillRect(6, cupY + 1, 2, 2)
      ctx.fillStyle = "#fff3d0"
      for (let k = 0; k < 3; k++) ctx.fillRect(3 + Math.round(Math.sin(time * 3 + k)), cupY - 1 - k, 1, 1)
    } else if (resting) {
      ctx.fillStyle = "#ffecbe"
      for (let k = 0; k < 2; k++) {
        const h = -21 - 5 * k - Math.round(Math.sin(time * 2))
        ctx.fillRect(5 + 3 * k, h, 3, 1)
        ctx.fillRect(6 + 3 * k, h + 1, 1, 1)
        ctx.fillRect(5 + 3 * k, h + 2, 3, 1)
      }
    }
    ctx.restore()
    return x
  }

  _drawGuest(ctx, idx, mood, x, y, scale, idleDir = DOWN, idleFrame = 1) {
    const beat = Math.floor(this.elapsed * 3.5 + idx) % 2
    const jump = mood === "done" && !this.still ? Math.round(3 * Math.abs(Math.sin(this.elapsed * 7))) : 0
    const reading = mood === "read" || mood === "review"
    const dir = mood === "idle" ? idleDir : mood === "code" ? RIGHT : DOWN
    const frame = mood === "idle" ? idleFrame : reading ? 5 + beat : mood === "code" ? 3 + beat : 1
    this._drawActorFrame(idx, dir, frame, x, y - jump * scale, scale)
    ctx.save()
    ctx.translate(Math.round(x), Math.round(y - jump * scale))
    ctx.scale(scale, scale)
    const pixel = (color, x, y, w = 1, h = 1) => {
      ctx.fillStyle = color
      ctx.fillRect(x, y, w, h)
    }
    const dark = "#321c28",
      gold = "#ffd47c",
      paper = "#fff4ce"
    if (mood === "plan") {
      pixel(dark, -7, -14, 15, 11)
      pixel("#497599", -6, -13, 13, 9)
      pixel(paper, -5, -12, 4, 3)
      pixel(paper, 2, -8, 4, 3)
      pixel(gold, -2, -9, 1, 3)
      pixel(gold, -2, -7, 4, 1)
      pixel("#ffb054", 3 + beat, -11, 2, 3)
    } else if (mood === "terminal" || mood === "test") {
      pixel(dark, -7, -14, 15, 11)
      pixel("#32445a", -6, -13, 13, 9)
      for (let k = 0; k < 3; k++)
        pixel(mood === "test" ? "#acf5ad" : "#8cdfff", -5, -12 + k * 3, 3 + ((k + beat) % 3) * 3)
      pixel(paper, 4, -6, 1, beat + 1)
    } else if (mood === "code") {
      pixel("#68e9ff24", 0, -20, 14, 15)
      pixel(dark, 5, -17, 9, 10)
      pixel("#193956", 6, -16, 7, 7)
      pixel("#8cf4e6", 7, -15, 4)
      pixel(gold, 8, -13, 4)
      pixel("#8cf4e6", 7, -11, 2 + beat * 3)
      pixel("#94614a", 3, -7, 12, 2)
      pixel(dark, 11, -5, 2, 5)
    } else if (reading) {
      const review = mood === "review"
      pixel(review ? "#b5733e" : dark, -5, -13, 10, review ? 11 : 8)
      pixel(paper, -4, -12, 8, review ? 9 : 6)
      if (review) {
        pixel("#647080", -2, -14, 4, 3)
        for (let k = 0; k < 2; k++) {
          pixel("#995d46", 0, -10 + k * 4, 3)
          if (k && !beat) break
          pixel("#187850", -3, -10 + k * 4, 1, 2)
          pixel("#187850", -2, -10 + k * 4, 2)
        }
      } else {
        pixel("#b39874", beat - 1, -12, 1, 6)
        for (const line of [-11, -9]) {
          pixel("#9f7453", -3, line, 2)
          pixel("#9f7453", 1, line, 2)
        }
      }
    } else if (mood === "attention" || mood === "error") {
      const worried = mood === "error"
      pixel(dark, 5, -27 - beat, 8, 10)
      pixel(worried ? "#ff927e" : gold, 6, -26 - beat, 6, 8)
      pixel(dark, 8, -25 - beat, 2, 4)
      pixel(dark, 8, -20 - beat, 2)
      if (worried) {
        pixel("#a7ebff", -7, -20 + beat, 2, 3)
        pixel("#69c6fa", -8, -18 + beat, 3, 2)
        pixel(dark, -2, -14, 4)
        pixel(dark, -3, -13)
        pixel(dark, 2, -13)
      }
    } else if (mood === "done") {
      for (const side of [-1, 1]) {
        const h = -21 + side * beat * 2
        pixel(gold, side * 9 - 2, h, 5)
        pixel(paper, side * 9, h - 2, 1, 5)
        pixel("#8af6ad", side * 6, -25, 2, 2)
      }
    }
    ctx.restore()
  }

  _render() {
    const c = this.canvas
    const dpr = window.devicePixelRatio || 1
    const w = c.clientWidth
    const h = c.clientHeight
    if (w < 10 || h < 10) return
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr)
      c.height = Math.round(h * dpr)
    }
    const ctx = this.ctx
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.imageSmoothingEnabled = false
    ctx.fillStyle = "#050608"
    ctx.fillRect(0, 0, w, h)
    this.hitboxes = []

    if (!this.role) {
      this._renderOverview(ctx, w, h)
    } else if (!this._diving(ctx, w, h)) {
      this._renderRoom(ctx, w, h)
      this._reveal(ctx, w, h)
    }
  }

  // A câmera mergulha no andar escolhido e a sala surge de um fundo de tinta.
  _diving(ctx, w, h) {
    const d = this.dive
    if (!d) return false
    const k = (performance.now() - d.t0) / 360
    if (k >= 1) {
      this.dive = null
      this.revealAt = performance.now()
      return false
    }
    const e = k * k * (3 - 2 * k),
      r = d.rect
    const cx = r.x + r.w / 2,
      cy = r.y + r.h / 2
    const z = 1 + e * (Math.min(w / r.w, h / r.h) * 0.92 - 1)
    const keep = { role: this.role, pan: this.pan, zoom: this.zoom }
    Object.assign(this, { role: null, pan: { ...d.pan }, zoom: d.zoom })
    ctx.save()
    ctx.translate(cx + (w / 2 - cx) * e, cy + (h / 2 - cy) * e)
    ctx.scale(z, z)
    ctx.translate(-cx, -cy)
    this._renderOverview(ctx, w, h)
    ctx.restore()
    Object.assign(this, keep)
    this.hitboxes = []
    ctx.fillStyle = `rgba(13,14,16,${(e * e * 0.9).toFixed(3)})`
    ctx.fillRect(0, 0, w, h)
    return true
  }

  _reveal(ctx, w, h) {
    if (!this.revealAt) return
    const k = (performance.now() - this.revealAt) / 240
    if (k >= 1) {
      this.revealAt = 0
      return
    }
    ctx.fillStyle = `rgba(13,14,16,${(0.9 * (1 - k)).toFixed(3)})`
    ctx.fillRect(0, 0, w, h)
  }

  _renderOverview(ctx, w, h) {
    const floorEntries = this.order.map((role) => [role, this.floors[role]])
    const count = Math.max(FLOOR_COUNT, floorEntries.length)
    const extra = (count - FLOOR_COUNT) * FLOOR_STEP
    const height = TOWER_H + extra
    const baseScale = Math.max(0.74, Math.min(3, (h - 22) / (height + 46), (w - 36) / 182)) * this.zoom
    const towerWidth = TOWER_W * baseScale
    const offset = w >= 480 ? 46 : 0
    // Keep the lobby on the hillside when zooming out. At high zoom both
    // the roof and the entrance must still be reachable by dragging.
    const lobbyY = (height - 14) * baseScale
    const roof = 30 * baseScale
    const homeY = Math.max(roof, (h - height * baseScale) / 2 + 12 * baseScale, h * 0.9 - lobbyY)
    const minY = h * 0.87 - lobbyY
    const maxY = Math.max(roof, h * 0.96 - lobbyY)
    const homeX = (w - towerWidth) / 2 + offset
    const margin = Math.min(20, w * 0.04)
    const otherEdge = w - towerWidth - margin
    const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n))
    const x = clamp(homeX + (this.pan?.x || 0), Math.min(margin, otherEdge), Math.max(margin, otherEdge))
    const y = clamp(homeY + (this.pan?.y || 0), minY, maxY)
    this.pan = { x: x - homeX, y: y - homeY }
    const tx = Math.round(x),
      ty = Math.round(y)
    const cx = tx + towerWidth / 2
    const ground = Math.round(ty + lobbyY)
    const daylight = this.sky?.day ?? true
    this._drawSky(ctx, w, h, Math.max(1, Math.round(baseScale)))
    this._drawEntrance(ctx, w, h, cx, ground, towerWidth, daylight)
    const facade = this.property?.facade || "ink"
    const inked = this.imgs.tower_nanquim
    const tower = facade === "ink" && inked.complete && inked.naturalWidth ? inked : this.imgs.tower
    if (tower.complete && tower.naturalWidth) {
      // Reuse office storeys above the lobby. Snap shared edges to avoid seams.
      const strip = (source, dest, size) => {
        const top = Math.round(dest * baseScale)
        ctx.drawImage(
          tower,
          0,
          source,
          TOWER_W,
          size,
          tx,
          ty + top,
          Math.round(towerWidth),
          Math.round((dest + size) * baseScale) - top,
        )
      }
      const lobby = FLOOR_TOP + (FLOOR_COUNT - 1) * FLOOR_STEP
      strip(0, 0, lobby)
      for (let i = 0; i < count - FLOOR_COUNT; i++)
        strip(FLOOR_TOP + (1 + (i % 6)) * FLOOR_STEP, lobby + FLOOR_STEP * i, FLOOR_STEP)
      strip(lobby, lobby + extra, TOWER_H - lobby)
    }
    const hotel = this.property || {}
    const [accent, , shade, letter] = palettes[facade] || palettes.ink
    trim(ctx, hotel, tx, ty, baseScale, count)
    const signX = tx + 81 * baseScale
    ctx.save()
    ctx.translate(signX, ty)
    ctx.scale(baseScale, baseScale)
    ctx.fillStyle = shade
    ctx.fillRect(-41, 7, 82, 12)
    ctx.textAlign = "center"
    ctx.font = "bold 10px monospace"
    ctx.fillStyle = letter
    ctx.fillText(hotel.sign || "AGENTS HOTEL", 0, 16.5, 78)
    if (hotel.path) {
      // Distinct woven pennant per hotel, preserving the chosen marquee.
      const crest = hashId(hotel.path.toLowerCase())
      ctx.fillStyle = letter
      ctx.fillRect(-49, 3, 1, 19)
      ctx.fillStyle = ["#c15852", "#6988bf", "#5c947c", "#b07a43", "#996493"][crest % 5]
      ctx.fillRect(-60, 4, 11, 8)
      ctx.fillRect(-61, 4, 1, 2)
      ctx.fillRect(-61, 10, 1, 2)
      ctx.fillStyle = letter
      for (let i = 0; i < 3; i++) {
        if (crest & (1 << i)) ctx.fillRect(-58 + i * 3, 6, 1, 4)
        else ctx.fillRect(-58 + i * 3, 7, 1, 2)
      }
    }
    if (facade === "ink") {
      // Coroa escalonada: três degraus de pedra, leque dourado e antena com luz de navegação.
      const tier = (half, top, bottom) => {
        ctx.fillStyle = "#15161b"
        ctx.fillRect(-half - 1, top - 1, half * 2 + 2, bottom - top + 1)
        ctx.fillStyle = "#c4bdae"
        ctx.fillRect(-half, top, half * 2, bottom - top)
        ctx.fillStyle = "#e2dccd"
        ctx.fillRect(-half, top, half * 2, 1)
        ctx.fillStyle = "#9c9486"
        ctx.fillRect(half - 2, top + 1, 2, bottom - top - 1)
      }
      tier(26, -2, 4)
      tier(15, -8, -2)
      tier(6, -13, -8)
      ctx.fillStyle = "#e2b866"
      for (let i = -2; i <= 2; i++) ctx.fillRect(i * 3, -7 + Math.abs(i), 1, 5 - Math.abs(i))
      ctx.fillRect(-6, -3, 12, 1)
      ctx.fillStyle = "#15161b"
      ctx.fillRect(-1, -25, 2, 12)
      ctx.fillRect(-3, -19, 6, 1)
      const beacon = this.still || Math.sin(this.elapsed * 2.6) > 0
      ctx.fillStyle = beacon ? "#ff6a5c" : "#5a2a2a"
      ctx.fillRect(-1, -27, 2, 2)
      if (beacon && !(this.sky?.day ?? true)) {
        ctx.fillStyle = "#e2574c30"
        ctx.fillRect(-4, -30, 8, 8)
      }
    }
    ctx.fillStyle = facade === "ink" ? "#e2b866" : "#ffbd65"
    for (const x of facade === "ink" ? [-14, 0, 14] : [-10, 0, 10]) {
      const y = facade === "ink" ? 1 : x ? 0 : -4
      const r = facade === "ink" ? 1.6 : 4
      ctx.beginPath()
      for (let i = 0; i < 10; i++) {
        const t = (i * Math.PI) / 5,
          k = i % 2 ? r / 2 : r
        ctx.lineTo(x + Math.sin(t) * k, y - Math.cos(t) * k)
      }
      ctx.fill()
    }
    ctx.restore()
    if (facade === "ink") {
      // Letreiro vertical de neon na lateral: HOTEL em letras de 3x5, com uma falha de vez em quando.
      const glyphs = {
        H: "101101111101101",
        O: "111101101101111",
        T: "111010010010010",
        E: "111100110100111",
        L: "100100100100111",
      }
      ctx.save()
      ctx.translate(tx, ty)
      ctx.scale(baseScale, baseScale)
      ctx.fillStyle = "#15161b"
      ctx.fillRect(143, 38, 10, 38)
      ctx.fillStyle = "#2a2c38"
      ctx.fillRect(144, 39, 8, 36)
      const flicker = !this.still && Math.sin(this.elapsed * 0.9) > 0.985
      const on = this.sky?.day ? "#e2574c" : "#ff7a68"
      ;[..."HOTEL"].forEach((ch, k) => {
        const dead = flicker && k === 2
        for (let j = 0; j < 15; j++) {
          if (glyphs[ch][j] !== "1") continue
          const x = 147 + (j % 3),
            y = 41 + k * 7 + Math.floor(j / 3)
          if (!dead && !(this.sky?.day ?? true)) {
            ctx.fillStyle = "#e2574c26"
            ctx.fillRect(x - 1, y - 1, 3, 3)
          }
          ctx.fillStyle = dead ? "#4a2b2b" : on
          ctx.fillRect(x, y, 1, 1)
        }
      })
      ctx.restore()
    }

    // Lâmpadas de letreiro + pisca-pisca festão natalino + enfeites das árvores + halos nos postes
    const uLight = Math.max(1, Math.round(baseScale))
    for (let mk = 0; mk < 10; mk++) {
      const mx2 = Math.round(signX + (mk / 9 - 0.5) * 84 * baseScale)
      const mPulse = 0.5 + 0.5 * Math.sin(this.elapsed * 2.0 + mk * 0.7)
      if (mPulse > 0.4) {
        ctx.fillStyle = `rgba(255, 232, 168, ${(0.45 + 0.5 * mPulse).toFixed(2)})`
        if (mk < 3 || mk > 6) ctx.fillRect(mx2, Math.round(ty + 5 * baseScale), uLight, uLight)
        ctx.fillRect(mx2, Math.round(ty + 20 * baseScale), uLight, uLight)
      }
    }
    const bulbPalette = facade === "ink" ? ["#ffc97a", "#e2574c", letter] : [accent, "#ff937e", letter]
    ctx.save()
    for (let i = 0; i < count * 4 && (!hotel.decor || hotel.decor === "lights"); i++) {
      const y = Math.round(ty + (32 + i * 8.5) * baseScale)
      const light = 0.7 + 0.3 * Math.cos(this.elapsed * 1.7 - i * 0.65)
      ctx.fillStyle = bulbPalette[i % 3]
      for (const column of [24, 139]) {
        const x = Math.round(tx + column * baseScale)
        ctx.globalAlpha = light * 0.18
        ctx.fillRect(x - uLight, y - uLight, 3 * uLight, 4 * uLight)
        ctx.globalAlpha = light
        ctx.fillRect(x, y, uLight, 2 * uLight)
      }
    }
    ctx.restore()
    const drawGarland = (xs, yPos, sag = false) => {
      xs.forEach((lx, k) => {
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 2.3 + k * 0.9)
        const col = bulbPalette[k % bulbPalette.length]
        const bx2 = Math.round(tx + lx * baseScale)
        const by2 = Math.round(ty + (yPos + (sag ? k % 2 : 0)) * baseScale)
        if (pulse > 0.35) {
          ctx.fillStyle = col
          ctx.fillRect(bx2, by2, uLight, uLight)
          ctx.fillStyle = `rgba(255,236,190,${((pulse - 0.35) * 0.34).toFixed(2)})`
          ctx.fillRect(bx2 - uLight, by2 - uLight, uLight * 3, uLight * 3)
        }
      })
    }
    if (hotel.decor !== "clean") drawGarland([24, 35, 47, 59, 71, 83, 95, 107, 119, 130, 140], 27, true)
    drawGarland([28, 41, 55, 68, 82, 95, 109, 122, 135], 301 + extra, false)
    // Estrela e luzes nos dois pinheirinhos da entrada
    for (const pxTree of [20, 143]) {
      const starPulse = 0.65 + 0.35 * Math.sin(this.elapsed * 2.8 + pxTree)
      ctx.fillStyle = `rgba(255, 230, 140, ${starPulse.toFixed(2)})`
      ctx.fillRect(
        Math.round(tx + (pxTree - 1) * baseScale),
        Math.round(ty + (303 + extra) * baseScale),
        Math.round(3 * baseScale),
        Math.round(3 * baseScale),
      )
      drawGarland([pxTree - 3, pxTree + 2, pxTree], 314 + extra, false)
    }
    // Halos quentes nos 2 postes de luz aquecendo a neve da calçada
    for (const lx of [12, 150]) {
      ctx.fillStyle = "rgba(255,210,122,0.10)"
      ctx.fillRect(
        Math.round(tx + (lx - 6) * baseScale),
        Math.round(ty + (304 + extra) * baseScale),
        Math.round(13 * baseScale),
        Math.round(13 * baseScale),
      )
      ctx.fillStyle = "rgba(255,220,145,0.22)"
      ctx.fillRect(
        Math.round(tx + (lx - 3) * baseScale),
        Math.round(ty + (307 + extra) * baseScale),
        Math.round(7 * baseScale),
        Math.round(7 * baseScale),
      )
    }

    // Indicador de atividade no friso inferior
    const blink = Math.sin(this.elapsed * 2.4) > 0.2
    const anyBusy = this.sessions.some((s) => s.status === "trabalhando")
    const bx = Math.round(signX),
      by = Math.round(ty + 21 * baseScale)
    ctx.fillStyle = blink ? (anyBusy ? "#ffbf70" : "#8b8a85") : "#1b1c21"
    ctx.fillRect(bx - baseScale, by - baseScale, 2 * baseScale, 2 * baseScale)
    if (blink) {
      ctx.fillStyle = anyBusy ? "rgba(255,172,78,0.18)" : "rgba(236,235,231,0.08)"
      ctx.fillRect(bx - 4 * baseScale, by - 4 * baseScale, 8 * baseScale, 8 * baseScale)
    }

    const actorScale = Math.min(baseScale, Math.max(1, Math.round(baseScale)))
    this._drawFireworks(ctx, tx, ty, baseScale)
    this._drawQueue(ctx, tx, ground, baseScale, actorScale)
    const journey = this.squad ? this.elapsed - this.squad.t0 : Infinity
    const trip = this.squad
    const rider = trip?.unloading && this.sessions.find((s) => s.id === trip.id)
    const atDoor = trip ? journey - trip.travel : Infinity
    let walkingActor, hoveredTool
    const outcome = this.resultAt !== undefined && this.elapsed - this.resultAt < 3.8
    const phase = this.elapsed - (this.arrivalTime ?? -10)
    this.floorRects = {}
    // A cena mostra o estado: andar com trabalho acende, andar que precisa de você ganha um alerta
    // vermelho e, enquanto algo acontece, os andares parados escurecem.
    const run = this.run,
      steps = run?.steps || {},
      review = needsReview(run)
    const alerts = new Set(),
      busyRoles = new Set()
    for (const [role] of floorEntries) {
      const occ = this.membersFor(role),
        step = steps[role]
      if (occ.some((s) => s.status === "trabalhando")) busyRoles.add(role)
      if (
        (run?.awaiting?.next || []).includes(role) ||
        (step && ["failed", "blocked", "error"].includes(step.status)) ||
        (review && (role === "revisor" || (role === "lobby" && !this.order.includes("revisor")))) ||
        occ.some((s) => s.status === "waiting" || s.status === "failed")
      )
        alerts.add(role)
    }
    if (run?.awaiting && !alerts.size && this.order.includes("maestro")) alerts.add("maestro")
    // Teste falhando pisca a Qualidade (ou a Recepção, se não houver Qualidade); etapa com erro pisca o próprio andar.
    const failing = new Set()
    for (const [role] of floorEntries) if (["failed", "error"].includes(steps[role]?.status)) failing.add(role)
    if (run?.checks?.some((c) => c.status === "failed") || this.failedUntil > performance.now())
      failing.add(this.order.includes("revisor") ? "revisor" : "lobby")
    this.failing = failing.size > 0
    const focus = busyRoles.size > 0 || alerts.size > 0
    floorEntries.forEach(([role, [label, color]], i) => {
      const ft = ty + (FLOOR_TOP + i * FLOOR_STEP) * baseScale
      const midY = ft + 16 * baseScale
      const residents = this.residents || []
      const members = residents.filter((a) => a.room === role)
      const occ = this.membersFor(role)
      this.floorRects[role] = { x: tx + TOWER_LEFT * baseScale, y: ft, w: 108 * baseScale, h: 31 * baseScale }
      // Cada função tem a sua sala desenhada; papéis personalizados usam a sala da função base.
      const job = window.hotelProfiles?.[role]?.role || role
      const room = !amenities[role] && this.imgs["andar_" + job]
      if (room?.complete && room.naturalWidth) {
        const rx = Math.round(tx + TOWER_LEFT * baseScale),
          ry = Math.round(ft)
        ctx.drawImage(
          room,
          rx,
          ry,
          Math.round(tx + (TOWER_LEFT + 108) * baseScale) - rx,
          Math.round(ft + 31 * baseScale) - ry,
        )
        if (job === "devops" && !this.still) {
          // LEDs dos servidores piscam fora de sincronia.
          ctx.save()
          ctx.translate(rx, ry)
          ctx.scale(baseScale, baseScale)
          for (const x of [85, 96])
            for (let y = 6; y < 26; y += 3) {
              const on = Math.sin(this.elapsed * (3 + ((x + y) % 5)) + x * y) > 0.35
              ctx.fillStyle = on ? ((x + y) % 2 ? "#8cbf9a" : "#e2b866") : "#23262e"
              ctx.fillRect(x + 2, y, 1, 1)
            }
          ctx.restore()
        }
      }
      if (role === "lobby" && !occ.length) {
        sprite(ctx, this.atlas, this.paletteFor("lobby"), tx + 79 * baseScale, ft + 26 * baseScale, 0, 1, actorScale)
        if (!this.still && phase >= 0 && phase < 2.1) {
          const x = tx + (31 + phase * 17) * baseScale
          sprite(
            ctx,
            this.atlas,
            this.paletteFor("analista"),
            x,
            ft + 28 * baseScale,
            RIGHT,
            [0, 1, 2, 1][Math.floor(phase * 7) % 4],
            actorScale,
          )
          ctx.fillStyle = "#d69450"
          ctx.fillRect(x - 8 * actorScale, ft + 22 * baseScale, 6 * actorScale, 5 * actorScale)
        }
        if (outcome) {
          const x = tx + 94 * baseScale,
            y = ft + (12 + (this.still ? 0 : Math.sin(this.elapsed * 6) * 2)) * baseScale
          ctx.save()
          ctx.fillStyle = this.resultError ? "#e2574c" : "#ffe293"
          ctx.font = "bold " + Math.max(12, 8 * baseScale) + "px sans-serif"
          ctx.fillText(this.resultError ? "!" : "★", x, y)
          if (!this.resultError && !this.still)
            for (let j = 0; j < 15; j++) {
              ctx.fillStyle = ["#ecebe7", "#e2574c", "#ffc97a"][j % 3]
              ctx.fillRect(
                tx + (32 + j * 6) * baseScale,
                ft + ((j * 13 + this.elapsed * 15) % 28) * baseScale,
                2 * baseScale,
                2 * baseScale,
              )
            }
          ctx.restore()
        }
      }
      if (amenities[role]) {
        venue(ctx, role, tx + 28 * baseScale, ft, baseScale, this.elapsed)
        if (role === "cafe") {
          const a = actorScale
          sprite(
            ctx,
            this.atlas,
            6,
            tx + 50 * baseScale,
            ft + 28 * baseScale,
            2,
            3 + (Math.floor(this.elapsed * 2) % 2),
            a,
          )
        }
        members.slice(0, 4).forEach((person, j) => {
          this._drawBreak(
            ctx,
            person.idx,
            tx + ((role === "cafe" ? 67 : 43) + j * (role === "cafe" ? 18 : 24)) * baseScale,
            ft + 29 * baseScale,
            actorScale,
            baseScale,
            i,
            j,
            j % 2 === 1 || j + 1 < members.length,
            role,
          )
        })
      }
      if (failing.has(role)) {
        // Luz de emergência: a faixa do teto pisca em vermelho; com movimento reduzido, fica acesa.
        const on = this.still || Math.floor(this.elapsed * 2.6) % 2 === 0
        const rx = Math.round(tx + TOWER_LEFT * baseScale),
          rw = Math.round(108 * baseScale)
        ctx.save()
        ctx.fillStyle = on ? "rgba(226,87,76,0.30)" : "rgba(226,87,76,0.08)"
        ctx.fillRect(rx, Math.round(ft), rw, Math.round(31 * baseScale))
        ctx.fillStyle = on ? "#e2574c" : "#5a2622"
        for (const lx of [6, 54, 100])
          ctx.fillRect(
            Math.round(rx + lx * baseScale),
            Math.round(ft + baseScale),
            Math.round(4 * baseScale),
            Math.max(1, Math.round(baseScale)),
          )
        ctx.restore()
      }
      const busyCount = occ.filter((s) => s.status === "trabalhando").length
      const isHov =
        role === this.highlightRole ||
        role === this.hoveredHit?.role ||
        (this.hoveredHit?.kind === "floor" && this.hoveredHit.id === role)

      const edge = Math.round(tx + TOWER_LEFT * baseScale)
      const fullPlate = edge >= 164
      const plateX = fullPlate ? edge - 156 : Math.max(1, edge - 29)
      const plateY = Math.round(midY - 13)
      const plateWidth = fullPlate ? 144 : 26
      this.hitboxes.push({
        kind: "floor",
        id: role,
        x: plateX,
        y: ft,
        w: tx + TOWER_RIGHT * baseScale - plateX,
        h: 31 * baseScale,
      })

      if (busyCount) {
        // Warm ceiling strips and stepped pools of lamplight.
        ctx.save()
        ctx.translate(edge, ft)
        ctx.scale(baseScale, baseScale)
        ctx.fillStyle = "#ffc16822"
        ctx.fillRect(0, 2, 107, 28)
        ctx.globalAlpha = 0.88 + 0.12 * Math.sin(this.elapsed * 2 + i)
        for (const x of [24, 79]) {
          ctx.fillStyle = "#ffad4428"
          for (let k = 0; k < 4; k++) ctx.fillRect(x - 8 - 5 * k, 3 + 5 * k, 16 + 10 * k, 5)
          ctx.fillStyle = "#fff2aa"
          ctx.fillRect(x - 7, 2, 14, 2)
        }
        ctx.restore()
      }
      if (isHov) {
        ctx.fillStyle = "rgba(236,235,231,0.07)"
        ctx.fillRect(
          tx + TOWER_LEFT * baseScale,
          ft + 2 * baseScale,
          (TOWER_RIGHT - TOWER_LEFT) * baseScale,
          28 * baseScale,
        )
      }
      if (busyCount || isHov) {
        ctx.fillStyle = busyCount ? "#ffbf70" : "#ecebe7"
        ctx.fillRect(tx + 22 * baseScale, ft + 4 * baseScale, 3, 23 * baseScale)
      }

      if (!occ.length && !amenities[role] && members.length) {
        this._drawBreak(
          ctx,
          members[0].idx,
          tx + 77 * baseScale,
          ft + 29 * baseScale,
          actorScale,
          baseScale,
          i,
          0,
          false,
        )
      }
      if (role === "maestro" && this.meeting?.live) {
        const party = residents.filter((a) => a.room === "meeting" && a.id !== "maestro").slice(0, 3)
        party.forEach((a, j) =>
          this._drawGuest(ctx, a.idx, "read", tx + [42, 63, 114][j] * baseScale, ft + 29 * baseScale, actorScale),
        )
        if (party.length) {
          const speaker = this.still ? 0 : Math.floor(this.elapsed / 2) % party.length
          ctx.save()
          ctx.translate(tx + [42, 63, 114][speaker] * baseScale, ft)
          ctx.scale(baseScale, baseScale)
          ctx.fillStyle = "#fff3cf"
          ctx.fillRect(-6, -4, 13, 6)
          ctx.fillRect(-3, 2, 2, 2)
          ctx.fillStyle = "#492d34"
          for (let i = 0; i < 3; i++)
            ctx.fillRect(-3 + 3 * i, this.still ? -1 : -1 + Math.round(Math.sin(this.elapsed * 7 - i)), 1, 1)
          ctx.restore()
        }
      }
      occ.slice(0, role === "maestro" ? 1 : 4).forEach((s, j) => {
        const idx = this.cast.get(s.id) ?? this.paletteFor(role)
        const px = role === "maestro" ? tx + 88 * baseScale : tx + (42 + 22 * j) * baseScale
        const py = ty + (FLOOR_TOP + i * FLOOR_STEP + 29) * baseScale
        const sp = actorScale
        let drawX = px
        const mood = this.activity(s, role)
        if (this.waiting.get(s.tripKey || (role === "maestro" ? "maestro" : ""))?.id === s.id) return
        if (s === rider && atDoor < DOOR_TIME + WALK_IN_TIME) {
          if (atDoor < DOOR_TIME) return
          const t = (atDoor - DOOR_TIME) / WALK_IN_TIME
          const start = Math.round(tx + 154 * baseScale) + 9 * Math.max(1, Math.round(baseScale))
          drawX = start + (px - start) * t
          walkingActor = { idx, frame: [0, 1, 2, 1][Math.floor(t * 12) % 4], x: drawX, y: py, sp }
        } else if (mood !== "idle") {
          this._drawGuest(ctx, idx, mood, px, py, sp)
          if (this.hoveredHit?.id === s.id && (s.status === "trabalhando" || mood === "error")) {
            hoveredTool = [px, Math.max(28, py - 25 * sp), s, mood === "error"]
          }
        } else {
          const partner = j % 2 ? occ[j - 1] : occ[j + 1]
          const paired = role !== "maestro" && partner && this.activity(partner, role) === "idle" && !busyCount
          drawX = this._drawBreak(ctx, idx, px, py, sp, baseScale, i, j, paired)
          if (this.hoveredHit?.id === s.id) {
            const bob = this.still ? 0 : Math.round(Math.sin(this.elapsed * 5) * 2)
            hoveredTool = [drawX, Math.max(28, py - 25 * sp + bob), s, "hello"]
          }
        }
        this.hitboxes.push({
          kind: "facade-agent",
          id: s.id,
          role,
          x: drawX - 8 * sp,
          y: py - 30 * sp,
          w: 16 * sp,
          h: 30 * sp,
        })
      })

      const alert = alerts.has(role)
      const roomX = tx + TOWER_LEFT * baseScale,
        roomW = (TOWER_RIGHT - TOWER_LEFT) * baseScale
      if (focus && !busyCount && !alert && role !== "lobby") {
        ctx.fillStyle = "rgba(8,9,12,0.42)"
        ctx.fillRect(roomX, ft + 2 * baseScale, roomW, 28 * baseScale)
      }
      if (alert) {
        const pulse = this.still ? 1 : 0.55 + 0.45 * Math.sin(this.elapsed * 4)
        ctx.fillStyle = `rgba(226,87,76,${(0.12 * pulse).toFixed(3)})`
        ctx.fillRect(roomX, ft + 2 * baseScale, roomW, 28 * baseScale)
        // Balão "!" em pixel sobre a janela, no vermelho da coleira.
        const bob = this.still ? 0 : Math.round(Math.sin(this.elapsed * 3))
        ctx.save()
        ctx.translate(Math.round(tx + 120 * baseScale), Math.round(ft + (10 + bob) * baseScale))
        ctx.scale(baseScale, baseScale)
        ctx.fillStyle = "#0d0e10"
        ctx.fillRect(-5, -7, 11, 10)
        ctx.fillRect(-4, -8, 9, 12)
        ctx.fillRect(-1, 4, 3, 2)
        ctx.fillStyle = "#e2574c"
        ctx.fillRect(-4, -7, 9, 10)
        ctx.fillRect(0, 3, 1, 2)
        ctx.fillStyle = "#ecebe7"
        ctx.fillRect(0, -5, 1, 4)
        ctx.fillRect(0, 0, 1, 1)
        ctx.restore()
      }

      const lightPlate = document.documentElement.dataset.theme === "light"
      const paper = lightPlate ? "#16171b" : "#ecebe7"
      const muted = lightPlate ? "#77756f" : "#8b8a85"
      const red = lightPlate ? "#c8463c" : "#e2574c"
      const live = alert ? red : busyCount ? paper : null
      const ph = 26
      ctx.save()
      // Placa pixelada de cantos chanfrados, presa à fachada por um suporte.
      if (fullPlate) {
        ctx.fillStyle = live || (isHov ? paper : lightPlate ? "#16171b40" : "#ecebe740")
        ctx.fillRect(plateX + plateWidth, plateY + 12, Math.max(0, edge - plateX - plateWidth), 2)
      }
      ctx.fillStyle = lightPlate ? "#fbfaf6f2" : "#141519f2"
      ctx.fillRect(plateX + 2, plateY, plateWidth - 4, ph)
      ctx.fillRect(plateX, plateY + 2, plateWidth, ph - 4)
      ctx.fillRect(plateX + 1, plateY + 1, plateWidth - 2, ph - 2)
      ctx.fillStyle = live || (isHov ? paper : lightPlate ? "#16171b26" : "#ecebe724")
      ctx.fillRect(plateX + 2, plateY, plateWidth - 4, 1)
      ctx.fillRect(plateX + 2, plateY + ph - 1, plateWidth - 4, 1)
      ctx.fillRect(plateX, plateY + 2, 1, ph - 4)
      ctx.fillRect(plateX + plateWidth - 1, plateY + 2, 1, ph - 4)
      for (const [cx2, cy2] of [
        [1, 1],
        [plateWidth - 2, 1],
        [1, ph - 2],
        [plateWidth - 2, ph - 2],
      ]) {
        ctx.fillRect(plateX + cx2, plateY + cy2, 1, 1)
      }
      ctx.textAlign = "left"
      ctx.fillStyle = alert ? red : muted
      ctx.font = '600 11px "JetBrains Mono", Consolas, monospace'
      ctx.fillText(this.floorNumber(role), plateX + 7, plateY + 17)
      if (fullPlate) {
        ctx.font = "500 12px Inter, system-ui, sans-serif"
        ctx.fillStyle = paper
        ctx.fillText(label, plateX + 29, plateY + 17, 96)
        if (live || isHov) {
          ctx.fillStyle = live || paper
          ctx.fillRect(plateX + 131, plateY + 10, 4, 6)
          ctx.fillRect(plateX + 130, plateY + 11, 6, 4)
        }
      }
      ctx.restore()
      if (role !== "maestro" && occ.length > 4) {
        ctx.textAlign = "center"
        ctx.fillStyle = muted
        ctx.fillText(`+${occ.length - 4}`, tx + 129 * baseScale, midY - 6 * baseScale)
      }
    })

    if (this.handoffs?.length) {
      this.handoffs = this.still ? [] : this.handoffs.filter((h) => this.elapsed - h.at < 1.9)
      ctx.save()
      ctx.translate(tx, ty)
      ctx.scale(baseScale, baseScale)
      for (const { from, to, at } of this.handoffs) {
        const t = (this.elapsed - at) / 1.9
        if (t < 0) continue
        const x = Math.round(22 + 28 * Math.max(0, 1 - 4 * Math.min(t, 1 - t)))
        const y = Math.round(FLOOR_TOP + 10 + FLOOR_STEP * (from + (to - from) * Math.max(0, Math.min(1, t * 2 - 0.5))))
        ctx.fillStyle = "#422536"
        ctx.fillRect(x - 6, y - 4, 12, 9)
        ctx.fillStyle = "#ffecbc"
        ctx.fillRect(x - 5, y - 3, 10, 7)
        ctx.fillStyle = "#b57147"
        for (let i = 0; i < 4; i++) ctx.fillRect(x - 5 + i, y - 3 + i, 10 - 2 * i, 1)
        ctx.fillStyle = "#af4136"
        ctx.fillRect(x - 1, y, 2, 2)
      }
      ctx.restore()
    }
    if (hoveredTool) this._thought(ctx, ...hoveredTool)
    if (this.squad) {
      const order = floorEntries.map(([r]) => r)
      const toIdx = Math.max(0, order.indexOf(this.squad.floor))
      const fromIdx = Math.max(0, order.indexOf(this.squad.from))
      const rawT = trip.unloading ? Math.min(1, journey / trip.travel) : 1
      const ease = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2
      const curIdx = fromIdx + (toIdx - fromIdx) * ease
      const moving = rawT < 1

      const u = Math.max(1, Math.round(baseScale))
      const sx = Math.round(tx + 154 * baseScale)
      const cw = 18 * u
      const ch = 26 * u
      const topY = Math.round(ty + (FLOOR_TOP - 8) * baseScale)
      const botY = Math.round(ty + (FLOOR_TOP + (count - 1) * FLOOR_STEP + 29) * baseScale)
      const cy = Math.round(ty + (FLOOR_TOP + curIdx * FLOOR_STEP + 29) * baseScale)
      const cy0 = cy - ch

      // Trilhos metálicos verticais na fachada direita
      ctx.fillStyle = "#0f1014"
      ctx.fillRect(sx + u, topY, cw - 2 * u, botY - topY)
      ctx.fillStyle = "#2a2c34"
      ctx.fillRect(sx + u, topY, 2 * u, botY - topY)
      ctx.fillRect(sx + cw - 3 * u, topY, 2 * u, botY - topY)

      // Contrapeso descendo no sentido inverso
      const cwIdx = count - 1 - curIdx
      const cwy = Math.round(ty + (FLOOR_TOP + cwIdx * FLOOR_STEP + 18) * baseScale)
      ctx.fillStyle = "#3a4152"
      ctx.fillRect(sx + cw - 6 * u, cwy, 4 * u, 9 * u)
      ctx.fillStyle = "#626c82"
      ctx.fillRect(sx + cw - 6 * u, cwy, 4 * u, u)

      // Cabos de aço até o teto da cabine
      ctx.fillStyle = "#6d657a"
      ctx.fillRect(sx + 6 * u, topY + 4 * u, u, Math.max(0, cy0 - topY - 4 * u))
      ctx.fillRect(sx + cw - 7 * u, topY + 4 * u, u, Math.max(0, cy0 - topY - 4 * u))

      // Casa de máquinas + polia no topo com touca de neve natalina
      ctx.fillStyle = "#1b1c22"
      ctx.fillRect(sx, topY - 4 * u, cw, 6 * u)
      ctx.fillStyle = "#e8f0fc"
      ctx.fillRect(sx, topY - 5 * u, cw, u)
      ctx.fillStyle = "#2f6e46"
      ctx.fillRect(sx + 2 * u, topY - 4 * u, 2 * u, u)
      ctx.fillStyle = "#d9423a"
      ctx.fillRect(sx + 3 * u, topY - 4 * u, u, u)
      ctx.fillStyle = "#d8a254"
      ctx.fillRect(sx + 5 * u, topY - 2 * u, 8 * u, 3 * u)
      ctx.fillStyle = moving && Math.floor(this.elapsed * 10) % 2 ? "#7a5828" : "#ffe3a8"
      ctx.fillRect(sx + 8 * u, topY - u, 2 * u, u)

      // Cabine panorâmica de mogno e latão
      ctx.fillStyle = "#0d0e10"
      ctx.fillRect(sx, cy0, cw, ch)
      ctx.fillStyle = "#2b2e38"
      ctx.fillRect(sx + u, cy0 + u, cw - 2 * u, ch - 2 * u)
      ctx.fillStyle = "#3d414d"
      ctx.fillRect(sx + u, cy0 + u, cw - 2 * u, u)
      // Teto escalonado + lanterna de status
      ctx.fillStyle = "#1b1c22"
      ctx.fillRect(sx + 3 * u, cy0 - 2 * u, cw - 6 * u, 2 * u)
      const blink = !moving || Math.floor(this.elapsed * 6) % 2 === 0
      ctx.fillStyle = moving ? (blink ? "#ffd27a" : "#7a5828") : "#ffbf70"
      ctx.fillRect(sx + 8 * u, cy0 - 2 * u, 2 * u, 2 * u)
      // Rebites de latão
      ctx.fillStyle = "#d8a254"
      for (const rx of [sx + u, sx + cw - 2 * u]) {
        ctx.fillRect(rx, cy0 + u, u, u)
        ctx.fillRect(rx, cy - 2 * u, u, u)
      }

      // Vidro panorâmico escuro + reflexo sutil
      const gx = sx + 2 * u,
        gy = cy0 + 3 * u,
        gw = cw - 4 * u,
        gh = ch - 6 * u
      ctx.fillStyle = "#141c30"
      ctx.fillRect(gx, gy, gw, gh)
      ctx.fillStyle = "#2e4169"
      ctx.fillRect(gx + u, gy + u, 2 * u, u)
      ctx.fillRect(gx + u, gy + 2 * u, u, u)

      const riderIdx = this.cast.get(trip.id) ?? this.paletteFor(trip.floor)
      const sp = actorScale
      ctx.save()
      ctx.beginPath()
      ctx.rect(gx, gy, gw, gh)
      ctx.clip()
      const nextRider = this.waiting.values().next().value
      const center = sx + cw / 2
      const aboard = rider && atDoor < DOOR_TIME
      if (nextRider) {
        const nextCast = this.cast.get(nextRider.id) ?? 0
        this._drawActorFrame(nextCast, DOWN, 1, center + (aboard ? 3 * u : 0), cy - 2 * u, sp)
      }
      if (aboard) {
        this._drawActorFrame(riderIdx, DOWN, 1, center - (nextRider ? 3 * u : 0), cy - 2 * u, sp)
      }
      ctx.restore()

      // Barra de latão na frente da janela
      ctx.fillStyle = "#d8a254"
      const opening = trip.unloading
        ? Math.max(0, Math.min(1, atDoor / DOOR_TIME, (STOP_TIME - atDoor) / DOOR_TIME))
        : 0
      const gap = Math.round(opening * gw)
      ctx.fillRect(gx + gap, cy - 7 * u, gw - gap, u)
      if (opening > 0) {
        ctx.fillStyle = "#ffd394"
        ctx.fillRect(sx, cy - u, cw, u)
        ctx.fillRect(gx + gap - u, gy, u, gh)
      }

      if (!moving && trip.unloading) {
        const arrFt = ty + (FLOOR_TOP + toIdx * FLOOR_STEP) * baseScale
        ctx.fillStyle = "rgba(255,172,78,0.16)"
        ctx.fillRect(
          tx + TOWER_LEFT * baseScale,
          arrFt + 2 * baseScale,
          (TOWER_RIGHT - TOWER_LEFT) * baseScale,
          28 * baseScale,
        )
        const floorTitle = (this.floors[this.squad.floor]?.[0] || this.squad.floor).toUpperCase()
        if (w >= 1100) {
          ctx.fillStyle = daylight ? "#16171b" : "#ecebe7"
          ctx.textAlign = "left"
          ctx.font = '600 11px "JetBrains Mono", Consolas, monospace'
          ctx.fillText(floorTitle, sx + cw + 8, arrFt + 19 * baseScale, 120)
        }
      }
      if (walkingActor) {
        const { idx, frame, x, y, sp } = walkingActor
        this._drawActorFrame(idx, LEFT, frame, x, y, sp)
      }
    }
  }

  // Paint the landscape once per viewport. Only the lights move between frames.
  _drawFireworks(ctx, tx, ty, s) {
    const age = this.elapsed - (this.fireworksAt ?? -99)
    if (this.still || age < 0 || age > 4.6) return
    // De dia o céu é claro: cores mais fortes para os fogos aparecerem.
    const colors =
      this.sky?.day === false
        ? ["#ffc97a", "#ecebe7", "#8cbf9a", "#e89c54"]
        : ["#d9822b", "#3f6f9e", "#3f7d52", "#a0612a"]
    const u = Math.max(1, Math.round(s))
    ctx.save()
    for (let b = 0; b < 5; b++) {
      const t = age - b * 0.7
      if (t < 0 || t > 1.9) continue
      // Estouram no céu ao lado do telhado (as placas ocupam o lado esquerdo), sempre dentro da tela.
      const bx = tx + [186, 226, 166, 240, 206][b] * s
      const top = Math.max(30 * s, ty + [24, 6, 74, 58, 40][b] * s)
      if (t < 0.45) {
        // rastro subindo
        const y = ty + 90 * s + (top - ty - 90 * s) * (t / 0.45)
        ctx.fillStyle = "#ecebe7"
        ctx.fillRect(Math.round(bx), Math.round(y), u, 2 * u)
        continue
      }
      const k = (t - 0.45) / 1.45,
        r = (8 + 24 * Math.sqrt(k)) * s
      ctx.globalAlpha = Math.max(0, 1 - k * k)
      ctx.fillStyle = colors[b % colors.length]
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2 + b
        const px = Math.round(bx + Math.cos(a) * r),
          py = Math.round(top + Math.sin(a) * r + k * k * 6 * s)
        ctx.fillRect(px, py, 2 * u, 2 * u)
        if (k < 0.7) ctx.fillRect(Math.round(bx + Math.cos(a) * r * 0.6), Math.round(top + Math.sin(a) * r * 0.6), u, u)
      }
    }
    ctx.restore()
  }

  // Pedidos na fila viram hóspedes esperando na porta, com mala.
  _drawQueue(ctx, tx, ground, s, a) {
    const n = this.queueCount || 0
    for (let k = 0; k < n; k++) {
      const x = tx + (54 - k * 12) * s,
        y = ground + 6 * s
      const idx = EXTRA_CAST[(k * 3) % EXTRA_CAST.length] % this.castSize
      const idle = this.still ? 1 : [1, 1, 1, 0][Math.floor(this.elapsed * 0.7 + k * 1.3) % 4]
      sprite(ctx, this.atlas, idx, x, y, RIGHT, idle, a)
      ctx.fillStyle = ["#8a6f55", "#4b5d86", "#6b2f35", "#3f5a4f", "#5d5f66"][k]
      ctx.fillRect(Math.round(x + 5 * a), Math.round(y - 7 * a), 5 * a, 6 * a)
      ctx.fillStyle = "#15161b"
      ctx.fillRect(Math.round(x + 6 * a), Math.round(y - 8 * a), 3 * a, a)
    }
  }

  _drawSky(ctx, w, h, unit = 1) {
    const root = document.documentElement
    const { day, phase: period, arc } = this.sky || world(new Date())
    const key = [w, h, unit, day, period, Math.floor(arc * 144), root.dataset.hotelKit].join("/")
    if (key !== this.landscapeKey) {
      // Pinta a paisagem em baixa resolução e amplia por um fator inteiro: o fundo passa a ter o
      // mesmo tamanho de pixel do prédio.
      const layer = document.createElement("canvas")
      layer.width = Math.ceil(w / unit)
      layer.height = Math.ceil(h / unit)
      this._paintLandscape(layer.getContext("2d"), layer.width, layer.height, day, unit)
      this.landscape = layer
      this.landscapeKey = key
    }
    ctx.drawImage(this.landscape, 0, 0, this.landscape.width * unit, this.landscape.height * unit)
    const tick = this.still ? 0 : this.elapsed
    ctx.save()
    if (day && this.sky?.weather !== "rain") {
      ctx.fillStyle = "#3b3e47aa"
      for (let i = 0; i < 5; i++) {
        const x = Math.floor((tick * 13 + w * 0.21 + i * 14) % (w + 80)) - 40
        const y = Math.floor(h * 0.16 + Math.abs(2 - i) * 6 + 4 * Math.sin(tick * 0.8 + i * 0.5))
        const lift = Math.sin(tick * 4 + i) > 0.2 ? -2 : 1
        ctx.fillRect(x - 1, y, 3, 1)
        ctx.fillRect(x - 3, y + lift, 2, 2)
        ctx.fillRect(x + 2, y + lift, 2, 2)
      }
    }
    if (!day)
      for (const [x, y, p] of this.beacons || []) {
        if (Math.sin(tick * 2.2 + p) < 0.3) continue
        ctx.fillStyle = "#e2574c40"
        ctx.fillRect(x - unit, y - unit, 3 * unit, 3 * unit)
        ctx.fillStyle = "#ff6a5c"
        ctx.fillRect(x, y, unit, unit)
      }
    const [shore, quay] = this.waterBand || [0, 0]
    if (quay > shore)
      for (let i = 0; i < w / 26; i++) {
        const y = shore + (((i * 53) % 97) / 97) * (quay - shore - 3 * unit)
        const x = ((i * 131 + tick * (6 + (i % 4) * 3)) % (w + 40)) - 20
        const a = 0.5 + 0.5 * Math.sin(tick * 1.6 + i * 1.7)
        if (a < 0.35) continue
        ctx.globalAlpha = a
        ctx.fillStyle = day ? "#ffffff" : i % 3 ? "#c9a46f" : "#ecebe7"
        ctx.fillRect(Math.round(x / unit) * unit, Math.round(y / unit) * unit, unit * (2 + (i % 3)), unit)
      }
    ctx.restore()
    if (new Date().getMonth() === 11 && !["rain", "fog"].includes(this.sky?.weather || this.weather)) {
      // Dezembro: neve fina sobre o hotel, no mesmo tamanho de pixel do prédio.
      ctx.save()
      ctx.fillStyle = "#ecebe7"
      const flakes = Math.min(140, Math.ceil((w * h) / 9000))
      for (let i = 0; i < flakes; i++) {
        const speed = 14 + (i % 5) * 6
        const x = Math.floor((((i * 397 + Math.sin(tick * 0.7 + i) * 12) % w) + w) % w)
        const y = Math.floor((i * 211 + tick * speed) % h)
        ctx.globalAlpha = 0.35 + (i % 3) * 0.2
        ctx.fillRect(x, y, unit, unit)
      }
      ctx.restore()
    }
    const climate = this.sky?.weather || this.weather
    if (climate === "off") return
    ctx.save()
    const t = this.still ? 0 : this.elapsed
    if (climate === "rain") {
      ctx.fillStyle = "#1a1d2636"
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = "#cce9ff75"
      const drops = Math.min(220, Math.ceil((w * h) / 3300))
      for (let i = 0; i < drops; i++) {
        const speed = 120 + 32 * (i % 4)
        const x = Math.floor((i * 613 + t * speed * 0.25) % w)
        const y = Math.floor((i * 317 + t * speed) % h)
        for (let j = 0; j < 2 + (i % 2); j++) ctx.fillRect(x + j, y + j * 3, 1, 3)
      }
      ctx.restore()
      return
    }
    if (climate === "fog") {
      const mist = ctx.createLinearGradient(0, h * 0.25, 0, h)
      mist.addColorStop(0, "#dfe2e800")
      mist.addColorStop(0.65, "#dfe2e865")
      mist.addColorStop(1, "#dfe2e800")
      ctx.fillStyle = mist
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = "#eef0f414"
      for (let i = 0; i < 25; i++) {
        const x = Math.round(((i * 419 + t * (8 + (i % 4))) % (w * 1.5)) - w * 0.5)
        const y = Math.round(h * (0.44 + ((i * 17) % 39) * 0.01))
        for (let k = 0; k < 3; k++) ctx.fillRect(x + k * 15, y - k * 5, w * 0.33 - k * 18, 5)
      }
      ctx.restore()
      return
    }
    for (let i = 1; i < 55; i++) {
      const x = (i * 617) % w,
        y = (i * 359) % (h * 0.49)
      ctx.fillStyle = "#ecebe7"
      ctx.globalAlpha = 0.48 + 0.4 * Math.sin(i * i + t * 1.65)
      ctx.fillRect(x - 1, y, 3, 1)
      ctx.fillRect(x, y - 1, 1, 3)
    }
    const phase = (t % 7) / 1.8
    if (phase < 1) {
      const x = w * (0.4 - 0.33 * phase),
        y = h * (0.02 + 0.26 * phase)
      ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.75
      const trail = ctx.createLinearGradient(x, y, x + w * 0.085, y - h * 0.067)
      trail.addColorStop(0, "#fff6e7")
      trail.addColorStop(1, "#ffb78000")
      ctx.strokeStyle = trail
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + w * 0.085, y - h * 0.067)
      ctx.stroke()
    }
    ctx.restore()
  }

  _paintLandscape(c, w, h, day, u = 1) {
    let seed = 1327
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const q = (v) => Math.max(1, Math.round(v / u))
    const sky = c.createLinearGradient(0, 0, 0, h)
    const stops = this.sky?.twilight
      ? ["#1b1d27", "#3a3c4c", "#7c6f6d", "#b9a08a"]
      : day
        ? ["#c3cbd6", "#d9dcdc", "#e6e4de", "#eeece6"]
        : ["#0b0c11", "#141621", "#20232f", "#2f3243"]
    ;[0, 0.42, 0.67, 0.82].forEach((t, i) => sky.addColorStop(t, stops[i]))
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    if (!day) {
      for (let i = 0; i < (w * h * u * u) / 1800; i++) {
        c.fillStyle = rnd() > 0.25 ? "#ecebe760" : "#ecebe7"
        c.fillRect(Math.floor(w * rnd()), Math.floor(h * 0.59 * rnd()), 1, 1)
      }
    }
    for (let i = 0; i < 22; i++) {
      const x = Math.round(rnd() * w),
        y = Math.round(h * (0.22 + rnd() * 0.37))
      const span = Math.floor(q(18) + rnd() * w * 0.13)
      c.fillStyle = day ? "#ffffff55" : "#c9ccd812"
      for (let k = 0; k < 4; k++) {
        const left = x + Math.floor(k * span * 0.09 + rnd() * q(12))
        c.fillRect(left, y - q(3) * k, Math.round(span * (1 - k * 0.22)), q(3))
      }
      c.fillStyle = day ? "#ffffff90" : "#c9ccd820"
      c.fillRect(x - q(10), y + q(3), span + q(22), q(2))
    }
    const arc = this.sky?.arc ?? 0.5
    const mx = Math.round(w * (0.09 + 0.82 * arc)),
      my = Math.round(h * (0.36 - 0.25 * Math.sin(Math.PI * arc))),
      r = Math.max(q(12), Math.min(w, h) * 0.039)
    const halo = c.createRadialGradient(mx, my, 0, mx, my, r * 4.8)
    halo.addColorStop(0, "#f4f1e840")
    halo.addColorStop(1, "#f4f1e800")
    c.fillStyle = halo
    c.fillRect(mx - 5 * r, my - 5 * r, r * 10, r * 10)
    c.fillStyle = "#f1eee6"
    c.beginPath()
    c.arc(mx, my, r, 0, Math.PI * 2)
    c.fill()
    // Cidade do outro lado do canal: duas camadas de prédios, uma ponte iluminada, o reflexo de tudo
    // na água e o cais onde o Hotel fica. As luzes que piscam e os brilhos da água são animados em _drawSky.
    const twilight = this.sky?.twilight
    const shore = Math.round(h * 0.7),
      quay = Math.round(h * 0.83)
    const lit = day ? 0.08 : 0.17
    this.beacons = []
    const skyline = (base, low, high, body, roofs, windows) => {
      for (let x = -q(4); x < w; ) {
        const width = q(6) + Math.floor(rnd() * q(12))
        const mid = 1 - Math.abs((x + width / 2) / w - 0.5) * 0.9
        const top = Math.round(base - h * (low + rnd() * (high - low)) * (0.55 + 0.45 * mid))
        c.fillStyle = body
        c.fillRect(x, top, width, base - top + 1)
        c.fillStyle = roofs
        c.fillRect(x, top, width, q(1))
        const kind = rnd()
        if (kind > 0.82) {
          // caixa d'água
          c.fillRect(x + Math.floor(width / 3), top - q(4), q(4), q(3))
          c.fillRect(x + Math.floor(width / 3) + q(1), top - q(1), q(1), q(1))
        } else if (kind > 0.64) {
          // antena com luz vermelha
          const ax = x + Math.floor(width / 2)
          c.fillRect(ax, top - q(7), q(1), q(7))
          this.beacons.push([ax * u, (top - q(8)) * u, rnd() * 6])
        } else if (kind > 0.5) {
          // topo escalonado
          c.fillRect(x + q(1), top - q(2), width - q(2), q(2))
          c.fillRect(x + q(3), top - q(4), Math.max(q(1), width - q(6)), q(2))
        }
        const floors = rnd() > 0.5
        for (let y = top + q(3); y < base - q(3); y += q(4)) {
          const row = floors && rnd() < lit * 0.6
          for (let k = x + q(2); k < x + width - q(2); k += q(3))
            if (row || rnd() < lit) {
              c.fillStyle = windows
              c.fillRect(k, y, q(1), q(1))
            }
        }
        x += width + (rnd() > 0.7 ? q(2) : 0)
      }
    }
    skyline(
      shore,
      0.06,
      0.16,
      day ? "#a5acb7" : twilight ? "#3b3c4b" : "#1b1d28",
      day ? "#c3c8cf" : "#242735",
      day ? "#e9dcc6" : "#c9a46f",
    )
    skyline(
      shore,
      0.025,
      0.075,
      day ? "#8a929e" : twilight ? "#2f303d" : "#14151e",
      day ? "#adb3bc" : "#1b1d28",
      day ? "#f0e4cc" : "#ffc97a",
    )
    // Ponte pênsil à esquerda: torres, cabos em curva e lâmpadas no tabuleiro.
    const deck = shore - q(9)
    const [a, b] = [Math.round(w * 0.03), Math.round(w * 0.34)]
    const towers = [a + Math.round((b - a) * 0.22), a + Math.round((b - a) * 0.78)]
    const steel = day ? "#7c838e" : twilight ? "#4a4b5c" : "#33364a"
    c.fillStyle = steel
    c.fillRect(a, deck, b - a, q(2))
    for (const t of towers) {
      c.fillRect(t - q(1), deck - q(30), q(3), q(30) + shore - deck)
      c.fillRect(t - q(2), deck - q(30), q(5), q(1))
      c.fillRect(t - q(2), deck - q(18), q(5), q(1))
    }
    const cable = (x0, x1, y0, y1, sag) => {
      for (let x = x0; x <= x1; x++) {
        const f = (x - x0) / Math.max(1, x1 - x0)
        const y = Math.round(y0 + (y1 - y0) * f + sag * 4 * f * (1 - f))
        c.fillStyle = steel
        c.fillRect(x, y, 1, Math.max(1, q(1)))
        if (x % q(5) === 0 && y < deck) c.fillRect(x, y, 1, deck - y)
      }
    }
    cable(a, towers[0], deck - q(2), deck - q(29), -q(2))
    cable(towers[0], towers[1], deck - q(29), deck - q(29), q(24))
    cable(towers[1], b, deck - q(29), deck - q(2), -q(2))
    c.fillStyle = day ? "#f2e6cf" : "#ffc97a"
    for (let x = a + q(2); x < b; x += q(4)) c.fillRect(x, deck - q(1), q(1), q(1))
    if (!day)
      for (let x = towers[0] + q(3); x < towers[1] - q(2); x += q(6)) {
        const f = (x - towers[0]) / (towers[1] - towers[0])
        c.fillRect(x, Math.round(deck - q(29) + q(24) * 4 * f * (1 - f)) - q(1), q(1), q(1))
      }
    for (const t of towers) {
      c.fillStyle = "#ff6a5c"
      this.beacons.push([t * u, (deck - q(31)) * u, t])
    }
    // Canal: espelha a cidade linha a linha, com ondulação, e escurece com a distância da margem.
    const water = c.createLinearGradient(0, shore, 0, quay)
    water.addColorStop(0, day ? "#aab3bf" : twilight ? "#34364a" : "#121420")
    water.addColorStop(1, day ? "#c4cbd4" : twilight ? "#252634" : "#0a0b11")
    const rows = Math.min(shore, quay - shore)
    const mirror = c.getImageData(0, shore - rows, w, rows)
    c.fillStyle = water
    c.fillRect(0, shore, w, quay - shore)
    const sea = c.getImageData(0, shore, w, rows)
    const mix = day ? 0.34 : 0.46
    for (let y = 0; y < rows; y++) {
      const src = rows - 1 - y
      const shift = Math.round(Math.sin(y * 0.9 + (y * y) / 37) * q(2))
      const fade = mix * (1 - (y / rows) * 0.55)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4
        for (let k = 0; k < 3; k++) {
          let sum = 0
          for (let d = -2; d <= 2; d++) {
            const sx = Math.min(w - 1, Math.max(0, x + shift + d * q(1)))
            sum += mirror.data[(src * w + sx) * 4 + k]
          }
          sea.data[i + k] = sea.data[i + k] * (1 - fade) + (sum / 5) * fade
        }
      }
      if (y % q(3) === 1)
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4
          for (let k = 0; k < 3; k++) sea.data[i + k] *= 0.86
        }
    }
    c.putImageData(sea, 0, shore)
    c.fillStyle = day ? "#ffffff30" : "#00000040"
    c.fillRect(0, shore, w, q(1))
    // Cais: guarda-corpo, mureta de pedra e o calçadão até a borda.
    const rail = day ? "#6f747c" : "#262833"
    c.fillStyle = rail
    c.fillRect(0, quay - q(6), w, q(1))
    for (let x = 0; x < w; x += q(6)) c.fillRect(x, quay - q(6), q(1), q(6))
    c.fillStyle = day ? "#d8d3c7" : "#3a3c47"
    c.fillRect(0, quay, w, q(2))
    c.fillStyle = day ? "#aeb0b4" : "#1f2028"
    c.fillRect(0, quay + q(2), w, q(5))
    c.fillStyle = day ? "#9a9ca1" : "#17181e"
    for (let x = 0; x < w; x += q(10)) c.fillRect(x, quay + q(2), q(1), q(5))
    const walk = c.createLinearGradient(0, quay + q(7), 0, h)
    walk.addColorStop(0, day ? "#c2c3c5" : "#1b1c23")
    walk.addColorStop(1, day ? "#d3d3d1" : "#101116")
    c.fillStyle = walk
    c.fillRect(0, quay + q(7), w, h - quay - q(7))
    c.fillStyle = day ? "#00000010" : "#ffffff08"
    for (let y = quay + q(10); y < h; y += q(6)) c.fillRect(0, y, w, q(1))
    // Postes ao longo do cais.
    for (let x = Math.round(w * 0.04); x < w; x += Math.round(w * 0.11)) {
      if (Math.abs(x / w - 0.5) < 0.16) continue
      if (!day) {
        const glow = c.createRadialGradient(x, quay - q(16), 0, x, quay - q(16), q(14))
        glow.addColorStop(0, "#ffbe4e55")
        glow.addColorStop(1, "#ffbe4e00")
        c.fillStyle = glow
        c.fillRect(x - q(14), quay - q(30), q(28), q(30))
      }
      c.fillStyle = day ? "#4c5058" : "#0e0f14"
      c.fillRect(x, quay - q(15), q(1), q(15))
      c.fillRect(x - q(1), quay - q(17), q(3), q(2))
      c.fillStyle = day ? "#f3dca8" : "#ffe2a0"
      c.fillRect(x - q(1), quay - q(15), q(3), q(1))
    }
    this.waterBand = [shore * u, quay * u]
  }

  // The forecourt follows the lobby during pans, zooms and floor changes.
  _drawEntrance(c, w, h, cx, ground, width, day) {
    const unit = Math.max(1, Math.round(width / 155))
    const top = ground - 5 * unit
    if (top > h) return
    c.save()
    const paving = day ? ["#b3b5b9", "#bfc1c4", "#caccce"] : ["#22242c", "#282a33", "#2e313a"]
    const brick = unit * 8,
      row = unit * 4
    const first = Math.max(0, Math.floor(-top / row))
    for (let i = first; top + i * row < h; i++) {
      const y = top + i * row
      const radius = Math.round(width * (i < 3 ? 0.87 : 0.125) + i * unit * 1.85)
      c.fillStyle = day ? "#9a9ca1" : "#17181e"
      c.fillRect(cx - radius, y, radius * 2, row)
      const left = Math.floor(Math.max(-cx, -radius) / brick) - 1
      const right = Math.ceil(Math.min(w - cx, radius) / brick)
      for (let j = left; j <= right; j++) {
        const x = j * brick + (i % 2) * unit * 4
        const start = Math.max(-radius, x),
          end = Math.min(radius, x + brick - 1)
        if (end <= start) continue
        c.fillStyle = paving[Math.abs(13 * j + 7 * i) % 3]
        c.fillRect(cx + start, y, end - start, row - 1)
      }
    }
    c.fillStyle = day ? "#3a3c4255" : "#05060aa6"
    c.fillRect(cx - width * 0.52, ground - 2 * unit, width * 1.04, 4 * unit)
    for (const side of [-1, 1]) {
      const x = Math.round(cx + side * width * 0.67)
      const y = ground + 2 * unit
      c.save()
      c.translate(x, y)
      c.scale(unit, unit)
      if (!day) {
        const glow = c.createRadialGradient(0, -23, 1, 0, -23, 25)
        glow.addColorStop(0, "#ffbe4e90")
        glow.addColorStop(1, "#ff894000")
        c.fillStyle = glow
        c.fillRect(-25, -48, 50, 50)
      }
      c.fillStyle = "#111217"
      c.fillRect(-4, -2, 8, 3)
      c.fillRect(-2, -5, 4, 4)
      c.fillRect(-1, -21, 2, 17)
      c.fillRect(-4, -27, 8, 9)
      c.fillRect(-5, -27, 10, 2)
      c.fillRect(-3, -29, 6, 2)
      c.fillRect(-1, -31, 2, 3)
      c.fillStyle = "#da8040"
      c.fillRect(-3, -25, 6, 6)
      c.fillStyle = day ? "#ffda8f" : "#fff8bf"
      c.fillRect(-2, -25, 4, 5)
      c.restore()
    }
    c.restore()
  }

  _renderRoom(ctx, w, h) {
    const isPenthouse = this.role === "maestro"
    const rows = this.sessions.filter((s) => this.groupOf(s) === this.role)
    const [label, col] = this.floors[this.role] || ["Andar", "#f3aa62"]
    const n = Math.min(4, (w - 20) / 312, (h - 20) / 208) * this.zoom
    if (n <= 0) return
    const extra = isPenthouse ? 0 : Math.max(0, Math.ceil(rows.length / 3) - 2)
    const left = Math.round((w - 312 * n) / 2 + (this.pan?.x || 0))
    const top = Math.max(18, Math.round((h - (208 + 72 * extra) * n) / 2)) + (this.pan?.y || 0)

    const roomImg = isPenthouse
      ? this.imgs.penthouse?.complete && this.imgs.penthouse.naturalWidth
        ? this.imgs.penthouse
        : this.imgs.office
      : this.imgs["room_" + this.role]?.complete && this.imgs["room_" + this.role].naturalWidth
        ? this.imgs["room_" + this.role]
        : this.imgs.office
    if (roomImg.complete && roomImg.naturalWidth) {
      ctx.drawImage(roomImg, left, top, Math.round(312 * n), Math.round(208 * n))
    }
    if (!isPenthouse) {
      const baseExt = hashId(this.role || "office")
      for (let k = 0; k < extra; k++) {
        const varExt = this.imgs["ext_" + ((baseExt + k) % 3)]
        const extImg = varExt?.complete && varExt.naturalWidth ? varExt : this.imgs.extension
        if (extImg?.complete && extImg.naturalWidth) {
          ctx.drawImage(extImg, left, Math.round(top + (195 + 72 * k) * n), Math.round(312 * n), Math.round(72 * n))
        }
      }
    }

    this._roomWindows(ctx, left, top, n, isPenthouse, roomImg)

    // Placa de madeira do andar, no mesmo estilo das plaquinhas do hotel
    const pw = 84,
      ph = 14,
      px0 = Math.round(left + 114 * n),
      py0 = Math.round(top + 7 * n)
    const P = (x, y, w2, h2, c) => {
      ctx.fillStyle = c
      ctx.fillRect(px0 + x * n, py0 + y * n, w2 * n, h2 * n)
    }
    P(0, 0, pw, ph, "#0d0e10")
    P(1, 1, pw - 2, ph - 2, "#1f2230")
    P(1, 1, pw - 2, 1, "#2e3344")
    P(1, ph - 2, pw - 2, 1, "#15161b")
    for (const nx of [3, pw - 4]) (P(nx, 3, 1, 1, "#8b8a85"), P(nx, ph - 4, 1, 1, "#8b8a85"))
    P(8, ph - 3, pw - 16, 1, col)
    drawPixelText(ctx, label.toUpperCase(), px0 + (pw / 2) * n, py0 + 4 * n, n, "#ecebe7", "#0d0e10")
    if (isPenthouse) {
      // Coroa pixelada dourada ao lado da placa da Cobertura
      for (const [cx2, cy2] of [
        [8, 6],
        [10, 6],
        [12, 6],
        [8, 7],
        [9, 7],
        [10, 7],
        [11, 7],
        [12, 7],
        [8, 8],
        [9, 8],
        [10, 8],
        [11, 8],
        [12, 8],
      ]) {
        P(cx2, cy2, 1, 1, "#ffd27a")
      }
    }

    // Monitores acesos animados (3 quadros do Agents Hotel) antes dos personagens
    const drawMonitor = (mx, my, idxSeed) => {
      const monFrame = Math.floor(this.elapsed * 4 + idxSeed) % 3
      const monImg =
        this.imgs["working" + monFrame]?.complete && this.imgs["working" + monFrame].naturalWidth
          ? this.imgs["working" + monFrame]
          : this.imgs.working
      if (!monImg?.complete || !monImg.naturalWidth) return
      const mw = monImg.naturalWidth * n
      const mh = monImg.naturalHeight * n
      ctx.drawImage(monImg, Math.round(mx - mw / 2), Math.round(my - mh), mw, mh)
      ctx.fillStyle = "rgba(110, 231, 160, 0.08)"
      ctx.fillRect(Math.round(mx - 12 * n), Math.round(my), Math.round(24 * n), Math.round(6 * n))
    }
    if (isPenthouse) {
      if (rows[0]?.status === "trabalhando") drawMonitor(left + 156 * n, top + 99 * n, 0)
    } else {
      rows.forEach((row, i) => {
        if (row.status === "trabalhando") {
          drawMonitor(left + [49, 112, 175][i % 3] * n, top + (111 + 72 * Math.floor(i / 3) - 33) * n, i)
        }
      })
    }

    // Z-sort por Y
    const drawList = (isPenthouse ? rows.slice(0, 1) : rows)
      .map((row, i) => {
        const act = this.actors.get(row.id)
        if (isPenthouse) {
          const c = this._chefe
          const frame = c.state === "walk" ? [0, 1, 2, 1][c.frame % 4] : c.frame
          return { y: top + c.y * n, x: left + c.x * n, dir: c.dir, frame, row, act }
        }
        if (i < 6 && act) {
          let dir = act.dir,
            frame = 1
          if (act.state === "type") {
            if (!act.isActive) frame = 7
            else {
              const tb = toolBadge(row.tool)
              frame = (tb?.reading ? 5 : 3) + (act.frame % 2)
            }
          } else if (act.state === "walk") {
            frame = [0, 1, 2, 1][act.frame % 4]
          }
          return { y: top + act.y * n, x: left + act.x * n, dir, frame, row, act }
        }
        const x = left + [49, 112, 175][i % 3] * n
        const y = top + (111 + 72 * Math.floor(i / 3)) * n
        const busy = row.status === "trabalhando"
        const frame = busy ? (toolBadge(row.tool)?.reading ? 5 : 3) + (Math.floor(this.elapsed * 5) % 2) : 7
        return { y, x, dir: busy ? UP : DOWN, frame, row, act }
      })
      .sort((a, b) => a.y - b.y)

    const bubbles = []
    for (const item of drawList) {
      const { x, y, dir, frame, row, act } = item
      if (x < -100 * n || x > w + 100 * n || y < -60 * n || y > h + 65 * n) continue
      const idx = this.cast.get(row.id) ?? 0
      const isBusy = row.status === "trabalhando"
      const isSel = row.id === this.selectedId
      const isHov = this.hoveredHit?.kind === "seat" && this.hoveredHit.id === row.id

      // Sombra no chão + anel de seleção
      ctx.fillStyle = isSel ? "rgba(243,170,98,0.45)" : "rgba(0,0,0,0.35)"
      ctx.beginPath()
      ctx.ellipse(x, y - 1 * n, 7 * n, 2.5 * n, 0, 0, Math.PI * 2)
      ctx.fill()
      const mood = this.activity(row, this.role)
      this._drawGuest(ctx, idx, mood, x, y, n, dir, frame)
      this.hitboxes.push({ kind: "seat", id: row.id, x: x - 14 * n, y: y - 34 * n, w: 28 * n, h: 48 * n })

      if (mood === "error") {
        bubbles.push([x, y - 32 * n, row, "!"])
      } else if (isBusy) {
        bubbles.push([x, y - 32 * n, row])
      } else if (isHov && mood === "idle") {
        bubbles.push([x, Math.max(28, y - 32 * n), row, "hello"])
      }
      if (n >= 1.5) {
        const title = (row.title || "Sessão").slice(0, 14)
        const py0 = Math.round(y + 4)
        ctx.fillStyle = "#08090b"
        ctx.strokeStyle = isSel || isHov ? "#f3aa62" : "#1e222a"
        ctx.lineWidth = 1
        ctx.fillRect(Math.round(x - 45), py0, 90, 16)
        ctx.strokeRect(Math.round(x - 45), py0, 90, 16)
        ctx.fillStyle = isBusy ? "#ffbf70" : "#78808e"
        ctx.beginPath()
        ctx.arc(x - 36, py0 + 8, 3, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = "#edeff2"
        ctx.font = "bold 9px 'Segoe UI', sans-serif"
        ctx.textAlign = "left"
        ctx.fillText(title, x - 29, py0 + 11)
      }
    }
    for (const bubble of bubbles) this._thought(ctx, ...bubble)

    // Vinheta em degraus (sem gradiente liso) para manter o look pixel
    ctx.fillStyle = "rgba(0,0,0,0.25)"
    const b = Math.round(6 * n)
    ctx.fillRect(0, 0, w, b)
    ctx.fillRect(0, h - b, w, b)
    ctx.fillRect(0, b, b, h - 2 * b)
    ctx.fillRect(w - b, b, b, h - 2 * b)
  }

  // Vista das janelas das salas: a mesma paisagem do prédio, pintada em escala de sala. A linha de
  // baixo do recorte é a beira do cais (h * 0.83 em _paintLandscape).
  windowView(width = 312) {
    const { day, phase, arc } = this.sky || world(new Date())
    const twilight = !!this.sky?.twilight
    const key = [
      width,
      day,
      phase,
      twilight,
      Math.floor((arc ?? 0.5) * 144),
      document.documentElement.dataset.hotelKit,
    ].join("/")
    if (this.windowViewKey !== key) {
      const view = document.createElement("canvas")
      view.width = width
      view.height = 48
      const saved = [this.beacons, this.waterBand]
      this._paintLandscape(view.getContext("2d"), width, 48, day, 4)
      ;[this.beacons, this.waterBand] = saved
      this.windowViewCanvas = view
      this.windowViewKey = key
    }
    return { canvas: this.windowViewCanvas, quay: Math.round(48 * 0.83), day, twilight, key }
  }

  // Janelas da sala: mostram a mesma paisagem do prédio (cidade, ponte e canal), na hora certa do
  // dia, com moldura dourada como a fachada. Plantas e guirlandas da arte ficam na frente do vidro.
  _roomWindows(ctx, left, top, n, isPenthouse, img) {
    if (!img?.complete || !img.naturalWidth) return
    const { canvas: view, quay, day, twilight } = this.windowView(312)
    const P = (x, y, w2, h2, c) => {
      ctx.fillStyle = c
      ctx.fillRect(left + x * n, top + y * n, w2 * n, h2 * n)
    }
    const pane = (x, y, w2, h2) => ctx.drawImage(view, x, quay - h2, w2, h2, left + x * n, top + y * n, w2 * n, h2 * n)
    const glow = twilight ? "#ffb07a" : day ? "#fff4dc" : "#a9b8ff"
    const spill = (x, w2) => {
      const g = ctx.createLinearGradient(0, top + 35 * n, 0, top + 92 * n)
      g.addColorStop(0, glow + (day ? "1c" : "14"))
      g.addColorStop(1, glow + "00")
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(left + x * n, top + 35 * n)
      ctx.lineTo(left + (x + w2) * n, top + 35 * n)
      ctx.lineTo(left + (x + w2 + 10) * n, top + 92 * n)
      ctx.lineTo(left + (x + 6) * n, top + 92 * n)
      ctx.closePath()
      ctx.fill()
    }
    let rects
    if (isPenthouse) {
      for (const x of [17, 215]) {
        pane(x, 8, 81, 23)
        P(x + 40, 8, 1, 23, "#423837")
        spill(x + 6, 68)
      }
      rects = [
        [16, 7, 83, 25],
        [214, 7, 83, 25],
      ]
    } else {
      rects = []
      for (const wx of ROOM_WINDOWS) {
        P(wx - 1, 6, 28, 22, "#0d0e10")
        P(wx, 7, 26, 20, "#8a6d43")
        P(wx + 1, 8, 24, 18, "#c9a46f")
        P(wx + 1, 8, 24, 1, "#e8cf98")
        pane(wx + 2, 9, 22, 16)
        // Caixilho em cruz e topo escalonado, como a coroa do prédio
        P(wx + 12, 9, 2, 16, "#c9a46f")
        P(wx + 12, 9, 1, 16, "#e8cf98")
        P(wx + 2, 14, 22, 1, "#c9a46f")
        P(wx + 7, 5, 12, 2, "#0d0e10")
        P(wx + 8, 5, 10, 1, "#8a6d43")
        P(wx + 8, 6, 10, 1, "#c9a46f")
        P(wx + 11, 4, 4, 1, "#c9a46f")
        // Reflexo no vidro
        P(wx + 4, 16, 1, 1, "#ffffff30")
        P(wx + 5, 15, 1, 1, "#ffffff30")
        P(wx + 6, 14, 1, 1, "#ffffff22")
        // Peitoril
        P(wx - 2, 27, 30, 1, "#c9a46f")
        P(wx - 2, 28, 30, 1, "#5a4630")
        spill(wx + 1, 24)
        rects.push([wx - 2, 5, 30, 24])
      }
    }
    // O que a arte desenha sobre a janela (plantas, guirlanda) volta para a frente do vidro.
    let front = this.roomFront?.get(img)
    if (front === undefined) {
      front = null
      try {
        const c = document.createElement("canvas")
        c.width = img.naturalWidth
        c.height = img.naturalHeight
        const pen = c.getContext("2d", { willReadFrequently: true })
        pen.drawImage(img, 0, 0)
        const data = pen.getImageData(0, 0, c.width, c.height)
        const d = data.data
        const at = (x, y) => (y * c.width + x) * 4
        const same = (i, j) => d[i] === d[j] && d[i + 1] === d[j + 1] && d[i + 2] === d[j + 2]
        const keep = new Uint8Array(c.width * c.height)
        const plant = (i) => d[i + 1] > d[i] + 8 && d[i + 1] > d[i + 2] + 4
        for (const [x0, y0, w2, h2] of rects)
          for (let y = y0; y < y0 + h2; y++)
            for (let x = x0; x < x0 + w2; x++) {
              const i = at(x, y)
              if (isPenthouse ? plant(i) : !same(i, at(118, 8)) && !same(i, at(123, 8))) keep[y * c.width + x] = 1
            }
        for (let k = 0; k < keep.length; k++) if (!keep[k]) d[k * 4 + 3] = 0
        pen.putImageData(data, 0, 0)
        front = c
      } catch {
        front = null
      }
      ;(this.roomFront ||= new Map()).set(img, front)
    }
    if (front) ctx.drawImage(front, left, top, Math.round(312 * n), Math.round(208 * n))
  }

  _thought(ctx, x, y, row, symbol) {
    drawThoughtPuff(ctx, x, y, row.tool, symbol)
  }
}
