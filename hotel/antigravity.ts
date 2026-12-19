import { basename } from "node:path"
import { VERSION } from "./version"
import { vaultHint } from "./obsidian"
import { createInterface } from "node:readline"
import { spawn, execFile } from "node:child_process"
import { promisify } from "node:util"

export function catalog(stdout: string) {
  const names: Record<string, string> = {}
  for (const line of stdout.split(/\r?\n/)) {
    const match = /^([a-zA-Z0-9_.:-]+)\t+(.+)$/.exec(line.trim())
    if (match) names["antigravity/" + match[1]] = match[2].trim()
  }
  if (!Object.keys(names).length) throw Error("Nenhum modelo retornado por agy models. Confira o login do Antigravity.")
  return names
}

export async function discover(exe: string) {
  const result = await promisify(execFile)(exe, ["models"], { windowsHide: true, timeout: 60000, encoding: "utf8" })
  return catalog(result.stdout)
}

type Options = {
  exe: string
  cwd: string
  model: string
  signal: AbortSignal
  edit: boolean
  parts: { type: string; text?: string; url?: string; mime?: string }[]
  extraDir?: string
  autoVault?: boolean
  confirmCommand?: (details: string) => Promise<boolean>
  system: string
  progress: (parts: any[], phase?: "thinking" | "writing" | "tool" | "editing" | "processing") => void
}

