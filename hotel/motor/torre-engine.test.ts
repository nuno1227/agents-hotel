import { describe, expect, test } from "bun:test"
import { EventEmitter } from "node:events"
import { execFileSync } from "node:child_process"
import { writeFileSync, existsSync } from "node:fs"
import { mkdtempSync, mkdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import * as path from "node:path"
import { PassThrough } from "node:stream"
import type { ChildProcess } from "node:child_process"
import {
  appendMemory,
  checkProposal,
  classify,
  ensureAgents,
  nextTime,
  layers,
  loadTeam,
  memoryFile,
  readMemorySections,
  reviewVerdict,
  saveAttachments,
  saveTeam,
  TorreManager,
} from "./torre-engine"

function fakeProc(lines: string[], code = 0): ChildProcess {
  const ee = new EventEmitter()
  const stdout = new PassThrough()
  const stderr = new PassThrough()
  const child = Object.assign(ee, {
    stdout,
    stderr,
    kill() {
      ee.emit("close", -15)
      return true
    },
  })
  queueMicrotask(() => {
    for (const l of lines) stdout.write(`${l}\n`)
    stdout.end()
    stderr.end()
    ee.emit("close", code)
  })
  // SAFETY: minimal ChildProcess mock for TorreManager unit tests.
  return child as unknown as ChildProcess
}

describe("torre-engine", () => {
  test("agent details keep the answer and summarize tools without exposing commands", () => {
    const root = mkdtempSync(path.join(tmpdir(), "agents-details-"))
    try {
      const manager = new TorreManager(root)
      const [session] = manager.snapshotSessions(
        [
          {
            id: "ses_worker",
            parent_id: null,
            directory: root,
            agent: "torre-engenheiro",
            title: "Botão",
            time_busy: null,
            time_idle: null,
            idle_outcome: "succeeded",
            time_updated: 1,
            reply_data: JSON.stringify({
              content: [
                { type: "text", text: "Executing tool." },
                { type: "text", text: "Contraste corrigido." },
                { type: "tool", name: "edit", state: { status: "completed", input: { path: "src/Card.tsx" } } },
                {
                  type: "tool",
                  name: "shell",
                  state: { status: "completed", input: { command: "bun test --only-failures" } },
                },
              ],
            }),
          },
        ],
        [],
      )
      expect(session.answer).toBe("Contraste corrigido.")
      expect(session.tools[0].file).toBe("Card.tsx")
      expect(session.tools[1].action).toBe("Execução de testes")
      expect(JSON.stringify(session)).not.toContain("--only-failures")
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  test("monthly preserves anchor, paused schedules persist across managers", () => {
    const jan = new Date(2027, 0, 31, 8).getTime()
    const feb = nextTime(jan, "monthly", jan)!
    expect(new Date(feb).getDate()).toBe(28)
    expect(new Date(nextTime(jan, "monthly", feb)!).getDate()).toBe(31)
    const root = mkdtempSync(path.join(tmpdir(), "agenda-"))
    try {
      const m = new TorreManager(root)
      m.setProject(root)
      const { id } = m.startRun({
        mode: "read",
        prompt: "Teste",
        repeat: "weekly",
        scheduledAt: Date.now() + 8640000000,
      })
      m.changeRoutine(id, "pause", {})
      const restored = new TorreManager(root)
      restored.restoreAgenda()
      expect(restored.statePayload([], []).queue[0].paused).toBe(true)
      restored.changeRoutine(id, "edit", { repeat: "daily", scheduledAt: Date.now() + 60000, prompt: "Novo" })
      restored.changeRoutine(id, "resume", {})
      expect(restored.statePayload([], []).queue[0].prompt).toBe("Novo")
      restored.removeQueued(id)
      expect(restored.statePayload([], []).queue).toHaveLength(0)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
  test("plain folder proposals isolate edits and reject stale snapshots", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "torre-folder-"))
    try {
      const proj = path.join(root, "plain")
      mkdirSync(proj)
      saveTeam(proj, "qa", ["engenheiro", "revisor"], { engenheiro: [], revisor: ["engenheiro"] })
      const file = path.join(proj, "answer.txt")
      writeFileSync(file, "old\n")
      const mgr = new TorreManager(root, (_, args, opts) => {
        if (args.includes("torre-engenheiro")) writeFileSync(path.join(opts.cwd, "answer.txt"), "42\n")
        return fakeProc([
          JSON.stringify({ type: "text", sessionID: "ses_plain", part: { text: "Parecer: APROVADO" } }),
          JSON.stringify({ type: "step_finish", sessionID: "ses_plain", part: { reason: "stop" } }),
        ])
      })
      mgr.setProject(proj)
      mgr.startRun({ team: "qa", mode: "propose", prompt: "Atualize answer.txt" })
      const end = Date.now() + 12000
      while (mgr.graphHistory(proj).some((r) => r.active) && Date.now() < end) await Bun.sleep(100)
      const run = mgr.graphHistory(proj)[0]!
      expect(run.delivery?.ok, run.output_tail.slice(-6).join("\n") + run.error).toBe(true)
      expect(await Bun.file(file).text()).toBe("old\n")
      writeFileSync(file, "local\n")
      await expect(mgr.applyRun(run.id)).rejects.toThrow("pasta mudou")
      writeFileSync(file, "old\n")
      await mgr.applyRun(run.id)
      expect((await Bun.file(file).text()).trim()).toBe("42")
      expect(existsSync(path.join(proj, ".git"))).toBe(false)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }, 20000)
  test("Best-of isolates proposals and ranks only reviewed deliveries", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "torre-best-"))
    try {
      const proj = path.join(root, "repo")
      mkdirSync(proj)
      const git = (...args: string[]) => execFileSync("git", args, { cwd: proj })
      git("init", "-q")
      writeFileSync(path.join(proj, "package.json"), JSON.stringify({ scripts: { test: "bun check.js" } }))
      writeFileSync(
        path.join(proj, "check.js"),
        'if (await Bun.file(".git/fail").exists() || (await Bun.file("answer.txt").text()).trim() !== "42") process.exit(1)',
      )
      git("add", ".")
      git("-c", "user.name=Torre", "-c", "user.email=test@example.invalid", "commit", "-qm", "fixture")
      saveTeam(proj, "qa", ["engenheiro", "revisor"], { engenheiro: [], revisor: ["engenheiro"] })
      const model = process.env.TORRE_LIVE_MODEL
      let comparisons = 0
      let parents = 0
      const children: string[] = []
      const mgr = new TorreManager(
        root,
        model
          ? undefined
          : (_, args, opts) => {
              if (args.includes("torre-engenheiro")) writeFileSync(path.join(opts.cwd, "answer.txt"), "42\n")
              let text = "Parecer: APROVADO"
              if (args.includes("torre-juiz")) {
                comparisons++
                const input = JSON.parse(args.at(-1)!)
                if (
                  input.propostas.length === 2 &&
                  input.propostas.every((p: { alteracoes: string }) => p.alteracoes.includes("answer.txt"))
                )
                  text = JSON.stringify({ numero: comparisons === 1 ? 2 : 9, motivo: "Cobre o requisito." })
              }
              return fakeProc([
                JSON.stringify({ type: "text", sessionID: opts.env.TORRE_CHILD_SESSION_ID, part: { text } }),
                JSON.stringify({
                  type: "step_finish",
                  sessionID: opts.env.TORRE_CHILD_SESSION_ID,
                  part: { reason: "stop" },
                }),
              ])
            },
      )
      if (!model)
        mgr.sessions = {
          parent: async () => "ses_root_" + ++parents,
          child: async (job) => {
            children.push(job.workspace!)
            return "ses_child_" + children.length
          },
        }
      mgr.setProject(proj)
      mgr.startRun({
        team: "qa",
        mode: "propose",
        bestOf: 2,
        model,
        prompt: "Crie apenas answer.txt com o número 42 e uma quebra de linha. Não altere outros arquivos.",
      })
      expect(mgr.graphHistory(proj).filter((r) => r.active)).toHaveLength(2)
      const deadline = Date.now() + (model ? 160000 : 12000)
      while (mgr.graphHistory(proj).some((r) => r.active) && Date.now() < deadline) await Bun.sleep(150)
      const runs = mgr.graphHistory(proj)
      for (const r of runs) {
        if (r.active) mgr.stopRun(r.id)
        expect(r.delivery?.ok, r.output_tail.slice(-6).join("\n") + r.error).toBe(true)
        git("apply", "--check", r.delivery!.path)
      }
      expect(new Set(runs.map((r) => r.workspace)).size).toBe(2)
      expect(runs.filter((r) => r.recommended)).toHaveLength(1)
      expect(existsSync(path.join(proj, "answer.txt"))).toBe(false)
      let winner = runs.find((r) => r.recommended)!
      if (!model) {
        expect(comparisons).toBe(1)
        expect(parents).toBe(1)
        expect(runs.map((r) => r.parentSessionID)).toEqual(["ses_root_1", "ses_root_1"])
        expect(new Set(children)).toEqual(new Set(runs.map((r) => r.workspace!)))
        expect(children).toHaveLength(5)
        expect(winner.variant?.index).toBe(2)
        expect(winner.recommendationReason).toBe("Cobre o requisito.")
        mgr.retryGraph(winner.id, "revisor")
        const retryDeadline = Date.now() + 12000
        while (mgr.graphHistory(proj).some((r) => r.active) && Date.now() < retryDeadline) await Bun.sleep(100)
        winner = mgr.graphHistory(proj).find((r) => r.recommended)!
        expect(comparisons).toBe(2)
        expect(parents).toBe(1)
        expect(winner.variant?.index).toBe(1)
        expect(winner.recommendationReason).toBeUndefined()
      }
      await expect(mgr.applyRun(winner.id)).rejects.toThrow("alterações locais")
      git("stash", "push", "-u")
      writeFileSync(path.join(proj, ".git", "fail"), "")
      await expect(mgr.applyRun(winner.id)).rejects.toThrow("revertido")
      expect(existsSync(path.join(proj, "answer.txt"))).toBe(false)
      rmSync(path.join(proj, ".git", "fail"))
      await mgr.applyRun(winner.id)
      expect(existsSync(path.join(proj, "answer.txt"))).toBe(true)
      await expect(mgr.applyRun(winner.id)).rejects.toThrow("indisponível")
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }, 180000)
  test("proposal checks isolated changes, yields applicable patch and invalidates downstream on retry", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "torre-git-"))
    try {
      const proj = path.join(root, "project")
      mkdirSync(proj)
      const git = (...args: string[]) => execFileSync("git", args, { cwd: proj })
      git("init", "-q")
      writeFileSync(path.join(proj, "package.json"), JSON.stringify({ scripts: { test: "bun check.js" } }))
      writeFileSync(path.join(proj, "check.js"), 'if (!(await Bun.file("new.txt").exists())) process.exit(1)')
      git("add", ".")
      git("-c", "user.name=Torre", "-c", "user.email=test@example.invalid", "commit", "-qm", "fixture")
      saveTeam(proj, "qa", ["engenheiro", "revisor", "devops"], {
        engenheiro: [],
        revisor: ["engenheiro"],
        devops: ["revisor"],
      })
      const mgr = new TorreManager(path.join(root, "data"), (_, args, opts) => {
        const writer = args.includes("torre-engenheiro")
        expect(JSON.parse(opts.env.OPENCODE_PERMISSION!).edit).toBe(writer ? "allow" : "deny")
        if (writer) writeFileSync(path.join(opts.cwd, "new.txt"), "ok\n")
        return fakeProc([
          JSON.stringify({ type: "text", sessionID: "ses_qa", part: { text: "Parecer: APROVADO" } }),
          JSON.stringify({ type: "step_finish", sessionID: "ses_qa", part: { reason: "stop" } }),
        ])
      })
      mgr.setProject(proj)
      mgr.startRun({ team: "qa", prompt: "teste", mode: "propose" })
      const wait = async () => {
        while (mgr.graphHistory(proj)[0]?.active) await Bun.sleep(20)
        return mgr.graphHistory(proj)[0]
      }
      const result = await wait()
      expect(result.error, result.output_tail.join("\n") + result.candidate?.tests).toBeNull()
      expect(result.delivery?.tests).toContain("bun run test: OK")
      expect(existsSync(path.join(proj, "new.txt"))).toBe(false)
      git("apply", "--check", result.delivery!.path)
      mgr.retryGraph(result.id, "engenheiro")
      const retry = await wait()
      expect(retry.steps.devops.status).toBe("stale")
      expect(retry.delivery).toBeUndefined()
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }, 15000)
  test("layers computes parallel waves and rejects cycles", () => {
    expect(
      layers(["analista", "arquiteto", "planejador"], {
        analista: [],
        arquiteto: [],
        planejador: ["analista", "arquiteto"],
      }),
    ).toEqual([["analista", "arquiteto"], ["planejador"]])
    expect(() => layers(["a", "b"], { a: ["b"], b: ["a"] })).toThrow()
  })

  test("reviewVerdict parses CORRIGIR / APROVADO", () => {
    expect(reviewVerdict("Parecer: CORRIGIR\n1. Falta teste")).toBe("fix")
    expect(reviewVerdict("# Parecer consolidado: CORRIGIR (faltam ajustes)")).toBe("fix")
    expect(reviewVerdict("Veredito final: **não aprovar**")).toBe("fix")
    expect(reviewVerdict("# Parecer consolidado: APROVADO")).toBe("approve")
    expect(reviewVerdict("## APROVADO\nTudo certo")).toBe("approve")
    expect(reviewVerdict("REPROVADO")).toBe("fix")
    expect(reviewVerdict("Concluído")).toBeNull()
  })

  test("saveTeam and loadTeam roundtrip workers", () => {
    const root = mkdtempSync(path.join(tmpdir(), "torre-team-"))
    try {
      saveTeam(
        root,
        "cheia",
        ["analista", "revisor"],
        { analista: [], revisor: ["analista"] },
        { analista: 3, revisor: 9 },
      )
      const loaded = loadTeam(root, "cheia")
      expect(loaded.workers).toEqual({ analista: 3, revisor: 5 })
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  test("appendMemory trims to 5 entries", () => {
    const root = mkdtempSync(path.join(tmpdir(), "torre-mem-"))
    try {
      const proj = path.join(root, "proj")
      mkdirSync(proj)
      const memDir = path.join(root, "memory")
      for (let i = 0; i < 6; i++) {
        appendMemory(memDir, proj, "analista", `pedido ${i}`, `decisão ${i}`)
      }
      const secs = readMemorySections(memoryFile(memDir, proj, "analista"))
      expect(secs.length).toBe(5)
      expect(secs[4]).toContain("decisão 5")
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  test("external review stops before redundant edits or downstream execution", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "torre-external-"))
    try {
      const proj = path.join(root, "proj")
      mkdirSync(proj)
      saveTeam(proj, "qa", ["engenheiro", "revisor", "devops"], {
        engenheiro: [],
        revisor: ["engenheiro"],
        devops: ["revisor"],
      })
      const calls: string[] = []
      const mgr = new TorreManager(path.join(root, "data"), (_cmd, args) => {
        const agent = args[args.indexOf("--agent") + 1]
        calls.push(agent)
        const text =
          agent === "torre-revisor" ? "Parecer: CORRIGIR\nPENDÊNCIA EXTERNA: Verificar a foto no celular" : "ok"
        return fakeProc([
          JSON.stringify({ type: "text", sessionID: "ses_" + agent, part: { text } }),
          JSON.stringify({ type: "step_finish", sessionID: "ses_" + agent, part: { reason: "stop" } }),
        ])
      })
      mgr.setProject(proj)
      mgr.startRun({ team: "qa", prompt: "Ajustar a foto", mode: "edit" })
      const end = Date.now() + 4000
      while (mgr.graphHistory(proj)[0]?.active && Date.now() < end) await new Promise((r) => setTimeout(r, 25))
      const run = mgr.graphHistory(proj)[0]
      expect(run.error).toContain("Verificar a foto no celular")
      expect(run.fix_rounds).toBe(0)
      expect(calls).toEqual(["torre-engenheiro", "torre-revisor"])
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  test("TorreManager executes review-fix loop and blocks downstream if still rejected", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "torre-mgr-"))
    try {
      const proj = path.join(root, "proj")
      mkdirSync(proj)
      saveTeam(proj, "qa", ["engenheiro", "revisor", "devops"], {
        engenheiro: [],
        revisor: ["engenheiro"],
        devops: ["revisor"],
      })

      const revResponses = ["Parecer: CORRIGIR\nFalta validação", "Parecer: APROVADO\nTudo ok"]
      const mgr = new TorreManager(path.join(root, "data"), (_cmd, args) => {
        const agent = args[args.indexOf("--agent") + 1]
        const text = agent === "torre-revisor" ? (revResponses.shift() ?? "Parecer: APROVADO") : "ok"
        return fakeProc([
          JSON.stringify({ type: "text", sessionID: `ses_${agent}`, part: { text } }),
          JSON.stringify({
            type: "step_finish",
            sessionID: `ses_${agent}`,
            part: { reason: "stop", tokens: { input: 10, output: 5 }, cost: 0.01 },
          }),
        ])
      })
      mgr.setProject(proj)
      mgr.startRun({ team: "qa", prompt: "Implementar login", mode: "edit" })

      const deadline = Date.now() + 4000
      let hist = mgr.graphHistory(proj)
      while (Date.now() < deadline && hist[0]?.active) {
        await new Promise((r) => setTimeout(r, 25))
        hist = mgr.graphHistory(proj)
      }
      expect(hist[0]?.active).toBe(false)
      expect(hist[0]?.error).toBeNull()
      expect(hist[0]?.fix_rounds).toBe(1)
      expect(hist[0]?.steps.devops?.status).toBe("done")
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  test("TorreManager completes step when CLI hangs after step_finish stop", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "torre-hung-"))
    try {
      const proj = path.join(root, "proj")
      mkdirSync(proj)
      saveTeam(proj, "hung", ["analista", "planejador"], { analista: [], planejador: ["analista"] })

      const mgr = new TorreManager(
        path.join(root, "data"),
        (_cmd, args) => {
          const agent = args[args.indexOf("--agent") + 1]
          const ee = new EventEmitter()
          const stdout = new PassThrough()
          const stderr = new PassThrough()
          let closed = false
          const child = Object.assign(ee, {
            stdout,
            stderr,
            kill() {
              if (!closed) {
                closed = true
                stdout.end()
                stderr.end()
                ee.emit("close", -15)
              }
              return true
            },
          })
          queueMicrotask(() => {
            stdout.write(
              JSON.stringify({
                type: "tool_use",
                sessionID: `ses_${agent}`,
                part: { tool: "read", state: { status: "completed" } },
              }) + "\n",
            )
            stdout.write(
              JSON.stringify({
                type: "text",
                sessionID: `ses_${agent}`,
                part: { text: `ok ${agent}` },
              }) + "\n",
            )
            stdout.write(
              JSON.stringify({
                type: "step_finish",
                sessionID: `ses_${agent}`,
                part: { reason: "stop", tokens: { input: 10, output: 5 }, cost: 0.01 },
              }) + "\n",
            )
            // Intencionalmente NÃO fecha stdout nem emite "close" até proc.kill()
          })
          return child as unknown as ChildProcess
        },
        { stopGraceMs: 50 },
      )
      mgr.setProject(proj)
      mgr.startRun({ team: "hung", prompt: "Testar processo travado", mode: "edit" })

      const deadline = Date.now() + 4000
      let hist = mgr.graphHistory(proj)
      while (Date.now() < deadline && hist[0]?.active) {
        await new Promise((r) => setTimeout(r, 25))
        hist = mgr.graphHistory(proj)
      }
      expect(hist[0]?.active).toBe(false)
      expect(hist[0]?.error).toBeNull()
      expect(hist[0]?.steps.analista?.status).toBe("done")
      expect(hist[0]?.steps.analista?.tool).toBe("read")
      expect(hist[0]?.steps.planejador?.status).toBe("done")
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  test("saveAttachments and startRun pass --file to CLI", async () => {
    const png1x1 =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
    const root = mkdtempSync(path.join(tmpdir(), "torre-img-"))
    try {
      const proj = path.join(root, "proj")
      mkdirSync(proj)
      saveTeam(proj, "img", ["analista"], { analista: [] })
      expect(() =>
        saveAttachments(path.join(root, "att"), [{ name: "x.txt", dataUrl: "data:text/plain;base64,SGk=" }]),
      ).toThrow()

      const seenArgs: string[][] = []
      const mgr = new TorreManager(path.join(root, "data"), (_cmd, args) => {
        seenArgs.push(args)
        return fakeProc([
          JSON.stringify({ type: "text", sessionID: "ses_img", part: { text: "ok" } }),
          JSON.stringify({ type: "step_finish", sessionID: "ses_img", part: { reason: "stop" } }),
        ])
      })
      mgr.setProject(proj)
      mgr.sessions = { parent: async () => "ses_root", child: async () => "ses_img" }
      mgr.startRun({ team: "img", prompt: "", attachments: [{ name: "print.png", dataUrl: png1x1 }] })

      const deadline = Date.now() + 4000
      let hist = mgr.graphHistory(proj)
      while (Date.now() < deadline && hist[0]?.active) {
        await new Promise((r) => setTimeout(r, 25))
        hist = mgr.graphHistory(proj)
      }
      expect(hist[0]?.active).toBe(false)
      expect(hist[0]?.error).toBeNull()
      expect(seenArgs[0]).toContain("--file")
      expect(seenArgs[0][seenArgs[0].indexOf("--session") + 1]).toBe("ses_img")
      expect(hist[0].parentSessionID).toBe("ses_root")
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})

test("classificação conservadora", () => {
  expect(classify("Mude a cor desse botão")).toBe("simples")
  expect(classify("Troque a cor de todos os botões")).toBe("intermediario")
  expect(classify("Refatore a autenticação")).toBe("complexo")
  expect(classify("vamos melhorar esse negocio desses baloes sla que ficam dentro da primeira foto")).toBe("visual")
  expect(classify("Ajusta o contraste do botão de login")).toBe("complexo")
})

test("proposta preserva patch grande e captura o final de verificações extensas", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "torre-large-"))
  try {
    const project = path.join(root, "repo")
    mkdirSync(project)
    const git = (...args: string[]) => execFileSync("git", args, { cwd: project, windowsHide: true })
    git("init", "-q")
    writeFileSync(path.join(project, "package.json"), JSON.stringify({ scripts: { test: "bun check.js" } }))
    writeFileSync(path.join(project, "check.js"), 'console.log("x".repeat(2000000) + "FIM")')
    git("add", ".")
    git("-c", "user.name=Torre", "-c", "user.email=test@example.invalid", "commit", "-qm", "base")
    writeFileSync(path.join(project, "large.txt"), "linha de teste\n".repeat(600000))
    writeFileSync(path.join(project, "asset.bin"), Buffer.from([0, 1, 2, 3]))
    const patch = path.join(root, "large.patch")
    const result = await checkProposal(project, patch, new AbortController().signal)
    expect(result.ok).toBe(true)
    expect(result.tests).toContain("FIM")
    expect(result.diff).toContain("asset.bin")
    expect(result.diff).not.toContain("GIT binary patch")
    expect(result.diff.length).toBeLessThanOrEqual(60000)
    expect(Bun.file(patch).size).toBeGreaterThan(8000000)
    git("apply", "--reverse", "--check", patch)
    writeFileSync(path.join(project, "check.js"), 'console.error("x".repeat(2000000) + "ERRO_FINAL"); process.exit(1)')
    const failed = await checkProposal(project, patch, new AbortController().signal)
    expect(failed.ok).toBe(false)
    expect(failed.tests).toContain("ERRO_FINAL")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}, 20000)

async function autoCase(prompt: string, behavior = "normal") {
  const root = mkdtempSync(path.join(tmpdir(), "torre-auto-"))
  const project = path.join(root, "project")
  mkdirSync(project)
  const calls: string[] = []
  const git = (...args: string[]) => execFileSync("git", args, { cwd: project, windowsHide: true })
  try {
    ensureAgents(project)
    writeFileSync(path.join(project, "style.css"), "a { color: red }\n")
    writeFileSync(path.join(project, "package.json"), JSON.stringify({ scripts: { test: "bun --version" } }))
    git("init", "-q")
    git("add", "-A")
    git("-c", "user.name=Teste", "-c", "user.email=teste@example.org", "commit", "-qm", "base")
    const mgr = new TorreManager(root, () => {
      calls.push("cli")
      return fakeProc([
        JSON.stringify({ type: "text", sessionID: "ses_f", part: { text: "OK" } }),
        JSON.stringify({ type: "step_finish", sessionID: "ses_f", part: { reason: "stop" } }),
      ])
    })
    mgr.setProject(project)
    if (behavior === "split" || behavior === "missing-parent") {
      let sequence = 0
      mgr.sessions = {
        parent: async () => "ses_main",
        child: async (job) => {
          if (behavior === "missing-parent" || job.parentID !== "ses_main") throw Error("Sessão removida")
          return "ses_native_" + ++sequence
        },
      }
    }
    mgr.native = async (job) => {
      calls.push(job.agent)
      if (behavior === "unavailable" && job.agent === "torre-revisor" && job.model === "local/revisao")
        throw Error("offline")
      if (behavior === "before") throw Error("offline")
      job.opened(job.sessionID ?? "ses_" + calls.length)
      if (behavior === "after") throw Error("interrupted")
      if (job.agent === "torre-chefe") {
        const divisao =
          behavior === "split"
            ? {
                analista: ["Formulário", "formulario!", "Persistência"],
                revisor: ["Contratos", "contratos"],
                engenheiro: ["Cliente", "Servidor"],
              }
            : undefined
        return {
          text: JSON.stringify({
            roles: ["analista", "engenheiro", "revisor"],
            deps: { analista: [], engenheiro: ["analista"], revisor: ["engenheiro"] },
            workers: { analista: 3, revisor: 2 },
            divisao,
          }),
          input: 1,
          output: 1,
          cost: 0,
        }
      }
      let text = "style.css:1 a { color: red }"
      if (job.agent === "torre-engenheiro") {
        if (behavior === "promote" && calls.length === 1) text = "PROMOVER"
        else {
          writeFileSync(path.join(project, "style.css"), "a { color: blue }\n")
          if (behavior === "broad") writeFileSync(path.join(project, "extra.css"), "a {}\n")
          text = "Alterado"
        }
      }
      if (job.agent === "torre-revisor")
        text =
          job.message.includes("color: blue") && job.message.includes("bun run test: OK")
            ? "Parecer: APROVADO"
            : "sem diff"
      return { text, input: 1, output: 1, cost: 0, first: 1 }
    }
    mgr.startRun({
      prompt,
      mode: behavior === "before" ? "read" : "edit",
      model: "local/autor",
      reviewModels: ["outro/externo", "local/autor", "local/embedding", "local/revisao"],
    })
    const end = Date.now() + 10000
    while (mgr.graphHistory(project).some((r) => r.active) && Date.now() < end) await Bun.sleep(30)
    const run = mgr.graphHistory(project)[0]!
    expect(run.active).toBe(false)
    return { run, calls }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

test("pedido visual informal começa pela engenharia e mantém revisão", async () => {
  const { run, calls } = await autoCase(
    "quando passo o mouse sobre o botao e ele muda pra laranja, o texto some. resolve ai nos dois html",
  )
  expect(calls).toEqual(["torre-engenheiro", "torre-revisor"])
  expect(run.steps.revisor.verdict).toBe("approve")
  expect(run.error).toBeNull()
}, 15000)

test("modelo alternativo indisponível antes da sessão preserva a revisão", async () => {
  const { run, calls } = await autoCase("Melhore o contraste do botão", "unavailable")
  expect(run.error).toBeNull()
  expect(run.steps.revisor.verdict).toBe("approve")
  expect(calls.filter((agent) => agent === "torre-engenheiro")).toHaveLength(1)
  expect(run.timings?.filter((t) => t.tag === "revisor").map((t) => t.model)).toEqual(
    process.env.TORRE_REVIEW_MODEL ? [process.env.TORRE_REVIEW_MODEL] : ["local/revisao", "local/autor"],
  )
}, 15000)

test("simples usa só engenharia e validação", async () => {
  const { run, calls } = await autoCase("Mude a cor desse botão")
  expect(calls).toEqual(["torre-engenheiro"])
  expect(run.error).toBeNull()
  expect(run.timings?.map((m) => m.via)).toEqual(["API", "local"])
}, 15000)
test("promoção passa diff e testes ao revisor", async () => {
  const { run, calls } = await autoCase("Mude a cor desse botão", "promote")
  expect(run.route).toBe("intermediario")
  expect(calls).toEqual(["torre-engenheiro", "torre-analista", "torre-engenheiro", "torre-revisor"])
  expect(run.error).toBeNull()
}, 15000)
test("sem repetição via CLI depois de abrir sessão", async () => {
  const { run, calls } = await autoCase("Mude a cor desse botão", "after")
  expect(calls).toEqual(["torre-engenheiro"])
  expect(run.error).toBeTruthy()
})
test("CLI disponível antes da abertura da sessão", async () => {
  const { run, calls } = await autoCase("Analise a tela", "before")
  expect(calls).toEqual(["torre-analista", "cli"])
  expect(run.error).toBeNull()
})

test("escopo ampliado não repete edição concluída", async () => {
  const { run, calls } = await autoCase("Mude a cor desse botão", "broad")
  expect(run.route).toBe("intermediario")
  expect(calls).toEqual(["torre-engenheiro", "torre-analista", "torre-revisor"])
  expect(run.error).toBeNull()
}, 15000)
test("fluxo complexo compartilha a análise e a arquitetura", async () => {
  const { run, calls } = await autoCase("Refatore a autenticação")
  expect(run.route).toBe("complexo")
  expect(calls[0]).toBe("torre-chefe")
  expect(calls.filter((agent) => agent === "torre-analista")).toHaveLength(1)
  expect(calls.filter((agent) => agent === "torre-revisor")).toHaveLength(1)
  expect(run.steps.arquiteto.deps).toEqual([])
  expect(run.steps.planejador.deps).toEqual(["analista", "arquiteto"])
  expect(run.steps.engenheiro.inputs.analista).toContain("style.css")
  expect(run.error).toBeNull()
}, 15000)

test("Chefe divide escopos distintos, mantém um editor e usa outro modelo na revisão", async () => {
  const { run, calls } = await autoCase("Refatore a autenticação", "split")
  expect(run.parentSessionID).toBe("ses_main")
  expect(new Set(run.childSessions?.map((s) => s.id)).size).toBe(calls.length)
  expect(run.steps.engenheiro.session_id).toMatch(/^ses_native_/)
  expect(run.childSessions).toContainEqual({ tag: "engenheiro", id: run.steps.engenheiro.session_id! })
  expect(run.error).toBeNull()
  expect(run.steps.analista.workers.map((w) => w.lens)).toEqual(["Formulário", "Persistência"])
  expect(calls.filter((agent) => agent === "torre-engenheiro")).toHaveLength(1)
  expect(calls.filter((agent) => agent === "torre-revisor")).toHaveLength(1)
  expect(run.timings?.find((t) => t.tag === "engenheiro")?.model).toBe("local/autor")
  expect(run.timings?.find((t) => t.tag === "revisor")?.model).toBe(process.env.TORRE_REVIEW_MODEL || "local/revisao")
}, 15000)

test("perda da conversa principal não cria uma sessão avulsa", async () => {
  const { run, calls } = await autoCase("Mude a cor do botão", "missing-parent")
  expect(run.error).toBeTruthy()
  expect(calls).toEqual([])
}, 15000)
