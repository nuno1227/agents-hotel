import { el } from "./dom.js"
// Keep the composer and execution controls owned by the Hotel. The workspace
// reads their state and links to the existing review / confirmation screens.
const $ = (id) => document.getElementById(id)
function button(text, fn) {
  const node = el("button", text)
  node.type = "button"
  node.onclick = fn
  return node
}
const field = (title, child) => {
  const row = el("label", title)
  row.append(child)
  return row
}
const defaults = ["#19151F", "#50334E", "#B45D55", "#F6AE60", "#FFF3DA"]
const captions = {
  waiting: "Na fila",
  done: "Entregue",
  failed: "Falha",
  running: "Em curso",
  blocked: "Bloqueada",
  cancelled: "Cancelada",
}
const date = (t) =>
  new Date(t * 1000).toLocaleString("pt-BR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })

export function setupWorkspace({ api, get, selectTask, renderMarkdown }) {
  const tab = el("button", "Painel", "tab")
  tab.type = "button"
  tab.dataset.tab = "workspace"
  tab.insertAdjacentHTML(
    "afterbegin",
    '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M10 9v11"/></svg>',
  )
  const hotel = document.querySelector('[data-tab="predio"]')
  hotel.after(tab)
  const root = el("section", "", "view")
  root.id = "view-workspace"
  root.innerHTML =
    '<div class="ws-bar"><button type="button">‹ Hotel</button><select aria-label="Pedido em análise"></select><button type="button">Direção ↗</button></div><div class="ws-grid"><aside><header></header><div class="ws-feed"></div></aside><div class="ws-resize" tabindex="0" role="separator" aria-label="Largura da conversa" aria-orientation="vertical" aria-valuemin="24" aria-valuemax="61"></div><section><nav></nav><div class="ws-body"></div></section></div>'
  $("view-predio").after(root)
  const find = (q) => root.querySelector(q)
  const pick = find("select"),
    pane = find(".ws-body"),
    feed = find(".ws-feed"),
    header = find("header")
  find(".ws-bar button").onclick = () => hotel.click()
  find(".ws-bar button:last-child").onclick = () => $("director-open").click()
  const grid = find(".ws-grid"),
    handle = find(".ws-resize")
  let size = 36
  function resize(n) {
    size = Math.max(24, Math.min(61, Math.round(n)))
    grid.style.setProperty("--left", size + "%")
    handle.setAttribute("aria-valuenow", String(size))
  }
  handle.onpointerdown = (e) => {
    if (e.button === 0) handle.setPointerCapture(e.pointerId)
  }
  handle.onpointermove = (e) => {
    if (!handle.hasPointerCapture(e.pointerId)) return
    const rect = grid.getBoundingClientRect()
    resize(((e.clientX - rect.left) * 100) / rect.width)
  }
  handle.onkeydown = (e) => {
    if (["ArrowRight", "ArrowLeft"].includes(e.key)) {
      e.preventDefault()
      resize(size + (e.key === "ArrowRight" ? 2 : -2))
    }
  }
  handle.ondblclick = () => resize(36)
  resize(size)
  let project,
    runId = "",
    menu = "Prévia",
    listKey,
    chatKey,
    paneKey,
    generation = 0,
    detached
  const choices = ["Prévia", "Arquivos", "Estúdio"]
  const tabs = choices.map((label) => {
    const item = button(label, () => {
      menu = label
      sync()
    })
    find("nav").append(item)
    return item
  })
  find("nav").append(
    button("Ampliar", (e) => {
      const full = grid.classList.toggle("ws-wide")
      e.currentTarget.textContent = full ? "Dividir" : "Ampliar"
      e.currentTarget.setAttribute("aria-pressed", String(full))
    }),
  )
  const send = (route, data) => api("/api/" + route, { method: "POST", body: JSON.stringify({ ...data, project }) })
  const task = () => get()?.graph_runs?.find((r) => r.id === runId)
  const toTask = () => selectTask(runId)
  const drafts = new Map()
  pick.onchange = () => {
    runId = pick.value
    sync()
  }
  tab.addEventListener("click", () => queueMicrotask(sync))
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ["class"] })
  function sync() {
    const state = get()
    if (!state) return
    if (state.project !== project) {
      project = state.project
      runId = ""
      listKey = chatKey = paneKey = null
      ++generation
      pane.replaceChildren()
      feed.replaceChildren()
      detached?.close()
    }
    if (!root.classList.contains("active")) return
    const runs = state.graph_runs || []
    if (!task() || (runs[0]?.active && listKey && !listKey.split(",").some((key) => key.startsWith(runs[0].id + "-"))))
      runId = runs[0]?.id || ""
    const ids = runs.map((r) => r.id + "-" + r.active).join(",")
    if (listKey !== ids) {
      listKey = ids
      pick.replaceChildren(
        ...runs.map(
          (r) => new Option((r.active ? "● " : "") + date(r.started_at) + " · " + r.prompt.slice(0, 96), r.id),
        ),
      )
      if (!runs.length) pick.add(new Option("Sem pedidos neste projeto", ""))
      pick.disabled = !runs.length
    }
    pick.value = runId
    const run = task()
    const entries = Object.entries(run?.steps || {})
    const nextChat = JSON.stringify([
      runId,
      run?.error,
      run?.active,
      entries.map(([key, s]) => [key, s.status, s.output?.length, s.tool, s.log?.at(-1)]),
    ])
    if (nextChat !== chatKey) {
      const pos = feed.scrollTop
      const follow = feed.scrollHeight - pos - feed.clientHeight < 18
      header.replaceChildren(el("strong", "Conversa"))
      feed.replaceChildren()
      if (run) {
        header.append(button("Tarefa ↗", toTask))
        if (run.active && window.hotelPilot && !run.team?.startsWith("__") && !run.variant)
          header.append(button("Orientar", () => window.hotelPilot(runId)))
        const prompt = el("article", "", "ws-request")
        prompt.append(el("small", "Seu pedido"), el("p", run.prompt))
        feed.append(prompt)
        for (const [key, s] of entries) {
          const text = s.output || s.error || s.log?.at(-1) || s.tool
          if (!text && s.status !== "running") continue
          const msg = el("article")
          const content = el("div", "", "ws-answer")
          if (s.output) renderMarkdown(content, text.replace(/\[([^\]\n]+)\]\(file:[^)\n]+\)/gi, "$1"))
          else content.textContent = text || "Preparando a etapa…"
          msg.append(
            el("small", [state.floors?.[key]?.[0] || key, captions[s.status] || s.status].join(" · ")),
            content,
          )
          feed.append(msg)
        }
        if (run.error) feed.append(el("p", run.error, "ws-alert"))
      } else {
        feed.append(
          el("h2", "Vamos começar?"),
          el("p", "Escreva seu primeiro pedido na barra inferior. Acompanhe aqui o que cada especialista entregar."),
          button("Escrever pedido", () => $("exec-prompt").focus()),
        )
      }
      feed.scrollTop = chatKey && follow ? feed.scrollHeight : pos
      chatKey = nextChat
    }
    const nextPane =
      menu === "Estúdio"
        ? menu + runId
        : JSON.stringify([
            menu,
            runId,
            run?.active,
            run?.visualReport?.length,
            entries.map(([, s]) => s.changes?.length),
          ])
    if (nextPane === paneKey) return
    paneKey = nextPane
    const seq = ++generation
    tabs.forEach((b, i) => b.setAttribute("aria-pressed", String(choices[i] === menu)))
    pane.replaceChildren()
    pane.scrollTop = 0
    if (menu === "Prévia") preview(run, seq)
    else if (menu === "Arquivos") files(run, entries, seq)
    else studio(seq)
  }
  function compare(items) {
    const controls = el("div", "", "ws-tools")
    const stage = el("div", "", "ws-compare")
    const picks = [el("select"), el("select")]
    function draw() {
      stage.replaceChildren()
      for (const pick of picks) {
        const item = items.find((i) => i.name === pick.value)
        if (!item) continue
        const figure = el("figure")
        const img = el("img")
        img.src = item.url
        img.alt = item.title
        figure.append(el("figcaption", item.title), img)
        stage.append(figure)
      }
    }
    picks.forEach((pick, i) => {
      pick.setAttribute("aria-label", i ? "Comparar com" : "Captura principal")
      if (i) pick.add(new Option("Sem comparação", ""))
      for (const item of items) pick.add(new Option(item.title, item.name))
      pick.onchange = draw
      controls.append(pick)
    })
    picks[1].value = items.find((i) => i !== items[0] && i.width === items[0].width)?.name || ""
    const expand = button("Destacar ↗", () => {
      detached?.close()
      try {
        detached = window.open("", "_blank", "popup,width=1160,height=780")
      } catch {
        detached = null
      }
      if (!detached || detached.closed) {
        const dlg = el("dialog", "", "ws-overlay")
        const close = button("Fechar", () => dlg.close())
        dlg.append(close, stage.cloneNode(true))
        dlg.onclose = () => dlg.remove()
        document.body.append(dlg)
        dlg.showModal()
        return
      }
      detached.opener = null
      detached.document.title = "Agents Hotel · Capturas"
      const clone = stage.cloneNode(true)
      clone.style = "display:flex;color:#f5eee9;font:14px system-ui"
      for (const f of clone.children) f.style = "flex:1;margin:12px;min-width:0"
      for (const img of clone.querySelectorAll("img")) img.style = "display:block;max-width:100%;margin:10px auto"
      detached.document.body.style.background = "#191719"
      detached.document.body.append(clone)
    })
    controls.append(expand)
    pane.append(controls, stage)
    draw()
  }
  async function preview(run, seq) {
    if (run?.control?.visual || run?.visualReport || run?.evidence) {
      pane.append(el("p", "Abrindo capturas…"))
      let images = [],
        error
      try {
        images = (await send("evidence", { id: run.id })).images || []
      } catch (e) {
        error = e.message
      }
      if (seq !== generation) return
      pane.replaceChildren()
      const valid = images
        .filter((i) => /^data:image\/png;base64,/i.test(i.url))
        .map((i) => {
          const width = i.name.includes("390") ? 390 : 1440
          const name = i.name.startsWith("antes") ? "Antes" : i.name.includes("referencia") ? "Referência" : "Depois"
          return { ...i, width, title: name + " · " + width + " px" }
        })
        .sort(
          (a, b) => Number(b.title.startsWith("Depois")) - Number(a.title.startsWith("Depois")) || b.width - a.width,
        )
      if (valid.length) compare(valid)
      else
        pane.append(
          el("p", error || "Ainda não há capturas disponíveis."),
          button("Atualizar", () => {
            paneKey = null
            sync()
          }),
        )
      if (run.visualReport) pane.append(el("h2", "Análise de design"), el("p", run.visualReport))
    } else {
      const box = el("div", "", "ws-empty")
      box.append(
        el("small", "Inspeção de interface"),
        el("h2", "Como ficou a entrega?"),
        el(
          "p",
          "Em uma edição com a equipe automática, ative a inspeção visual em Ajustes. Compare aqui as capturas no celular e no desktop.",
        ),
        button("Abrir ajustes", () => {
          $("options-toggle").click()
          const qa = document.querySelector(".qa-tools")
          if (qa) {
            qa.open = true
            qa.scrollIntoView({ block: "center" })
          }
        }),
        button("Organizar referências", () => tabs[2].click()),
      )
      pane.append(box)
    }
  }
  async function files(run, entries, seq) {
    const diffs = entries.flatMap(([, s]) => s.changes || [])
    const proposal = run?.delivery || run?.candidate
    if (proposal?.diff) diffs.push({ path: "Proposta · alterações", diff: proposal.diff })
    for (const file of diffs) {
      const row = el("details"),
        summary = el("summary", file.path)
      const code = el("pre")
      for (const line of (file.diff || "Sem prévia de texto.").split("\n")) {
        code.append(el("span", line + "\n", line[0] === "+" ? "ws-plus" : line[0] === "-" ? "ws-minus" : ""))
      }
      row.append(summary, code)
      pane.append(row)
    }
    if (!diffs.length && run?.mode === "edit" && !run.active) {
      try {
        const { files = [] } = await send("director", { action: "preview", id: run.id })
        if (seq !== generation) return
        for (const file of files) {
          const row = el("details"),
            columns = el("div", "", "ws-compare")
          row.append(el("summary", file), columns)
          pane.append(row)
          row.ontoggle = async () => {
            if (!row.open || columns.childElementCount) return
            try {
              const item = await send("director", { action: "preview", id: run.id, file })
              for (const [name, body] of [
                ["Antes", item.before],
                ["Agora", item.after],
              ]) {
                const block = el("div")
                block.append(el("small", name), el("pre", body || "(vazio)"))
                columns.append(block)
              }
            } catch (e) {
              columns.textContent = e.message
            }
          }
        }
      } catch (e) {
        if (seq === generation) pane.append(el("p", e.message))
      }
    }
    if (seq !== generation) return
    if (!pane.childElementCount) pane.append(el("p", "Nenhuma alteração de texto disponível para comparar."))
    if (run) pane.append(button("Ver tarefa completa ↗", toTask))
    pane.append(
      button("Configurar propostas", () => {
        const mode = $("exec-mode")
        mode.value = "propose"
        mode.dispatchEvent(new Event("change", { bubbles: true }))
        $("options-toggle").click()
        $("exec-best").focus()
      }),
    )
  }

  async function studio(seq) {
    const owner = project
    const tag = "estudio-visual"
    let draft = drafts.get(owner)
    if (!draft) {
      pane.append(el("p", "Abrindo o Cérebro do projeto…"))
      try {
        const index = await send("brain", { op: "list" })
        if (seq !== generation) return
        const meta = index.notes.find((n) => !n.archived && n.tags?.includes(tag))
        const note = meta ? await send("brain", { op: "read", id: meta.id }) : null
        if (seq !== generation) return
        draft = {
          note,
          body: note?.body || "## Paleta\n" + defaults.join(" ") + "\n\n## Direção visual\n\n\n## Referências\n",
        }
      } catch (e) {
        if (seq === generation)
          pane.replaceChildren(
            el("p", e.message),
            button("Tentar novamente", () => {
              paneKey = null
              sync()
            }),
          )
        return
      }
    }
    pane.replaceChildren()
    const editor = el("textarea")
    editor.value = draft.body
    editor.rows = 10
    const palette = el("div", "", "ws-palette")
    const refs = el("div", "", "ws-refs")
    const status = el("p")
    status.setAttribute("role", "status")
    const render = () => {
      palette.replaceChildren()
      const colors = [...editor.value.matchAll(/#[a-f\d]{6}\b/gi)].slice(0, 10)
      for (const { 0: color, index } of colors) {
        const swatch = el("input")
        swatch.type = "color"
        swatch.value = color
        swatch.onchange = () => {
          editor.setRangeText(swatch.value.toUpperCase(), index, index + 7)
          editor.oninput()
        }
        palette.append(field(color, swatch))
      }
      refs.replaceChildren()
      const urls = new Set(editor.value.match(/https:\/\/[^\s<>"')\]]+/gi) || [])
      for (const url of [...urls].slice(0, 10)) {
        try {
          new URL(url)
        } catch {
          continue
        }
        const entry = button("Usar na inspeção ↗", () => {
          const input = $("view-reference")
          if (input.value && input.value !== url && !confirm("Substituir a referência atual?")) return
          $("options-toggle").click()
          input.closest("details").open = true
          input.value = url
          input.dispatchEvent(new Event("input", { bubbles: true }))
          input.focus()
        })
        refs.append(field(url, entry))
      }
    }
    editor.oninput = () => {
      drafts.set(owner, draft)
      draft.body = editor.value
      status.textContent = "Rascunho nesta janela."
      render()
    }
    const save = button("Salvar no Cérebro", async () => {
      if (draft.saving) return
      const note = draft.note
      const data = {
        op: "save",
        title: note?.title || "Identidade visual do projeto",
        tags: note?.tags || [tag, "design", "fixa"],
        body: draft.body,
      }
      if (note) Object.assign(data, { id: note.id, revision: note.revision, updated: note.updated })
      draft.saving = true
      drafts.set(owner, draft)
      save.disabled = editor.disabled = true
      status.textContent = "Salvando…"
      try {
        draft.note = await send("brain", data)
        if (data.body === draft.body) drafts.delete(owner)
        status.textContent = "Identidade salva no Cérebro deste projeto."
      } catch (e) {
        status.textContent = e.message
      } finally {
        draft.saving = false
        save.disabled = editor.disabled = false
      }
    })
    const reload = button("Recarregar", () => {
      if (draft.saving || (drafts.has(owner) && !confirm("Descartar este rascunho e reler o Cérebro?"))) return
      drafts.delete(owner)
      paneKey = null
      sync()
    })
    pane.append(
      el("small", get().project_name),
      el("h2", "Identidade visual"),
      el(
        "p",
        "Descreva a linguagem do projeto, inclua cores em hexadecimal e links HTTPS. A nova nota fica fixada na memória do projeto.",
      ),
      palette,
      field("Guia de estilo · Markdown", editor),
      save,
      reload,
      status,
      refs,
    )
    render()
    const selected = task()
    if (selected?.visualReport) {
      const board = el("div", "", "ws-board")
      pane.append(el("h3", "Referências da rodada"), board)
      try {
        const { images = [] } = await send("evidence", { id: selected.id })
        if (seq !== generation) return
        for (const item of images) {
          if (!/^data:image\/png;base64,/i.test(item.url)) continue
          const tile = button("", () => tabs[0].click())
          const img = el("img")
          img.alt = item.name
          img.src = item.url
          img.loading = "lazy"
          tile.append(img, el("small", item.name.replace(/\.png$/, "")))
          board.append(tile)
        }
        if (!board.childElementCount) board.textContent = "Sem imagens armazenadas."
      } catch (e) {
        board.textContent = e.message
      }
    }
  }
  return sync
}
