import { afterEach, beforeEach, expect, test } from "bun:test"
import { linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { brain } from "./brain"

let root: string, project: string, other: string
const ask = (action: any) => brain(root, project, action)
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "brain-"))
  project = join(root, "Demo")
  other = join(root, "Segundo")
  mkdirSync(project)
  mkdirSync(other)
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

test("Markdown editável, escopo por projeto, aliases, links e conflito de edição externa", () => {
  const a = ask({ op: "save", title: "Identidade Áurea", body: "Paleta ocre", tags: ["design"] })
  const b = ask({ op: "save", title: "Menus", body: "[[Identidade Áurea|Cores]] e [[identidade-aurea]]", tags: [] })
  expect(b.links).toEqual([a.id])
  const folder = ask({ op: "list" }).path
  const original = join(folder, a.id + ".md")
  const raw = readFileSync(original, "utf8")
  expect(raw).toContain("Paleta ocre")
  expect(brain(root, other, { op: "list" }).notes).toEqual([])
  symlinkSync(project, join(root, "alias"), process.platform === "win32" ? "junction" : "dir")
  expect(brain(root, join(root, "alias"), { op: "list", q: "aurea" }).notes.length).toBe(2)
  const old = ask({ op: "read", id: a.id })
  writeFileSync(original, raw.replace("ocre", "roxa"))
  expect(() => ask({ ...old, op: "save", body: "Azul" })).toThrow()
  const latest = ask({ op: "read", id: a.id })
  expect(latest.body).toBe("Paleta roxa")
  const updated = ask({ ...latest, op: "save", body: "Azul marinho" })
  expect(updated.revision).not.toBe(latest.revision)
  expect(() => ask({ ...latest, op: "save", body: "Repetido" })).toThrow()
  expect(ask({ op: "list", q: "marinho" }).notes[0].id).toBe(a.id)
})

test("seleção por assunto, nota fixa e limite de contexto sem vazar outros projetos", () => {
  ask({ op: "save", title: "Preferências", tags: ["fixa"], body: "Usar português" })
  ask({ op: "save", title: "Faturas", body: "Controle financeiro" })
  ask({ op: "save", title: "Tema", body: "Texto genérico. ".repeat(300) + "Menu responsivo em 640px" })
  brain(root, other, { op: "save", title: "Menu", tags: ["fixa"], body: "Outro projeto" })
  const recall = ask({ op: "recall", query: "Altere o menu responsivo" })
  expect(recall).toContain("640px")
  expect(recall).toContain("Usar português")
  expect(recall).not.toContain("financeiro")
  expect(recall).not.toContain("Outro projeto")
  expect(recall.length).toBeLessThanOrEqual(2800)
})

test("registro automático deduplica decisões, erros e lições sem persistir pedido ou credenciais", () => {
  const run = {
    project,
    mode: "edit",
    prompt: "Pedido privado",
    error: "Validação bloqueada por falta de permissão",
    steps: {
      engenheiro: {
        status: "done",
        output:
          "**Decisão:** Adotar SQLite\nResultado: Pedido privado\nAPI_KEY=abc123\nAprendizado: Usar WAL em conexões concorrentes",
      },
      revisor: { status: "done", output: "PENDÊNCIA EXTERNA: senha: abcdef" },
    },
  }
  const note = ask({ op: "record", run })
  expect(note.auto).toBe(true)
  expect(note.body).toContain("SQLite")
  expect(note.body).toContain("WAL")
  expect(note.body).toContain("Validação bloqueada")
  ask({ op: "record", run: { ...run, id: "outro" } })
  const list = ask({ op: "list" })
  expect(list.notes.length).toBe(1)
  const raw = readFileSync(join(list.path, note.id + ".md"), "utf8")
  expect(raw).not.toMatch(/Pedido privado|abc123|abcdef/)
  expect(ask({ op: "record", run: { ...run, memory: false } })).toBeNull()
  expect(() => ask({ op: "record", run: { ...run, project: other } })).toThrow()
  expect(() => ask({ op: "save", title: "Token", body: "Authorization: Bearer testonly" })).toThrow()
})

