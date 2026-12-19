import { readFileSync, writeFileSync, renameSync } from "node:fs"
import { join } from "node:path"
import { classify, chooseModel, FLOORS, SPECIALISTS, sameProject, type TorreRun } from "./motor/torre-engine"

type History = Pick<
  TorreRun,
  "project" | "prompt" | "memory" | "active" | "finished_at" | "error" | "timings" | "started_at"
>
type Sample = { attempts: number; failures: number; duration: number }
type ModelStats = Map<string, Sample>
type Level = ReturnType<typeof classify>

const preferencesByTopic: [RegExp, string][] = [
  [/portugu[eê]s|pt-br/i, "Responda em português."],
  [/responsiv|mobile|celular/i, "Confira também a experiência em telas pequenas."],
  [/acess[ií]vel|acessibilidade/i, "Priorize acessibilidade pelo teclado."],
  [/animaç|transiç/i, "Use transições suaves e respeite movimento reduzido."],
  [/testes? automatizad|rode (os )?testes/i, "Inclua as verificações realizadas no resumo."],
  [/clean|minimalista|mais limpo/i, "Prefira uma interface limpa e legível."],
  [/sem dependências|sem bibliotecas|evite dependências/i, "Evite incluir novas dependências."],
  [/modo escuro|tema escuro|dark mode/i, "Confira a legibilidade no tema escuro."],
  [/explicação simples|leig[oa]|sem jargão/i, "Explique em linguagem simples."],
  [/\b(resuma|resumid[oa]|seja breve|direto ao ponto)\b/i, "Prefira respostas curtas."],
  [/\btypescript\b/i, "Prefira TypeScript para novos módulos compatíveis com a stack."],
  [/\bvitest\b/i, "Prefira Vitest quando já estiver configurado."],
  [/\b(playwright|e2e)\b/i, "Confira os fluxos principais de ponta a ponta."],
]

export function learnFromHistory(project: string, runs: History[]) {
  const byLevel = new Map<Level, ModelStats>()
  const counts = new Map<string, number>()
  const seen = new Set<string>()
  // Only retain statistics and pre-written suggestions, never model responses or attachment contents.
  for (const run of runs.slice(0, 80)) {
    if (
      !sameProject(run.project, project) ||
      !run.memory ||
      run.active ||
      !run.finished_at ||
      typeof run.prompt !== "string"
    )
      continue
    if (/cancelad|interrompid/i.test(run.error || "")) continue
    const text = run.prompt
      .split(
        /\n(?:Critérios de aceite:|Trecho do editor|Notas do Obsidian|Referências do Vault|Pedido anterior e resultados)/,
        1,
      )[0]
      .slice(0, 1500)
      .trim()
      .toLowerCase()
    if (!run.error && text && !seen.has(text)) {
      seen.add(text)
      // Collect an explicit repeated preference as a suggestion, never as an instruction.
      const stated = text
        .match(/(?:^|[.!?\n]\s*)(?:eu )?(?:prefiro|minha preferência é)\s+([\p{L}\p{N} ,–-]{5,100})(?:[.!?\n]|$)/u)?.[1]
        ?.trim()
      if (
        stated &&
        !/token|senha|segredo|chave|credencial|deploy|publicar|permiss|autoriza|apagar|excluir|terminal|\d{5,}/.test(
          stated,
        )
      ) {
        const label = "Prefiro " + stated + "."
        counts.set(label, (counts.get(label) || 0) + 1)
      }
      for (const [pattern, label] of preferencesByTopic) {
        if (pattern.test(text)) counts.set(label, (counts.get(label) || 0) + 1)
      }
    }
    const level = classify(text)
    const stats = byLevel.get(level) ?? new Map<string, Sample>()
    byLevel.set(level, stats)
    if (!Array.isArray(run.timings)) continue
    for (const timing of run.timings) {
      if (
        !timing?.model ||
        timing.via === "local" ||
        typeof timing.total !== "number" ||
        !Number.isFinite(timing.total) ||
        timing.total < 0
      )
        continue
      const sample = stats.get(timing.model) ?? { attempts: 0, failures: 0, duration: 0 }
      sample.attempts++
      if (timing.error) sample.failures++
      else sample.duration += Math.min(300000, timing.total)
      stats.set(timing.model, sample)
    }
  }
  const suggestions = [...counts]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([label]) => label)
  return { byLevel, suggestions }
}

