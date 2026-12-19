import { test, expect } from "bun:test"
import { TorreManager } from "./torre-engine"
import { mkdtempSync, mkdirSync, symlinkSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { EventEmitter } from "node:events"
import { PassThrough } from "node:stream"
import type { ChildProcess } from "node:child_process"

test("cidade: hotéis independentes, limites, escopo e bloqueio de pastas sobrepostas", async () => {
  const root = mkdtempSync(join(tmpdir(), "city-"))
  const a = join(root, "hotel"),
    b = join(root, "hotel-2"),
    nested = join(a, "child"),
    alias = join(root, "alias")
  for (const folder of [a, b, nested]) mkdirSync(folder)
  const pending = new Map<string, () => void>()
  const manager = new TorreManager(join(root, "data"), (_, args, { cwd }) => {
    const ee = new EventEmitter(),
      stdout = new PassThrough(),
      stderr = new PassThrough()
    const finish = () => {
      pending.delete(cwd)
      const sessionID = "ses_" + Date.now()
      stdout.write(JSON.stringify({ type: "text", sessionID, part: { text: "feito" } }) + "\n")
      stdout.end()
      stderr.end()
      ee.emit("close", 0)
    }
    pending.set(cwd, finish)
    return Object.assign(ee, { stdout, stderr, kill: finish }) as unknown as ChildProcess
  })
  const wait = async (check: () => boolean) => {
    for (let i = 0; i < 500 && !check(); i++) await Bun.sleep(10)
    expect(check()).toBe(true)
  }
  const start = (prompt: string) => manager.startRun({ mode: "edit", team: "@engenheiro", prompt })
  try {
    symlinkSync(a, alias, process.platform === "win32" ? "junction" : "dir")
    manager.setProject(a)
    manager.setModel("local/a")
    expect(manager.cityLimit).toBe(3)
    expect(() => manager.setCityLimit(7)).toThrow()
    manager.setCityLimit(1)
    const first = start("Primeiro")
    const second = start("Segundo")
    expect(second).toMatchObject({ queued: true, position: 1 })
    manager.setProject(nested)
    expect(start("Filho")).toMatchObject({ queued: true, position: 1 })
    manager.setProject(alias)
    expect(start("Alias")).toMatchObject({ queued: true })
    manager.setProject(b)
    expect(manager.statePayload([], []).model).toBe("")
    manager.setModel("local/b")
    expect(start("Outro")).toMatchObject({ queued: true, position: 1 })
    manager.setCityLimit(4)
    await wait(() => pending.has(a) && pending.has(b))
    expect(pending.size).toBe(2)
    expect(manager.cityStatus().find((h) => h.path === a)).toMatchObject({ active: 1, queued: 2 })
    expect(manager.statePayload([], []).queue).toHaveLength(0)
    expect(manager.stopRun(first.id)).toEqual({ active: false })
    expect(manager.graphHistory(b).map((r) => r.model)).toEqual(["local/b"])
    const reopened = new TorreManager(join(root, "data"))
    expect(reopened.cityLimit).toBe(4)
    reopened.setProject(a)
    expect(reopened.statePayload([], []).model).toBe("local/a")
    manager.setCityLimit(1)
    pending.get(a)!()
    await wait(() => manager.cityStatus().find((h) => h.path === a)?.active === 0)
    expect(pending.size).toBe(1)
    pending.get(b)!()
    await wait(() => pending.has(a))
    expect(manager.graphHistory(a).map((r) => r.model)).toEqual(["local/a", "local/a"])
    pending.get(a)!()
    await wait(() => pending.has(nested))
    pending.get(nested)!()
    // A junction now resolves to the original project before dispatch.
    await wait(() => pending.has(a))
    expect(manager.graphHistory(alias).map((r) => r.id)).toEqual(manager.graphHistory(a).map((r) => r.id))
    expect(manager.graphHistory(alias)).toHaveLength(3)
    pending.get(a)!()
    await wait(() => manager.cityStatus().length === 0)
    expect(manager.getProject()).toBe(b)
  } finally {
    for (let n = 0; n < 100 && manager.cityStatus().length; n++) {
      for (const end of pending.values()) end()
      await Bun.sleep(10)
    }
    rmSync(root, { recursive: true, force: true })
  }
}, 60000)

import { checkpoint, inspectPoint } from "./points"
import { writeFileSync, readFileSync } from "node:fs"
test("diretor preserva prioridades, impede ciclos e exige a pasta certa", () => {
  const temp = mkdtempSync(join(tmpdir(), "director-")),
    project = join(temp, "p")
  mkdirSync(project)
  try {
    const mgr = new TorreManager(join(temp, "data"))
    mgr.setProject(project)
    mgr.director({ project, action: "policy", calls: 3, globalCalls: 4, tokens: 0, globalTokens: 0, paused: true })
    const first = mgr.startRun({ mode: "read", prompt: "primeiro" })
    const second = mgr.startRun({ mode: "read", prompt: "segundo" })
    mgr.director({ project, action: "queue", id: second.id, priority: 3, depends: first.id })
    expect(mgr.directorState().queue[0].id).toBe(second.id)
    expect(() => mgr.director({ project, action: "queue", id: first.id, depends: second.id })).toThrow()
    expect(() => mgr.director({ project: temp, action: "queue", id: first.id })).toThrow()
    expect(mgr.cityStatus()[0].active).toBe(0)
    expect(new TorreManager(join(temp, "data")).directorState().local.paused).toBe(true)
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
})
test("ponto seletivo recusa alterações externas", () => {
  const temp = mkdtempSync(join(tmpdir(), "point-")),
    project = join(temp, "p"),
    id = "1".repeat(32)
  mkdirSync(project)
  try {
    for (const name of ["a.md", "b.md", ".env"]) writeFileSync(join(project, name), "antes")
    const end = checkpoint(temp, id, project)
    for (const name of ["a.md", "b.md", ".env"]) writeFileSync(join(project, name), "depois")
    end()
    writeFileSync(join(project, "b.md"), "externo")
    expect(() => inspectPoint(temp, project, id, "b.md", true)).toThrow()
    expect(() => inspectPoint(temp, project, id, ".env", true)).toThrow()
    inspectPoint(temp, project, id, "a.md", true)
    expect(readFileSync(join(project, "a.md"), "utf8")).toBe("antes")
    expect(readFileSync(join(project, "b.md"), "utf8")).toBe("externo")
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
})

import { claimFiles } from "./locks"
test("dois hotéis não reservam o mesmo Vault", () => {
  const temp = mkdtempSync(join(tmpdir(), "shared-")),
    vault = join(temp, "vault")
  for (const name of ["solar", "lunar", "vault"]) mkdirSync(join(temp, name))
  const release = claimFiles(join(temp, "solar"), [], { tree: true, extra: vault })
  try {
    expect(() => claimFiles(join(temp, "lunar"), [], { tree: true, extra: vault })).toThrow()
  } finally {
    release()
    rmSync(temp, { recursive: true, force: true })
  }
})