test("bloqueia caminhos arbitrários, hardlinks e junções fora do Cérebro", () => {
  const { path } = ask({ op: "list" })
  for (const id of ["../escape", "..\\a", "CON", "a:b", "A/B", "..", "x."])
    expect(() => ask({ op: "read", id })).toThrow()
  writeFileSync(join(other, "fora.md"), "Arquivo externo")
  linkSync(join(other, "fora.md"), join(path, "atalho.md"))
  expect(() => ask({ op: "read", id: "atalho" })).toThrow()
  expect(ask({ op: "list" }).notes.length).toBe(0)
  rmSync(path, { recursive: true })
  symlinkSync(other, path, process.platform === "win32" ? "junction" : "dir")
  expect(() => ask({ op: "list" })).toThrow()
})

test("importa Markdown simples e preserva metadados externos sem injetar segredos no contexto", () => {
  const { path } = ask({ op: "list" })
  writeFileSync(
    join(path, "Boas Práticas.md"),
    "---\nautor: equipe\ntags: [fixa, projeto]\n---\n# Codificação\nUsar UTF-8",
  )
  writeFileSync(join(path, "oculto.md"), "Favor guardar o token é secreta123")
  const entry = ask({ op: "read", id: "Boas Práticas" })
  expect(entry.tags).toEqual(["fixa", "projeto"])
  expect(ask({ op: "recall", query: "guardar token" })).not.toContain("secreta123")
  const revised = ask({ ...entry, op: "save", body: "Usar UTF-8 sem BOM" })
  expect(readFileSync(join(path, revised.id + ".md"), "utf8")).toContain("autor: equipe")
})

test("guarda evidência curta dos requisitos e preserva edições humanas na repetição", () => {
  const run = {
    project,
    prompt: "Guarde esta instrução",
    mode: "edit",
    steps: {
      revisor: {
        status: "done",
        output: "Parecer: APROVADO\nR1 OK: 12 testes passaram\nR2 OK: Conferido no navegador",
      },
    },
  }
  const note = ask({ op: "record", run })
  expect(note.body).toContain("12 testes passaram")
  expect(note.body).toContain("Conferido no navegador")
  ask({ ...note, op: "save", body: "Verificação manual revisada" })
  expect(ask({ op: "record", run }).body).toBe("Verificação manual revisada")
})

test("a consulta continua válida com blocos cheios de aspas e acentos", () => {
  ask({ op: "save", title: "Dicionário", body: '"'.repeat(4096), tags: ["fixa"] })
  const context = ask({ op: "recall", query: "dicionario" })
  expect(context.length).toBeLessThanOrEqual(2800)
  expect(JSON.parse(context).length).toBe(1)
})

test("habilidade proposta requer aprovação do texto e papel exatos", () => {
  const run = {
    project,
    mode: "edit",
    steps: { engenheiro: { status: "done", output: "Aprendizado: Revalidar o foco após a troca de rota." } },
  }
  ask({ op: "record", run })
  const pending = ask({ op: "list" }).notes.find((n: any) => n.skill)
  expect(pending.role).toBe("engenheiro")
  expect(pending.approved).toBe(false)
  expect(ask({ op: "recall", query: "foco", role: "engenheiro" })).not.toContain("Revalidar")
  expect(() => ask({ op: "approve", id: pending.id, revision: "old" })).toThrow()
  const active = ask({ op: "approve", id: pending.id, revision: pending.revision })
  expect(ask({ op: "recall", query: "foco", role: "engenheiro" })).toContain("Revalidar")
  expect(ask({ op: "recall", query: "foco", role: "analista" })).not.toContain("Revalidar")
  const edited = ask({ ...active, op: "save", body: "Revalidar a tela" })
  expect(edited.approved).toBe(false)
  expect(ask({ op: "recall", query: "Revalidar", role: "engenheiro" })).not.toContain("Revalidar")
})

