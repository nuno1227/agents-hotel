const el = (tag, cls = "", text = "") => {
  const node = document.createElement(tag)
  node.className = cls
  node.textContent = text
  return node
}
const button = (label, click, cls = "") => {
  const node = el("button", cls, label)
  node.type = "button"
  node.onclick = click
  return node
}
const priority = (note) => note.tags.some((t) => ["fixa", "preferencia"].includes(normalize(t)))
const date = (iso) =>
  new Date(iso).toLocaleString("pt-BR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
const normalize = (text) => text.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/\.md$/, "")

// Render only text and explicit references. Never interpret agent output as HTML.
function markdown(parent, body, link) {
  function inline(row, text) {
    const pattern = /\[\[([^\]\n]+)\]\]|\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g
    let from = 0
    for (const match of text.matchAll(pattern)) {
      row.append(text.slice(from, match.index))
      const [, wiki, bold, code, label, url] = match
      if (wiki) row.append(link(wiki))
      else if (url) {
        const anchor = el("a", "", label)
        anchor.href = url
        anchor.target = "_blank"
        anchor.rel = "noopener noreferrer"
        row.append(anchor)
      } else row.append(el(bold ? "strong" : "code", "", bold || code))
      from = match.index + match[0].length
    }
    row.append(text.slice(from))
  }
  let pre = null
  for (const line of body.split(/\r?\n/)) {
    if (/^```/.test(line)) {
      if (pre) pre = null
      else {
        pre = el("pre")
        parent.append(pre)
      }
      continue
    }
    if (pre) {
      pre.append(line + "\n")
      continue
    }
    if (!line.trim()) continue
    const head = line.match(/^(#{1,6})\s+/)
    const list = /^\s*[-*+]\s+/.test(line)
    const tag = head ? "h" + Math.min(6, head[1].length + 1) : line.startsWith("> ") ? "blockquote" : "p"
    const item = el(tag, list ? "br-item" : "")
    inline(item, line.replace(/^(?:#{1,6}|>|\s*[-*+])\s+/, ""))
    parent.append(item)
  }
}

export function setupBrain({ api, get }) {
  const opener = button("Cérebro", open, "br-tab")
  opener.id = "brain-open"
  opener.setAttribute("aria-haspopup", "dialog")
  opener.insertAdjacentHTML(
    "afterbegin",
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="5" cy="7" r="3"/><circle cx="19" cy="6" r="2.5"/><circle cx="13" cy="18" r="3.5"/><path d="M8 7l8.5-1M7 9l4 6m4 0 3-6.5"/></svg>',
  )
  document.querySelector(".masthead .tabs").append(opener)
  const dialog = el("dialog")
  dialog.id = "brain"
  dialog.setAttribute("aria-label", "Cérebro do projeto")
  dialog.innerHTML =
    '<header><h2>Cérebro</h2><span class="br-project"></span><button type="button" class="br-new br-primary">Nova nota</button><button type="button" class="br-close" aria-label="Fechar">×</button></header>' +
    '<div class="br-alert" role="status"></div><div class="br-layout"><aside><div class="br-actions"><select aria-label="Biblioteca"><option>Projeto</option><option disabled>Global</option></select><button type="button">Indexar</button></div><input type="search" aria-label="Buscar notas" placeholder="Buscar nas notas" maxlength="300"><nav aria-label="Filtrar notas"></nav><div class="br-list"></div><details><summary>Pasta .md e biblioteca global</summary><label><input type="checkbox"> Usar biblioteca global</label>Notas globais podem ir para modelos de outros projetos com esta opção ativa. As locais ficam separadas.<p></p></details></aside><section></section></div>'
  document.body.append(dialog)
  const find = (selector) => dialog.querySelector(selector)
  const search = find("input"),
    list = find(".br-list"),
    pane = find("section"),
    alert = find(".br-alert")
  let project,
    index = [],
    results = [],
    current,
    editing = false,
    saving = false,
    filter = 0
  let catalogueReady = false,
    listId = 0,
    readId = 0,
    epoch = 0,
    latest,
    timer,
    saveDraft
  const scope = find("select"),
    share = find("details input"),
    scan = find(".br-actions button")
  let global = false
  function switchScope(next) {
    ++epoch
    clearTimeout(timer)
    global = next
    scope.selectedIndex = Number(next)
    scan.hidden = next
    current = null
    filter = 0
    search.value = ""
    index = []
    results = []
    catalogueReady = false
    alert.textContent = ""
    list.textContent = "Carregando…"
    pane.replaceChildren()
    dialog.classList.remove("br-reading")
    find(".br-new").textContent = global ? "Nova global" : "Nova nota"
    catalogue(true)
  }
  scope.onchange = () => {
    if (blocked()) scope.selectedIndex = Number(global)
    else switchScope(scope.selectedIndex === 1)
  }
  share.onchange = async () => {
    if (blocked()) {
      share.checked = !share.checked
      return
    }
    const seq = epoch
    share.disabled = true
    scope.disabled = true
    try {
      const state = await request("share", { enabled: share.checked })
      if (!active(seq)) return
      scope.options[1].disabled = !state.shared
      if (!state.shared && global) switchScope(false)
      else
        alert.textContent = state.shared
          ? "Escolha Global na lista para ver ou criar notas compartilhadas."
          : "Biblioteca global desativada neste projeto."
    } catch (e) {
      if (active(seq)) {
        share.checked = !share.checked
        report(e)
      }
    } finally {
      if (active(seq)) share.disabled = scope.disabled = false
    }
  }
  async function action(op, data = {}) {
    if (blocked()) return
    const seq = epoch,
      ticket = ++readId
    alert.textContent = op === "index" ? "Lendo nomes de arquivos e declarações…" : "Aprovando…"
    try {
      const saved = await request(op, data)
      if (!active(seq)) return
      if (ticket === readId && !editing) {
        search.value = ""
        filter = 0
        await read(saved.id)
      }
      if (active(seq)) catalogue()
    } catch (e) {
      if (active(seq) && ticket === readId) report(e)
    }
  }
  scan.title = "Criar ou atualizar o índice de arquivos e declarações deste projeto"
  scan.onclick = () => action("index")
  const request = (op, extra = {}) =>
    api("/api/brain", { method: "POST", body: JSON.stringify({ op, project, global, ...extra }) })
  const active = (seq) => seq === epoch && dialog.open && get()?.project === project
  const report = (e) => {
    alert.textContent = e.message || "Não foi possível carregar as notas."
  }
  const blocked = () => {
    if (editing) alert.textContent = saving ? "Salvando…" : "Salve ou descarte a edição antes de sair."
    return editing
  }
  async function open() {
    project = get()?.project
    if (!project || dialog.open) return
    latest = get().director?.latest
    current = null
    filter = 0
    editing = false
    saving = false
    catalogueReady = false
    index = []
    results = []
    search.value = ""
    alert.textContent = ""
    dialog.classList.remove("br-reading")
    find(".br-project").textContent = project.split(/[\\/]/).filter(Boolean).pop() || project
    find("details").open = false
    find("details p").textContent = ""
    pane.replaceChildren()
    list.textContent = "Carregando…"
    dialog.showModal()
    share.disabled = scope.disabled = scope.options[1].disabled = true
    share.checked = false
    switchScope(false)
  }
  function close() {
    if (!blocked()) dialog.close()
  }
  dialog.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  dialog.onclose = () => {
    ++epoch
    clearTimeout(timer)
    saveDraft = null
  }
  find(".br-close").onclick = close
  find(".br-new").onclick = () => edit()
  dialog.onkeydown = (e) => {
    e.stopPropagation()
    if (e.ctrlKey || e.metaKey) {
      if (e.key.toLowerCase() === "s" && editing) {
        e.preventDefault()
        saveDraft?.()
      }
      if (e.key.toLowerCase() === "k") {
        e.preventDefault()
        if (!blocked()) {
          dialog.classList.remove("br-reading")
          search.focus()
        }
      }
    }
  }
  const filters = ["Todas", "Fixas", "Agentes", "Habilidades", "Revisar", "Arquivo"].map((label, i) => {
    const b = button(label, () => {
      filter = i
      renderList()
    })
    find("nav").append(b)
    return b
  })
  function renderList() {
    filters.forEach((b, i) => b.setAttribute("aria-pressed", String(i === filter)))
    list.replaceChildren()
    const rows = results.filter((n) =>
      filter === 5
        ? n.archived
        : !n.archived &&
          [
            true,
            priority(n),
            n.auto || n.role,
            n.skill,
            n.stale || n.duplicateOf || n.conflict || (n.skill && !n.approved),
          ][filter],
    )
    if (!rows.length)
      list.append(el("p", "br-sub", index.length ? "Nenhuma nota neste filtro." : "Nenhuma nota neste projeto."))
    for (const note of rows) {
      const b = button("", () => read(note.id), "br-row")
      b.setAttribute("aria-current", String(note.id === current?.id))
      const kind = note.skill
        ? note.approved
          ? "Aprovada"
          : "Para aprovar"
        : note.conflict
          ? "Conflito"
          : note.stale
            ? "Antiga"
            : note.duplicateOf
              ? "Repetida"
              : priority(note)
                ? "Fixa"
                : note.auto
                  ? "Agentes"
                  : "Manual"
      b.append(
        el(
          "span",
          "br-kicker",
          kind + "  /  " + new Date(note.updated).toLocaleString("pt-BR", { day: "2-digit", month: "short" }),
        ),
        el("strong", "", note.title),
        el("span", "br-sub", note.excerpt.replace(/[\[\]#`*]/g, "")),
      )
      list.append(b)
    }
  }
  async function catalogue(initial = false) {
    const id = ++listId,
      seq = epoch
    const q = search.value.trim()
    try {
      const all = await request("list")
      if (id !== listId || !active(seq)) return
      index = all.notes
      catalogueReady = true
      share.disabled = scope.disabled = false
      share.checked = !!all.shared
      scope.options[1].disabled = !all.shared
      find("details p").textContent =
        all.path +
        (all.skipped
          ? "\n" + all.skipped + " arquivo(s) ignorado(s). Confira o formato, o tamanho e os dados sensíveis."
          : "")
      const rows = q ? (await request("list", { q })).notes : index
      if (id !== listId || !active(seq)) return
      results = rows
      renderList()
      if (editing) return
      if (initial && !current && index.length) await read(index[0].id, false)
      else if (!current) welcome()
    } catch (e) {
      if (active(seq) && id === listId) {
        list.replaceChildren(button("Recarregar", () => catalogue(initial)))
        report(e)
      }
    }
  }
  search.oninput = () => {
    clearTimeout(timer)
    if (!catalogueReady) {
      timer = setTimeout(() => catalogue(), 180)
      return
    }
    const id = ++listId,
      seq = epoch
    timer = setTimeout(async () => {
      const q = search.value.trim()
      try {
        const rows = q ? (await request("list", { q })).notes : index
        if (active(seq) && id === listId) {
          results = rows
          renderList()
        }
      } catch (e) {
        if (active(seq) && id === listId) report(e)
      }
    }, 180)
  }
  function welcome() {
    const box = el("div", "br-empty")
    box.append(
      opener.querySelector("svg").cloneNode(true),
      el("h1", "", global ? "Biblioteca global" : "Memória do projeto"),
      el(
        "p",
        "",
        "As decisões e os aprendizados da equipe ficam em notas Markdown. Com a memória ativada, os agentes consultam as notas relevantes antes de trabalhar.",
      ),
      button("Escrever a primeira nota", () => edit(), "br-primary"),
    )
    pane.replaceChildren(box)
  }
  async function read(id, focus = true) {
    if (blocked()) return
    const seq = epoch,
      ticket = ++readId
    alert.textContent = ""
    try {
      const note = await request("read", { id })
      if (!active(seq) || ticket !== readId || editing) return
      current = note
      renderList()
      if (focus) dialog.classList.add("br-reading")
      show()
    } catch (e) {
      if (active(seq) && ticket === readId) report(e)
    }
  }
  function link(wiki) {
    const [ref, label] = wiki.split("|")
    const name = normalize(ref.split("#")[0])
    const note = index.find((n) => normalize(n.id) === name) || index.find((n) => normalize(n.title) === name)
    const b = button(label || note?.title || ref, () => (note ? read(note.id) : edit(null, ref)), "br-link")
    b.title = note ? "Abrir nota" : "Criar nota"
    return b
  }
  function back() {
    return button("‹ Notas", () => dialog.classList.remove("br-reading"), "br-back")
  }
  // Keep actual references separate from search results. One hop per click.
  function graph(center, page = 0) {
    if (blocked()) return
    ++readId
    const neighbors = index.filter(
      (n) => n.id !== center.id && (center.links.includes(n.id) || n.links.includes(center.id)),
    )
    const slice = neighbors.slice(page * 6, page * 6 + 6)
    const bar = el("div", "br-tools")
    bar.append(
      back(),
      el("span", "br-sub", "Grafo  /  " + neighbors.length + (neighbors.length === 1 ? " conexão" : " conexões")),
      button("Abrir nota", () => read(center.id), "br-primary"),
    )
    const wrap = el("div", "br-map")
    const net = el("div", "br-net")
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    svg.setAttribute("viewBox", "0 0 100 100")
    svg.setAttribute("preserveAspectRatio", "none")
    svg.setAttribute("aria-hidden", "true")
    net.append(svg)
    function node(n, x, y, relation) {
      const root = n === center
      const b = button("", () => (root ? read(center.id) : graph(n)), root ? "br-node br-root" : "br-node")
      b.append(el("small", "", relation), el("strong", "", n.title))
      b.title = n.title
      b.style.left = x + "%"
      b.style.top = y + "%"
      if (!root) {
        const line = document.createElementNS(svg.namespaceURI, "line")
        for (const [k, v] of Object.entries({ x1: 50, y1: 50, x2: x, y2: y })) line.setAttribute(k, v)
        svg.append(line)
      }
      net.append(b)
    }
    node(center, 50, 50, "Abrir nota")
    for (const [i, n] of slice.entries()) {
      const angle = (i / slice.length) * Math.PI * 2 + (slice.length === 6 ? 0 : -Math.PI / 2)
      const out = center.links.includes(n.id),
        incoming = n.links.includes(center.id)
      node(
        n,
        50 + Math.cos(angle) * 34,
        50 + Math.sin(angle) * 34,
        out && incoming ? "Recíproca" : out ? "Cita" : "Citada por",
      )
    }
    wrap.append(
      net,
      el(
        "p",
        "br-sub",
        slice.length
          ? "Clique em uma conexão para explorar. Clique no centro para ler."
          : "Use [[título da nota]] no texto para criar uma conexão.",
      ),
    )
    const pages = el("div", "br-actions")
    if (page) pages.append(button("‹ Anterior", () => graph(center, page - 1)))
    if ((page + 1) * 6 < neighbors.length) pages.append(button("Próxima ›", () => graph(center, page + 1)))
    wrap.append(pages)
    pane.replaceChildren(bar, wrap)
    pane.scrollTop = 0
    pane.querySelector(".br-root").focus({ preventScroll: true })
  }
  function show() {
    if (!current) return welcome()
    const bar = el("div", "br-tools")
    bar.append(
      back(),
      el("span", "br-sub", (current.auto ? "Agentes" : "Manual") + "  ·  " + date(current.updated)),
      button("Grafo", () => graph(current)),
      current.tags.includes("indice")
        ? button("Atualizar", () => action("index"))
        : button("Editar", () => edit(current)),
    )
    const article = el("article")
    const tags = el("div", "br-tags")
    for (const tag of current.tags) tags.append(el("span", "", "#" + tag))
    article.append(el("h1", "", current.title), tags)
    if (current.approved && !current.archived)
      article.append(
        el(
          "p",
          "br-sub",
          "Habilidade aprovada para " + (current.role || "toda a equipe") + ". Editar exige nova aprovação.",
        ),
      )
    if (current.archived) article.append(el("blockquote", "", "Arquivada. Os agentes não usam esta nota."))
    else {
      if (current.skill && !current.approved) {
        const note = current
        article.append(
          el(
            "blockquote",
            "",
            "Proposta fora da memória ativa. Confira o texto antes de liberar para " +
              (current.role || "toda a equipe") +
              ".",
          ),
          button("Aprovar habilidade", () => action("approve", { id: note.id, revision: note.revision }), "br-primary"),
        )
      }
      if (current.conflict)
        article.append(
          el(
            "blockquote",
            "",
            "Notas divergentes com o mesmo título. Renomeie ou arquive uma delas para voltar a usá-las.",
          ),
        )
      if (current.stale)
        article.append(
          el(
            "blockquote",
            "",
            current.auto || current.tags.includes("indice")
              ? "Fora das consultas por idade. Atualize a nota."
              : "Nota antiga. Confira se ainda vale.",
          ),
        )
      if (current.duplicateOf)
        article.append(el("blockquote", "", "Texto repetido. Apenas uma cópia entra na consulta."))
    }
    markdown(article, current.body, link)
    for (const [label, rows] of [
      ["Mesmo conteúdo", index.filter((n) => n.id === current.duplicateOf || n.duplicateOf === current.id)],
      [
        "Título em conflito",
        index.filter(
          (n) =>
            current.conflict && n.conflict && n.id !== current.id && normalize(n.title) === normalize(current.title),
        ),
      ],
      ["Nesta nota", index.filter((n) => current.links.includes(n.id))],
      ["Citada por", index.filter((n) => n.links.includes(current.id))],
    ]) {
      if (!rows.length) continue
      const block = el("div", "br-refs")
      block.append(el("span", "br-kicker", label + "  /  " + rows.length))
      for (const n of rows) block.append(button(n.title, () => read(n.id), "br-link"))
      article.append(block)
    }
    const file = el("footer", "br-sub", current.id + ".md")
    file.append(
      button(
        "Copiar link",
        async () => {
          const value = "[[" + current.id + "]]"
          try {
            await navigator.clipboard.writeText(value)
            alert.textContent = "Link copiado."
          } catch {
            alert.textContent = value
          }
        },
        "br-copy",
      ),
    )
    article.append(file)
    pane.replaceChildren(bar, article)
    pane.scrollTop = 0
  }
  function edit(note = null, name = "") {
    if (blocked()) return
    ++readId
    editing = true
    const seq = epoch
    const form = el("form")
    form.innerHTML =
      '<div class="br-tools"><button type="button">Descartar</button><button class="br-primary" type="submit" title="Ctrl + S">Salvar</button></div>' +
      '<input name="heading" required maxlength="120" aria-label="Título" placeholder="Título da nota">' +
      '<input name="tags" aria-label="Tags separadas por vírgulas" placeholder="Tags separadas por vírgulas">' +
      '<textarea name="body" required aria-label="Texto em Markdown" maxlength="32000" placeholder="Escreva em Markdown. Use [[título]] para ligar duas notas."></textarea>' +
      '<div class="br-meta"><select name="role" aria-label="Aplicar ao agente"></select><label><input type="checkbox" name="pin"> Fixa</label><label><input type="checkbox" name="skill"> Habilidade</label><label><input type="checkbox" name="archive"> Arquivar</label></div>' +
      "<small>Evite dados secretos. Trechos relevantes podem ser enviados ao modelo escolhido.</small>"
    const { heading, tags, body, pin, role, skill, archive } = form.elements
    for (const [id, label] of Object.entries({
      "": "Toda a equipe",
      analista: "Análise",
      arquiteto: "Arquitetura",
      planejador: "Planejamento",
      engenheiro: "Desenvolvimento",
      revisor: "Qualidade",
      devops: "DevOps",
      chefe: "Chefe",
    }))
      role.add(new Option(label, id))
    if (note?.role && ![...role.options].some((o) => o.value === note.role)) role.add(new Option(note.role, note.role))
    role.value = note?.role || ""
    skill.checked = !!note?.skill
    archive.checked = !!note?.archived
    if (global)
      form.querySelector("small").textContent = "Nota global. Visível para agentes de todos os projetos conectados."
    const custom = (t) =>
      !["fixa", "habilidade", "arquivada", "indice"].includes(normalize(t)) && !normalize(t).startsWith("papel-")
    heading.value = note?.title || name
    tags.value = note?.tags.filter(custom).join(", ") || ""
    body.value = note?.body || ""
    pin.checked = note?.tags.includes("fixa") || false
    alert.textContent = ""
    dialog.classList.add("br-reading")
    pane.replaceChildren(form)
    pane.scrollTop = 0
    ;(heading.value ? body : heading).focus()
    form.querySelector("button").onclick = () => {
      if (saving) return
      editing = false
      alert.textContent = ""
      show()
      if (!current) dialog.classList.remove("br-reading")
    }
    saveDraft = () => {
      if (!saving) form.requestSubmit()
    }
    form.onsubmit = async (e) => {
      e.preventDefault()
      if (saving || !active(seq)) return
      const labels = tags.value
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
      if (!labels.every(custom)) {
        alert.textContent = "Tag reservada. Use as opções abaixo do texto."
        return
      }
      if (pin.checked) labels.push("fixa")
      if (role.value) labels.push("papel-" + role.value)
      if (skill.checked) labels.push("habilidade")
      if (archive.checked) labels.push("arquivada")
      if (labels.length > 20 || labels.some((t) => t.length > 32)) {
        alert.textContent = "Use até 20 tags com até 32 caracteres cada."
        return
      }
      const data = { title: heading.value.trim(), body: body.value, tags: [...new Set(labels)] }
      if (note) Object.assign(data, { id: note.id, revision: note.revision, updated: note.updated })
      alert.textContent = "Salvando…"
      saving = true
      for (const field of form.elements) field.disabled = true
      try {
        const saved = await request("save", data)
        if (!active(seq)) return
        current = saved
        search.value = ""
        filter = saved.archived ? 5 : 0
        clearTimeout(timer)
        index = [saved, ...index.filter((n) => n.id !== saved.id)]
        results = index
        editing = false
        saving = false
        alert.textContent = ""
        renderList()
        show()
        catalogue()
      } catch (e) {
        if (active(seq)) report(e)
      } finally {
        if (active(seq) && form.isConnected) saving = false
        for (const field of form.elements) field.disabled = false
      }
    }
  }
  return () => {
    if (!dialog.open) return
    if (project !== get()?.project) {
      dialog.close()
      return
    }
    const next = get().director?.latest
    if (latest !== next && !editing) {
      latest = next
      catalogue()
    }
  }
}
