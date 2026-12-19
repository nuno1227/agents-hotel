import { test, expect } from "bun:test"
import { promptContext } from "./torre-engine"

test("prioritizes relevant memory and preserves follow-up context", () => {
  const entries = ["## Ajustar animações\nAplicar motion\nCheckout antigo", "## Ajuste anterior\nMudança no pagamento"]
  const ctx = promptContext("Vamos melhorar as animacoes e adicionar motion.")
  expect(ctx.history(entries)).toContain("Aplicar motion")
  expect(ctx.history(entries)).not.toContain("Checkout antigo")
  expect(ctx.history(entries)).not.toContain("pagamento")
  expect(promptContext("Continue de onde parou").history(entries)).toContain("pagamento")
  expect(promptContext("login").history(entries)).toBe("")
})

test("keeps curated notes and skills, and never double-encodes recall", () => {
  const notes = [
    { titulo: "Site", origem: "relato", trecho: "Vamos adicionar filtros" },
    { titulo: "Paleta", origem: "nota", trecho: "Amarelo" },
    { titulo: "Acessibilidade", origem: "habilidade aprovada", trecho: "Navegação" },
    { titulo: "Motion", origem: "relato", trecho: "Considerar preferências" },
  ]
  const ctx = promptContext("Vamos adicionar motion")
  expect(JSON.parse(ctx.recall(JSON.stringify(notes)))).toEqual(notes.slice(1))
  expect(ctx.recall("")).toBe("")
  expect(ctx.recall(JSON.stringify([notes[0]]))).toBe("")
})

test("keeps constraints, references, relevant snippets and unresolved requirements", () => {
  const ctx = promptContext("motion")
  const text =
    "Plano\n" +
    "Comentários acessórios\n".repeat(70) +
    "R2 PENDENTE: sem acesso\nweb/index.html:24\nEvitar motion em celulares\nNão publicar\n" +
    "Detalhes diversos\n".repeat(70) +
    "Fim"
  const result = ctx.handoff(text, 440)
  expect(result.length).toBeLessThan(text.length)
  for (const piece of [
    "R2 PENDENTE: sem acesso",
    "web/index.html:24",
    "Evitar motion em celulares",
    "Não publicar",
    "Fim",
  ])
    expect(result).toContain(piece)
  expect(ctx.handoff("curto", 440)).toBe("curto")
  expect(ctx.handoff("~~~\n" + text + "\n~~~", 440)).toContain(text)
})
