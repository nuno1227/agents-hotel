import { expect, test } from "bun:test"
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync, unlinkSync, linkSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { undoRun, recordUndo } from "./undo"
import { conectar } from "./motor/hotel"
import { claimFiles } from "./motor/locks"

test("desfazer restaura a versão pessoal, mantém edições externas e exige prévia atual", async () => {
  const root = mkdtempSync(join(tmpdir(), "hotel-undo-"))
  const project = join(root, "projeto")
  mkdirSync(project)
  const changed = join(project, "editado.txt"),
    created = join(project, "novo.txt"),
    deleted = join(project, "arquivado.txt")
  const other = join(project, "meu.txt")
  writeFileSync(changed, "já estava editado\r\n")
  writeFileSync(deleted, "recuperar")
  try {
    const start = () =>
      conectar(
        {
          dataDir: root,
          selectProject: async (p) => p,
          snapshot: async () => ({ rows: [], models: [] }),
          sessions: { parent: async () => "p", child: async (j) => j.agent },
          execute: async () => {
            writeFileSync(changed, "versão do agente")
            writeFileSync(created, "novo")
            writeFileSync(other, "outro")
            unlinkSync(deleted)
            return { text: "ok", input: 1, output: 1, cost: 0, writtenPaths: [changed, created, deleted] }
          },
        },
        project,
      )
    const api = start()
    await api("POST", "run", { team: "@engenheiro", mode: "edit", prompt: "Editar", model: "local/base" })
    const result = async () => ((await api("GET", "state")) as any).graph_runs[0]
    for (let i = 0; i < 200 && (await result()).active; i++) await Bun.sleep(30)
    const { id } = await result()
    const restarted = start()
    await expect(restarted("POST", "undo/preview", { id, project: root })).rejects.toThrow("Projeto")
    const preview = (await restarted("POST", "undo/preview", { id, project })) as any
    expect(preview.files).toHaveLength(3)
    expect(preview.excluded).toEqual(["meu.txt"])
    expect(readFileSync(changed, "utf8")).toBe("versão do agente")
    await expect(restarted("POST", "undo/apply", { id, project })).rejects.toThrow("prévia")
    const apply = () => restarted("POST", "undo/apply", { id, project, token: preview.token })
    writeFileSync(changed, "minha edição posterior")
    await expect(apply()).rejects.toThrow("alterados")
    expect(readFileSync(changed, "utf8")).toBe("minha edição posterior")
    expect(existsSync(created)).toBe(true)
    expect(existsSync(deleted)).toBe(false)
    writeFileSync(changed, "versão do agente")
    const release = claimFiles(project, [])
    try {
      await expect(apply()).rejects.toThrow("Outra execução")
    } finally {
      release()
    }
    expect(await apply()).toEqual({ undone: true, count: 3 })
    expect(readFileSync(changed, "utf8")).toBe("já estava editado\r\n")
    expect(readFileSync(other, "utf8")).toBe("outro")
    expect(existsSync(created)).toBe(false)
    expect(readFileSync(deleted, "utf8")).toBe("recuperar")
    await expect(apply()).rejects.toThrow("prévia")
    const reverse = (await restarted("POST", "undo/preview", { id, project })) as any
    expect(reverse.undone).toBe(true)
    const redo = () => restarted("POST", "undo/apply", { id, project, token: reverse.token })
    writeFileSync(changed, "minha edição final")
    await expect(redo()).rejects.toThrow("alterados")
    expect(readFileSync(changed, "utf8")).toBe("minha edição final")
    writeFileSync(changed, "já estava editado\r\n")
    expect(await redo()).toEqual({ undone: false, count: 3 })
    expect(readFileSync(changed, "utf8")).toBe("versão do agente")
    expect(existsSync(deleted)).toBe(false)
    expect(readFileSync(created, "utf8")).toBe("novo")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}, 15000)

test("tentativas preservam a primeira cópia e descartam edições intercaladas, links e arquivos grandes", () => {
  const dir = mkdtempSync(join(tmpdir(), "hotel-undo-retry-"))
  const id = "a".repeat(32),
    project = join(dir, "app")
  mkdirSync(project)
  const snapshot = (n: string, m: string) => ({
    files: new Map([
      ["a", Buffer.from(n)],
      ["b", Buffer.from(m)],
    ]),
    metadata: new Map([
      ["a", n],
      ["b", m],
      ["big", "1"],
    ]),
  })
  const changes = ["a", "b", "big", "../fora"].map((path) => ({ path, confirmed: true }))
  try {
    recordUndo(dir, id, project, changes, snapshot("v1", "original"), snapshot("v2", "1"))
    recordUndo(dir, id, project, changes, snapshot("v2", "edição pessoal"), snapshot("v3", "2"))
    const file = join(project, "a")
    writeFileSync(file, "v3")
    writeFileSync(join(project, "b"), "2")
    const preview = undoRun(dir, id, project)
    expect(preview.excluded).toContain("b")
    expect(preview.excluded).toContain("big")
    expect(preview.excluded).toContain("../fora")
    expect(preview.files).toHaveLength(1)
    const alias = join(dir, "link")
    linkSync(file, alias)
    expect(undoRun(dir, id, project).files?.[0]?.conflict).toBe(true)
    expect(() => undoRun(dir, id, project, preview.token)).toThrow("alterados")
    unlinkSync(alias)
    expect(undoRun(dir, id, project, preview.token).undone).toBe(true)
    expect(readFileSync(file, "utf8")).toBe("v1")
    expect(readFileSync(join(project, "b"), "utf8")).toBe("2")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
