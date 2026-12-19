import { el } from "./dom.js"
const short = (p) => p.split(/[\\/]/).filter(Boolean).pop() || p
const fmt = (n) => n.toLocaleString("pt-BR")
export function setupDirector({ get, api, poll, apply, selectTask, flush }) {
  const entry = el("button", "Diretor", "btn-ghost")
  entry.id = "director-open"
  entry.title = "Diretor · projetos, entregas, fila e consumo"
  document.querySelector("#district-open").after(entry)
  const modal = el("dialog")
  modal.id = "director"
  modal.setAttribute("aria-label", "Modo Diretor")
  document.body.append(modal)
  const header = el("header"),
    nav = el("nav"),
    body = el("section"),
    status = el("div", "", "dir-status")
  status.setAttribute("role", "status")
  modal.append(header, nav, status, body)
  let tab = 0,
    data,
    drag = "",
    generation = 0,
    busy = false,
    activeProject,
    stamp = ""
  let favorites = new Set()
  try {
    favorites = new Set(JSON.parse(localStorage.getItem("hotel.favorites") || "[]"))
  } catch {}
  const btn = (text, fn, cls = "") => {
    const b = el("button", text, cls)
    b.type = "button"
    b.onclick = async () => {
      if (busy) return
      busy = b.disabled = true
      status.textContent = ""
      try {
        await fn()
      } catch (e) {
        status.textContent = e.message
      } finally {
        busy = b.disabled = false
      }
    }
    return b
  }
  const request = (action, extra = {}) =>
    api("/api/director", { method: "POST", body: JSON.stringify({ action, project: activeProject, ...extra }) })
  async function load(action = "view", extra = {}) {
    const seq = ++generation,
      next = await request(action, extra)
    if (seq !== generation || activeProject !== get()?.project) return
    data = next
    render()
    if (action !== "view") await poll()
  }
  async function visit(path, id) {
    if (activeProject !== get().project) throw Error("Projeto alterado.")
    if (path !== activeProject) {
      if (!(await flush())) throw Error("Confira o rascunho antes de sair.")
      const next = await api("/api/project", { method: "POST", body: JSON.stringify({ path }) })
      apply(next)
      activeProject = next.project
    }
    if (id) {
      await request("read", { id })
      if (get().graph_runs?.some((r) => r.id === id)) selectTask(id)
      else {
        status.textContent = "Entrega antiga fora das tarefas recentes."
        return
      }
    }
    modal.close()
    poll()
  }
  const labels = ["Projetos", "Entregas", "Fila", "Consumo", "Memória"]
  const tabs = labels.map((label, i) =>
    btn(label, () => {
      tab = i
      return load()
    }),
  )
  nav.append(...tabs)
  header.append(
    el("strong", "Diretor"),
    el("small"),
    btn("Atualizar", () => load()),
    btn("Fechar", () => modal.close()),
  )
  const card = (title, sub) => {
    const item = el("article"),
      meta = el("div", "", "dir-meta")
    meta.append(el("strong", title), el("small", sub))
    item.append(meta)
    body.append(item)
    return item
  }
  function summary(rows) {
    const list = rows.flatMap((r) => Object.values(r.models)),
      sum = (k) => list.reduce((n, m) => n + m[k], 0)
    return { calls: sum("calls"), tokens: sum("tokens"), unknown: sum("unknown"), cost: sum("cost") }
  }
  const usageText = (u) =>
    fmt(u.calls) +
    " chamadas · " +
    fmt(u.tokens) +
    " tokens informados" +
    (u.unknown ? " · " + u.unknown + " sem medição" : "") +
    (u.cost ? " · US$ " + u.cost.toFixed(3) : " · custo não informado")
  function render() {
    const state = get(),
      project = activeProject
    if (!modal.open || state.project !== project) return
    header.querySelector("small").textContent = short(project)
    tabs.forEach((b, i) => b.setAttribute("aria-pressed", String(i === tab)))
    tabs[1].textContent = "Entregas · " + data.receipts.filter((r) => !r.read).length
    body.replaceChildren()
    const local = data.usage.filter((r) => r.project === project)
    const policy = (change) =>
      load("policy", {
        tokens: 0,
        calls: 0,
        ...data.local,
        globalTokens: data.global.tokens || 0,
        globalCalls: data.global.calls || 0,
        ...change,
      })
    if (tab === 0) {
      const items = new Map((state.city || []).map((h) => [h.path, h]))
      for (const h of [...(state.cityStatus || []), { path: project }]) if (!items.has(h.path)) items.set(h.path, h)
      const list = [...items.values()].sort((a, b) => Number(favorites.has(b.path)) - Number(favorites.has(a.path)))
      const overview = el("div", "", "dir-summary")
      overview.append(
        el(
          "strong",
          (state.cityStatus || []).reduce((n, h) => n + h.active, 0) + " / " + state.cityLimit + " em andamento",
        ),
        el("span", data.queue.length + " na fila"),
        el("span", usageText(summary(data.usage))),
      )
      body.append(overview)
      if (data.estimate)
        body.append(
          el("small", "Estimativa antes do próximo pedido · " + fmt(data.estimate) + " tokens pela média do hotel."),
        )
      if (data.budget)
        body.append(
          btn(data.budget + " · Revisar fila", () => {
            tab = 2
            render()
          }),
        )
      for (const h of list) {
        const s = state.cityStatus?.find((v) => v.path === h.path),
          fav = favorites.has(h.path)
        const last = data.receipts.find((r) => r.project === h.path)
        const item = card(
          (h.sign || short(h.path)) + (project === h.path ? " · Atual" : ""),
          [
            s?.attention ||
              (s?.active
                ? s.done + "/" + s.total + " etapas"
                : last?.error
                  ? "Com pendência"
                  : last
                    ? "Concluído"
                    : "Disponível"),
            (s?.queued || 0) + " na fila",
            fmt(summary(data.usage.filter((r) => r.project === h.path)).calls) + " chamadas",
          ].join(" · "),
        )
        item.title = h.path
        const tile = el("span", "", "dir-hotel")
        tile.style.setProperty("--hue", String((h.path.length * 67) % 360) + "deg")
        tile.setAttribute("aria-hidden", "true")
        item.prepend(tile)
        item.dataset.state = s?.attention ? "wait" : s?.active ? "active" : last?.error ? "error" : ""
        item.append(
          btn(
            fav ? "★" : "☆",
            () => {
              if (fav) favorites.delete(h.path)
              else favorites.add(h.path)
              localStorage.setItem("hotel.favorites", JSON.stringify([...favorites]))
              render()
            },
            "dir-star",
          ),
          btn("Abrir", () => visit(h.path)),
        )
      }
    }
    if (tab === 1) {
      if (!data.receipts.length) body.append(el("p", "As entregas de todos os hotéis aparecerão aqui."))
      for (const r of data.receipts) {
        const item = card(
          (r.read ? "" : "● ") + short(r.project) + " · " + r.title,
          new Date(r.at).toLocaleString("pt-BR") + " · " + (r.error || "Concluído"),
        )
        item.dataset.state = r.error ? "error" : ""
        if (!r.read) item.append(btn("Marcar lida", () => load("read", { id: r.id })))
        item.append(btn("Ver tarefa", () => visit(r.project, r.id)))
        if (r.project === project) item.append(btn("Arquivos", () => preview(r.id)))
      }
    }
    if (tab === 2) {
      const rows = data.queue.filter((t) => t.project === project)
      card(
        short(project),
        data.local.paused ? "Novos pedidos aguardam." : "Arraste para mudar a ordem ou escolha uma prioridade.",
      ).append(btn(data.local.paused ? "Retomar" : "Pausar hotel", () => policy({ paused: !data.local.paused })))
      if (!rows.length) body.append(el("p", "Nenhum pedido na fila deste hotel."))
      for (const t of rows) {
        const item = card(t.title, t.reason),
          update = (changes) => load("queue", { id: t.id, ...changes })
        item.draggable = true
        item.ondragstart = () => (drag = t.id)
        item.ondragend = () => (drag = "")
        item.ondragover = (e) => e.preventDefault()
        item.ondrop = async (e) => {
          e.preventDefault()
          if (!drag || drag === t.id) return
          try {
            await load("queue", { id: drag, before: t.id })
          } catch (err) {
            status.textContent = err.message
          }
        }
        const control = (label, choices, value, fn) => {
          const select = el("select")
          select.setAttribute("aria-label", label)
          for (const [v, name] of choices) select.add(new Option(name, v))
          select.value = value
          select.onchange = async () => {
            try {
              await fn(select.value)
            } catch (err) {
              select.value = value
              status.textContent = err.message
            }
          }
          item.append(select)
        }
        control(
          "Prioridade",
          ["Baixa", "Normal", "Alta", "Urgente"].map((n, i) => [i, n]),
          t.priority,
          (v) => update({ priority: Number(v) }),
        )
        control(
          "Depende de",
          [
            ["", "Sem dependência"],
            ...rows.filter((q) => q.id !== t.id).map((q) => [q.id, "Após " + q.title.slice(0, 36)]),
          ],
          t.depends || "",
          (v) => update({ depends: v }),
        )
        if (t.failed) item.append(btn("Tentar de novo", () => update({ retry: true })))
        if (t.reason.includes("Orçamento"))
          item.append(btn("Autorizar este pedido acima do limite", () => update({ authorize: true })))
        item.append(
          btn("Remover", async () => {
            await api("/api/queue/remove", { method: "POST", body: JSON.stringify({ id: t.id, project }) })
            await load()
          }),
        )
      }
    }
    if (tab === 3) {
      const inputs = {}
      for (const [label, rows, limits, prefix] of [
        ["Cidade", data.usage, data.global, "global"],
        [short(project), local, data.local, ""],
      ]) {
        const use = summary(rows),
          item = card(label + " · Hoje", usageText(use))
        for (const [key, title] of [
          ["tokens", "Tokens/dia"],
          ["calls", "Chamadas/dia"],
        ]) {
          const wrap = el("label", title),
            input = el("input")
          input.type = "number"
          input.min = 0
          input.value = limits[key] || 0
          if (limits[key] && use[key] >= limits[key] * 0.8) wrap.prepend("⚠ ")
          inputs[prefix ? prefix + key[0].toUpperCase() + key.slice(1) : key] = input
          wrap.append(input)
          item.append(wrap)
        }
      }
      body.append(
        el(
          "small",
          "0 desativa o limite. Novos pedidos ficam na fila quando o consumo informado atinge o limite. Rodadas já iniciadas continuam. Para modelos sem medição, limite as chamadas.",
        ),
        btn(
          "Salvar limites",
          () => policy(Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, Number(v.value)]))),
          "primary",
        ),
      )
      const names = new Set(local.flatMap((r) => Object.keys(r.models)))
      for (const name of names)
        card(
          name,
          usageText(summary(local.filter((r) => r.models[name]).map((r) => ({ models: { [name]: r.models[name] } })))),
        )
      body.append(
        el(
          "small",
          data.estimate
            ? "Média recente de " + fmt(data.estimate) + " tokens por pedido medido neste hotel."
            : "Sem amostra para estimar tokens.",
        ),
      )
    }
    if (tab === 4) {
      const notes = el("textarea"),
        learn = el("input"),
        label = el("label", " Usar os últimos erros deste hotel como contexto")
      notes.maxLength = 1200
      notes.rows = 5
      notes.placeholder = "Preferências desta equipe, decisões ou aprendizados relevantes…"
      notes.value = data.local.notes || ""
      learn.type = "checkbox"
      learn.checked = !!data.local.learn
      label.prepend(learn)
      const previous = data.receipts.filter((r) => r.project === project && !r.error)
      const hints = [
        [/test|valid|verifi/i, "Validar as alterações e informar os testes executados."],
        [/mobile|responsiv|celular/i, "Conferir o layout em telas pequenas."],
        [/animaç|transiç/i, "Respeitar a preferência por movimento reduzido."],
        [/português|pt-br/i, "Usar português do Brasil."],
      ]
      for (const [pattern, tip] of hints) {
        if (previous.filter((r) => pattern.test(r.title)).length >= 2 && !notes.value.includes(tip)) {
          const item = card("Preferência sugerida", tip)
          item.append(
            btn("Incluir", () => {
              notes.value = (notes.value + "\n" + tip).trim().slice(0, 1200)
              item.remove()
            }),
          )
        }
      }
      body.append(
        el("strong", "Orientações de " + short(project)),
        notes,
        label,
        el("small", "Com Memória ativa, as preferências acompanham as etapas deste projeto. Evite dados privados."),
        btn("Salvar memória", () => policy({ notes: notes.value, learn: learn.checked }), "primary"),
      )
    }
  }
  async function preview(id, file) {
    const result = await request("preview", { id, file })
    body.replaceChildren(btn("‹ Entregas", render))
    if (!file) {
      body.append(
        el(
          "p",
          "Ponto anterior à edição · arquivos de texto existentes. Confira também alterações de outros aplicativos." +
            (result.limited ? " Captura limitada." : ""),
        ),
      )
      for (const path of result.files) card(path, "").append(btn("Comparar", () => preview(id, path)))
      if (!result.files.length) body.append(el("small", "Nenhum arquivo elegível alterado."))
      return
    }
    const compare = el("div", "", "dir-compare")
    for (const [title, text] of [
      ["Antes", result.before],
      ["Agora", result.after],
    ]) {
      const col = el("div")
      col.append(el("strong", title), el("pre", text || "(vazio ou removido)"))
      compare.append(col)
    }
    body.append(el("strong", file), compare)
    if (result.changed) body.append(el("p", "O arquivo mudou depois da entrega. Restauração bloqueada."))
    else
      body.append(
        btn("Restaurar este arquivo", () => {
          body.append(
            btn(
              "Confirmar substituição por versão anterior",
              async () => {
                await request("restore", { id, file })
                await preview(id)
                status.textContent = "Arquivo restaurado."
              },
              "primary",
            ),
          )
        }),
      )
  }
  entry.onclick = async () => {
    activeProject = get()?.project
    if (!activeProject) return
    modal.showModal()
    status.textContent = ""
    try {
      await load()
    } catch (e) {
      status.textContent = e.message
    }
  }
  return (state) => {
    if (modal.open && activeProject !== state.project) modal.close()
    const count = state.director?.unread || 0
    const estimate = state.director?.estimate
    const send = document.querySelector("#btn-run")
    send.title =
      state.director?.budget ||
      (estimate
        ? "Estimativa pelo histórico: " + fmt(estimate) + " tokens por pedido"
        : "Sem amostra para estimar o consumo")
    entry.title = send.title
    if (state.director?.budget) entry.setAttribute("aria-label", "Diretor · Orçamento diário atingido")
    else entry.removeAttribute("aria-label")
    entry.classList.toggle("over", !!state.director?.budget)
    entry.textContent = state.director?.budget ? "Diretor · Limite" : count ? "Diretor · " + count : "Diretor"
    const key = JSON.stringify([state.project, state.cityStatus, state.director?.latest, count])
    if (
      stamp !== key &&
      modal.open &&
      (tab === 0 || tab === 2) &&
      !busy &&
      !drag &&
      !body.contains(document.activeElement)
    )
      load().catch((e) => (status.textContent = e.message))
    stamp = key
  }
}
