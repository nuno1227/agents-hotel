import { el } from "./dom.js"
const names = { analista: "Análise", arquiteto: "Arquitetura", planejador: "Planejamento", user: "Você" }
export function minutes(run) {
  const turns = run.discussion || []
  const votes = turns.filter((t) => t.role !== "user").slice(3)
  const count = (k) => votes.filter((t) => t.vote === k).length
  const a = count("A"),
    b = count("B")
  const winner = Math.max(a, b) >= 2 ? (a > b ? "A" : "B") : ""
  const tally = "A · " + a + "   /   B · " + b + "   /   Sem voto válido · " + (votes.length - a - b)
  const title = run.active
    ? "Em debate"
    : run.error
      ? "Interrompida"
      : winner
        ? "Maioria pela opção " + winner
        : "Sem maioria"
  const text = [
    "# Ata da mesa-redonda",
    run.prompt,
    title,
    tally,
    ...turns.map((t) => "## " + names[t.role] + "\n" + t.text),
  ].join("\n\n")
  return { winner, tally, title, text }
}
export function setupTable({ dialog, api, get, flush, poll, selectTask, compose }) {
  const area = el("section", "")
  area.id = "round-table"
  dialog.querySelector("main").after(area)
  let key = "",
    pending = false
  const drafts = new Map(),
    sent = new Set()
  function approve(project, decision) {
    const modal = el("dialog", "")
    modal.className = "native-modal settings"
    const yes = el("button", "Confirmar edição"),
      no = el("button", "Cancelar")
    yes.className = "btn-primary"
    no.className = "btn-ghost"
    modal.append(el("strong", "Editar arquivos originais?"), el("p", project), el("p", decision), no, yes)
    document.body.append(modal)
    return new Promise((resolve) => {
      modal.onclose = () => {
        resolve(modal.returnValue === "yes")
        modal.remove()
      }
      no.onclick = () => modal.close()
      yes.onclick = () => modal.close("yes")
      modal.showModal()
    })
  }
  let currentId = ""
  function render(run) {
    area.hidden = !run
    if (!run) {
      key = ""
      currentId = ""
      return
    }
    const id = run.id,
      project = run.project,
      turns = run.discussion || []
    const next = JSON.stringify([id, turns.length, run.active, run.awaiting?.wave, run.pauseRequested, run.error])
    const speaker = Object.keys(names).find((role) => run.steps?.[role]?.status === "running")
    const speech =
      run.active && !run.awaiting && speaker
        ? names[speaker] + " · " + (run.steps[speaker].output || "Preparando parecer…")
        : ""
    if (next === key) {
      const live = area.querySelector(".speaking")
      if (live && live.textContent !== speech) {
        live.textContent = speech
        live.hidden = !speech
      }
      return
    }
    key = next
    const summary = minutes(run)
    const previous = currentId === id ? area.querySelector(".transcript") : null
    currentId = id
    const pinned = !previous || previous.scrollHeight - previous.scrollTop - previous.clientHeight < 18
    const top = previous?.scrollTop || 0
    const expanded = previous ? [...previous.querySelectorAll("details")].map((d) => d.open) : []
    area.replaceChildren()
    const line = el("div", ""),
      info = el("div", "")
    info.className = "score"
    info.setAttribute("role", "status")
    info.append(el("strong", run.awaiting ? "Sua vez de falar" : summary.title))
    const spoken = turns.filter((t) => t.role !== "user")
    info.append(el("span", spoken.length + " / 6 falas"))
    for (const option of ["A", "B"]) {
      const chip = el("span", option + " · " + spoken.slice(3).filter((t) => t.vote === option).length)
      chip.className = "vote-" + option.toLowerCase()
      info.append(chip)
    }
    const invalid = spoken.slice(3).filter((t) => !t.vote).length
    if (invalid) info.append(el("span", "Sem voto · " + invalid))
    const live = el("div", speech)
    live.className = "speaking"
    live.hidden = !speech
    const error = el("small", run.error || "")
    error.role = "alert"
    const action = (label, fn) => {
      const b = el("button", label)
      b.className = "btn-ghost"
      b.type = "button"
      b.onclick = async () => {
        if (pending) return
        pending = b.disabled = true
        try {
          await fn()
        } catch (e) {
          error.textContent = e.message
        } finally {
          pending = b.disabled = false
        }
      }
      if (label !== "Baixar ata" && label !== "Encerrar") b.classList.add("primary")
      line.append(b)
    }
    const post = async (route, data = {}) => {
      if (get().project !== project) throw Error("Projeto alterado.")
      const result = await api("/api/" + route, { method: "POST", body: JSON.stringify({ project, id, ...data }) })
      await poll()
      return result
    }
    const transcript = el("div", "")
    transcript.className = "transcript"
    transcript.append(el("strong", run.prompt))
    for (const [i, t] of turns.entries()) {
      const block = el("details", "")
      block.open = expanded[i] ?? t === turns.at(-1)
      block.append(
        el("summary", names[t.role] + (t.vote ? " · Voto " + t.vote : "")),
        el("p", t.text.replace(/\*\*/g, "")),
      )
      transcript.append(block)
    }
    area.append(info, live, transcript)
    requestAnimationFrame(() => {
      if (!transcript.isConnected) return
      transcript.scrollTop = pinned ? transcript.scrollHeight : top
      if (!pinned && turns.length > expanded.length) {
        const jump = el("button", "Novas falas ↓")
        jump.className = "catch-up"
        jump.onclick = () => {
          jump.remove()
          transcript.scrollTop = transcript.scrollHeight
        }
        transcript.prepend(jump)
        jump.style.top = "0"
      }
    })
    if (run.active && run.awaiting) {
      const input = el("textarea", "")
      input.className = "input"
      input.maxLength = 2000
      input.placeholder = "Sua pergunta, restrição ou contraponto"
      input.value = drafts.get(id) || ""
      input.oninput = () => drafts.set(id, input.value)
      area.append(input)
      action("Continuar com minha fala", async () => {
        await post("graph/approve", { decision: "approve", note: input.value.trim() })
        drafts.delete(id)
      })
    } else if (run.active && turns.filter((t) => t.role !== "user").length < 5) {
      if (run.pauseRequested) line.append(el("small", "Você fala após este parecer."))
      else action("Pedir a palavra", () => post("meeting/pause"))
    }
    if (run.active) action("Encerrar", () => post("stop"))
    else {
      action("Baixar ata", () => {
        const link = el("a", "")
        link.download = "ata-" + id + ".md"
        link.href = URL.createObjectURL(new Blob([summary.text], { type: "text/markdown" }))
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 3000)
      })
      if (!sent.has(id) && !run.error && turns.filter((t) => t.role !== "user").length === 6) {
        const input = el("textarea", "")
        input.className = "input"
        input.rows = 3
        input.placeholder = "Descreva exatamente o que a equipe deve implementar."
        const option = turns[0].text
          .replace(/[*_#]/g, "")
          .split("\n")
          .find((s) =>
            s
              .trim()
              .toUpperCase()
              .startsWith(summary.winner + ":"),
          )
        input.value = drafts.get(id) ?? (summary.winner && option ? option.trim().slice(2).trim() : "")
        input.oninput = () => drafts.set(id, input.value)
        area.append(
          el("small", "Revise a decisão. A equipe automática editará o projeto original com o modelo da reunião."),
          input,
        )
        action("Aprovar e implementar", async () => {
          const decision = input.value.trim()
          if (!decision) throw Error("Escreva a decisão antes de aprovar.")
          if (!(await approve(project, decision))) return
          if (!(await flush())) throw Error("Confira o rascunho do projeto.")
          const result = await post("run", {
            team: "__chefe__",
            mode: "edit",
            model: run.model,
            terminal: false,
            memory: false,
            prompt: "Implemente apenas a decisão aprovada nos arquivos locais. Mantenha tudo local.\n" + decision,
          })
          sent.add(id)
          key = ""
          dialog.close()
          if (result.run?.id) selectTask(result.run.id)
        })
      }
    }
    area.append(line, error)
  }
  return render
}
