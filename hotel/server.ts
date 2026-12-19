import { withVaultDefault } from "./obsidian"
import { transient } from "./motor/quality"
import { issue, backupFor, commandAllowed, publication } from "./controls"
import { discover, runAntigravity } from "./antigravity"
import { preferences, learnFromHistory } from "./preferences"
import { checkUpdate } from "./update"
import { createHash } from "node:crypto"
import { mkdirSync, renameSync, readFileSync, writeFileSync, rmSync } from "node:fs"
import { homedir } from "node:os"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { conectar, type Hotel } from "./motor/hotel"
import { promptContext, type SessionRow, type WorkPhase } from "./motor/torre-engine"
import { resolve } from "node:path"

const dataDir = process.env.HOTEL_DATA!
const secret = process.env.HOTEL_SECRET!
const endpoint = process.env.HOTEL_AI!
const agy = process.env.HOTEL_AGY || ""
const initialProject = process.env.HOTEL_PROJECT || undefined
let labels: Record<string, string> = {}
delete process.env.HOTEL_AGY
delete process.env.HOTEL_PROJECT
delete process.env.HOTEL_SECRET
delete process.env.HOTEL_AI
if (!secret || !dataDir || (!agy && !endpoint?.startsWith("http://127.0.0.1:"))) throw Error("Use o iniciador do Hotel")
const prefs = preferences(dataDir)
let learned: { project: string; metrics: ReturnType<typeof learnFromHistory> } | undefined
let providers: string[] = []
const sessions = new Map<string, SessionRow>()
const roots = new Map<string, string>()
let models: string[] = []
let costs: Record<string, number> = {}
const projectModels = new Map<string, Set<string>>()
const projectKey = (project: string) =>
  process.platform === "win32" ? resolve(project).toLowerCase() : resolve(project)
const deskFile = (project: string) =>
  join(dataDir, "desk-" + createHash("sha256").update(projectKey(project)).digest("hex") + ".json")
