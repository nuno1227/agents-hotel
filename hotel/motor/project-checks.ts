import { spawn } from "node:child_process"
import { existsSync, readFileSync, lstatSync } from "node:fs"
import { basename, delimiter, dirname, isAbsolute, join, relative } from "node:path"

export type Check = {
  label: string
  status: "running" | "passed" | "failed" | "blocked" | "skipped"
  ms?: number
  note?: string
}
type Runner = "bun" | "npm" | "pnpm" | "yarn"
type Settings = {
  changed: boolean
  approve?: (commands: string[]) => Promise<boolean>
  update: (checks: Check[]) => void
}
const canonical = ["typecheck", "test"]
const manifests = ["package.json", "package-lock.json", "pnpm-lock.yaml", "yarn.lock", "bun.lock", "bun.lockb"]
const placeholder = /^(?:echo\s+["']?(?:Error: )?no test specified|(?:exit 0|true|:)\s*$)/i

export function readManifest(cwd: string) {
  const file = join(cwd, "package.json")
  if (!existsSync(file)) return ""
  const stat = lstatSync(file)
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 2 * 1024 * 1024)
    throw Error("Scripts alterados. Confira o package.json.")
  return readFileSync(file, "utf8")
}

function project(cwd: string, extra: boolean) {
  const input = readManifest(cwd)
  const manifest = input ? JSON.parse(input.replace(/^\uFEFF/, "")) : {}
  const scripts = manifest?.scripts ?? {}
  const present = (k: string) =>
    typeof scripts[k] === "string" && scripts[k].trim() && !placeholder.test(scripts[k].trim())
  const names = [
    (extra ? ["typecheck", "type-check", "check:types", "check"] : ["typecheck"]).find(present),
    (extra ? ["test", "test:ci", "test:unit", "verificar"] : ["test"]).find(present),
  ].filter((name): name is string => !!name)
  const flags = manifests.slice(1).map((name) => existsSync(join(cwd, name)))
  const preferred =
    typeof manifest?.packageManager === "string" && /^(bun|npm|pnpm|yarn)@/.exec(manifest.packageManager)?.[1]
  const runner = (preferred ||
    (flags[3] || flags[4] ? "bun" : flags[1] ? "pnpm" : flags[2] ? "yarn" : flags[0] ? "npm" : "bun")) as Runner
  const emptyScript = canonical.find((k) => typeof scripts[k] === "string" && placeholder.test(scripts[k].trim()))
  return { runner, names, input, emptyScript, flags: flags.join(","), inferred: !preferred && !flags.some(Boolean) }
}

function executable(runner: Runner, cwd: string) {
  const win = process.platform === "win32"
  if (runner === "bun" && /^bun(\.exe)?$/i.test(basename(process.execPath)))
    return { file: process.execPath, args: [] as string[] }
  const paths = (process.env.PATH || "").split(delimiter)
  for (const raw of paths) {
    const dir = raw.replace(/^"(.*)"$/, "$1")
    if (!isAbsolute(dir)) continue
    const rel = relative(cwd, dir)
    if (!isAbsolute(rel) && !rel.startsWith("..")) continue
    const direct = join(dir, runner + (win ? ".exe" : ""))
    if (existsSync(direct)) return { file: direct, args: [] as string[] }
    if (!win) continue
    const shim = join(dir, runner + ".cmd")
    if (!existsSync(shim)) continue
    if (runner === "npm") {
      const entry = join(dir, "node_modules", "npm", "bin", "npm-cli.js")
      const node = join(dir, "node.exe")
      if (existsSync(entry) && existsSync(node)) return { file: node, args: [entry] }
    }
    // Only an absolute system launcher and fixed script names enter cmd. Never
    // interpolate package scripts, paths from the prompt or command arguments.
    if (!/[%!&|^<>"\r\n]/.test(shim) && process.env.SystemRoot)
      return { file: join(process.env.SystemRoot, "System32", "cmd.exe"), args: ["/d", "/s", "/c"], shim }
  }
}
type Executable = NonNullable<ReturnType<typeof executable>>

function execute(cwd: string, exe: Executable, name: string, label: string, signal?: AbortSignal): Promise<string> {
  signal?.throwIfAborted()
  return new Promise((done, fail) => {
    const key = Object.keys(process.env).find((k) => k.toLowerCase() === "path") ?? "PATH"
    const env = {
      ...process.env,
      CI: "1",
      npm_config_update_notifier: "false",
      NO_UPDATE_NOTIFIER: "1",
      [key]: dirname(exe.shim || exe.file) + delimiter + (process.env[key] || ""),
    }
    const args = exe.shim ? [...exe.args, '""' + exe.shim + '" run ' + name + '"'] : [...exe.args, "run", name]
    const child = spawn(exe.file, args, {
      cwd,
      windowsHide: true,
      windowsVerbatimArguments: !!exe.shim,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    })
    let tail = ""
    let timedOut = false
    const capture = (chunk: string) => {
      tail = (tail + chunk).slice(-2200)
    }
    child.stdout.setEncoding("utf8").on("data", capture)
    child.stderr.setEncoding("utf8").on("data", capture)
    function stop() {
      if (!child.pid || child.exitCode !== null || child.signalCode !== null) return
      if (process.platform === "win32" && process.env.SystemRoot) {
        const end = spawn(
          join(process.env.SystemRoot, "System32", "taskkill.exe"),
          ["/pid", String(child.pid), "/t", "/f"],
          { windowsHide: true, stdio: "ignore" },
        )
        end.once("error", () => child.kill())
        end.once("close", (code) => {
          if (code && child.exitCode === null) child.kill()
        })
      } else child.kill("SIGTERM")
    }
    const timer = setTimeout(() => {
      timedOut = true
      stop()
    }, 300000)
    function clear() {
      clearTimeout(timer)
      signal?.removeEventListener("abort", stop)
    }
    signal?.addEventListener("abort", stop, { once: true })
    child.once("error", (e) => {
      clear()
      fail(e)
    })
    child.once("close", (code, reason) => {
      clear()
      if (signal?.aborted) return fail(signal.reason)
      if (timedOut) return fail(new Error("Verificação indisponível. " + label + " excedeu cinco minutos."))
      tail = tail
        .replace(/\u001B\[[0-9;]*[mK]/g, "")
        .trim()
        .slice(-2000)
      if (code === 0) return done(label + ": OK" + (tail ? "\n" + tail : ""))
      fail(new Error(label + " falhou (" + (reason ?? code) + ")\n" + tail))
    })
  })
}

export async function verifyScripts(cwd: string, signal?: AbortSignal, folderReview = false, settings?: Settings) {
  const plan = project(cwd, !!settings?.approve)
  const rows: Check[] = []
  const report: string[] = []
  const update = () => settings?.update(rows.map((row) => ({ ...row })))
  if (!plan.names.length && plan.emptyScript) {
    const note = "O script " + plan.emptyScript + " não executa testes. Configure uma verificação real."
    rows.push({ label: "Testes do projeto", status: "blocked", note })
    update()
    throw Error("Verificação indisponível. " + note)
  }
  if (!plan.names.length) {
    if (!folderReview) throw Error("Defina test ou typecheck na raiz para liberar a entrega.")
    const note = plan.input ? "Nenhum script de teste compatível na raiz." : "Sem package.json na raiz."
    rows.push({ label: "Testes do projeto", status: "skipped", note })
    update()
    return [note + " Nenhum teste automático foi executado pelo Hotel."]
  }
  let runner = plan.runner
  let exe = executable(runner, cwd)
  if (!exe && plan.inferred) {
    runner = "npm"
    exe = executable(runner, cwd)
  }
  const labels = plan.names.map((name) => runner + " run " + name)
  const block = (message: string): never => {
    rows.push({ label: "Testes do projeto", status: "blocked", note: message })
    update()
    throw Error("Verificação indisponível. " + message)
  }
  if (!exe) return block("Não encontrei " + runner + " para executar " + labels.join(", ") + ".")
  if (settings && (settings.changed || plan.names.some((n) => !canonical.includes(n)))) {
    const ok = await settings.approve?.(labels)
    if (!ok) return block("Execução não autorizada. " + labels.join(", ") + ".")
  }
  for (const [index, name] of plan.names.entries()) {
    signal?.throwIfAborted()
    const current = project(cwd, !!settings?.approve)
    if (current.input !== plan.input || current.flags !== plan.flags)
      return block("A configuração mudou. Confira os scripts antes de executar.")
    const label = labels[index]!
    const row: Check = { label, status: "running" }
    rows.push(row)
    update()
    const start = Date.now()
    try {
      report.push(await execute(cwd, exe, name, label, signal))
      row.status = "passed"
    } catch (error) {
      row.status =
        /indisponível|ENOENT|EPERM|EACCES|cancelad/i.test(String(error)) || signal?.aborted ? "blocked" : "failed"
      row.note = String(error)
        .replace(/^Error: /, "")
        .slice(0, 650)
      throw error
    } finally {
      row.ms = Date.now() - start
      update()
    }
  }
  return report
}
