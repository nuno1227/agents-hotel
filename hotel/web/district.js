import { interior } from "./interiors.js"
import { setupTable } from "./table.js"
import { world, roster, conference, palettes } from "./life.js"
import { cityBlock, sprite } from "./village.js"
import { ambience, sfx } from "./sfx.js"
const $ = (id) => document.getElementById(id)
const labels = {
  city: "Cidade",
  lobby: "Recepção",
  cafe: "Cafeteria",
  rest: "Descanso",
  meeting: "Reunião",
  style: "Fachada",
}
const weather = { off: "Céu limpo", rain: "Chuva", fog: "Neblina", stars: "Estrelas" }
const node = (tag, text) => {
  const el = document.createElement(tag)
  el.textContent = text
  return el
}
function button(label, click) {
  const b = node("button", label)
  b.type = "button"
  b.className = "btn-ghost"
  b.onclick = click
  return b
}
export function setupDistrict({ office, api, get, flush, apply, poll, selectTask }) {
  const dialog = document.createElement("dialog")
  dialog.id = "district"
  dialog.setAttribute("aria-label", "Cidade do Hotel")
  dialog.innerHTML =
    '<header><strong></strong><small></small><button class="btn-ghost" aria-label="Fechar">×</button></header><nav></nav><div class="skyline"><canvas width="384" height="166" aria-hidden="true"></canvas><div class="lots"></div></div><main></main><footer role="status"></footer>'
  document.body.append(dialog)
  const q = (s) => dialog.querySelector(s),
    main = q("main"),
    canvas = q("canvas"),
    ctx = canvas.getContext("2d")
  const table = setupTable({ dialog, api, get, flush, poll, selectTask, compose })
  const backdrop = Object.create(office)
  const nav = q("nav"),
    buttons = {},
    lots = q(".lots"),
    message = q("footer")
  let capacity = 5,
    zoom = 1,
    listMode = false
  function resize() {
    const count = Math.max(1, Math.min(5, Math.floor(dialog.clientWidth / (139 * zoom))))
    if (count !== capacity) {
      capacity = count
      page = Math.floor(page / count) * count
      lastKey = ""
      if (dialog.open) refresh()
    }
  }
  new ResizeObserver(resize).observe(dialog)
  let tab = "city",
    project,
    city = [],
    page = 0,
    preview,
    ambient = false,
    frame,
    lastKey = "",
    people = [],
    previousTime = 0
  for (const [id, label] of Object.entries(labels)) {
    buttons[id] = button(label, () => open(id))
    nav.append(buttons[id])
  }
  function sound() {
    const sky = office.sky
    ambience(!ambient || document.hidden || !sky ? null : sky.weather === "rain" ? "rain" : sky.day ? "day" : "night")
  }
  document.addEventListener("visibilitychange", sound)
  $("btn-sound").addEventListener("click", sound)
  function sync(state) {
    if (project !== state.project) {
      if (dialog.open) dialog.close()
      project = state.project
      city = []
      page = 0
      office.pan = null
    }
    syncCity(state)
    office.property = city.find((h) => same(h.path)) || { path: project }
    const now = new Date()
    const sky = (office.sky = world(now, office.weather, project))
    office.residents = roster(state, now.getTime())
    for (const resident of office.residents) {
      resident.idx = office.paletteFor(resident.id)
    }
    office.meeting = conference(state)
    const text =
      now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) +
      " · " +
      sky.phase +
      " · " +
      weather[sky.weather]
    q("header small").textContent = text
    $("district-open").title = text + " · Cidade e espaços comuns"
    $("district-open").classList.toggle("discussion", !!office.meeting?.live)
    sound()
    if (dialog.open) refresh()
  }
  let roundId = ""
  const selectedRound = () => {
    const runs = get().graph_runs || []
    if (roundId) return runs.find((r) => r.team === "__round__" && r.id === roundId)
    const current = runs.find((r) => r.active && ["__round__", "__meeting__"].includes(r.team))
    if (current) return current.team === "__round__" ? current : null
    return runs.find((r) => r.team === "__round__")
  }
  function open(id = "city", runId = "") {
    roundId = runId
    if (!get()) return
    tab = id
    lastKey = ""
    preview = null
    message.textContent = get().cityWarning || ""
    if (!dialog.open) {
      dialog.showModal()
      frame = requestAnimationFrame(draw)
    }
    sync(get())
    buttons[id].scrollIntoView({ block: "nearest", inline: "nearest" })
  }
  dialog.onclose = () => {
    dialog.classList.remove("compact", "cinema")
    cancelAnimationFrame(frame)
    preview = null
  }
  q("header button").onclick = () => dialog.close()
  $("district-open").onclick = () => open()
  const name = (h) => h.sign || h.path.split(/[\\/]/).filter(Boolean).pop() || h.path
  // Keep the selector mounted during polling so a progress update never closes it.
  const dashboard = node("section", "")
  dashboard.className = "city-dashboard"
  dashboard.innerHTML =
    '<div><strong></strong><small>Limite de pedidos em paralelo em toda a cidade</small></div><label>Limite global<select class="input" aria-label="Limite de pedidos simultâneos na cidade"></select></label>'
  const limit = dashboard.querySelector("select"),
    counter = dashboard.querySelector("strong")
  for (let n = 1; n <= 6; n++) limit.add(new Option(n === 1 ? "1 pedido" : n + " pedidos", String(n)))
  const decisions = node("aside", "")
  decisions.className = "city-decisions"
  decisions.setAttribute("aria-label", "Hotéis que precisam de você")
  nav.after(decisions, dashboard)
  const notice = node("div", "")
  notice.id = "city-alert"
  notice.setAttribute("role", "status")
  const review = button("", () => {
    open()
    decisions.querySelector("button")?.focus()
  })
  notice.append(review)
  notice.hidden = dashboard.hidden = true
  document.querySelector(".masthead")?.after(notice)
  const keyOf = (path) =>
    /^(?:[a-z]:[\\/]|\\\\)/i.test(path) ? path.replaceAll("\\", "/").replace(/\/+$/, "").toLowerCase() : path
  const same = (path) => keyOf(path) === keyOf(project)
  let statuses = new Map(),
    alertKey = "",
    switching = false
  limit.onchange = async () => {
    if (limit.disabled) return
    const previous = get().cityLimit
    limit.disabled = true
    try {
      const result = await api("/api/city-limit", {
        method: "POST",
        body: JSON.stringify({ limit: Number(limit.value) }),
      })
      limit.value = String(result.limit)
      message.textContent = "Limite salvo. Os pedidos em andamento continuam até o fim."
      await poll()
    } catch (e) {
      limit.value = String(previous)
      message.textContent = e.message
    } finally {
      limit.disabled = false
    }
  }
  function syncCity(state) {
    statuses = new Map((state.cityStatus || []).map((s) => [keyOf(s.path), s]))
    const known = new Map((state.city || []).map((h) => [keyOf(h.path), h]))
    // A busy hotel can outlive its spot in the recent-project list.
    for (const [id, s] of statuses) if (!known.has(id)) known.set(id, { path: s.path, floors: 10 })
    city = [...known.values()]
    if (page >= city.length) page = 0
    let active = 0,
      queued = 0
    const waiting = []
    for (const [id, s] of statuses) {
      active += s.active
      queued += s.queued
      if (s.attention && !same(s.path)) waiting.push([known.get(id), s.attention])
    }
    counter.textContent = active + " em andamento · " + queued + " na fila"
    if (state.cityLimit && !limit.disabled && limit.value !== String(state.cityLimit))
      limit.value = String(state.cityLimit)
    const title = waiting.length ? "Cidade · !" + waiting.length : active ? "Cidade · " + active : "Cidade"
    const toggle = $("district-open")
    if (toggle.textContent !== title) toggle.textContent = title
    toggle.classList.toggle("city-waiting", !!waiting.length)
    const key = JSON.stringify(waiting)
    if (key === alertKey) return
    alertKey = key
    decisions.replaceChildren()
    notice.hidden = !waiting.length
    if (!waiting.length) return
    review.textContent =
      waiting.length === 1
        ? name(waiting[0][0]) + " · " + waiting[0][1] + "  →"
        : waiting.length + " hotéis precisam de você · Ver pendências →"
    for (const [hotel, reason] of waiting) {
      const jump = button("", () => visit(hotel, true))
      jump.title = hotel.path
      jump.append(node("strong", name(hotel)), node("span", reason), node("b", "Abrir →"))
      decisions.append(jump)
    }
  }
  function renderLots() {
    const hotels = city.slice(page, page + capacity)
    lots.style.setProperty("--count", hotels.length || 1)
    for (const [i, h] of hotels.entries()) {
      const s = statuses.get(keyOf(h.path))
      const b = button("", () => visit(h, !!s?.attention))
      b.className = "city-lot"
      b.append(node("span", name(h)))
      b.style.left = ((i + 0.5) / hotels.length) * 100 + "%"
      b.title = h.path
      b.setAttribute("aria-current", String(same(h.path)))
      const recent = get().director?.finished?.find((r) => keyOf(r.project) === keyOf(h.path))
      if (!s && recent) {
        b.append(node("span", recent.error ? "Pendência" : "Entregue"))
        b.lastChild.className = "city-signal"
        b.lastChild.dataset.kind = recent.error ? "attention" : "busy"
      }
      if (s && (s.active || s.queued || s.attention)) {
        const badge = node("span", "")
        badge.className = "city-signal"
        badge.dataset.kind = s.attention ? "attention" : s.active ? "busy" : "queue"
        const text = s.attention
          ? s.attention.includes("comando")
            ? "Comando"
            : s.attention.includes("aprova")
              ? "Aprovar"
              : s.attention.includes("orçamento")
                ? "Orçamento"
                : "Sua vez"
          : s.active
            ? s.total
              ? s.done + "/" + s.total + " etapas"
              : "Iniciando"
            : "Fila · " + s.queued
        badge.append(node("strong", text))
        const bar = node("i", "")
        if (s.total && s.active) bar.style.setProperty("--progress", Math.min(100, (s.done * 100) / s.total) + "%")
        else if (s.active && !s.attention) bar.className = "pending"
        badge.append(bar)
        if (s.active && s.queued) badge.append(node("small", "+" + s.queued + " na fila"))
        const info = [
          name(h),
          s.attention,
          text,
          s.active ? s.active + " em andamento" : "",
          s.queued ? s.queued + " na fila" : "",
        ]
          .filter(Boolean)
          .join(" · ")
        b.title = info + "\n" + h.path
        b.setAttribute("aria-label", info)
        b.append(badge)
      }
      lots.append(b)
    }
  }
  function compose(team) {
    dialog.close()
    $("exec-team").value = team
    if (
      team.startsWith("@") &&
      team !== "@engenheiro" &&
      get().hotel?.profiles?.[team.slice(1)]?.role !== "engenheiro"
    ) {
      $("exec-mode").value = "read"
      $("exec-mode").dispatchEvent(new Event("change"))
    }
    $("exec-team").dispatchEvent(new Event("change", { bubbles: true }))
    $("exec-team").dispatchEvent(new Event("input", { bubbles: true }))
    $("exec-prompt").focus()
  }
  async function visit(h, review = false) {
    if (switching) return
    switching = true
    try {
      if (!same(h.path)) {
        const from = project
        if (!(await flush())) {
          message.textContent = "Confira o rascunho e as permissões antes de trocar de hotel."
          return
        }
        if (from !== project) return
        const next = await api("/api/project", { method: "POST", body: JSON.stringify({ path: h.path }) })
        if (!office.still)
          office.canvas?.animate?.(
            [
              { opacity: 0.4, transform: "scale(.985)" },
              { opacity: 1, transform: "scale(1)" },
            ],
            { duration: 380 },
          )
        office.enterFloor(null)
        apply(next)
        poll()
      }
      dialog.close()
      if (review && same(h.path) && get().graph_runs?.some((r) => r.active && r.awaiting)) $("btn-needs-you").click()
    } catch (e) {
      message.textContent = e.message
    } finally {
      switching = false
    }
  }
  canvas.onclick = (e) => {
    if (tab === "cafe" || tab === "rest") {
      const box = canvas.getBoundingClientRect()
      const x = ((e.clientX - box.left) * 384) / box.width,
        y = ((e.clientY - box.top) * 166) / box.height
      const member = people.find((p, i) => Math.abs(x - [180, 220, 264, 304][i]) <= 17 && y >= 69 && y <= 130)
      if (member) compose("@" + member.id)
      return
    }
    if (tab !== "city") return
    const bounds = canvas.getBoundingClientRect()
    const hotels = city.slice(page, page + capacity)
    const index = ((e.clientX - bounds.left) / bounds.width) * hotels.length
    if ((Math.abs((index % 1) - 0.5) * 384) / hotels.length < 25 && hotels[Math.floor(index)])
      visit(hotels[Math.floor(index)])
  }
  function refresh() {
    const state = get(),
      meeting = office.meeting
    const round = tab === "meeting" && selectedRound()
    table(round)
    dialog.classList.toggle("city-list", tab === "city" && listMode)
    if (tab !== "meeting") {
      dialog.classList.remove("cinema", "compact")
    }
    dialog.classList.toggle("at-table", !!round)
    people = office.residents.filter((p) =>
      tab === "lobby" || tab === "style"
        ? p.id === "maestro"
        : tab === "meeting"
          ? meeting?.roles.includes(p.id)
          : p.room === tab,
    )
    // The concierge and barista are scenery. They never create sessions or calls.
    dashboard.hidden = tab !== "city" || !state.cityLimit
    dialog.classList.toggle("city-still", !!office.still)
    const key =
      tab === "city"
        ? JSON.stringify([tab, page, capacity, listMode, city, state.cityStatus, state.director?.latest])
        : JSON.stringify([
            tab,
            page,
            city,
            people,
            round?.active,
            state.graph_runs?.[0]?.id,
            meeting?.run.id,
            meeting?.title,
            meeting?.roles,
            meeting?.run.awaiting?.wave,
          ])
    if (key === lastKey || (tab === "style" && lastKey)) return
    lastKey = key
    for (const id in buttons) buttons[id].setAttribute("aria-pressed", String(tab === id))
    canvas.style.cursor = tab === "city" || (["rest", "cafe"].includes(tab) && people.length) ? "pointer" : "default"
    q("header strong").textContent = tab === "city" ? "Cais dos hotéis" : labels[tab]
    const focus = lots.contains(document.activeElement) ? document.activeElement.title : null
    main.replaceChildren()
    lots.replaceChildren()
    if (tab === "city") {
      if (!listMode) renderLots()
      else
        for (const h of city.slice(page, page + capacity)) {
          const s = statuses.get(keyOf(h.path))
          main.append(
            button(
              name(h) +
                " · " +
                (s?.attention || (s?.active ? s.done + "/" + s.total + " etapas" : "Livre")) +
                " · " +
                (s?.queued || 0) +
                " na fila",
              () => visit(h, !!s?.attention),
            ),
          )
        }
      main.append(
        button(listMode ? "Mapa" : "Lista", () => {
          listMode = !listMode
          lastKey = ""
          refresh()
        }),
      )
      if (!listMode)
        main.append(
          button("−", () => {
            zoom = Math.max(0.9, zoom - 0.4)
            resize()
          }),
          button("+", () => {
            zoom = Math.min(3, zoom + 0.4)
            resize()
          }),
        )
      if (focus)
        Array.from(lots.children)
          .find((b) => b.title.split("\n").at(-1) === focus.split("\n").at(-1))
          ?.focus({ preventScroll: true })
      if (page)
        main.append(
          button("‹ Anteriores", () => {
            page -= capacity
            refresh()
          }),
        )
      main.append(
        node(
          "small",
          (city.length ? page + 1 + "–" + Math.min(page + capacity, city.length) + " de " + city.length + " · " : "") +
            "Escolha um hotel para abrir a pasta.",
        ),
      )
      if (page + capacity < city.length)
        main.append(
          button("Mais ›", () => {
            page += capacity
            refresh()
          }),
        )
      main.append(
        button("Abrir projeto…", () => {
          dialog.close()
          $("btn-project").click()
        }),
      )
    } else if (tab === "style") {
      preview = { ...office.property }
      main.innerHTML =
        '<label>Letreiro<input maxlength="16" class="input" placeholder="AGENTS HOTEL"></label><label>Fachada<select class="input"><option value="ink">Nanquim</option><option value="amber">Âmbar</option><option value="rose">Cereja</option><option value="blue">Safira</option><option value="jade">Jade</option></select></label><label>Decoração<select class="input"><option value="lights">Luzes</option><option value="ivy">Hera</option><option value="flowers">Flores</option><option value="clean">Clássica</option></select></label>'
      const [sign, facade, decor] = main.querySelectorAll("input,select")
      sign.value = preview.sign || ""
      facade.value = preview.facade || "ink"
      decor.value = preview.decor || "lights"
      for (const el of [sign, facade, decor])
        el.oninput = () => Object.assign(preview, { sign: sign.value, facade: facade.value, decor: decor.value })
      main.append(
        button("Salvar no projeto", async () => {
          const from = project
          try {
            const result = await api("/api/city", { method: "POST", body: JSON.stringify({ ...preview, project }) })
            if (from !== project) return
            city = result.city
            office.property = city[0]
            office._wake()
            message.textContent = "Fachada salva neste computador."
            poll()
          } catch (e) {
            message.textContent = e.message
          }
        }),
      )
    } else if (tab === "lobby") {
      main.append(
        node(
          "small",
          state.project_name +
            " · " +
            (state.graph_runs || []).filter((r) => r.active).length +
            " pedidos em andamento",
        ),
        button("Novo pedido", () => compose("__chefe__")),
        button("Entrar na recepção", () => {
          dialog.close()
          office.onEnterFloor("lobby")
        }),
      )
      if (state.graph_runs?.length)
        main.append(
          button("Último pedido", () => {
            dialog.close()
            selectTask(state.graph_runs[0].id)
          }),
        )
    } else if (tab === "meeting") {
      main.append(
        node(
          "small",
          round
            ? round.active
              ? "Mesa em andamento"
              : "Mesa encerrada"
            : meeting
              ? meeting.title + " · " + meeting.roles.map((r) => state.floors[r]?.[0] || r).join(" → ")
              : "Análise, Arquitetura e Planejamento comparam alternativas sem editar arquivos.",
        ),
      )
      main.append(
        button("Cinema", () => {
          dialog.classList.remove("compact")
          dialog.classList.toggle("cinema")
        }),
        button("Leitura", () => {
          dialog.classList.remove("cinema")
          dialog.classList.toggle("compact")
        }),
      )
      main.append(button("Nova mesa-redonda", () => compose("__round__")))
      if (round || meeting)
        main.append(
          button("Ver pareceres", () => {
            dialog.close()
            selectTask(round?.id || meeting.run.id)
          }),
        )
      main.append(button("Reunião rápida", () => compose("__meeting__")))
      message.textContent =
        "Mesa-redonda · 6 falas com votação. Reunião rápida · 3 pareceres. Ambas usam IA em modo de leitura."
    } else {
      main.append(
        node(
          "small",
          people.length
            ? "Escolha um funcionário para preparar um pedido."
            : "Ninguém em pausa agora. A equipe volta automaticamente quando há trabalho.",
        ),
      )
      for (const p of people) main.append(button(p.name + " · " + p.trait + " · " + p.habit, () => compose("@" + p.id)))
    }
    if (tab === "rest" || tab === "cafe") {
      const audio = button(ambient ? "Desligar ambiente" : "Ligar ambiente", () => {
        ambient = !ambient
        if (ambient && !sfx.isEnabled()) $("btn-sound").click()
        sound()
        lastKey = ""
        refresh()
      })
      main.append(audio)
    }
  }
  function draw(ms) {
    if (!dialog.open) return
    frame = requestAnimationFrame(draw)
    if (ms - previousTime < (office.still ? 250 : 65)) return
    previousTime = ms
    const t = office.still ? 0 : ms / 1000
    ctx.imageSmoothingEnabled = false
    const w = canvas.width,
      h = canvas.height
    backdrop._drawSky(ctx, w, h)
    if (["cafe", "rest", "lobby"].includes(tab)) {
      interior(ctx, tab, people, office, t)
      return
    }
    if (tab === "city" || tab === "style") {
      const hotels = preview ? [preview] : city.slice(page, page + capacity)
      ctx.fillStyle = "#423345"
      ctx.fillRect(0, 128, w, 38)
      ctx.fillStyle = "#ca8868"
      ctx.fillRect(0, 128, w, 4)
      ctx.fillStyle = "#846070"
      ctx.fillRect(0, 150, w, 2)
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = "#f5c997"
        ctx.fillRect(i * 18, 142, 7, 1)
      }
      const reserved = !preview && hotels.some((hotel) => statuses.has(keyOf(hotel.path)))
      const tallest = Math.max(1, ...hotels.map((hotel) => Math.min(14, hotel.floors) * 8 + 32))
      const scale = Math.min(1, (reserved ? 79 : 119) / tallest)
      hotels.forEach((hotel, i) =>
        cityBlock(
          ctx,
          hotel,
          ((i + 0.5) * w) / hotels.length,
          128,
          t,
          same(hotel.path),
          preview ? null : statuses.get(keyOf(hotel.path)),
          scale,
        ),
      )
      const x = Math.floor((t * 24) % (w + 26)) - 20
      ctx.fillStyle = "#ff985e"
      ctx.fillRect(x, 137, 16, 4)
      ctx.fillRect(x + 3, 134, 9, 3)
      ctx.fillStyle = "#221a34"
      ctx.fillRect(x + 2, 140, 3, 3)
      ctx.fillRect(x + 11, 140, 3, 3)
      if (preview) {
        ctx.fillStyle = palettes[preview.facade]?.[3] || "#fff"
        ctx.font = "bold 10px monospace"
        ctx.textAlign = "center"
        ctx.fillText(preview.sign || "AGENTS HOTEL", w / 2, 17)
      }
    } else if (tab === "meeting") {
      boardroom(ctx, office, selectedRound() || office.meeting?.run, t)
    }
  }
  return { open, sync }
}

