import { test, expect } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { learnFromHistory, preferences } from "./preferences"

const project = join(tmpdir(), "test-project")
function completed(prompt: string, model = "a/mini", total = 1200, error = false) {
  return {
    project,
    prompt,
    memory: true,
    started_at: 1,
    finished_at: 2,
    active: false,
    error: error ? "Falha" : null,
    timings: [{ model, via: "API" as const, tag: "engenheiro", start: 1, idle: 0, total, error }],
  }
}

test("somente pedidos concluídos, distintos e do projeto atual geram sugestões", () => {
  const first = completed("Revise o login. Prefiro títulos em caixa baixa.")
  const second = completed("Ajuste a lista. Prefiro títulos em caixa baixa.")
  const ignored = [
    first,
    first,
    { ...second, memory: false },
    { ...second, project: project + "-outro" },
    { ...second, active: true },
    { ...second, error: "Erro" },
  ]
  expect(learnFromHistory(project, ignored).suggestions).toEqual([])
  expect(learnFromHistory(project, [...ignored, second]).suggestions).toEqual(["Prefiro títulos em caixa baixa."])
  const notes = [
    completed("Revisar\nNotas do Obsidian: TypeScript"),
    completed("Conferir\nTrecho do editor: TypeScript"),
  ]
  expect(learnFromHistory(project, notes).suggestions).toEqual([])
})

test("histórico por dificuldade considera tempo, falhas e preço sem substituir escolha fixa", () => {
  const dir = mkdtempSync(join(tmpdir(), "hotel-models-"))
  try {
    const prefs = preferences(dir)
    const models = ["a/mini", "a/flash", "b/mini"]
    const config = { provider: "a", smart: true, tiers: {} }
    prefs.save(config, models)
    const prompt = "Ajuste o texto do botão"
    const fast = completed(prompt, "a/flash", 500)
    const slow = completed(prompt, "a/mini", 120000)
    const failed = completed(prompt, "a/flash", 2000, true)
    const choose = (
      runs: ReturnType<typeof completed>[],
      memory = true,
      model = "",
      costs: Record<string, number> = {},
    ) => {
      const body = { prompt, memory, model }
      prefs.route(body, models, costs, learnFromHistory(project, runs))
      return body.model
    }
    expect(choose([fast, slow])).toBe("a/flash")
    expect(choose([fast, slow], false)).toBe("a/mini")
    expect(choose([failed, failed, slow])).toBe("a/mini")
    expect(choose([fast, slow], true, "a/mini")).toBe("a/mini")
    expect(choose([fast, slow], true, "", { "a/flash": 8, "a/mini": 1 })).toBe("a/mini")
    expect(choose([completed("deploy", "a/flash")])).toBe("a/mini")
    prefs.save({ ...config, learning: false }, models)
    expect(choose([fast, slow])).toBe("a/mini")
    prefs.save({ ...config, tiers: { simples: "a/mini" } }, models)
    expect(choose([fast, slow])).toBe("a/mini")
  } finally {
    rmSync(dir, { force: true, recursive: true })
  }
})
