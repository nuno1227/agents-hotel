import { test, expect } from "bun:test"
import { handoff, goals, assess, blocked, transient } from "./quality"
test("repasse mantém decisões entre trechos longos", () => {
  const r = handoff("a".repeat(5000) + "\nDecisão: usar azul\n" + "b".repeat(5000), 1200)
  expect(r).toContain("usar azul")
  expect(r.length).toBeLessThanOrEqual(1200)
})
test("bloqueio de ambiente não dispara edição", () => {
  expect(blocked("Error: Scripts alterados exigem validação manual.")).toBe(true)
  expect(blocked("bun run test falhou (1)")).toBe(false)
  expect(transient("Tempo esgotado no Antigravity")).toBe(true)
  expect(transient("Permissão recusada")).toBe(false)
})
test("Maestro cobra evidências de cada requisito e identifica pendência", () => {
  const items = goals("Ajuste o formulário e valide no celular")
  expect(items.length).toBe(2)
  expect(assess(items, "Parecer: APROVADO\nR1 OK: formulário enviado").missing).toEqual([2])
  expect(assess(items, "R1 OK: formulário enviado\nR2 OK: medido a 390px").missing).toEqual([])
  expect(assess(items, "R1 OK: formulário enviado\nR2 PENDENTE: sem acesso").missing).toEqual([2])
})

import { conectar } from "./hotel"
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

test("bloqueio do manifesto preserva a revisão, o modelo e a edição única", async () => {
  const root = mkdtempSync(join(tmpdir(), "hotel-maestro-"))
  const project = join(root, "app")
  mkdirSync(project)
  const calls: string[] = []
  const used: string[] = []
  const context: string[] = []
  try {
    const api = conectar(
      {
        dataDir: root,
        selectProject: async (p) => p,
        snapshot: async () => ({ rows: [], models: ["local/a", "local/b"] }),
        sessions: { parent: async () => "p", child: async (j) => j.agent },
        execute: async (job) => {
          calls.push(job.agent)
          used.push(job.model)
          context.push(job.message)
          if (job.agent === "torre-engenheiro")
            writeFileSync(join(project, "package.json"), '{"scripts":{"test":"exit 0"}}')
          return {
            text:
              job.agent === "torre-revisor"
                ? "Parecer: APROVADO\nR1 OK: confirmei o arquivo final"
                : "Resultado: atualizei o manifesto",
            input: 1,
            output: 1,
            cost: 0,
          }
        },
      },
      project,
    )
    await api("POST", "brain", { op: "save", project, title: "Prioridade", body: "layout jabuticaba", tags: ["fixa"] })
    await expect(api("POST", "brain", { op: "record", project })).rejects.toThrow()
    await expect(api("POST", "brain", { op: "list", project: root })).rejects.toThrow()
    await api("POST", "run", {
      project,
      model: "local/a",
      reviewModels: ["local/b"],
      control: { fixed: true, verify: true },
      team: "__chefe__",
      mode: "edit",
      prompt: "Atualize o título da vitrine",
    })
    let run: any
    for (let i = 0; i < 400; i++) {
      run = ((await api("GET", "state")) as any).graph_runs[0]
      if (!run.active) break
      await Bun.sleep(25)
    }
    expect(run.error).toContain("Verificação pendente")
    expect(run.steps.revisor.output).toContain("confirmei o arquivo final")
    expect(calls.filter((k) => k === "torre-engenheiro")).toHaveLength(1)
    expect(new Set(used)).toEqual(new Set(["local/a"]))
    expect(context.every((m) => m.includes("jabuticaba"))).toBe(true)
    expect(((await api("POST", "brain", { op: "list", project })) as any).notes.length).toBe(2)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}, 20000)
