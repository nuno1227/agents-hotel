import { expect, test } from "bun:test"
import { receiptFiles } from "./delivery-files"

test("relatório diferencia criação, edição e exclusão sem executar o código", () => {
  const { report, syntax } = receiptFiles(
    [
      { path: "pedido.ts", action: "Criado" },
      { path: "home.css", action: "Modificado" },
      { path: "removido.js", action: "Excluído" },
    ],
    new Map([["pedido.ts", Buffer.from("throw new Error('este código não pode ser executado');")]]),
  )
  expect(report).toEqual({
    added: ["pedido.ts"],
    modified: ["home.css"],
    removed: ["removido.js"],
    partial: false,
    total: 3,
  })
  expect(syntax?.status).toBe("passed")
  expect(syntax?.note).toContain("1 de 1")
})
test("sintaxe inválida em arquivo editado não pode virar aprovação", () => {
  const { syntax } = receiptFiles([{ path: "app.tsx" }], new Map([["app.tsx", Buffer.from("const T = <article>")]]))
  expect(syntax?.status).toBe("failed")
  expect(syntax?.note).toContain("app.tsx")
})
test("a lista é limitada e arquivos não verificados não ganham selo", () => {
  const { report, syntax } = receiptFiles(
    Array.from({ length: 119 }, (_, i) => ({ path: i + ".json" })),
    new Map(),
    true,
  )
  expect(report.modified.length).toBe(100)
  expect(report.total).toBe(119)
  expect(report.partial).toBe(true)
  expect(syntax).toBeUndefined()
})