// Rank models in the same capability tier. Penalize repeated failures before considering price.
function automaticModel(prompt: string, pool: string[], costs: Record<string, number>, stats?: ModelStats) {
  if (!stats?.size) return chooseModel(prompt, pool, costs)
  const viable = pool.filter((id) => {
    const sample = stats.get(id)
    return !sample || sample.failures < 2 || sample.failures * 2 < sample.attempts
  })
  const candidates = chooseModel(prompt, viable, costs) ? viable : pool
  const prices = candidates.map((id) => costs[id]).filter((cost) => Number.isFinite(cost) && cost >= 0)
  const highest = Math.max(1, ...prices)
  const scores: Record<string, number> = {}
  for (const id of candidates) {
    const price = costs[id]
    const cost = Number.isFinite(price) && price >= 0 ? price / highest : 1
    const sample = stats.get(id)
    // Two prior samples dampen the effect of an unusually slow first call.
    const failures = sample ? (sample.failures + 0.5) / (sample.attempts + 2) : 0.25
    const latency = sample ? (sample.duration + 60000) / (sample.attempts - sample.failures + 2) : 30000
    scores[id] = failures * 5 + Math.log1p(latency / 30000) + cost
  }
  return chooseModel(prompt, candidates, scores)
}

export function preferences(dir: string) {
  const file = join(dir, "hotel.json")
  let config: any = { profiles: {}, provider: "", smart: false, tiers: {} }
  try {
    config = JSON.parse(readFileSync(file, "utf8"))
  } catch (e: any) {
    if (e.code !== "ENOENT") throw e
  }
  return {
    get value() {
      return config
    },
    save(body: any, models: string[]) {
      const provider = String(body.provider || "")
      const tiers: Record<string, string> = {}
      for (const tier of ["simples", "intermediario", "complexo", "revisor", "reserva"]) {
        const id = body.tiers?.[tier]
        if (id && (!models.includes(id) || (provider && !id.startsWith(provider + "/"))))
          throw Error("Modelo desconectado ou de outra fonte")
        if (id) tiers[tier] = id
      }
      const profiles: Record<string, any> = {}
      let count = 0
      for (const [id, p] of Object.entries(body.profiles || {}) as [string, any][]) {
        if (!Object.hasOwn(FLOORS, id) && id !== "lobby" && (!/^extra-[a-z0-9-]{1,32}$/.test(id) || ++count > 4))
          throw Error("Andar inválido")
        profiles[id] = {
          name: String(p.name || "")
            .trim()
            .slice(0, 28),
          style: String(p.style || "")
            .trim()
            .slice(0, 400),
          habit: ["Leitor", "Barista", "Sociável", "Tranquilo"].includes(p.habit) ? p.habit : "",
          role: SPECIALISTS.includes(p.role) ? p.role : "analista",
          ...(Number.isInteger(p.palette) ? { palette: Math.max(0, Math.min(23, p.palette)) } : {}),
        }
      }
      const next = { profiles, provider, tiers, smart: !!body.smart, learning: body.learning !== false }
      writeFileSync(file + ".tmp", JSON.stringify(next))
      renameSync(file + ".tmp", file)
      config = next
    },
    route(
      body: any,
      models: string[],
      costs: Record<string, number> = {},
      history?: ReturnType<typeof learnFromHistory>,
    ) {
      const { provider, smart, tiers } = config
      const pool = models.filter((id) => !provider || id.startsWith(provider + "/"))
      const level = classify(String(body.prompt || ""))
      if (smart && !body.model) {
        const chosen = tiers[level === "visual" ? "intermediario" : level]
        if (chosen && !pool.includes(chosen) && !pool.includes(tiers.reserva))
          throw Error("O modelo configurado está indisponível. Escolha outro ou configure uma reserva.")
        body.model = chosen
          ? pool.includes(chosen)
            ? chosen
            : tiers.reserva
          : automaticModel(
              body.prompt || "",
              pool,
              costs,
              config.learning === false || body.memory === false ? undefined : history?.byLevel.get(level),
            )
        if (!body.model) throw Error("Nenhum modelo disponível para esta tarefa.")
      }
      if ((provider || body.model) && !pool.includes(body.model))
        throw Error("Escolha um modelo disponível na fonte selecionada.")
      body.reviewModels = smart && pool.includes(tiers.revisor) ? [tiers.revisor] : []
    },
  }
}