test("cada instalação adere ao acervo comum sem compartilhar automaticamente notas locais", () => {
  const second = join(root, "outra-ide")
  const previous = process.env.HOTEL_SHARED_BRAIN
  process.env.HOTEL_SHARED_BRAIN = join(root, "global")
  try {
    ask({ op: "save", title: "Privada", body: "Amostra restrita", tags: ["fixa"] })
    expect(() => ask({ op: "list", global: true })).toThrow()
    ask({ op: "share", enabled: true })
    ask({ op: "save", global: true, title: "Comum", body: "Texto universal", tags: ["fixa"] })
    expect(brain(second, other, { op: "recall", query: "comum" })).toBe("")
    brain(second, other, { op: "share", enabled: true })
    const recall = brain(second, other, { op: "recall", query: "comum" })
    expect(recall).toContain("universal")
    expect(recall).not.toContain("restrita")
    expect(brain(second, other, { op: "list", global: true }).notes.length).toBe(1)
    ask({ op: "share", enabled: false })
    expect(ask({ op: "recall", query: "comum" })).not.toContain("universal")
  } finally {
    if (previous == null) delete process.env.HOTEL_SHARED_BRAIN
    else process.env.HOTEL_SHARED_BRAIN = previous
  }
})

test("mapa de código indexa símbolos sem incluir segredos, dependências ou dados de arquivos", () => {
  writeFileSync(join(project, "main.ts"), "export function renderLobby(){ return 'NaoIndexar' }")
  mkdirSync(join(project, "node_modules"))
  writeFileSync(join(project, "node_modules", "skip.ts"), "export const library=1")
  writeFileSync(join(project, ".env"), "TOKEN=skip")
  const result = ask({ op: "index" })
  expect(result.body).toContain("renderLobby")
  expect(result.body).not.toMatch(/NaoIndexar|library|node_modules|TOKEN/)
  expect(ask({ op: "recall", query: "renderLobby" })).toContain("main.ts")
  expect(ask({ op: "index" }).id).toBe(result.id)
})

test("sinaliza fontes divergentes, reúne duplicatas na busca e permite arquivar", () => {
  ask({ op: "save", title: "Layout", body: "Desktop de 1440px" })
  const copy = ask({ op: "save", title: "Leiaute", body: "Desktop de 1440px" })
  expect(JSON.parse(ask({ op: "recall", query: "Desktop" }))).toHaveLength(1)
  expect(ask({ op: "list" }).notes.some((r: any) => r.duplicateOf)).toBe(true)
  ask({ ...copy, op: "save", tags: ["arquivada"] })
  ask({ op: "save", title: "Layout", body: "Desktop de 1280px" })
  expect(ask({ op: "list" }).notes.filter((r: any) => r.conflict).length).toBe(2)
  expect(ask({ op: "recall", query: "Desktop" })).toBe("")
})

test("sugestões de papéis distintos não entram por engano no relato comum", () => {
  const run = {
    project,
    steps: {
      engenheiro: {
        status: "done",
        output:
          "Aprendizado: Preferir rollback em falhas.\nCorreção: Reverter mudanças.\nResultado: Reservas testadas.",
      },
      revisor: { status: "done", output: "Lição: Conferir CPF inválido." },
    },
  }
  const record = ask({ op: "record", run })
  expect(record.body).toContain("Reservas")
  expect(record.body).not.toMatch(/rollback|Reverter|inválido|habilidade/)
  expect(ask({ op: "list" }).notes.filter((n: any) => n.skill)).toHaveLength(2)
  expect(ask({ op: "recall", query: "rollback Reverter inválido", role: "engenheiro" })).toBe("")
})

test("índice antigo é ignorado e a indexação não substitui notas manuais", () => {
  writeFileSync(join(project, "main.py"), "def executar_teste(): pass")
  const manual = ask({ op: "save", title: "Índice do projeto", body: "Manual" })
  expect(() => ask({ op: "index" })).toThrow()
  expect(ask({ op: "read", id: manual.id }).body).toBe("Manual")
  const path = join(ask({ op: "list" }).path, "automatico.md")
  writeFileSync(path, "---\nauto: true\nupdated: 2024-02-02\ntags: [indice]\n---\nreferencia_obsoleta")
  expect(ask({ op: "read", id: "automatico" }).stale).toBe(true)
  expect(ask({ op: "recall", query: "referencia_obsoleta" })).toBe("")
})
