export function setupHealth(api, getState, flush) {
  const $ = (id) => document.getElementById(id)
  const health = $("health"),
    list = $("health-list")
  let revision = 0,
    last = ""
  async function check() {
    const id = ++revision
    list.textContent = "Verificando…"
    try {
      if (!(await flush())) throw Error("Confira os ajustes do projeto antes de continuar.")
      const info = await api("/api/diagnostics")
      if (id !== revision) return
      list.textContent = [
        "Motor local conectado · Bun " + info.runtime,
        info.project ? "Pasta do projeto encontrada" : "Pasta do projeto indisponível. Escolha outra pasta.",
        info.provider + " · " + info.catalog + " modelos encontrados",
        info.warning,
        info.folder === false
          ? "Pasta externa indisponível. Confira o acesso."
          : info.folder
            ? "Pasta externa encontrada."
            : "",
        info.backup === false ? "Reserva indisponível. Escolha outro modelo." : "",
        "A consulta ao catálogo não consome uma rodada nem confirma a cota.",
      ]
        .filter(Boolean)
        .join("\n")
      health.toggleAttribute(
        "data-warning",
        !!info.warning || !info.project || info.folder === false || info.backup === false,
      )
    } catch (e) {
      if (id === revision) list.textContent = e.message
    }
  }
  health.ontoggle = () => {
    if (health.open) check()
  }
  $("health-refresh").onclick = () => {
    $("btn-refresh-models").click()
    list.textContent = "Consultando a fonte…"
    setTimeout(check, 1800)
  }
  return (next) => {
    const agy = next.hotel?.source === "antigravity"
    $("permission-note").textContent = agy
      ? "Liberar aqui ainda exige consentimento na rodada. O filtro de publicação reconhece comandos comuns e não cobre scripts indiretos. Confira cada comando."
      : "No OpenCode, bloquear publicação desativa todo o terminal dos agentes. A pasta externa é um recurso do Antigravity."
    const key = [next.project, next.db_error, next.hotel?.models?.length, next.models_loading].join("|")
    if (last !== key) {
      last = key
      if (next.db_error) health.setAttribute("data-warning", "")
      if (health.open)
        setTimeout(() => {
          if (getState()?.project === next.project) check()
        }, 300)
    }
  }
}