// Each Hotel job owns a separate ACP worker, including cancellation and tool requests.
export async function runAntigravity(opts: Options) {
  opts.signal.throwIfAborted()
  if (!/^antigravity\/[\w.:-]+$/.test(opts.model)) throw Error("Selecione um modelo do Antigravity.")
  const modelId = opts.model.slice("antigravity/".length)
  const interactive = opts.edit && !!opts.confirmCommand
  const args = ["acp", "--stdio"]
  if (opts.extraDir) args.push("--add-dir", opts.extraDir)
  if (!interactive) args.push("--sandbox")
  const child = spawn(opts.exe, args, { cwd: opts.cwd, windowsHide: true, stdio: ["pipe", "pipe", "ignore"] })
  const closed = new Promise<void>((resolve) => child.once("close", () => resolve()))
  const lines = createInterface({ input: child.stdout })
  let seq = 0,
    sessionId = "",
    text = "",
    failure: Error | undefined
  const tools = new Map<string, any>()
  const calls = new Map<string, any>()
  async function permission(params: any) {
    const cancelled = { outcome: "cancelled" }
    if (!interactive || !sessionId || params?.sessionId !== sessionId || !params.toolCall?.toolCallId) return cancelled
    const call = { ...calls.get(params.toolCall.toolCallId), ...params.toolCall }
    const once = Array.isArray(params.options) && params.options.find((o: any) => o?.kind === "allow_once")
    if (call.kind !== "execute" || !once?.optionId || !call.rawInput) return cancelled
    const details = JSON.stringify(call.rawInput, null, 2)
    if (details === "{}" || details.length > 16000 || opts.signal.aborted) return cancelled
    const approved = await opts.confirmCommand!(details)
    if (!approved || opts.signal.aborted) return cancelled
    return { outcome: "selected", optionId: once.optionId }
  }
  let pending: { id: number; resolve: (value: any) => void; reject: (e: Error) => void } | undefined
  function fail(e: Error) {
    failure ??= e
    pending?.reject(failure)
    pending = undefined
  }
  function send(body: any) {
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", ...body }) + "\n")
  }
  let reportedThought = false
  function rpc(method: string, params: any, timeout = 30000) {
    if (failure) throw failure
    return new Promise<any>((resolve, reject) => {
      const id = ++seq
      const timer = setTimeout(() => fail(Error("Tempo esgotado no Antigravity · " + method)), timeout)
      pending = {
        id,
        resolve: (v) => {
          clearTimeout(timer)
          resolve(v)
        },
        reject: (e) => {
          clearTimeout(timer)
          reject(e)
        },
      }
      send({ id, method, params })
    })
  }
  function cancel() {
    if (sessionId && !child.stdin.destroyed) send({ method: "session/cancel", params: { sessionId } })
    fail(Error("Pedido cancelado"))
  }
  child.once("error", fail)
  child.stdin.on("error", fail)
  child.once("close", () => fail(Error("Antigravity encerrou a conexão. Confira agy login e agy models.")))
  opts.signal.addEventListener("abort", cancel, { once: true })
  lines.on("line", (line) => {
    let m
    try {
      m = JSON.parse(line)
    } catch {
      return
    }
    if (m.method && m.id != null) {
      if (m.method === "session/request_permission") {
        void permission(m.params)
          .catch(() => ({ outcome: "cancelled" }))
          .then((outcome) => {
            if (!failure && !child.stdin.destroyed) send({ id: m.id, result: { outcome } })
          })
      } else send({ id: m.id, error: { code: -32601, message: "Unsupported client request" } })
      return
    }
    if (m.method === "session/update" && m.params?.sessionId === sessionId) {
      const u = m.params.update
      if (u?.sessionUpdate === "agent_thought_chunk") {
        if (!reportedThought) opts.progress([...tools.values(), { type: "text", text }], "thinking")
        reportedThought = true
        return
      }
      if (u?.sessionUpdate === "agent_message_chunk" && u.content?.type === "text") text += u.content.text
      else if (u?.sessionUpdate === "tool_call" || u?.sessionUpdate === "tool_call_update") {
        calls.set(u.toolCallId, { ...calls.get(u.toolCallId), ...u })
        const prev = tools.get(u.toolCallId)
        const call = calls.get(u.toolCallId)
        const writtenPaths =
          call.kind === "edit" && call.status === "completed"
            ? [
                ...(call.locations || []).map((item: any) => item.path),
                call.rawInput?.Path,
                call.rawInput?.filePath,
                call.rawInput?.TargetFile,
              ]
                .filter((value) => typeof value === "string" && value.length > 0)
                .map((value) => value.replace(/^\/(?=[A-Za-z]:[\\/])/, ""))
            : []
        tools.set(u.toolCallId, {
          type: "tool",
          tool: u.title || prev?.tool || u.kind || "Antigravity",
          writtenPaths: [...new Set(writtenPaths)],
          state: { status: call.status || "running" },
        })
      } else return
      reportedThought = false
      const call = calls.get(u.toolCallId)
      opts.progress(
        [...tools.values(), { type: "text", text }],
        u.sessionUpdate === "agent_message_chunk"
          ? "writing"
          : ["completed", "failed"].includes(call?.status)
            ? "processing"
            : call?.kind === "edit"
              ? "editing"
              : "tool",
      )
    }
    if (pending && m.id === pending.id) {
      const reply = pending
      pending = undefined
      if (m.error) reply.reject(Error("Antigravity · " + (m.error.code === 429 ? "429 · " : "") + m.error.message))
      else reply.resolve(m.result)
    }
  })
  try {
    await rpc("initialize", {
      protocolVersion: 1,
      clientCapabilities: {},
      clientInfo: { name: "agents-hotel", version: VERSION },
    })
    const session = await rpc("session/new", { cwd: opts.cwd, mcpServers: [] })
    sessionId = session.sessionId
    if (!sessionId || !session.models?.availableModels?.some((m: any) => m.modelId === modelId))
      throw Error("Modelo indisponível na sessão Antigravity. Atualize a lista.")
    await rpc("session/set_model", { sessionId, modelId })
    await rpc("session/set_mode", { sessionId, modeId: opts.edit ? "accept-edits" : "plan" })
    const prompt = opts.parts.map((p) =>
      p.type === "text"
        ? {
            type: "text",
            text: [
              opts.system,
              opts.extraDir && opts.autoVault
                ? vaultHint({ root: opts.extraDir, write: opts.edit }, basename(opts.cwd))
                : opts.extraDir &&
                  "Pasta disponível sob demanda: " +
                    opts.extraDir +
                    ". Leia só o necessário. Edite ali apenas se solicitado.",
              opts.edit && opts.autoVault && opts.extraDir && "A manutenção da nota do projeto faz parte deste pedido.",
              interactive
                ? "Edite apenas o que o pedido atual exigir. Use o terminal para validar o trabalho. Peça autorização para comandos e só publique se o pedido atual exigir. Relate as verificações, resultados e pendências com evidências."
                : opts.edit
                  ? "Edite apenas arquivos solicitados nas pastas disponíveis. Não execute comandos."
                  : "Somente análise. Não edite arquivos nem execute comandos.",
              p.text,
            ]
              .filter(Boolean)
              .join("\n\n"),
          }
        : { type: "image", mimeType: p.mime, data: p.url?.split(",")[1] },
    )
    const result = await rpc("session/prompt", { sessionId, prompt }, 1200000)
    if (result?.stopReason !== "end_turn" || !text.trim())
      throw Error("Resposta incompleta do Antigravity · " + result?.stopReason)
    return {
      info: { tokens: { input: result.usage?.inputTokens ?? 0, output: result.usage?.outputTokens ?? 0 } },
      parts: [...tools.values(), { type: "text", text }],
    }
  } finally {
    opts.signal.removeEventListener("abort", cancel)
    lines.close()
    child.stdin.end()
    if (child.exitCode === null) child.kill()
    await closed
  }
}
