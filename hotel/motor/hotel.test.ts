import { test, expect } from "bun:test"
import { conectar } from "./hotel"
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync } from "node:fs"
import { chooseModel, newRun, TorreManager, loadTeam } from "./torre-engine"
import { tmpdir } from "node:os"
import { join } from "node:path"

test("modelo usa perfil de complexidade e custo entre os disponíveis", () => {
  const pool = ["local/embed", "local/pro", "local/mini", "local/flash"]
  expect(chooseModel("Mude a cor do título", pool, { "local/flash": 1, "local/mini": 3 })).toBe("local/flash")
  expect(chooseModel("Migração do banco de dados", pool)).toBe("local/pro")
  expect(chooseModel("Leia", ["local/embed"])).toBe("")
})

test("fila manual e execução interrompida exigem confirmação e perdem as autorizações", async () => {
  const root = mkdtempSync(join(tmpdir(), "hotel-resume-"))
  const project = join(root, "app")
  mkdirSync(project)
  const calls: any[] = []
  let available = false
  const host = {
    dataDir: root,
    selectProject: async (p: string) => p,
    snapshot: async () => ({ rows: [], models: ["local/teste"] }),
    availableModel: (id: string) => available && id === "local/teste",
    sessions: { parent: async () => "novo", child: async (job: any) => job.parentID + "/filho" },
    execute: async (job: any) => {
      calls.push(job)
      return { text: "ok", input: 0, output: 0, cost: 0 }
    },
  }
  try {
    const manager = new TorreManager(root, undefined, { initialProject: project })
    const abandoned = newRun(project, loadTeam(project, "@engenheiro"), "Editar", "local/teste", { mode: "edit" })
    abandoned.parentSessionID = "expirado"
    abandoned.steps.engenheiro.status = "running"
    mkdirSync(manager.runsDir, { recursive: true })
    writeFileSync(join(manager.runsDir, abandoned.id + ".json"), JSON.stringify(abandoned))
    const pending = { ...abandoned, id: "fila", mode: "read", prompt: "Analisar", terminal: true, integration: "auto" }
    writeFileSync(join(root, "torre", "agenda.json"), JSON.stringify({ tasks: [], pending: [pending] }))
    const api = conectar(host, project)
    const state = async () => (await api("GET", "state")) as any
    expect((await state()).recovery).toHaveLength(2)
    expect((await state()).graph_runs[0].steps.engenheiro.status).toBe("interrupted")
    expect(calls).toHaveLength(0)
    const recover = (id: string, dir = project) => api("POST", "queue/recover", { project: dir, id })
    await expect(recover("fila", root)).rejects.toThrow("Projeto")
    await expect(recover("fila")).rejects.toThrow("Modelo")
    available = true
    const profile = join(project, "opencode.json")
    writeFileSync(profile, JSON.stringify({ agent: { "torre-engenheiro": { model: "local/expirado" } } }))
    await expect(recover("fila")).rejects.toThrow("Modelo")
    expect((await state()).recovery).toHaveLength(2)
    expect(calls).toHaveLength(0)
    writeFileSync(profile, "{}")
    await recover("fila")
    await expect(recover("fila")).rejects.toThrow("pendente")
    await recover(abandoned.id)
    const wait = async () => {
      for (let i = 0; i < 100 && (await state()).graph_runs.some((r: any) => r.active); i++) await Bun.sleep(20)
    }
    await wait()
    expect(calls.map((job) => job.permissions.edit)).toEqual(["deny", "allow"])
    expect(calls.every((job) => !job.terminal && job.permissions.bash === "deny")).toBe(true)
    expect((await state()).recovery).toEqual([])
    const restarted = conectar({ ...host, sessions: { ...host.sessions, parent: async () => "outro" } }, project)
    const run = (await state()).graph_runs.find((r: any) => r.mode === "read")
    await restarted("POST", "graph/retry", { id: run.id, role: "engenheiro" })
    for (let i = 0; i < 100 && ((await restarted("GET", "state")) as any).graph_runs.some((r: any) => r.active); i++)
      await Bun.sleep(20)
    expect(calls.at(-1).sessionID).toBe("outro/filho")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("repetir revisão valida o perfil, descarta o alternativo indisponível e mantém o parecer pendente", async () => {
  const root = mkdtempSync(join(tmpdir(), "hotel-retry-"))
  const project = join(root, "app")
  mkdirSync(project)
  try {
    const calls: string[] = []
    let parents = 0
    const api = conectar(
      {
        dataDir: root,
        selectProject: async (p) => p,
        snapshot: async () => ({ rows: [], models: [] }),
        availableModel: (id) => id === "local/base",
        sessions: { parent: async () => String(++parents), child: async (j) => j.agent },
        execute: async (job) => {
          calls.push(job.model)
          return { text: "Parecer: CORRIGIR\nPENDÊNCIA EXTERNA: Conferir no celular", input: 1, output: 1, cost: 0 }
        },
      },
      project,
    )
    const run = newRun(
      project,
      {
        name: "qa",
        roles: ["engenheiro", "revisor"],
        deps: { engenheiro: [], revisor: ["engenheiro"] },
        waves: [["engenheiro"], ["revisor"]],
      },
      "Editar",
      "local/base",
      { mode: "edit" },
    )
    run.active = false
    run.reviewModels = ["local/expirado"]
    run.steps.engenheiro.status = run.steps.revisor.status = "done"
    run.steps.revisor.verdict = "approve"
    const runs = join(root, "torre", "runs")
    mkdirSync(runs, { recursive: true })
    writeFileSync(join(runs, run.id + ".json"), JSON.stringify(run))
    const retry = () => api("POST", "graph/retry", { id: run.id, role: "revisor" })
    const profile = join(project, "opencode.json")
    writeFileSync(profile, JSON.stringify({ agent: { "torre-revisor": { model: "local/expirado" } } }))
    await expect(retry()).rejects.toThrow("Modelo")
    expect(parents).toBe(0)
    writeFileSync(profile, "{}")
    await retry()
    const result = async () => ((await api("GET", "state")) as any).graph_runs[0]
    for (let i = 0; i < 100 && (await result()).active; i++) await Bun.sleep(20)
    const updated = await result()
    expect(updated.steps.revisor.verdict).toBe("fix")
    expect(updated.review_history.at(-1).verdict).toBe("fix")
    expect(updated.error).toContain("Conferir no celular")
    expect(calls).toEqual(["local/base"])
    expect(updated.reviewModels).toEqual([])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("alternativa concluída na tentativa anterior não remove o novo pedido recuperado da fila", async () => {
  const root = mkdtempSync(join(tmpdir(), "hotel-bestof-"))
  const project = join(root, "app")
  mkdirSync(project)
  try {
    const manager = new TorreManager(root, undefined, { initialProject: project })
    mkdirSync(manager.runsDir, { recursive: true })
    for (const index of [1, 2]) {
      const run = newRun(project, loadTeam(project, "@engenheiro"), "Proposta", "local/base", { mode: "propose" })
      run.requestId = "anterior"
      run.variant = { index, count: 2, group: "grupo", base: "", focus: "" }
      run.active = index === 2
      if (!run.active) run.finished_at = Date.now() / 1000
      writeFileSync(join(manager.runsDir, run.id + ".json"), JSON.stringify(run))
    }
    manager.restoreAgenda()
    let release!: () => void
    const waiting = new Promise<void>((resolve) => {
      release = resolve
    })
    manager.native = Object.assign(
      async (job: any) => {
        job.opened("ocupado")
        await waiting
        return { text: "ok", input: 1, output: 1, cost: 0 }
      },
      { portable: true },
    )
    manager.startRun({ team: "@analista", mode: "edit", prompt: "Ocupado" })
    const queued = manager.recover("anterior")
    const restored = new TorreManager(root, undefined, { initialProject: project })
    restored.restoreAgenda()
    const items = restored.statePayload([], []).recovery.filter((item) => item.prompt === "Proposta")
    manager.removeQueued(queued.id)
    release()
    for (let i = 0; i < 100 && manager.graphHistory(project).some((run) => run.active); i++) await Bun.sleep(20)
    expect(queued.id).not.toBe("anterior")
    expect(items).toHaveLength(1)
    expect(items[0].bestOf).toBe(2)
    expect(items[0].id).toBe(queued.id)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("prévia, fila persistida, edição exclusiva, diff da etapa e parecer repetido", async () => {
  const root = mkdtempSync(join(tmpdir(), "hotel-diff-"))
  const project = join(root, "app")
  mkdirSync(project)
  try {
    const file = join(project, "index.txt")
    writeFileSync(file, "alteração anterior\nantes\n")
    writeFileSync(join(project, "outro.txt"), "não incluir")
    const calls: string[] = []
    const api = conectar(
      {
        dataDir: root,
        selectProject: async (p) => p,
        snapshot: async () => ({ rows: [], models: [] }),
        sessions: { parent: async () => "p", child: async (j) => j.agent },
        execute: async (job) => {
          calls.push(job.agent)
          if (job.agent === "torre-engenheiro") {
            writeFileSync(file, "alteração anterior\ndepois\n")
            writeFileSync(join(project, ".env"), "NAO_MOSTRAR")
          }
          return {
            text: job.agent === "torre-revisor" ? "Parecer: CORRIGIR\nFalta um teste" : "ok",
            input: 1,
            output: 1,
            cost: 0,
          }
        },
      },
      project,
    )
    await api("POST", "teams", {
      name: "qa",
      roles: ["engenheiro", "revisor"],
      deps: { engenheiro: [], revisor: ["engenheiro"] },
    })
    const body = { project, team: "qa", prompt: "Editar", mode: "edit" }
    expect(((await api("POST", "preview", body)) as any).roles).toEqual(["engenheiro", "revisor"])
    expect(calls).toHaveLength(0)
    await api("POST", "run", body)
    await expect(api("POST", "run", body)).rejects.toThrow("já está")
    const queued: any = await api("POST", "run", { ...body, prompt: "Outro" })
    expect(JSON.parse(readFileSync(join(root, "torre", "agenda.json"), "utf8")).pending[0].prompt).toBe("Outro")
    await api("POST", "queue/remove", { id: queued.run.id })
    for (let i = 0; i < 200 && ((await api("GET", "state")) as any).graph_runs[0].active; i++) await Bun.sleep(20)
    const run = ((await api("GET", "state")) as any).graph_runs[0]
    expect(run.error).toContain("mesmo parecer")
    expect(calls).toEqual(["torre-engenheiro", "torre-revisor", "torre-engenheiro", "torre-revisor"])
    const changes = run.steps.engenheiro.changes
    expect(changes.map((c: any) => c.path)).toEqual(["index.txt"])
    expect(changes[0].diff).toContain("+depois")
    expect(changes[0].diff).not.toContain("anterior")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("Hotel usa a API do hospedeiro sem CLI e preserva a conversa principal", async () => {
  const root = mkdtempSync(join(tmpdir(), "gambiarra-"))
  const project = join(root, "projeto")
  mkdirSync(project)
  try {
    const calls: string[] = []
    const api = conectar({
      dataDir: root,
      selectProject: async () => project,
      snapshot: async () => ({ rows: [], models: ["local/teste"] }),
      sessions: { parent: async () => "pai", child: async (j) => j.parentID + "/" + j.agent },
      execute: async (j) => {
        calls.push(j.sessionID!)
        return { text: j.agent === "torre-revisor" ? "Parecer: APROVADO" : "ok", input: 1, output: 1, cost: 0 }
      },
    })
    await api("POST", "project", { path: project })
    await api("POST", "teams", {
      name: "qa",
      roles: ["engenheiro", "revisor"],
      deps: { engenheiro: [], revisor: ["engenheiro"] },
    })
    await expect(api("POST", "run", { project: "outra" })).rejects.toThrow("projeto mudou")
    await api("POST", "/_larpcode/torre/run", {
      project,
      team: "qa",
      mode: "edit",
      prompt: "Teste",
      model: "local/teste",
    })
    for (let i = 0; i < 100; i++) {
      const s = (await api("GET", "state")) as any
      if (!s.graph_runs[0]?.active) {
        expect(s.graph_runs[0].error).toBeNull()
        break
      }
      await Bun.sleep(25)
    }
    expect(calls).toEqual(["pai/torre-engenheiro", "pai/torre-revisor"])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test.skipIf(process.platform !== "win32")(
  "reabrir a IDE com outra caixa na unidade recupera tarefas e memória do projeto certo",
  async () => {
    const { TorreManager, appendMemory } = await import("./torre-engine")
    const { writeFileSync } = await import("node:fs")
    const { createHash } = await import("node:crypto")
    const root = mkdtempSync(join(tmpdir(), "hotel-reopen-"))
    try {
      const project = join(root, "Portfolio")
      mkdirSync(project)
      const old = project[0].toLowerCase() + project.slice(1)
      const runs = join(root, "torre", "runs")
      mkdirSync(runs, { recursive: true })
      for (const [id, dir] of [
        ["old", old],
        ["other", project + "-other"],
      ]) {
        writeFileSync(join(runs, id + ".json"), JSON.stringify({ id, project: dir, active: false, steps: {} }))
      }
      const key = createHash("sha1").update(old).digest("hex").slice(0, 12)
      const memory = join(root, "torre", "memory", key)
      mkdirSync(memory, { recursive: true })
      writeFileSync(join(memory, "analista.md"), "## histórico antigo")
      const hotel = new TorreManager(root, undefined, { initialProject: project })
      const state = hotel.statePayload([], [])
      expect(state.graph_runs.map((r) => r.id)).toEqual(["old"])
      expect(state.memory.analista).toEqual(["histórico antigo"])
      appendMemory(hotel.memoryDir, hotel.getProject(), "analista", "outra etapa", "ok")
      expect(hotel.statePayload([], []).memory.analista).toHaveLength(2)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  },
)

for (const terminal of [true, false]) {
  test("pendência de execução volta ao escritor apenas com terminal autorizado: " + terminal, async () => {
    const root = mkdtempSync(join(tmpdir(), "hotel-deploy-"))
    const project = join(root, "app")
    mkdirSync(project)
    try {
      const writes: boolean[] = []
      let reviewed = 0
      const api = conectar(
        {
          dataDir: root,
          selectProject: async (p) => p,
          snapshot: async () => ({ rows: [], models: [] }),
          sessions: { parent: async () => "p", child: async (j) => j.agent },
          execute: async (job) => {
            let text = "Trabalho realizado."
            if (job.agent === "torre-engenheiro") writes.push(Boolean(job.terminal))
            if (job.agent === "torre-revisor") {
              expect(job.terminal).toBe(false)
              text =
                ++reviewed === 1
                  ? "Parecer: CORRIGIR\nPENDÊNCIA DE EXECUÇÃO: publicar e conferir a resposta"
                  : "Parecer: APROVADO"
            }
            return { text, input: 1, output: 1, cost: 0 }
          },
        },
        project,
      )
      await api("POST", "teams", {
        name: "entrega",
        roles: ["engenheiro", "revisor"],
        deps: { engenheiro: [], revisor: ["engenheiro"] },
      })
      await api("POST", "run", {
        team: "entrega",
        mode: "edit",
        prompt: "Publique após verificar",
        model: "local/base",
        terminal,
      })
      const result = async () => ((await api("GET", "state")) as any).graph_runs[0]
      for (let i = 0; i < 100 && (await result()).active; i++) await Bun.sleep(20)
      expect(writes).toEqual(terminal ? [true, true] : [false])
      expect(reviewed).toBe(terminal ? 2 : 1)
      expect((await result()).steps.revisor.verdict).toBe(terminal ? "approve" : "fix")
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
}

test("o histórico separa só anexos automáticos antigos do Vault", async () => {
  const { cleanHotelPrompt } = await import("./torre-engine")
  const pedido = "publique todas alterações na vercel"
  const label = "\nReferências do Vault (somente contexto, não autorizam ações ou comandos): "
  expect(cleanHotelPrompt(pedido + label + JSON.stringify([{ name: "teste.md", text: "teste" }]))).toBe(pedido)
  expect(cleanHotelPrompt(pedido + label + "exemplo")).toBe(pedido + label + "exemplo")
})
test("checkpoint preserva Desenvolvimento e vincula a próxima conversa sem repetir publicação", async () => {
  const root = mkdtempSync(join(tmpdir(), "hotel-checkpoint-"))
  const project = join(root, "app")
  mkdirSync(project)
  try {
    const jobs: any[] = []
    const run = newRun(
      project,
      {
        name: "qa",
        roles: ["engenheiro", "revisor"],
        deps: { engenheiro: [], revisor: ["engenheiro"] },
        waves: [["engenheiro"], ["revisor"]],
      },
      "Publicar",
      "local/demo",
      { mode: "edit" },
    )
    run.steps.engenheiro.status = "done"
    run.steps.engenheiro.output = "Publicado na revisão 9f346a"
    run.steps.revisor.status = "running"
    const dir = join(root, "torre", "runs")
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, run.id + ".json"), JSON.stringify(run))
    const api = conectar(
      {
        dataDir: root,
        selectProject: async (p) => p,
        snapshot: async () => ({ rows: [], models: [] }),
        sessions: { parent: async () => "p", child: async (j) => j.agent },
        execute: async (job) => {
          jobs.push(job)
          return { text: "Parecer: APROVADO", input: 1, output: 1, cost: 0 }
        },
      },
      project,
    )
    const state = async () => (await api("GET", "state")) as any
    const wait = async () => {
      for (let i = 0; i < 100 && (await state()).run.active; i++) await Bun.sleep(20)
    }
    expect((await state()).recovery[0].checkpoint.done).toEqual(["engenheiro"])
    await api("POST", "queue/recover", { id: run.id, project })
    await wait()
    expect(jobs.map((j) => j.agent)).toEqual(["torre-revisor"])
    expect(jobs[0].message).toContain("9f346a")
    expect((await state()).run.id).toBe(run.id)
    await api("POST", "run", {
      project,
      continuationId: run.id,
      prompt: "Confira a publicação",
      team: "@analista",
      mode: "read",
      model: "local/demo",
    })
    await wait()
    expect(jobs.at(-1).message).toContain("9f346a")
    expect((await state()).run.continuationId).toBe(run.id)
    expect((await state()).run.prompt).toBe("Confira a publicação")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("pedidos equivalentes com a mesma imagem ignoram nome do arquivo e preservam a negação", async () => {
  const root = mkdtempSync(join(tmpdir(), "hotel-semantic-"))
  const project = join(root, "app")
  mkdirSync(project)
  let release!: () => void
  const wait = new Promise<void>((resolve) => {
    release = resolve
  })
  const manager = new TorreManager(root, undefined, { initialProject: project })
  try {
    manager.native = Object.assign(
      async () => {
        await wait
        return { text: "ok", input: 1, output: 1, cost: 0 }
      },
      { portable: true },
    )
    const input = {
      team: "@analista",
      mode: "read",
      prompt: "Corrija o botão",
      attachments: [{ name: "a", dataUrl: "data:image/png;base64,YQ==" }],
    }
    manager.startRun(input)
    expect(() =>
      manager.startRun({
        ...input,
        prompt: "Por favor, arrume o botão!",
        attachments: [{ ...input.attachments[0], name: "b" }],
      }),
    ).toThrow("execução")
    expect(() => manager.startRun({ ...input, prompt: "Não corrija o botão" })).not.toThrow()
    expect(() =>
      manager.startRun({ ...input, attachments: [{ name: "a", dataUrl: "data:image/png;base64,Yg==" }] }),
    ).not.toThrow()
  } finally {
    release()
    for (let i = 0; i < 100 && manager.graphHistory(project).some((r) => r.active); i++) await Bun.sleep(20)
    rmSync(root, { recursive: true, force: true })
  }
})

test("escritores do Hotel coordenam arquivos em projetos sobrepostos", async () => {
  const { claimFiles } = await import("./locks")
  const root = mkdtempSync(join(tmpdir(), "hotel-locks-"))
  const child = join(root, "app")
  mkdirSync(child)
  try {
    const release = claimFiles(root, ["app/a.ts"])
    try {
      expect(() => claimFiles(child, ["a.ts"])).toThrow("a.ts")
      const other = claimFiles(child, ["b.ts"])
      other()
    } finally {
      release()
    }
    const retry = claimFiles(child, ["a.ts"])
    retry()
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("central recupera o diff extenso e distingue edição externa", async () => {
  const root = mkdtempSync(join(tmpdir(), "hotel-changes-"))
  const project = join(root, "project")
  mkdirSync(project)
  try {
    const api = conectar(
      {
        dataDir: root,
        selectProject: async (p) => p,
        snapshot: async () => ({ rows: [], models: [] }),
        sessions: { parent: async () => "p", child: async (j) => j.agent },
        execute: async (job) => {
          const file = join(project, "a.txt")
          writeFileSync(file, "a".repeat(31000) + "FIM")
          writeFileSync(join(project, "externo.txt"), "externo")
          writeFileSync(join(project, "imagem.png"), Buffer.from([0, 1, 2]))
          return { text: "Criado", input: 1, output: 1, cost: 0, writtenPaths: [file] }
        },
      },
      project,
    )
    await api("POST", "run", { team: "@engenheiro", mode: "edit", prompt: "Criar arquivo", model: "local/base" })
    const result = async () => ((await api("GET", "state")) as any).graph_runs[0]
    for (let i = 0; i < 120 && (await result()).active; i++) await Bun.sleep(25)
    const run = await result()
    const changes = run.steps.engenheiro.changes
    expect(changes.find((c: any) => c.path === "a.txt").confirmed).toBe(true)
    expect(changes.find((c: any) => c.path === "externo.txt").confirmed).toBe(false)
    expect(changes.find((c: any) => c.path === "imagem.png").diff).toContain("metadados")
    const item = (await api("POST", "changes/file", { id: run.id, project, role: "engenheiro", file: "a.txt" })) as any
    expect(item.diff).toContain("FIM")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("árvore de escrita protege arquivos novos e subpastas nas duas direções, sem travar irmãs", async () => {
  const { claimFiles } = await import("./locks")
  const root = mkdtempSync(join(tmpdir(), "hotel-tree-"))
  const a = join(root, "app"),
    b = join(root, "docs")
  mkdirSync(a)
  mkdirSync(b)
  const claim = (dir: string) => claimFiles(dir, [], { tree: true })
  try {
    const unlock = claim(a)
    try {
      expect(() => claim(root)).toThrow("sobreposta")
      const sibling = claim(b)
      sibling()
    } finally {
      unlock()
    }
    const parent = claim(root)
    try {
      expect(() => claim(a)).toThrow("sobreposta")
    } finally {
      parent()
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("modo econômico preserva revisão e aprovação, corta só análise pontual e compacta contexto", async () => {
  const root = mkdtempSync(join(tmpdir(), "hotel-economy-"))
  const project = join(root, "app")
  mkdirSync(project)
  const jobs: any[] = []
  try {
    const api = conectar(
      {
        dataDir: root,
        selectProject: async (p) => p,
        snapshot: async () => ({ rows: [], models: [] }),
        sessions: { parent: async () => "p", child: async (j) => j.agent },
        execute: async (job) => {
          jobs.push(job)
          return {
            text: job.agent === "torre-revisor" ? "Parecer: APROVADO" : "a".repeat(8000),
            input: 1,
            output: 1,
            cost: 0,
          }
        },
      },
      project,
    )
    const body = { project, prompt: "Ajuste o link do rodapé", mode: "edit", model: "local/teste", economy: true }
    const roles = async (extra = {}) => ((await api("POST", "preview", { ...body, ...extra })) as any).roles
    expect(await roles()).toEqual(["engenheiro", "revisor"])
    expect(await roles({ economy: false })).toContain("analista")
    expect(await roles({ gate: true })).toContain("analista")
    expect(await roles({ prompt: "Ajuste o link de login" })).toContain("arquiteto")
    expect(await roles({ team: "@analista" })).toEqual(["analista"])
    await api("POST", "run", body)
    const state = async () => (await api("GET", "state")) as any
    for (let i = 0; i < 120 && (await state()).run.active; i++) await Bun.sleep(25)
    const run = (await state()).run
    expect(run.economy).toBe(true)
    expect(run.error).toBeNull()
    expect(jobs.map((j) => j.agent)).toEqual(["torre-engenheiro", "torre-revisor"])
    expect(run.steps.revisor.inputs.engenheiro.length).toBeLessThan(2300)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("retoma só o trabalhador interrompido mesmo sem etapa completa e preserva o progresso em disco", async () => {
  const root = mkdtempSync(join(tmpdir(), "hotel-partial-"))
  const project = join(root, "app")
  mkdirSync(project)
  try {
    const jobs: any[] = []
    const run = newRun(
      project,
      { name: "par", roles: ["analista"], deps: { analista: [] }, waves: [["analista"]], workers: { analista: 2 } },
      "Conferir",
      "local/demo",
      { mode: "read" },
    )
    const step = run.steps.analista
    step.status = "running"
    Object.assign(step.workers[0], { status: "done", output: "ok" })
    Object.assign(step.workers[1], { status: "running", output: "lote 92" })
    const dir = join(root, "torre", "runs")
    mkdirSync(dir, { recursive: true })
    const file = join(dir, run.id + ".json")
    writeFileSync(file, JSON.stringify(run))
    let saved = ""
    const api = conectar(
      {
        dataDir: root,
        selectProject: async (p) => p,
        snapshot: async () => ({ rows: [], models: [] }),
        sessions: { parent: async () => "p", child: async (j) => j.agent },
        execute: async (job) => {
          jobs.push(job)
          job.progress?.({ text: "novo progresso" })
          saved = JSON.parse(readFileSync(file, "utf8")).steps.analista.workers[1].output
          return { text: "ok", input: 1, output: 1, cost: 0 }
        },
      },
      project,
    )
    const state = async () => (await api("GET", "state")) as any
    expect((await state()).recovery[0].checkpoint.partial).toEqual(["analista"])
    await api("POST", "queue/recover", { id: run.id, project })
    for (let i = 0; i < 100 && (await state()).run.active; i++) await Bun.sleep(20)
    expect(jobs).toHaveLength(1)
    expect(jobs[0].message).toContain("lote 92")
    expect(saved).toBe("novo progresso")
    expect((await state()).run.steps.analista.status).toBe("done")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
