import { setupSala3D } from "./sala_3d.js"

export function setupRooms(office, getState, send, select) {
  const room = document.getElementById("hotel-room"),
    selector = document.getElementById("hotel-floor")
  selector.onchange = () => office.onEnterFloor(selector.value || null)
  window.hotelAway = (role) => {
    const member = office.residents?.find((r) => r.id === role)
    return member && member.room !== role ? member.room : ""
  }
  window.hotelGuests = (role) => {
    const state = getState()
    if (office.role !== role || !state?.floors[role]) return []
    const source = state.hotel?.profiles?.[role]?.name || state.floors[role][0]
    const guests = office.membersFor(role)
    // A representative without history can receive prompts, but never clone
    // someone who is on another floor. Lobby staff are always present.
    if (!guests.length && !window.hotelAway(role)) guests.push({})
    return guests.map((s, i) => {
      const mood = office.activity(s, role)
      const palette = office.cast.get(s.id) ?? office.paletteFor(role)
      return {
        target: s.id,
        source,
        palette,
        session: "desktop:" + JSON.stringify([role, source, palette, i]),
        id: [s.id, s.status, s.tool, mood].join(":"),
        tool: s.tool || (mood === "code" ? "Edit" : mood === "terminal" ? "Bash" : "Read"),
        activity: s.status === "trabalhando" ? "inicio" : "repouso",
        errorAt: mood === "error" ? Date.now() : undefined,
        promptable: true,
        promptHint: "Novo pedido para esta sala",
        cwd: state.project,
        at: Date.now(),
      }
    })
  }
  window.hotelPrompt = (role, session, message) => {
    if (role !== office.role) throw Error("Sala alterada")
    return send(role, message)
  }
  window.hotelWindowView = (width) => office.windowView?.(width)
  window.hotelSelect = (id) => {
    if (id) select(id)
  }
  const canvas = document.getElementById("office-canvas")
  const loading = document.getElementById("room-loading")
  const status = loading.querySelector("span"),
    retry = loading.querySelector("button")
  let previous = null,
    transition,
    timer,
    visit = 0
  // An iframe fires load even for a broken document. Wait for both the
  // renderer and the first session update, including rooms with no guests.
  function openRoom(role, animate, attempt = 0) {
    clearTimeout(timer)
    const url = new URL("/sala", location.href)
    url.searchParams.set("floor", role)
    url.searchParams.set("visit", String(++visit))
    url.hash = location.hash
    const label = getState().floors[role][0]
    loading.hidden = false
    retry.hidden = true
    status.textContent = attempt ? "Reconectando à sala…" : "Abrindo " + label + "…"
    retry.onclick = () => openRoom(role, animate)
    const start = performance.now()
    room.src = url.href
    function check() {
      const doc = room.contentDocument
      const current = doc?.URL === url.href
      const screen = current && doc.querySelector("#root canvas")
      if (screen?.width && screen.height && Array.isArray(doc.defaultView.hotelAgents)) {
        loading.hidden = true
        animate()
        return
      }
      const elapsed = performance.now() - start
      const empty = current && doc.readyState === "complete" && !doc.querySelector("#root")?.childElementCount
      if ((empty && elapsed > 1200) || elapsed > 12000) {
        // Never automatically replace a mounted editor or replay a request.
        if (!attempt && !screen) return openRoom(role, animate, 1)
        status.textContent = "Não foi possível abrir a sala " + label + "."
        retry.hidden = false
        if (empty) return
      }
      timer = setTimeout(check, retry.hidden ? 100 : 750)
    }
    timer = setTimeout(check, 100)
  }
  function reveal(target, from, origin) {
    transition?.cancel()
    if (office.still) return
    target.style.transformOrigin = origin
    transition = target.animate(
      [
        { transform: from, opacity: 0.35 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 360, easing: "cubic-bezier(.2,.75,.25,1)" },
    )
  }
  const sala3d = setupSala3D(office, getState)
  return (role) => {
    const state = getState()
    // No prédio 3D a câmera entra no andar. A sala em pixel só abre quando o usuário quer mexer nos móveis.
    const pixel = sala3d(role)
    const floors = office.em3D
      ? Object.fromEntries(office.order.map((id) => [id, office.floors[id]]))
      : state.floors
    const labels = JSON.stringify(floors)
    if (selector.dataset.labels !== labels) {
      selector.dataset.labels = labels
      selector.replaceChildren()
      selector.add(new Option("Prédio", ""))
      for (const [id, [label]] of Object.entries(floors)) selector.add(new Option(label, id))
    }
    selector.value = role || ""
    if (!pixel) role = null
    const key = role ? JSON.stringify([state.project, role]) : ""
    if (room.dataset.key === key) return
    room.dataset.key = key
    room.hidden = !role
    canvas.hidden = !!role
    document.querySelector(".office-zoom").style.display = role ? "none" : ""
    const from = previous
    previous = role
    const floor = office.hitboxes.find((hit) => hit.kind === "floor" && hit.id === (role || from))
    const origin = floor ? floor.x + floor.w * 0.65 + "px " + (floor.y + floor.h / 2) + "px" : "center"
    room.style.animation = "none"
    clearTimeout(timer)
    if (!role) {
      loading.hidden = true
      retry.onclick = null
      room.src = "about:blank"
      if (from && !office.em3D) reveal(canvas, "scale(1.1)", origin)
      return
    }
    openRoom(role, () => {
      const direction = Number(office.floorNumber(role)) > Number(office.floorNumber(from)) ? -1 : 1
      reveal(room, from ? "translateY(" + direction * 42 + "px)" : "scale(.92)", origin)
    })
  }
}