// Panoramic meeting room. Keep the live sky behind the window panes.
function boardroom(c, office, run, t) {
  const roles = ["analista", "arquiteto", "planejador"]
  const turns = run?.discussion || []
  const focus = run?.active && !run.awaiting ? roles.findIndex((k) => run.steps[k]?.status === "running") : -1
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const oval = (x, y, w, h, color) => {
    for (let j = -h; j <= h; j++) {
      const r = Math.round(w * Math.sqrt(1 - (j / h) ** 2))
      rect(x - r, y + j, 2 * r + 1, 1, color)
    }
  }
  c.save()
  const wood = "#442636",
    gold = "#ffc47e",
    ink = "#24192e"
  for (let i = 0; i < 48; i++) {
    const h = 8 + Math.round(7 * Math.sin(i * 3.7) + 8)
    rect(8 * i, 92 - h, 8, h, "#433551")
    for (let j = 0; j < h - 3; j += 5) rect(i * 8 + 2, 89 - j, 3, 2, (i + j) % 3 ? "#ffbf7580" : "#ffda92")
  }
  for (const x of [52, 113, 154, 227, 268, 329]) {
    rect(x, 0, 5, 96, ink)
    rect(x + 1, 0, 1, 96, "#915758")
  }
  rect(0, 89, 384, 77, wood)
  rect(0, 89, 384, 3, gold)
  for (let i = 0; i < 9; i++) {
    rect(0, 101 + i * 8, 384, 7, i % 2 ? "#613747" : "#703f48")
    for (let x = (i % 2) * 36; x < 384; x += 75) rect(x, 101 + i * 8, 2, 7, wood)
  }
  rect(0, 0, 384, 10, wood)
  rect(0, 9, 384, 2, gold)
  for (const x of [0, 332]) {
    rect(x, 0, 52, 107, ink)
    for (let row = 0; row < 4; row++) {
      const y = 24 + row * 23
      for (let k = 0; k < 8; k++) {
        const h = 9 + ((k * 13 + row * 7 + x) % 9)
        rect(x + 4 + 6 * k, y - h, 5, h, ["#ac5653", "#5d8190", "#da965e", "#77506a"][(k + row + x / 4) % 4])
        rect(x + 4 + 6 * k, y - h + 3, 5, 1, "#ffe1a7")
      }
      rect(x, y, 52, 5, "#80414a")
      rect(x, y, 52, 1, gold)
    }
    const px = x + 26
    for (let j = -2; j <= 2; j++) {
      rect(px + j * 3, 81, 2, 30, "#387563")
      oval(px + j * 6, 75 + Math.abs(j) * 8, 6, 9, j % 2 ? "#44866f" : "#72ac79")
    }
    rect(px - 10, 103, 20, 19, "#bf634d")
    rect(px - 12, 101, 24, 5, gold)
  }
  for (const x of [80, 134, 250, 304]) {
    const y = x === 80 || x === 304 ? 24 : 37
    rect(x - 1, 0, 2, y, ink)
    for (let i = 4; i > 0; i--) oval(x, y + 6, i * 7, i * 6, "#ffb25510")
    rect(x - 5, y - 3, 10, 4, wood)
    rect(x - 10, y, 20, 6, "#c87546")
    rect(x - 11, y + 5, 22, 2, gold)
    rect(x - 6, y + 7, 12, 3, "#fff5c4")
  }
  oval(192, 134, 143, 30, ink)
  oval(192, 132, 141, 29, "#b86d54")
  oval(192, 132, 137, 27, "#67344c")
  const xs = [89, 192, 295]
  function seat(j) {
    const x = xs[j],
      y = j === 1 ? 99 : 126
    rect(x - 20, y - 45, 40, 43, ink)
    rect(x - 18, y - 46, 36, 41, "#ae5e57")
    rect(x - 16, y - 43, 32, 36, "#743348")
    rect(x - 17, y - 4, 34, 5, ink)
    if (j === focus) {
      oval(x, y - 32, 32, 32, "#ffbe5338")
      const hand = Math.round(3 * Math.sin(t * 5))
      rect(x + (j === 2 ? -24 : 18), y - 28 + hand, 6, 8, "#f9c58f")
      rect(x + (j === 2 ? -24 : 18), y - 21 + hand, 6, 4, gold)
    }
    const actor = office.residents.find((a) => a.id === roles[j])
    sprite(c, office.atlas, actor?.idx ?? j, x, y, [2, 0, 3][j], j === focus ? 5 + (Math.floor(t * 3) % 2) : 1, 3)
  }
  if (c.canvas.closest(".cinema") && focus >= 0 && t) {
    const center = xs[focus]
    office.camX = (office.camX ?? 192) * 0.85 + center * 0.15
    c.translate(office.camX, 82)
    c.scale(1.09, 1.09)
    c.translate(-office.camX, -82)
  }
  seat(1)
  oval(192, 111, 98, 33, ink)
  oval(192, 107, 98, 33, "#7b3c39")
  oval(192, 101, 98, 33, gold)
  oval(192, 101, 96, 31, "#ad5d44")
  oval(192, 101, 88, 27, "#733445")
  oval(192, 101, 86, 26, "#44273f")
  seat(0)
  seat(2)
  for (const x of [89, 295]) {
    rect(x - 20, 113, 40, 14, ink)
    rect(x - 19, 113, 38, 10, "#883c50")
    rect(x - 19, 112, 38, 3, "#c57359")
    rect(x - 13, 116, 26, 1, gold)
  }
  c.textAlign = "center"
  roles.forEach((id, j) => {
    const vote = turns.find((a) => a.role === id && a.vote)?.vote
    const x = 143 + j * 49
    office.voteTimes ??= new Map()
    const voteKey = run?.id + ":" + id
    if (vote && !office.voteTimes.has(voteKey)) {
      if (office.voteTimes.size > 60) office.voteTimes.clear()
      office.voteTimes.set(voteKey, t)
    }
    const age = t - (office.voteTimes.get(voteKey) ?? 0)
    const lift = vote && t && age < 1.2 ? Math.round(10 * Math.sin((age / 1.2) * Math.PI)) : 0
    const y = (j === 1 ? 85 : 94) - lift
    if (lift) {
      rect(x - 3, y + 20, 6, lift, "#f9b77c")
      rect(x - 5, y + 18, 10, 4, "#ffdfa8")
    }
    rect(x - 11, y + 3, 23, 21, ink)
    rect(x - 11, y, 23, 21, vote === "B" ? "#ade3fc" : vote ? gold : "#ffe9c9")
    if (vote) {
      c.fillStyle = ink
      c.font = "bold 16px monospace"
      c.fillText(vote, x, y + 16)
    } else for (let k = 0; k < 3; k++) rect(x - 7, y + 5 + 4 * k, 14 - 2 * k, 2, "#bc8d75")
    const left = xs[j] - 46
    rect(left, 144, 92, 19, j === focus ? gold : ink)
    c.fillStyle = j === focus ? ink : "#ffecd7"
    c.font = "bold 10px sans-serif"
    c.fillText(["Análise", "Arquitetura", "Planejamento"][j], xs[j], 157)
    if (j === focus)
      for (let k = 0; k < 3; k++) {
        const h = 5 + Math.round(Math.sin(t * 6 + k) * 3)
        rect(left + 4 + 3 * k, 156 - h, 2, h, ink)
      }
  })
  c.restore()
}
