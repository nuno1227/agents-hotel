import {
  TorreManager,
  sameProject,
  saveTeam,
  deleteTeam,
  saveAgent,
  clearMemory,
  type SessionRow,
  type NativeRunner,
} from "./torre-engine"
import { undoRun } from "../undo"

export interface Hotel {
  extraRoot?: (project: string) => string | undefined
  availableModel?: (id: string, project?: string) => boolean
  refresh?: () => Promise<void>
  dataDir: string
  sessions: NonNullable<TorreManager["sessions"]>
  execute: NativeRunner
  snapshot(project: string): Promise<{ rows: SessionRow[]; models: string[] }>
  selectProject(path: string): Promise<string>
}
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v)

export function conectar(host: Hotel, initialProject?: string) {
  const mgr = new TorreManager(
    host.dataDir,
    () => {
      throw new Error("CLI desativada nesta integração")
    },
    { initialProject },
  )
  mgr.extraRoot = host.extraRoot
  mgr.sessions = host.sessions
  mgr.availableModel = host.availableModel
  mgr.native = Object.assign(host.execute.bind(host), { portable: true })
  mgr.restoreAgenda()
  const state = async () => {
    const project = mgr.getProject()
    const { rows, models } = await host.snapshot(project)
    if (!sameProject(project, mgr.getProject())) throw new Error("Projeto alterado")
    return {
      ...mgr.statePayload(rows, models),
      cityStatus: mgr.cityStatus(),
      cityLimit: mgr.cityLimit,
      director: mgr.directorSummary(),
    }
  }
  return async (method: string, path: string, body: Record<string, unknown> = {}): Promise<unknown> => {
    const action = path.replace(/^\/_larpcode\/torre\//, "")
    if (method === "GET" && action === "state") return state()
    if (method !== "POST") throw new Error("Método inválido")
    switch (action) {
      case "evidence":
        return mgr.evidence(body)
      case "pilot":
        return mgr.pilot(body)
      case "brain":
        return mgr.notebook(body)
      case "director":
        return mgr.director(body)
      case "city-limit":
        if (typeof body.limit !== "number") throw Error("Limite inválido.")
        mgr.setCityLimit(body.limit)
        return { limit: mgr.cityLimit }
      case "project":
        if (typeof body.path === "string" && body.path.trim()) mgr.setProject(await host.selectProject(body.path))
        return state()
      case "undo/preview":
      case "undo/apply": {
        const project = mgr.getProject()
        if (!sameProject(body.project, project)) throw Error("Projeto alterado.")
        const run = mgr.graphHistory(project).find((r) => r.id === body.id)
        if (!run || run.mode !== "edit" || !run.finished_at || run.active)
          throw Error("Selecione uma edição finalizada neste projeto.")
        if (!mgr.canUndo()) throw Error("Aguarde o fim das execuções antes de desfazer.")
        return undoRun(mgr.runsDir, run.id, project, action === "undo/apply" ? String(body.token || "") : undefined)
      }
      case "changes/file":
        if (!sameProject(body.project, mgr.getProject())) throw Error("Projeto alterado.")
        return { diff: mgr.fileDiff(String(body.id), String(body.role), String(body.file)) }
      case "models/refresh":
        await host.refresh?.()
        return { ok: true, started: false, state: await state() }
      case "apply":
        await mgr.applyRun(String(body.id))
        return { ok: true }
      case "routine":
        mgr.changeRoutine(String(body.id), String(body.action), body)
        return { ok: true }
      case "teams": {
        const name = typeof body.name === "string" ? body.name.trim() : ""
        const roles = Array.isArray(body.roles) ? body.roles.filter((r): r is string => typeof r === "string") : []
        const deps = isRecord(body.deps)
          ? Object.fromEntries(
              Object.entries(body.deps).map(([k, v]) => [
                k,
                Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [],
              ]),
            )
          : undefined
        const workers = isRecord(body.workers)
          ? Object.fromEntries(Object.entries(body.workers).map(([k, v]) => [k, Number(v) || 1]))
          : undefined
        saveTeam(mgr.getProject(), name, roles, deps, workers)
        const st = await state()
        return { ok: true, command: `/time-${name} `, state: st }
      }
      case "teams/delete": {
        const name = typeof body.name === "string" ? body.name.trim() : ""
        deleteTeam(mgr.getProject(), name)
        const st = await state()
        return { ok: true, state: st }
      }
      case "agents": {
        const key = typeof body.id === "string" ? body.id.trim() : ""
        const spec: Record<string, unknown> = {
          description: typeof body.description === "string" && body.description.trim() ? body.description.trim() : key,
          mode: typeof body.mode === "string" ? body.mode : key === "torre-maestro" ? "primary" : "subagent",
          prompt: typeof body.prompt === "string" ? body.prompt.trim() : "",
          permission: isRecord(body.permission) ? body.permission : { "*": "deny" },
        }
        if (typeof body.model === "string" && body.model.trim()) spec.model = body.model.trim()
        saveAgent(mgr.getProject(), key, spec)
        const st = await state()
        return { ok: true, state: st }
      }
      case "model": {
        if (typeof body.project === "string" && !sameProject(body.project, mgr.getProject()))
          throw Error("Projeto alterado.")
        const saved = mgr.setModel(typeof body.model === "string" ? body.model : "")
        const st = await state()
        return { ok: true, model: saved, state: st }
      }
      case "preview":
      case "run": {
        if (typeof body.project === "string" && !sameProject(body.project, mgr.getProject()))
          throw new Error("O projeto mudou. Confira a pasta antes de iniciar.")
        const input = {
          control: body.control as any,
          continuationId: typeof body.continuationId === "string" ? body.continuationId : undefined,
          reviewModels: Array.isArray(body.reviewModels)
            ? body.reviewModels.filter((id): id is string => typeof id === "string")
            : undefined,
          repeat: typeof body.repeat === "string" ? body.repeat : "once",
          integration: typeof body.integration === "string" ? body.integration : "approve",
          bestOf: typeof body.bestOf === "number" ? body.bestOf : 1,
          team: typeof body.team === "string" ? body.team : "",
          prompt: typeof body.prompt === "string" ? body.prompt : "",
          mode: typeof body.mode === "string" ? body.mode : "edit",
          scheduledAt: typeof body.scheduledAt === "number" ? body.scheduledAt : undefined,
          model: typeof body.model === "string" ? body.model : undefined,
          terminal: body.terminal === true && body.mode === "edit",
          economy: body.economy === true,
          gate: Boolean(body.gate),
          memory: body.memory !== false,
          attachments: Array.isArray(body.attachments) ? body.attachments : undefined,
        }
        if (action === "preview")
          return mgr.preview({
            ...input,
            review: !!input.attachments?.length || input.bestOf > 1 || input.integration === "auto",
          })
        return { ok: true, run: mgr.startRun(input) }
      }
      case "stop": {
        return { ok: true, run: mgr.stopRun(typeof body.id === "string" ? body.id : undefined) }
      }
      case "graph/retry": {
        const runId = typeof body.id === "string" ? body.id : ""
        const role = typeof body.role === "string" ? body.role : ""
        if (body.project !== undefined && !sameProject(body.project, mgr.getProject())) throw Error("Projeto alterado.")
        return { ok: true, run: mgr.retryGraph(runId, role) }
      }
      case "meeting/pause":
        mgr.pauseDebate(String(body.id), String(body.project))
        return { ok: true }
      case "graph/approve": {
        const decision = typeof body.decision === "string" ? body.decision : ""
        const note = typeof body.note === "string" ? body.note : ""
        mgr.approveGraph(
          decision,
          note,
          typeof body.id === "string" ? body.id : undefined,
          typeof body.key === "string" ? body.key : undefined,
        )
        return { ok: true }
      }
      case "memory/clear": {
        const role = typeof body.role === "string" && body.role ? body.role : "*"
        clearMemory(mgr.memoryDir, mgr.getProject(), role)
        const st = await state()
        return { ok: true, state: st }
      }
      case "queue/recover":
        if (!sameProject(body.project, mgr.getProject())) throw Error("Projeto alterado.")
        return { ok: true, run: mgr.recover(String(body.id)) }
      case "queue/remove": {
        const id = typeof body.id === "string" ? body.id : ""
        mgr.removeQueued(id)
        const st = await state()
        return { ok: true, state: st }
      }
      default:
        throw new Error("Ação desconhecida")
    }
  }
}
