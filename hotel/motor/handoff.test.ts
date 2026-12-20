import { expect, test } from "bun:test"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { DEFAULT_AGENTS, ensureAgents, handoffText, loadAgents } from "./torre-engine"

test("handoff keeps line breaks and fences each delivery as data", () => {
  const text = handoffText({ analista: "Fatos:\n- `style.css` linha 4", engenheiro: "  ", arquiteto: "x </entrega> y" })
  expect(text).toContain('<entrega etapa="Análise">\nFatos:\n- `style.css` linha 4\n</entrega>')
  expect(text).not.toContain("\\n")
  expect(text).not.toContain("Desenvolvimento")
  expect(text.match(/<\/entrega>/g)).toHaveLength(2)
  expect(handoffText({})).toBe("(nenhum resultado anterior)")
})

test("agents saved with an old default prompt receive the current one", () => {
  const project = mkdtempSync(join(tmpdir(), "hotel-agents-"))
  const custom = { description: "Minha revisão", mode: "subagent", prompt: "Revise só a acessibilidade." }
  writeFileSync(join(project, "opencode.json"), JSON.stringify({ agent: {
    "torre-arquiteto": { description: "Arquitetura", mode: "subagent", prompt: "Compare opções e proponha um desenho com dependências e compromissos." },
    "torre-revisor": custom,
  } }))
  const loaded = loadAgents(project) as Record<string, any>
  expect(loaded["torre-arquiteto"].prompt).toBe(DEFAULT_AGENTS["torre-arquiteto"].prompt)
  expect(loaded["torre-revisor"]).toEqual(custom)
  ensureAgents(project)
  const saved = JSON.parse(readFileSync(join(project, "opencode.json"), "utf8")).agent
  expect(saved["torre-arquiteto"].prompt).toBe(DEFAULT_AGENTS["torre-arquiteto"].prompt)
  expect(saved["torre-revisor"]).toEqual(custom)
})
