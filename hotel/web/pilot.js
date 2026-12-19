import { el } from "./dom.js"
const $ = (id) => document.getElementById(id)
export function readPilot() {
  if (!$("pilot-enable").checked) return
  const out = { learn: $("pilot-learn").checked && !$("fixed-model").checked }
  for (const k of ["rounds", "calls", "minutes", "tokens"]) {
    const field = $("pilot-" + k)
    if (!field.reportValidity()) throw Error("Revise os limites do Maestro em Ajustes.")
    out[k] = field.valueAsNumber
  }
  return out
}
export function resetPilot() {
  $("pilot-enable").checked = $("pilot-learn").checked = false
  $("pilot-fields").hidden = true
}
export function setupPilot({ api, get, poll }) {
  const opts = el("section")
  opts.id = "pilot-options"
  opts.innerHTML =
    '<label class="exec-check"><input id="pilot-enable" type="checkbox"> Piloto automático com limites</label><div id="pilot-fields" hidden><small>Zero desliga o limite correspondente. Zero correções encerra na primeira revisão. Tokens são conferidos entre chamadas, quando informados pelo modelo.</small><div class="pilot-numbers"></div><label class="exec-check"><input id="pilot-learn" type="checkbox"> Priorizar modelos pelo histórico do projeto</label><small>Requer quatro rodadas por setor e modelo e a opção de modelo único desligada. Mantém o provedor.</small></div>'
  $("fixed-model").closest("label").after(opts)
  for (const [key, title, num, max] of [
    ["rounds", "Correções", 2, 5],
    ["calls", "Chamadas", 16, 100],
    ["minutes", "Minutos", 30, 180],
    ["tokens", "Tokens", 0, 10000000],
  ]) {
    const label = el("label", title),
      i = el("input", "", "input")
    Object.assign(i, { id: "pilot-" + key, type: "number", min: 0, max, value: num, required: true })
    label.append(i)
    opts.querySelector(".pilot-numbers").append(label)
  }
  const toggle = () => {
    $("pilot-fields").hidden = !$("pilot-enable").checked
    $("pilot-learn").disabled = $("fixed-model").checked
  }
  $("pilot-enable").onchange = toggle
  $("fixed-model").addEventListener("change", toggle)
  toggle()
  const btn = el("button", "Maestro", "btn-ghost")
  btn.id = "pilot-open"
  btn.title = "Maestro · orientar a equipe durante uma tarefa"
  $("director-open").after(btn)
  const modal = el("dialog", "", "native-modal")
  modal.id = "pilot"
  modal.setAttribute("aria-label", "Maestro")
  document.body.append(modal)
  modal.innerHTML =
    '<h2>Maestro<button class="btn-ghost" aria-label="Fechar">×</button></h2><select class="input" aria-label="Pedido"></select><div class="pilot-state"></div><section><textarea rows="3" maxlength="1200" class="input" aria-label="Orientação" placeholder="O que a equipe deve considerar na próxima etapa?"></textarea><div class="pilot-row"><select class="input" aria-label="Setor"></select><button>Enviar</button><button>Consultar dupla</button><button>Pausar</button></div><small>Uma orientação chega na próxima etapa do setor. A consulta pede dois pareceres extras de leitura, de Análise e Arquitetura. A pausa aguarda a etapa atual e mantém o relógio ativo.</small></section><div class="pilot-feedback"></div><div class="pilot-inbox"></div><p role="status"></p><details><summary>Desempenho neste projeto</summary><small>Conclusão e avaliação se referem à rodada inteira. O tempo é a média por chamada.</small><div class="pilot-data"></div></details>'
  const [close, send, meet, pause] = modal.querySelectorAll("button")
  const [runs, roles] = modal.querySelectorAll("select")
  const q = (css) => modal.querySelector(css)
  const message = q("textarea"),
    status = q("p"),
    inbox = q(".pilot-inbox"),
    rating = q(".pilot-feedback")
  let project,
    key,
    busy = false
  const list = () => get().graph_runs || []
  const request = (op, extra = {}) =>
    api("/api/pilot", { method: "POST", body: JSON.stringify({ project, id: runs.value, op, ...extra }) })
  async function metrics() {
    const owner = project,
      table = q(".pilot-data")
    table.textContent = "Buscando histórico…"
    try {
      const { rows } = await request("stats")
      if (project !== owner) return
      table.textContent = rows.length ? "" : "Sem chamadas concluídas."
      for (const r of rows) {
        const row = el("div")
        row.append(
          el("strong", r.role + " · " + r.model),
          el(
            "div",
            r.success +
              "/" +
              r.rounds +
              " concluídas · " +
              r.rework +
              " com correções · " +
              r.fail +
              "/" +
              r.calls +
              " chamadas falharam · " +
              (r.ms / r.calls / 1000).toFixed(1) +
              " s · " +
              r.tokens.toLocaleString("pt-BR") +
              " tokens" +
              (r.unknown ? " (parcial)" : "") +
              (r.ratings ? " · " + (r.stars / r.ratings).toFixed(1) + "/5" : ""),
          ),
        )
        table.append(row)
      }
    } catch (e) {
      table.textContent = e.message
    }
  }
  q("details").ontoggle = () => {
    if (q("details").open) metrics()
  }
  function sync() {
    if (!modal.open) return
    if (project !== get().project) {
      modal.close()
      return
    }
    const all = list(),
      run = all.find((r) => r.id === runs.value)
    const g = run?.guidance || {}
    const changed = JSON.stringify([all.map((r) => r.id), run?.id, run?.active, g])
    if (key === changed) return
    key = changed
    const unavailable = !run || run.variant || run.team?.startsWith("__")
    q("section").hidden = !!unavailable || !run.active
    q(".pilot-state").textContent = !run
      ? "Inicie um pedido para acompanhar a equipe."
      : g.limit ||
        (g.pause === "paused"
          ? "Pausada"
          : g.pause
            ? "Pausa solicitada"
            : run.active
              ? "Em andamento · " + (g.stage || "iniciando")
              : run.error || "Concluída")
    pause.textContent = g.pause ? "Retomar" : "Pausar"
    pause.onclick = () => act(g.pause ? "resume" : "pause")
    const role = roles.value
    roles.replaceChildren(
      new Option("Toda a equipe", "*"),
      ...Object.keys(run?.steps || {}).map((r) => new Option(r, r)),
    )
    if (run?.steps?.[role]) roles.value = role
    inbox.replaceChildren()
    for (const u of g.updates || [])
      inbox.append(
        el(
          "div",
          u.role +
            " · " +
            (u.sent ? "Repassada" : run.active ? "Aguardando próxima etapa" : "Sem etapa posterior") +
            "\n" +
            u.text +
            (u.reply ? "\n" + u.reply : ""),
        ),
      )
    for (const d of g.decisions || []) inbox.append(el("div", d))
    rating.replaceChildren()
    if (run && !run.active) {
      rating.append(el("span", "Avaliar entrega"))
      for (let i = 1; i <= 5; i++) {
        const b = el("button", String(i))
        b.setAttribute("aria-pressed", String(g.rating === i))
        b.onclick = () => act("rate", { rating: i })
        rating.append(b)
      }
    }
  }
  async function act(op, data = {}) {
    if (busy || project !== get().project) return
    busy = true
    runs.disabled = true
    status.textContent = ""
    try {
      await request(op, data)
      if (data.text) message.value = ""
      await poll()
      sync()
      if (op === "rate" && q("details").open) await metrics()
    } catch (e) {
      status.textContent = e.message
    } finally {
      busy = runs.disabled = false
    }
  }
  close.onclick = () => modal.close()
  runs.onchange = () => {
    status.textContent = message.value = ""
    sync()
  }
  send.onclick = () => act("send", { text: message.value, role: roles.value })
  meet.onclick = () => act("meeting", { text: message.value, role: "*" })
  window.hotelPilot = (id) => {
    if (busy) return
    project = get().project
    const all = list()
    runs.replaceChildren(...all.map((r) => new Option(r.prompt.slice(0, 90), r.id)))
    runs.value = id || all.find((r) => r.active)?.id || all[0]?.id || ""
    runs.hidden = !all.length
    status.textContent = message.value = ""
    q("details").open = false
    q(".pilot-data").replaceChildren()
    key = ""
    modal.showModal()
    sync()
  }
  btn.onclick = () => window.hotelPilot()
  return sync
}