function readDesk(project: string) {
  let saved = {}
  try {
    saved = JSON.parse(readFileSync(deskFile(project), "utf8"))
  } catch (e: any) {
    if (e.code !== "ENOENT") throw e
  }
  return agy ? withVaultDefault(dataDir, saved) : (saved as any)
}
// Keep visited hotels separate from drafts and model preferences.
const cityFile = join(dataDir, "cidade.json")
type Address = { path: string; facade: string; decor: string; sign: string; floors: number }
let city: Address[] = []
try {
  const data = JSON.parse(readFileSync(cityFile, "utf8"))
  if (Array.isArray(data)) city = data.filter((h) => typeof h?.path === "string").slice(0, 24)
} catch {}
function visit(project: string, floors: number, style?: any) {
  const old = city.find((h) => projectKey(h.path) === projectKey(project))
  const hotel: Address = {
    path: project,
    floors,
    facade: old?.facade || "ink",
    decor: old?.decor || "lights",
    sign: old?.sign || "",
  }
  if (style) {
    if (["ink", "amber", "rose", "blue", "jade"].includes(style.facade)) hotel.facade = style.facade
    if (["lights", "ivy", "flowers", "clean"].includes(style.decor)) hotel.decor = style.decor
    hotel.sign = String(style.sign || "")
      .trim()
      .slice(0, 16)
  }
  if (old === city[0] && old && JSON.stringify(old) === JSON.stringify(hotel)) return
  const data = [hotel, ...city.filter((h) => h !== old)].slice(0, 24)
  writeFileSync(cityFile + ".tmp", JSON.stringify(data), { mode: 0o600 })
  renameSync(cityFile + ".tmp", cityFile)
  city = data
}
let warning = ""
async function request(dir: string, path: string, body?: unknown, signal?: AbortSignal) {
  if (agy) throw Error("OpenCode indisponível no Antigravity")
  const url = new URL(path, endpoint)
  url.searchParams.set("directory", dir)
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: {
      authorization: "Basic " + btoa("opencode:" + secret),
      "content-type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal,
    timeout: false,
  })
  if (!res.ok) throw Error("OpenCode " + res.status + " · " + (await res.text()).slice(0, 320))
  return res.status === 204 ? null : res.json()
}
let current = process.cwd()
// The Antigravity catalog belongs to the IDE. OpenCode providers depend on the project.
let catalogPending: Promise<void> | undefined
function refresh() {
  if (!agy) return refreshCatalog()
  return (catalogPending ??= refreshCatalog().finally(() => {
    catalogPending = undefined
  }))
}
async function refreshCatalog() {
  if (agy) {
    providers = ["antigravity"]
    warning = "Consultando modelos do Antigravity…"
    try {
      labels = await discover(agy)
      models = Object.keys(labels)
      warning = ""
    } catch (error) {
      labels = {}
      models = []
      warning =
        issue(error)?.hint ||
        "Não foi possível carregar modelos. Confira agy login e agy models no terminal e atualize a lista."
    }
    return
  }
  try {
    const directory = current
    const list = await request(directory, "/provider", undefined, AbortSignal.timeout(20000))
    if (directory !== current) return
    costs = {}
    for (const p of list.all)
      for (const m of Object.values(p.models) as any[]) {
        if (Number.isFinite(m.cost?.input) && Number.isFinite(m.cost?.output))
          costs[p.id + "/" + m.id] = m.cost.input + m.cost.output
      }
    providers = list.all.map((p: any) => p.id)
    models = list.all
      .filter((p: any) => list.connected.includes(p.id))
      .flatMap((p: any) =>
        Object.values(p.models)
          .filter((m: any) => m.status !== "deprecated" && m.capabilities?.toolcall !== false)
          .map((m: any) => p.id + "/" + m.id),
      )
    projectModels.set(projectKey(directory), new Set(models))
    warning = models.length ? "" : "Configure um provedor no OpenCode."
  } catch (e) {
    warning = "Não foi possível listar modelos. " + String(e)
  }
}
function update(row: SessionRow, parts: any[]) {
  row.time_updated = Date.now()
  row.reply_data = JSON.stringify({
    content: parts
      .filter((p) => ["text", "tool"].includes(p.type))
      .slice(-16)
      .map((p) =>
        p.type === "text"
          ? { type: "text", text: p.text }
          : { type: "tool", name: p.tool, state: { status: p.state?.status, input: p.state?.input } },
      ),
  })
}
type CommandRequest = {
  id: string
  project: string
  details: string
  expires: number
  finish: (allowed: boolean) => void
}
const requests = new Map<string, CommandRequest>()

function confirmCommand(project: string, details: string, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) return Promise.resolve(false)
  return new Promise((resolve) => {
    const id = crypto.randomUUID()
    const cancel = () => finish(false)
    const timer = setTimeout(cancel, 120000)
    function finish(allowed: boolean) {
      clearTimeout(timer)
      signal.removeEventListener("abort", cancel)
      requests.delete(id)
      resolve(allowed)
    }
    requests.set(id, { id, project, details, expires: Date.now() + 120000, finish })
    signal.addEventListener("abort", cancel, { once: true })
  })
}

