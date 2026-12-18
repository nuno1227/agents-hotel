// Agents Hotel 2.0 · small interaction layer for the "Suite" design.
// Notices when the team needs you, keyboard shortcuts and the live indicator.
// It only reads the DOM rendered by app.js, so it never changes a run.
const $ = id => document.getElementById(id)
const busy = new Set(["running", "checking"])
const notices = {
  decision: ["warn", "A equipe precisa de você", "Uma etapa aguarda sua aprovação.", "Decidir"],
  attention: ["warn", "Entrega com pendências", "Confira o que ainda falta verificar.", "Revisar"],
  finished: ["ok", "Entrega concluída", "O resultado, os arquivos e as verificações estão em Tarefas.", "Abrir"],
  error: ["error", "A rodada parou", "Abra a tarefa para ver o motivo e retomar.", "Ver"],
}

function stack() {
  let host = $("suite-toasts")
  if (!host) {
    host = document.createElement("div")
    host.id = "suite-toasts"
    host.setAttribute("role", "status")
    host.setAttribute("aria-live", "polite")
    document.body.append(host)
  }
  return host
}

export function toast(kind, title, detail, action, onAction) {
  const item = document.createElement("div")
  item.className = "suite-toast"
  item.dataset.kind = kind
  const dot = document.createElement("i")
  const strong = document.createElement("strong")
  strong.textContent = title
  const span = document.createElement("span")
  span.textContent = detail
  item.append(dot, strong, span)
  if (action) {
    const button = document.createElement("button")
    button.type = "button"
    button.textContent = action
    button.onclick = () => { item.remove(); onAction?.() }
    item.append(button)
  }
  stack().append(item)
  const timer = setTimeout(() => item.remove(), 9000)
  item.addEventListener("pointerenter", () => clearTimeout(timer), { once: true })
  while (stack().children.length > 3) stack().firstElementChild.remove()
}

function openTask() {
  const link = document.querySelector("#delivery-summary .outcome-link")
  if (link) link.click()
  else document.querySelector('.tab[data-tab="tarefas"]')?.click()
}

function watchLift() {
  const lift = $("service-lift")
  if (!lift) return
  let last = lift.dataset.phase
  new MutationObserver(() => {
    const phase = lift.dataset.phase
    document.body.classList.toggle("team-live", busy.has(phase))
    if (phase === last) return
    const was = last
    last = phase
    const notice = notices[phase]
    if (!notice || !(busy.has(was) || (was === "decision" && phase !== "decision"))) return
    const [kind, title, detail, action] = notice
    toast(kind, title, detail, action, openTask)
    if (document.hidden) document.title = "● " + title + " · Agents Hotel"
  }).observe(lift, { attributes: true, attributeFilter: ["data-phase"] })
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) document.title = "Agents Hotel"
  })
}

function typing(target) {
  return target instanceof HTMLElement &&
    (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
}

function shortcuts() {
  const dialog = document.createElement("dialog")
  dialog.id = "suite-keys"
  dialog.setAttribute("aria-labelledby", "suite-keys-title")
  const rows = [
    [["/"], "Escrever um pedido"],
    [["Enter"], "Enviar o pedido"],
    [["Shift", "Enter"], "Nova linha no pedido"],
    [["Alt", "1–5"], "Prédio, Painel, Equipes, Tarefas e Atividade"],
    [["Ctrl", "K"], "Buscar andares, equipes e tarefas"],
    [["Esc"], "Fechar painéis"],
    [["?"], "Mostrar estes atalhos"],
  ]
  const title = document.createElement("h2")
  title.id = "suite-keys-title"
  title.textContent = "Atalhos"
  const list = document.createElement("dl")
  for (const [keys, label] of rows) {
    const dt = document.createElement("dt")
    for (const key of keys) {
      const kbd = document.createElement("kbd")
      kbd.textContent = key
      dt.append(kbd)
    }
    const dd = document.createElement("dd")
    dd.textContent = label
    list.append(dt, dd)
  }
  const form = document.createElement("form")
  form.method = "dialog"
  const close = document.createElement("button")
  close.className = "btn-primary"
  close.textContent = "Entendi"
  form.append(close)
  dialog.append(title, list, form)
  document.body.append(dialog)

  window.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey) return
    if (document.querySelector("dialog[open]:not(#suite-keys)")) return
    if (event.altKey && /^Digit[1-5]$/.test(event.code)) {
      const tabs = [...document.querySelectorAll(".masthead .tab[data-tab]")]
      const tab = tabs[Number(event.code.slice(5)) - 1]
      if (tab) { event.preventDefault(); tab.click() }
      return
    }
    if (event.altKey || typing(event.target)) return
    if (event.key === "/") {
      event.preventDefault()
      $("exec-prompt")?.focus()
    } else if (event.key === "?") {
      event.preventDefault()
      if (!dialog.open) dialog.showModal()
    }
  })
}

function composer() {
  const row = document.querySelector(".exec-row")
  if (row) row.dataset.hint = "Enter envia · Shift+Enter quebra linha · ? atalhos"
}

watchLift()
shortcuts()
composer()
