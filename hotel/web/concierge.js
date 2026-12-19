export function configureHotel(api, state, poll) {
  const dialog = document.createElement("dialog")
  dialog.id = "hotel-settings"
  dialog.setAttribute("aria-labelledby", "hotel-title")
  dialog.innerHTML = `
 <nav aria-label="Preferências do hotel">
 <strong>Agents Hotel</strong>
 <button id="models-page" aria-pressed="true"><svg viewBox="0 0 24 24"><path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/></svg>Modelos</button>
 <button id="rooms-page" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M3 21h18M5 21V3h14v18M9 7h1m4 0h1m-6 4h1m4 0h1m-5 10v-5h4v5"/></svg>Andares</button>
 </nav>
 <div class="hotel-pane">
 <header><h2 id="hotel-title">Modelos</h2><button id="dismiss" aria-label="Fechar">×</button></header>
 <div class="hotel-scroll">
 <section id="models-pane">
 <p>Escolha quais modelos a equipe pode usar.</p>
 <div class="hotel-group">
 <label>Provedor<select id="source"></select></label>
 <p hidden id="agy-info">Modelos do Antigravity CLI. Use agy login para conectar a conta e ↻ para atualizar a lista.</p>
 <details><summary>Conectar outra conta com chave de API</summary>
 <p>A chave será salva pelo OpenCode local e substituirá a credencial atual desse provedor. Para login pelo navegador, use opencode auth login.</p>
 <select aria-label="Provedor" id="vendor"></select><input id="token" placeholder="Chave de API" autocomplete="off" type="password"><button id="connect">Conectar conta</button></details>
 </div>
 <div class="hotel-group">
 <label class="hotel-switch">Escolha automática por dificuldade<input type="checkbox" role="switch" id="smart"></label>
 <label class="hotel-switch">Aprender com o histórico local<input type="checkbox" role="switch" id="learning"></label>
 <p>Usa o tempo e as falhas das etapas com Memória ligada neste projeto. Preferências recorrentes aparecem em Ajustes para você aceitar.</p>
 <div class="pairs" id="tiers"></div></div>
 <p>Com Automático na barra, usamos seus modelos por dificuldade ou estimamos pelo perfil e pelo preço informado. Escolher um modelo na barra substitui o automático. Perfis fixos têm prioridade.</p>
 </section>
 <section id="rooms-pane" hidden>
 <p>Personalize o especialista que recebe os pedidos em cada andar.</p>
 <div class="hotel-group">
 <div class="pairs"><select aria-label="Andar" id="floor"></select><button id="expand">+ Novo andar</button></div>
 <label id="job">Especialidade<select id="role"></select></label></div>
 <div class="hotel-group">
 <div class="pairs"><label>Nome<input id="person" maxlength="28" placeholder="Nome do personagem"></label><label>Aparência<span class="avatar-pick"><img id="avatar-face" alt="" width="28" height="60"><select id="avatar"></select></span></label></div>
 <label>Rotina nas pausas<select id="habit"><option value="">Automática</option><option value="Leitor">Leitor · Livros</option><option value="Barista">Barista · Café</option><option value="Sociável">Sociável · Conversa</option><option value="Tranquilo">Tranquilo · Descanso</option></select></label>
 <label>Personalidade<input id="style" maxlength="400" placeholder="Ex. Explique sem jargão"></label></div>
 <p>Entre novamente na sala para ver a nova aparência. Com a memória ativa, o especialista lembra até seis pedidos diretos por projeto.</p>
 </section></div>
 <footer><span role="status" id="feedback"></span><button id="save">Salvar alterações</button></footer></div>`
  document.body.append(dialog)
  const el = (id) => dialog.querySelector("#" + id),
    msg = (s) => (el("feedback").textContent = s)
  function page(models) {
    el("models-pane").hidden = !models
    el("rooms-pane").hidden = models
    el("models-page").setAttribute("aria-pressed", String(models))
    el("rooms-page").setAttribute("aria-pressed", String(!models))
    el("hotel-title").textContent = models ? "Modelos" : "Andares e personagens"
    dialog.querySelector(".hotel-scroll").scrollTop = 0
  }
  el("models-page").onclick = () => page(true)
  el("rooms-page").onclick = () => page(false)
  const tiers = {
    simples: "Tarefas simples",
    intermediario: "Intermediárias e visuais",
    complexo: "Tarefas complexas",
    revisor: "Revisão",
    reserva: "Reserva se indisponível",
  }
  for (const [id, title] of Object.entries(tiers)) {
    const label = document.createElement("label")
    label.textContent = title
    const sel = document.createElement("select")
    sel.id = id
    label.append(sel)
    el("tiers").append(label)
  }
  // Aparência: "Automática" deixa o Hotel escolher pela função; as demais vêm do elenco (art/cast.json).
  el("avatar").add(new Option("Automática", ""))
  fetch(new URL("art/cast.json", import.meta.url))
    .then((r) => r.json())
    .catch(() => [])
    .then((names) => {
      names.forEach((name, i) => el("avatar").add(new Option(`${name} · ${i + 1}`, i)))
      if (active) el("avatar").value = cfg.profiles[active]?.palette ?? ""
      face()
    })
  const face = () => {
    const i = el("avatar").value
    el("avatar-face").hidden = i === ""
    if (i !== "") el("avatar-face").src = new URL(`art/guest${i}.png`, import.meta.url)
  }
  el("avatar").onchange = face
  let cfg, active
  function options() {
    const ids = cfg.models.filter((m) => !el("source").value || m.startsWith(el("source").value + "/"))
    for (const id of Object.keys(tiers)) {
      el(id).replaceChildren(
        new Option(id === "reserva" ? "Sem substituição" : "Usar padrão", ""),
        ...ids.map((m) => new Option(cfg.labels?.[m] || m, m)),
      )
      el(id).value = ids.includes(cfg.tiers[id]) ? cfg.tiers[id] : ""
    }
    el("tiers").hidden = false
    el("tiers").style.display = el("smart").checked ? "grid" : "none"
  }
  function remember() {
    if (active)
      cfg.profiles[active] = {
        name: el("person").value,
        style: el("style").value,
        habit: el("habit").value,
        role: el("role").value,
        ...(el("avatar").value === "" ? {} : { palette: Number(el("avatar").value) }),
      }
  }
  function show() {
    active = el("floor").value
    const profile = cfg.profiles[active] || {}
    el("habit").value = profile.habit || ""
    el("person").value = profile.name || ""
    el("style").value = profile.style || ""
    el("avatar").value = profile.palette ?? ""
    face()
    el("job").hidden = !active.startsWith("extra-")
    el("role").value = profile.role || "analista"
    el("expand").disabled = el("floor").length >= 12
  }
  el("dismiss").onclick = () => dialog.close()
  dialog.onclose = () => (el("token").value = "")
  el("source").onchange = options
  el("smart").onchange = () => (el("tiers").style.display = el("smart").checked ? "grid" : "none")
  el("floor").onchange = () => {
    remember()
    show()
  }
  el("expand").onclick = () => {
    remember()
    const id = "extra-" + crypto.randomUUID().slice(0, 8)
    el("floor").add(new Option("Novo andar", id))
    el("floor").value = id
    show()
    el("person").value = "Estúdio " + (el("floor").length - 8)
    el("person").select()
  }
  el("connect").onclick = async () => {
    if (!el("token").value || !confirm("Salvar a chave no OpenCode para " + el("vendor").value + "?")) return
    try {
      await api("/api/account", {
        method: "POST",
        body: JSON.stringify({ provider: el("vendor").value, key: el("token").value }),
      })
      await poll()
      msg("Chave salva. Reabra o painel ou reinicie o Hotel para atualizar a lista.")
    } catch (e) {
      msg(e.message)
    } finally {
      el("token").value = ""
    }
  }
  el("save").onclick = async () => {
    remember()
    const tiersData = Object.fromEntries(Object.keys(tiers).map((id) => [id, el(id).value]))
    try {
      await api("/api/settings", {
        method: "POST",
        body: JSON.stringify({
          profiles: cfg.profiles,
          provider: el("source").value,
          smart: el("smart").checked,
          learning: el("learning").checked,
          tiers: tiersData,
        }),
      })
      await poll()
      dialog.close()
    } catch (e) {
      msg(e.message)
    }
  }
  document.getElementById("concierge").onclick = () => {
    if (!state()?.hotel) return
    cfg = structuredClone(state().hotel)
    msg("")
    el("source").replaceChildren(
      new Option("Todos os conectados", ""),
      ...[...new Set(cfg.models.map((m) => m.split("/")[0]))].map((v) => new Option(v, v)),
    )
    el("vendor").replaceChildren(...cfg.providers.sort().map((v) => new Option(v, v)))
    const native = cfg.source === "antigravity"
    dialog.querySelector("details").hidden = native
    el("agy-info").hidden = !native
    el("source").disabled = native
    if (native) el("source").replaceChildren(new Option("Antigravity", "antigravity"))
    el("learning").checked = cfg.learning !== false
    el("source").value = cfg.provider
    el("smart").checked = cfg.smart
    options()
    const floors = Object.entries(state().floors)
    el("floor").replaceChildren(...floors.map(([id, [name]]) => new Option(name, id)))
    el("role").replaceChildren(
      ...floors
        .filter(([id]) => !["maestro", "lobby"].includes(id) && !id.startsWith("extra-"))
        .map(([id, [name]]) => new Option(name, id)),
    )
    el("floor").value = document.getElementById("hotel-floor").value || "engenheiro"
    show()
    page(true)
    dialog.showModal()
  }
}
