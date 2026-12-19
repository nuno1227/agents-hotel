function item(tag, text, classes = "") {
  const el = document.createElement(tag)
  el.className = classes
  el.textContent = text
  return el
}

export function mountUndo(section, run, project, api, poll) {
  if (
    run.active ||
    !run.finished_at ||
    run.mode !== "edit" ||
    !Object.values(run.steps).some((step) => step.changes?.length)
  )
    return
  const box = item("details", "")
  const title = item("summary", "Desfazer ou refazer alterações desta tarefa")
  const panel = item("div", "", "progress-card")
  const status = item("p", "", "task-action")
  status.setAttribute("role", "status")
  box.append(title, panel)
  section.append(box)
  const send = (path, token) =>
    api("/api/undo/" + path, {
      method: "POST",
      body: JSON.stringify({ project, id: run.id, token }),
    })
  const fail = (error) => {
    status.className = "task-error"
    status.textContent = error.message
    panel.replaceChildren(status)
    const refresh = item("button", "Atualizar prévia", "btn-ghost")
    refresh.onclick = preview
    panel.append(refresh)
  }
  const done = (undone) => {
    const reverse = item("button", undone ? "Ver prévia para refazer" : "Ver prévia para desfazer", "btn-ghost")
    reverse.onclick = preview
    panel.replaceChildren(
      item(
        "p",
        undone ? "Alterações desfeitas. O histórico da tarefa foi preservado." : "Alterações reaplicadas.",
        "task-action",
      ),
      reverse,
    )
  }
  async function preview() {
    status.className = "task-action"
    status.textContent = "Conferindo os arquivos do projeto…"
    panel.replaceChildren(status)
    try {
      const data = await send("preview")
      status.textContent = data.files.length
        ? (data.undone ? "Refazer a edição da equipe. " : "Desfazer a edição da equipe. ") +
          "Confira o que vai mudar no disco. Salve suas edições no editor antes de confirmar."
        : "Não há alterações com cópia segura para restaurar nesta tarefa."
      const conflicts = data.files.some((file) => file.conflict)
      for (const file of data.files) {
        panel.append(
          item(
            "p",
            (file.conflict ? "Arquivo alterado ou indisponível" : file.action) + " · " + file.path,
            file.conflict ? "task-error" : "task-action",
          ),
        )
      }
      if (data.excluded.length) {
        panel.append(
          item("p", "Ficam de fora por tamanho, formato ou autoria incerta", "task-sub"),
          item("pre", data.excluded.join("\n")),
        )
      }
      if (!data.files.length) return
      if (conflicts) {
        fail(
          new Error(
            "Para proteger suas edições, nada será desfeito enquanto houver conflito. Confira os arquivos e reabra a prévia.",
          ),
        )
        for (const file of data.files.filter((f) => f.conflict)) panel.append(item("p", file.path, "task-error"))
        return
      }
      const apply = item("button", data.undone ? "Confirmar e refazer" : "Confirmar e desfazer", "btn-primary")
      const cancel = item("button", "Cancelar", "btn-ghost")
      cancel.onclick = () => {
        box.open = false
      }
      apply.onclick = async () => {
        apply.disabled = cancel.disabled = true
        try {
          const result = await send("apply", data.token)
          done(result.undone)
          poll()
        } catch (e) {
          fail(e)
        }
      }
      panel.append(apply, cancel)
    } catch (e) {
      fail(e)
    }
  }
  box.ontoggle = () => {
    if (box.open) preview()
  }
}
