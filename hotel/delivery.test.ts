import { expect, test } from "bun:test"
import { needsReview, progress, followUp, pendingItems } from "./web/delivery.js"

const done = { status: "done" }
const template = { id: "1", mode: "edit", prompt: "Ajustar largura", steps: { engenheiro: done, revisor: done } }
test("etapas encerradas não apagam a falha em testes do projeto", () => {
  const run = { ...template, checks: [{ label: "npm run test", status: "failed", note: "Foco incorreto\nLog longo" }] }
  expect(needsReview(run)).toBe(true)
  expect(progress(run).count).toBe(1)
  expect(pendingItems(run)).toEqual(["npm run test — Foco incorreto"])
  expect(followUp(run)).not.toContain("Log longo")
  expect(progress(run).state).toBe("attention")
})
test("continuação limita os detalhes e separa o contexto de uma autorização", () => {
  const run = {
    ...template,
    prompt: "a".repeat(22000),
    verificationBlocked: true,
    error: "Verificação pendente — layout",
  }
  expect(followUp(run).length).toBeLessThan(1800)
  expect(followUp(run)).toContain("Não autorizam")
  expect(needsReview({ ...run, active: true })).toBe(false)
  expect(needsReview({ ...run, error: "Cancelada" })).toBe(false)
})
test("uma decisão vem antes do progresso e o trabalho paralelo é explícito", () => {
  const run = { active: true, steps: { analista: { status: "running" }, arquiteto: { status: "running" } } }
  expect(progress(run).title).toBe("2 etapas em paralelo")
  expect(progress({ ...run, awaiting: { key: "pergunta" } }).state).toBe("decision")
  expect(progress({ ...run, checks: [{ label: "Teste", status: "running" }] }).state).toBe("checking")
  expect(progress(template).state).toBe("finished")
  expect(progress(null).state).toBe("idle")
})

test("o resumo de pendências não copia caminhos privados nem Markdown para a continuação", () => {
  const run = {
    ...template,
    error:
      "Verificação pendente — Testar [frete.ts](file:///C:/Users/test/Loja%20Azul/frete.ts#L3) e file:///C:/Users/test/pagamento%20cartao.ts",
  }
  expect(pendingItems(run)).toEqual(["Testar frete.ts e pagamento cartao.ts"])
  expect(followUp(run)).not.toContain("C:/Users")
  expect(run.error).toContain("file:///C:/")
  const old = { ...template, steps: { revisor: { status: "done", verdict: "fix" } } }
  expect(progress(old).state).toBe("attention")
  expect(pendingItems(old)).toHaveLength(1)
})
