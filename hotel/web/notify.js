// Avisa do sistema quando uma tarefa termina ou pede sua aprovação, mas só
// se você não estiver olhando o hotel. A permissão é pedida no primeiro clique.
const icon = new URL("art/guest0.png", import.meta.url).href
const seen = new Map()
let primed = false

const supported = () => typeof Notification === "function"

addEventListener(
  "pointerdown",
  () => {
    if (supported() && Notification.permission === "default") Notification.requestPermission().catch(() => {})
  },
  { once: true, capture: true },
)

function show(title, body, tag) {
  if (!supported() || Notification.permission !== "granted") return
  if (!document.hidden && document.hasFocus()) return
  try {
    const note = new Notification(title, { body: String(body || "").slice(0, 140), icon, tag })
    note.onclick = () => {
      focus()
      note.close()
    }
  } catch {}
}

function outcome(run) {
  if (run.error) return ["Tarefa com erro", run.error]
  const checks = run.checks || []
  if (checks.some((c) => c.status === "failed")) return ["Testes falharam", run.prompt]
  return ["Tarefa concluída", run.prompt]
}

export function notifyRuns(runs) {
  for (const run of runs) {
    const before = seen.get(run.id)
    const now = { active: !!run.active, awaiting: run.active && run.awaiting ? (run.awaiting.wave ?? 1) : null }
    seen.set(run.id, now)
    // A primeira leitura só registra o estado; não avisa do que já tinha acontecido.
    if (!primed || !before) continue
    if (now.awaiting != null && before.awaiting !== now.awaiting)
      show("Sua vez no hotel", run.awaiting.question || run.prompt, "await-" + run.id)
    else if (before.active && !now.active) show(...outcome(run), "done-" + run.id)
  }
  primed = true
}