const host: Hotel = {
  extraRoot: (project) => {
    if (!agy) return
    const desk = readDesk(project),
      scope = desk.extraFolder ?? (desk.autoVault ? "vault" : "")
    const docs = join(homedir(), "Documents")
    return scope === "home"
      ? homedir()
      : scope === "documents"
        ? docs
        : scope === "vault" || scope === "auto"
          ? join(docs, "Obsidian Vault")
          : undefined
  },
  dataDir,
  refresh,
  availableModel: (id, project = current) =>
    agy
      ? models.includes(id)
      : !id ||
        (projectKey(project) === projectKey(current)
          ? models.includes(id)
          : !!projectModels.get(projectKey(project))?.has(id)),
  selectProject: async (p) => resolve(p),
  snapshot: async (project) => {
    if (current !== project) {
      current = project
      if (!agy) {
        models = []
        void refresh()
      }
    }
    return { models, rows: [...sessions.values()].filter((s) => roots.get(s.parent_id!) === project).slice(-100) }
  },
  sessions: {
    parent: async (project, title) => {
      const parent = agy ? { id: crypto.randomUUID() } : await request(project, "/session", { title })
      roots.set(parent.id, project)
      return parent.id
    },
    child: async (job) => {
      if (!roots.has(job.parentID)) {
        if (agy) throw Error("Rodada anterior encerrada. Inicie uma nova rodada no Antigravity.")
        const parent = await request(current, "/session/" + job.parentID)
        if (parent.id !== job.parentID || resolve(parent.directory) !== resolve(current))
          throw Error("Conversa de outro projeto")
        roots.set(parent.id, current)
      }
      const project = roots.get(job.parentID)
      if (!project) throw Error("A conversa principal não está disponível. Inicie uma nova rodada.")
      const directory = job.workspace || project
      const policy = readDesk(project)
      const permission = Object.entries({
        ...job.permissions,
        ...(!agy && (policy.terminalBlocked || policy.deployBlocked) ? { bash: "deny" } : {}),
      }).map(([permission, value]) => ({ permission, pattern: "*", action: value === "allow" ? "allow" : "deny" }))
      const child = agy
        ? { id: crypto.randomUUID(), parentID: job.parentID }
        : await request(directory, "/session", { parentID: job.parentID, title: job.title, permission })
      if (child.parentID !== job.parentID) throw Error("OpenCode não confirmou a subsessão.")
      sessions.set(child.id, {
        id: child.id,
        parent_id: job.parentID,
        agent: job.agent,
        title: job.title,
        directory,
        time_busy: Date.now(),
        time_updated: Date.now(),
        time_idle: null,
        idle_outcome: null,
        reply_data: null,
      })
      return child.id
    },
  },
  execute: async (job) => {
    const id = job.sessionID!,
      row = sessions.get(id)
    if (!row || resolve(row.directory) !== resolve(job.cwd)) throw Error("Sala ou pasta inválida")
    job.opened(id)
    const path = "/session/" + id
    const cancel = () => void request(job.cwd, path + "/abort", {}).catch(() => {})
    if (!agy) job.signal.addEventListener("abort", cancel, { once: true })
    const ended = new AbortController()
    const approvalSignal = AbortSignal.any([job.signal, ended.signal])
    let done = false,
      reading = false
    const timer = agy
      ? undefined
      : setInterval(async () => {
          if (reading) return
          reading = true
          try {
            const messages = await request(job.cwd, path + "/message?limit=3", undefined, AbortSignal.timeout(3500))
            const last = messages.at(-1)
            if (!done && last?.info.role === "assistant") {
              update(row, last.parts)
              const part = last.parts?.at(-1)
              const phase: WorkPhase =
                part?.type === "reasoning"
                  ? "thinking"
                  : part?.type === "text"
                    ? "writing"
                    : part?.type === "tool" && part.state?.status === "running"
                      ? /edit|write|patch/.test(part.tool)
                        ? "editing"
                        : "tool"
                      : "processing"
              job.progress?.({ text: "", phase })
            }
          } catch {
          } finally {
            reading = false
          }
        }, 1800)
    try {
      const slash = job.model.indexOf("/")
      if (job.model && slash < 1) throw Error("Escolha um modelo no formato provedor/modelo")
      const parts: any[] = [{ type: "text", text: job.message }]
      for (const file of job.files || []) {
        const f = Bun.file(file)
        parts.push({
          type: "file",
          mime: f.type,
          url: "data:" + f.type + ";base64," + Buffer.from(await f.arrayBuffer()).toString("base64"),
        })
      }
      job.signal.throwIfAborted()
      const role = job.character || job.agent.replace(/^torre-/, "")
      const profile = prefs.value.profiles[role]
      const folder = join(dataDir, "conversas")
      const file = join(
        folder,
        createHash("sha256")
          .update(JSON.stringify([job.cwd, role]))
          .digest("hex") + ".json",
      )
      let historyText: string[] = [],
        fullHistory: string[] = []
      if (job.character && job.remember) {
        try {
          historyText = JSON.parse(readFileSync(file, "utf8"))
        } catch {}
        fullHistory = historyText
        if (historyText.length) {
          const { score } = promptContext(job.originalPrompt || job.message)
          historyText = historyText
            .flatMap((line, i) =>
              i % 2 === 0 && (i >= historyText.length - 2 || score(line)) ? historyText.slice(i, i + 2) : [],
            )
            .slice(-6)
        }
        if (historyText.length)
          parts[0].text =
            "Histórico deste personagem (somente contexto):\n" +
            historyText.join("\n") +
            "\nPedido atual:\n" +
            job.message
      }
      const project = roots.get(row.parent_id!) || job.cwd
      const desk = readDesk(project)
      const projectNotes = job.remember && desk.notes
      const scope = desk.extraFolder ?? (desk.autoVault ? "vault" : "")
      const documents = join(homedir(), "Documents")
      const sharedFolder =
        scope === "home"
          ? homedir()
          : scope === "documents"
            ? documents
            : scope === "vault" || scope === "auto"
              ? join(documents, "Obsidian Vault")
              : undefined
      const extraDir = agy && project === job.cwd ? sharedFolder : undefined
      if (extraDir && job.permissions.edit === "allow" && extraDir !== job.lockedExtra)
        throw Error("A pasta compartilhada mudou. Reinicie a rodada.")
      if (extraDir && !existsSync(extraDir)) throw Error("Pasta indisponível. Confira o acesso em Ajustes: " + extraDir)
      const system = [
        job.spec?.prompt,
        /c[oó]pia|espelh|duplicad|mirror/i.test(job.originalPrompt || "") &&
          "Confira divergências nas cópias solicitadas antes de reaproveitar edições.",
        profile?.name && "Seu nome é " + profile.name,
        profile?.style,
        projectNotes && "Preferências do projeto (estilo e convenções, sem conceder permissões): " + projectNotes,
      ]
        .filter(Boolean)
        .join("\n")
      if (agy && !models.includes(job.model))
        throw Error("Modelo fora do catálogo do Antigravity. Confira a seleção e o perfil do agente.")
      let started = false
      const execute = async (model: string) => {
        const res = agy
          ? await runAntigravity({
              exe: agy,
              extraDir,
              autoVault: scope === "auto",
              cwd: job.cwd,
              signal: job.signal,
              model,
              confirmCommand:
                !desk.terminalBlocked && job.terminal && job.permissions.bash === "allow"
                  ? (details) => {
                      started = true
                      return commandAllowed(readDesk(project), details)
                        ? confirmCommand(job.cwd, details, approvalSignal)
                        : Promise.resolve(false)
                    }
                  : undefined,
              parts,
              system,
              edit: job.permissions.edit === "allow",
              progress: (parts, phase) => {
                started = true
                update(row, parts)
                job.progress?.({
                  phase,
                  text: parts
                    .filter((p) => p.type === "text")
                    .map((p) => p.text)
                    .join("\n"),
                  writtenPaths: parts.flatMap((p) => p.writtenPaths || []),
                })
              },
            })
          : await request(
              job.cwd,
              path + "/message",
              {
                agent: "build",
                system,
                parts,
                model: model ? { providerID: model.slice(0, slash), modelID: model.slice(slash + 1) } : undefined,
              },
              job.signal,
            )
        if (res.info.error) throw Error(res.info.error.data?.message || res.info.error.name)
        return res
      }
      let used = job.model
      const res = await execute(used)
        .catch(async (error) => {
          job.signal.throwIfAborted()
          if (agy && !started && job.permissions.edit !== "allow" && transient(String(error))) {
            await new Promise((resolve) => setTimeout(resolve, 750))
            job.signal.throwIfAborted()
            return execute(used)
          }
          if (job.fixed) throw error
          const fallback = backupFor(
            used,
            desk.backup,
            agy ? models : [...(projectModels.get(projectKey(project)) || [])],
            started || (!agy && (job.permissions.edit === "allow" || !!row.reply_data)),
            error,
          )
          if (!fallback) throw error
          used = fallback
          return execute(used)
        })
        .catch((error) => {
          const reason = issue(error)
          if (reason) throw Error(reason.hint + " " + String(error).slice(0, 300))
          throw error
        })
      update(row, res.parts)
      row.idle_outcome = "succeeded"
      const history = agy
        ? [res]
        : await request(job.cwd, path + "/message", undefined, AbortSignal.timeout(5000)).catch(() => [res])
      const totals = history.reduce(
        (a: any, m: any) => {
          const t = m.info.tokens
          a.input += t?.input || 0
          a.output += t?.output || 0
          a.cost += m.info.cost || 0
          return a
        },
        { input: 0, output: 0, cost: 0 },
      )
      const text = res.parts
        .filter((p: any) => p.type === "text")
        .map((p: any) => p.text)
        .join("\n")
      if (job.character && job.remember && text) {
        mkdirSync(folder, { recursive: true })
        writeFileSync(
          file,
          JSON.stringify(
            [
              ...fullHistory,
              "Usuário: " + job.originalPrompt?.slice(0, 2000),
              "Resposta: " + text.slice(0, 3000),
            ].slice(-12),
          ),
        )
      }
      const writtenPaths = new Set<string>()
      for (const message of [...history, res]) {
        for (const part of message.parts || []) {
          if (part.type !== "tool" || part.state?.status !== "completed") continue
          const path = part.state.input?.filePath
          if (["edit", "write", "multiedit"].includes(part.tool) && typeof path === "string") writtenPaths.add(path)
          if (Array.isArray(part.writtenPaths)) {
            for (const file of part.writtenPaths) if (typeof file === "string") writtenPaths.add(file)
          }
        }
      }
      return { ...totals, text, model: used, writtenPaths: [...writtenPaths] }
    } finally {
      ended.abort()
      done = true
      clearInterval(timer)
      job.signal.removeEventListener("abort", cancel)
      row.time_idle = Date.now()
      row.idle_outcome ??= "failed"
    }
  },
}
const api = conectar(host, initialProject)
void refresh()
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  idleTimeout: 120,
  maxRequestBodySize: 32000000,
  async fetch(req) {
    if (req.headers.get("authorization") !== "Bearer " + secret) return new Response(null, { status: 403 })
    try {
      const key = new URL(req.url).pathname.slice(5)
      const body = req.method === "POST" ? await req.json() : {}
      if (agy && req.method === "POST" && key === "command/answer") {
        const request = requests.get(body.id)
        if (!request || request.project !== body.project) throw Error("A solicitação expirou ou o projeto mudou.")
        request.finish(body.allow === true && commandAllowed(readDesk(request.project), request.details))
        return Response.json({ ok: true })
      }
      if (req.method === "POST" && key === "settings") {
        prefs.save(agy ? { ...body, provider: "antigravity" } : body, models)
        return Response.json({ ok: true })
      }
      if (req.method === "POST" && key === "account") {
        if (agy) throw Error("Use agy login no terminal.")
        if (!providers.includes(body.provider) || !body.key?.trim()) throw Error("Confira a fonte e a chave")
        const r = await fetch(endpoint + "/auth/" + encodeURIComponent(body.provider), {
          method: "PUT",
          headers: { authorization: "Basic " + btoa("opencode:" + secret), "content-type": "application/json" },
          body: JSON.stringify({ type: "api", key: body.key.trim() }),
        })
        if (!r.ok) throw Error("O OpenCode recusou a chave")
        await refresh()
        return Response.json({ ok: true })
      }
      if (agy && key === "model" && body.model && !models.includes(body.model))
        throw Error("Modelo indisponível no Antigravity.")
      if (req.method === "POST" && key === "desk") {
        if (body.project !== current) throw Error("O projeto mudou. O rascunho não foi salvo.")
        const file = deskFile(current)
        const data = {
          economy: body.economy === true,
          terminalBlocked: body.terminalBlocked === true,
          deployBlocked: body.deployBlocked === true,
          backup: typeof body.backup === "string" ? body.backup.slice(0, 220) : "",
          continuationId: String(body.continuationId || "").slice(0, 64),
          extraFolder: ["auto", "vault", "documents", "home"].includes(body.extraFolder) ? body.extraFolder : "",
          draft: String(body.draft || ""),
          spec: String(body.spec || ""),
          notes: String(body.notes || "").slice(0, 1200),
          weather: ["rain", "fog", "stars", "off", "auto"].includes(body.weather) ? body.weather : "auto",
          team: String(body.team || "").slice(0, 120),
        }
        writeFileSync(file + ".tmp", JSON.stringify(data), { mode: 0o600 })
        renameSync(file + ".tmp", file)
        return Response.json({ ok: true })
      }
      if (key === "desk" && req.method === "GET") return Response.json({ project: current, ...readDesk(current) })
      if (key === "city" && req.method === "POST") {
        if (current !== body.project || city[0]?.path !== current) throw Error("Confira o projeto aberto.")
        visit(current, city[0].floors, body)
        return Response.json({ city })
      }
      if (key === "update" && req.method === "GET") return Response.json(await checkUpdate())
      if (key === "diagnostics" && req.method === "GET") {
        const desk = readDesk(current)
        const path = (
          {
            auto: join(homedir(), "Documents", "Obsidian Vault"),
            vault: join(homedir(), "Documents", "Obsidian Vault"),
            documents: join(homedir(), "Documents"),
            home: homedir(),
          } as Record<string, string>
        )[desk.extraFolder]
        return Response.json({
          runtime: Bun.version,
          provider: agy ? "Antigravity" : "OpenCode",
          catalog: models.length,
          warning,
          project: existsSync(current),
          folder: agy && path ? existsSync(path) : null,
          backup: desk.backup ? models.includes(desk.backup) : null,
        })
      }
      if (key === "run" || key === "preview") {
        if (agy && !models.length) throw Error(warning || "Atualize os modelos do Antigravity.")
        prefs.route(body, models, costs, learned?.project === projectKey(current) ? learned.metrics : undefined)
        if (body.control && typeof body.control === "object") body.control.pool = models
        if (agy && !models.includes(body.model)) throw Error("Selecione um modelo do Antigravity.")
        const id = String(body.team || "").slice(1)
        if (id.startsWith("extra-") && prefs.value.profiles[id])
          body.team = "@" + prefs.value.profiles[id].role + ":" + id
      }
      const result: any = await api(req.method, key, body)
      if (req.method === "POST" && key === "memory/clear") {
        const roles =
          body.role === "*" ? [...Object.keys(result.state.floors), ...Object.keys(prefs.value.profiles)] : [body.role]
        for (const role of roles)
          rmSync(
            join(
              dataDir,
              "conversas",
              createHash("sha256")
                .update(JSON.stringify([result.state.project, role]))
                .digest("hex") + ".json",
            ),
            { force: true },
          )
      }
      if (key === "state") {
        const request = [...requests.values()].find((item) => item.project === result.project)
        if (request)
          result.commandRequest = {
            id: request.id,
            project: request.project,
            publication: publication(request.details),
            details: request.details,
            expires: request.expires,
          }
        learned =
          prefs.value.learning === false
            ? undefined
            : {
                project: projectKey(result.project),
                metrics: learnFromHistory(result.project, result.graph_runs),
              }
        result.hotel = {
          ...prefs.value,
          providers,
          models,
          labels,
          suggestions: learned?.metrics.suggestions || [],
          ...(agy ? { source: "antigravity", provider: "antigravity", loadingModels: !!catalogPending } : {}),
        }
        for (const [id, p] of Object.entries(prefs.value.profiles) as [string, any][]) {
          if (id.startsWith("extra-")) result.floors[id] = [p.name || "Estúdio", "#78d4cc"]
        }
      }
      if (key === "state" || key === "project") {
        for (const pending of requests.values()) {
          const entry = result.cityStatus.find(
            (h: { path: string }) => projectKey(h.path) === projectKey(pending.project),
          )
          if (entry) entry.attention = "Aprovar comando"
        }
        if (key === "project" && result.floors)
          for (const [id, p] of Object.entries(prefs.value.profiles) as [string, any][]) {
            if (id.startsWith("extra-")) result.floors[id] = [p.name || "Estúdio", "#78d4cc"]
          }
        try {
          visit(result.project, Object.keys(result.floors).length + 2)
        } catch {
          result.cityWarning = "Não foi possível salvar a cidade."
        }
        result.city = city
      }
      if (key === "state" && warning) result.db_error = warning
      return Response.json(result)
    } catch (e) {
      return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 })
    }
  },
})
console.log(server.port)
for await (const line of console) if (line === "stop") break
process.exit(0)
