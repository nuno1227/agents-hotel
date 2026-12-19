export const palettes = {
  ink: ["#d9d7d0", "#5d5f66", "#15161b", "#ecebe7"],
  amber: ["#ffbf72", "#b86441", "#582936", "#ffedbf"],
  rose: ["#ffa3ad", "#bb5166", "#542743", "#ffead8"],
  blue: ["#97ceff", "#5067ac", "#2c2959", "#e4faff"],
  jade: ["#8bdcbc", "#387c79", "#193942", "#ffeab4"],
}
export const amenities = { cafe: ["Cafeteria", "#f5ba78"], rest: ["Descanso", "#b6acfa"] }
export function seed(value) {
  let n = 17
  for (const c of value) n = (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0
  return n
}
export function world(date, choice = "auto", project = "") {
  const hour = date.getHours() + date.getMinutes() / 60
  const day = hour >= 6 && hour < 18
  const twilight = (hour >= 5 && hour < 8) || (hour >= 17 && hour < 20)
  const phase = twilight ? (hour < 12 ? "Amanhecer" : "Entardecer") : day ? "Dia" : "Noite"
  const cycle = Math.floor(date.getTime() / 1200000)
  const weather =
    choice === "auto"
      ? ["off", "rain", "off", "fog", day ? "off" : "stars", "off", "off", "rain"][(cycle + seed(project)) % 8]
      : choice
  const arc = ((hour + 6) % 12) / 12
  return { day, phase, weather, hour, arc, twilight }
}
const traits = [
  ["Leitor", "rest", "Leitura"],
  ["Barista", "cafe", "Café"],
  ["Sociável", "cafe", "Conversa"],
  ["Tranquilo", "rest", "Pausa"],
]
export function roster(state, now) {
  const meeting = conference(state)
  const active = new Set()
  const assigned = new Set()
  const occupancy = { cafe: 0, rest: 0 }
  for (const run of state.graph_runs || []) {
    if (!run.active) continue
    for (const [key, step] of Object.entries(run.steps)) {
      if (step.status !== "running") continue
      const role = run.team?.split(":")[1] || key
      active.add(role)
      if (!["__meeting__", "__round__"].includes(run.team)) assigned.add(role)
    }
  }
  for (const s of state.sessions || []) if (s.status === "trabalhando") active.add(s.agent?.replace(/^torre-/, ""))
  return Object.entries(state.floors)
    .filter(([id]) => id !== "lobby")
    .map(([id, [label]], i) => {
      const profile = state.hotel?.profiles?.[id]
      const name = profile?.name || label,
        n = seed(id + name)
      const [trait, place, habit] = traits.find((a) => a[0] === profile?.habit) || traits[n % 4]
      const working = active.has(id) || (id === "maestro" && state.graph_runs?.some((r) => r.active))
      const gathered =
        meeting?.live &&
        ["__meeting__", "__round__"].includes(meeting.run.team) &&
        meeting.roles.includes(id) &&
        !assigned.has(id)
      const away =
        occupancy[place] < 4 && !working && !gathered && id !== "maestro" && (Math.floor(now / 15000) + i * 2) % 7 < 2
      if (away) occupancy[place]++
      return {
        id,
        name,
        trait,
        habit,
        idx: profile?.palette ?? n % 24,
        room: gathered ? "meeting" : away ? place : id,
        action: gathered ? "Em reunião" : working ? "Trabalhando" : away ? habit : "Disponível",
      }
    })
}
// A meeting represents an actual handoff, revision or approval, never an invented conversation.
export function conference(state) {
  const runs = state.graph_runs || []
  const round = runs.find((r) => r.active && ["__meeting__", "__round__"].includes(r.team))
  if (round)
    return {
      run: round,
      live: true,
      roles: Object.keys(round.steps),
      title: round.awaiting ? "Sua vez" : round.team === "__round__" ? "Mesa-redonda" : "Reunião rápida",
    }
  const run =
    runs.find((r) => r.active && r.awaiting) ||
    runs.find((r) => r.active && Object.keys(r.steps).length > 1) ||
    runs.find((r) => Object.keys(r.steps).length > 1)
  if (!run) return null
  const entries = Object.entries(run.steps)
  const running = entries.filter(([, s]) => s.status === "running")
  const ready = entries.filter(([, s]) => s.status === "done")
  const roles = [
    ...new Set([...(run.awaiting ? ["maestro"] : []), ...running.map(([k]) => k), ...ready.reverse().map(([k]) => k)]),
  ]
  const handoff = running.some(([, s]) => s.deps?.some((id) => run.steps[id]?.status === "done"))
  const live = !!run.active && roles.length >= 2 && !!(run.awaiting || handoff || run.team === "__meeting__")
  return {
    run,
    live,
    roles,
    title: run.awaiting
      ? "Decisão pendente"
      : live
        ? "Equipe em coordenação"
        : run.active
          ? "Preparando o repasse"
          : "Último repasse",
  }
}
