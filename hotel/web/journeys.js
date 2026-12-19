// A journey is deliberately short, opt-in and local to one request.
// The host takes care of clearing it on project switches and after dispatch.
const actions = { click: "Clicar", fill: "Preencher", visit: "Abrir página", expect: "Conferir texto" }
const hints = {
  click: "Nome do botão ou link",
  fill: "Rótulo ou dica do campo",
  visit: "/conta",
  expect: "Texto exato que deve aparecer",
}
const samples = {
  email: "E-mail fictício",
  password: "Senha fictícia",
  name: "Nome fictício",
  number: "Número 2",
  search: "Pesquisa por “Teste”",
}
const byId = (id) => document.getElementById(id)
let editor

function select(items, label, initial) {
  const field = document.createElement("select")
  field.className = "input"
  field.setAttribute("aria-label", label)
  for (const [key, title] of Object.entries(items)) field.add(new Option(title, key))
  field.value = initial
  return field
}

export function setupJourneys() {
  const container = document.querySelector(".qa-tools")
  if (!container || byId("qa-journey")) return
  const box = document.createElement("div")
  box.id = "qa-journey"
  box.innerHTML = [
    '<label class="exec-check"><input type="checkbox" id="qa-enabled"> Testar como usuário</label>',
    '<div class="qa-builder" hidden>',
    "<small>Indique o caminho que uma pessoa faria na página. Use rótulos exatos e termine com o texto que confirma o resultado.</small>",
    '<div class="qa-presets"><button class="btn-ghost" type="button">Exemplo de clique</button><button class="btn-ghost" type="button">Exemplo de login</button></div>',
    '<ol aria-label="Passos do teste"></ol>',
    '<div class="qa-more"><button type="button" class="btn-ghost">+ Adicionar passo</button><small></small></div>',
    "<small>Use apenas páginas locais de teste. O Hotel usa dados fictícios e bloqueia envios POST. Logins que dependem de um servidor precisam de uma simulação local.</small>",
    '<label class="exec-check"><input id="qa-confirm" type="checkbox"> Autorizar estes passos no desktop e no celular antes e após as edições desta rodada</label>',
    '<small class="qa-warning" role="alert"></small></div>',
  ].join("")
  container.append(box)
  const enabled = byId("qa-enabled"),
    visual = byId("view-check"),
    consent = byId("qa-confirm")
  const el = (s) => box.querySelector(s)
  const builder = el(".qa-builder"),
    list = el("ol"),
    add = el(".qa-more button")
  const warning = el(".qa-warning")
  function changed() {
    consent.checked = false
    warning.textContent = ""
  }
  function renumber() {
    const rows = Array.from(list.children)
    add.disabled = rows.length >= 10
    el(".qa-more small").textContent = rows.length + " / 10"
    rows.forEach((row, i) => {
      row.querySelector(".qa-order").textContent = String(i + 1).padStart(2, "0")
      row.querySelector(".qa-remove").setAttribute("aria-label", "Excluir passo " + (i + 1))
    })
    changed()
  }
  function append(action = "click", value = "", sample = "email") {
    if (list.childElementCount >= 10) return
    const row = document.createElement("li")
    const index = document.createElement("span")
    index.className = "qa-order"
    const kind = select(actions, "Ação", action)
    const target = document.createElement("input")
    target.type = "text"
    target.className = "input"
    target.autocomplete = "off"
    target.maxLength = 100
    target.value = value
    const choice = select(samples, "Valor de exemplo", sample)
    choice.classList.add("qa-sample")
    const remove = document.createElement("button")
    remove.type = "button"
    remove.className = "qa-remove btn-ghost"
    remove.textContent = "×"
    remove.onclick = () => {
      row.remove()
      renumber()
    }
    function update() {
      target.placeholder = hints[kind.value]
      target.setAttribute("aria-label", target.placeholder)
      choice.hidden = kind.value !== "fill"
    }
    kind.onchange = update
    update()
    row.append(index, kind, target, remove, choice)
    list.append(row)
    renumber()
    return target
  }
  function preset(login) {
    list.replaceChildren()
    if (login) {
      append("fill", "E-mail", "email")
      append("fill", "Senha", "password")
    }
    append("click", login ? "Entrar" : "Abrir")
    append("expect", login ? "Minha conta" : "Bem-vindo")
  }
  enabled.onchange = () => {
    builder.hidden = !enabled.checked
    if (enabled.checked) {
      visual.checked = true
      if (!list.childElementCount) {
        append("click")
        append("expect")
      }
    }
    changed()
  }
  visual.addEventListener("change", () => {
    if (!visual.checked) {
      enabled.checked = false
      builder.hidden = true
      changed()
    }
  })
  for (const id of ["view-url", "view-start", "view-reference"]) byId(id)?.addEventListener("input", changed)
  el(".qa-presets button:first-child").onclick = () => preset(false)
  el(".qa-presets button:last-child").onclick = () => preset(true)
  add.onclick = () => append("expect")?.focus()
  list.addEventListener("input", changed)
  consent.onchange = () => {
    warning.textContent = ""
  }
  function invalid(text) {
    warning.textContent = text
    throw Error("Agente Usuário · " + text)
  }
  editor = {
    reset() {
      enabled.checked = false
      builder.hidden = true
      list.replaceChildren()
      changed()
    },
    read() {
      if (!enabled.checked || !visual.checked) return {}
      const steps = Array.from(list.children, (row) => {
        const action = row.querySelector("select").value
        const target = row.querySelector("input").value.trim()
        if (!target) invalid("Complete os passos em Ajustes ou desative o roteiro.")
        if (
          action === "visit" &&
          (!/^\/[a-zA-Z0-9_./-]*$/.test(target) || target.includes("//") || target.includes("/."))
        )
          invalid("Use um caminho local como /conta.")
        return { action, target, ...(action === "fill" ? { sample: row.querySelector(".qa-sample").value } : {}) }
      })
      if (steps.at(-1)?.action !== "expect") invalid("Termine com o passo Conferir texto.")
      if (!consent.checked) invalid("Confira o roteiro e autorize as interações em Ajustes.")
      return { journey: { consent: true, steps } }
    },
  }
}

export function readJourney() {
  return editor?.read() || {}
}
export function resetJourney() {
  editor?.reset()
}
