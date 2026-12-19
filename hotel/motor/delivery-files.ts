import type { Check } from "./project-checks"

export interface FileReport {
  added: string[]
  removed: string[]
  modified: string[]
  total: number
  partial: boolean
}

type Change = { path: string; action?: string }

// Reuse the diff and the exact bytes already inspected for undo. No extra walk,
// command or import of project modules is needed for this local check.
export function receiptFiles(changes: Change[], contents: Map<string, Buffer>, incomplete = false) {
  const report: FileReport = { added: [], removed: [], modified: [], total: changes.length, partial: incomplete }
  const candidates: string[] = []
  for (const change of changes) {
    const kind = change.action === "Criado" ? "added" : change.action === "Excluído" ? "removed" : "modified"
    if (report.added.length + report.removed.length + report.modified.length < 100) report[kind].push(change.path)
    if (kind === "removed" || !/\.(?:[mc]?[jt]s|[jt]sx|json)$/i.test(change.path)) continue
    if (/(?:\.d\.[mc]?ts|(?:package-lock|tsconfig(?:\..*)?|jsconfig|deno|biome)\.json|\.min\.js)$/i.test(change.path))
      continue
    candidates.push(change.path)
  }
  const start = Date.now()
  let parsed = 0
  const compilers = new Map<string, Bun.Transpiler>()
  const label = "Sintaxe local"
  let syntax: Check | undefined
  for (const name of candidates.slice(0, 24)) {
    const bytes = contents.get(name)
    if (!bytes) continue
    try {
      const code = bytes.toString("utf8").replace(/^\uFEFF/, "")
      const ext = name.split(".").at(-1)!.toLowerCase()
      if (ext === "json") JSON.parse(code)
      else {
        const loader = ext === "tsx" ? "tsx" : ext === "jsx" ? "jsx" : ext.endsWith("ts") ? "ts" : "js"
        const parser = compilers.get(loader) ?? new Bun.Transpiler({ loader })
        compilers.set(loader, parser)
        parser.transformSync(code)
      }
      parsed++
    } catch (e) {
      syntax = {
        label,
        status: "failed",
        ms: Date.now() - start,
        note: name + " · " + String(e).split("\n")[0]!.slice(0, 160),
      }
      break
    }
  }
  if (parsed && !syntax)
    syntax = {
      label,
      status: "passed",
      ms: Date.now() - start,
      note: parsed + " de " + candidates.length + " arquivos de código conferidos.",
    }
  return { report, syntax }
}
