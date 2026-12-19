import { readFileSync, realpathSync, statSync } from "node:fs"
import { basename, dirname, join } from "node:path"
import type { TorreRun } from "./torre-engine"

export type Pilot = { rounds: number; minutes: number; tokens: number; calls: number; learn: boolean }
export type Update = { text: string; role: string; at: number; sent?: boolean; meeting?: boolean; reply?: string }
export type Guidance = {
  updates?: Update[]
  pause?: "requested" | "paused"
  limit?: string
  rating?: number
  before?: string
  shots?: Record<string, string>
  decisions?: string[]
  stage?: string
}
export function options(p: any): Pilot | undefined {
  if (!p || typeof p !== "object") return
  const num = (key: string, max: number, defaultValue = 0) =>
    Number.isInteger(p[key]) ? Math.min(max, Math.max(0, p[key])) : defaultValue
  return {
    rounds: num("rounds", 5, 2),
    minutes: num("minutes", 180),
    tokens: num("tokens", 10000000),
    calls: num("calls", 100),
    learn: p.learn === true,
  }
}
export function limit(run: TorreRun) {
  const p = run.control?.pilot
  if (!p) return ""
  const calls = run.timings?.filter((t) => t.via !== "local") ?? []
  if (p.calls && calls.length >= p.calls) return "Limite de chamadas atingido."
  if (p.tokens && calls.reduce((n, t) => n + (t.input || 0) + (t.output || 0), 0) >= p.tokens)
    return "Limite de tokens informados atingido."
  return ""
}
export function statistics(history: TorreRun[]) {
  const rows = new Map<
    string,
    {
      role: string
      model: string
      calls: number
      fail: number
      rounds: number
      success: number
      tokens: number
      unknown: number
      ms: number
      rework: number
      ratings: number
      stars: number
    }
  >()
  for (const r of history.filter((r) => !r.active)) {
    const counted = new Set<string>()
    for (const t of r.timings || []) {
      if (t.via === "local" || ("cancelled" in t && t.cancelled)) continue
      const role = t.tag.split(/[\s:#[]/)[0],
        model = t.model || r.model || "Automático"
      const key = role + "\n" + model
      const row = rows.get(key) ?? {
        role,
        model,
        calls: 0,
        fail: 0,
        rounds: 0,
        success: 0,
        tokens: 0,
        unknown: 0,
        ms: 0,
        rework: 0,
        stars: 0,
        ratings: 0,
      }
      row.calls++
      row.ms += t.total || 0
      if (t.error) row.fail++
      const tokens = (t.input || 0) + (t.output || 0)
      row.tokens += tokens
      if (!tokens) row.unknown++
      if (!counted.has(key)) {
        row.rounds++
        if (!r.error) row.success++
        if (r.fix_rounds) row.rework++
        if (r.guidance?.rating) {
          row.ratings++
          row.stars += r.guidance.rating
        }
        counted.add(key)
      }
      rows.set(key, row)
    }
  }
  return [...rows.values()].sort((a, b) => b.rounds - a.rounds)
}
export function recommend(history: TorreRun[], pool: string[], base: string) {
  const choices: Record<string, string> = {}
  for (const row of statistics(history)
    .filter(
      (r) =>
        r.rounds >= 4 &&
        pool.includes(r.model) &&
        r.model.split("/")[0] === base.split("/")[0] &&
        r.success / r.rounds >= 0.6,
    )
    .map((r) => ({
      ...r,
      score:
        (r.success + 1) / (r.rounds + 2) -
        (0.15 * r.rework) / r.rounds -
        (0.15 * r.fail) / r.calls +
        (0.15 * (r.stars + 3)) / (r.ratings + 1) / 5,
    }))
    // Round to quality bands before comparing latency. Missing samples are not instant calls.
    .sort(
      (a, b) =>
        Math.round(b.score * 50) - Math.round(a.score * 50) ||
        (a.ms ? a.ms / a.rounds : Infinity) - (b.ms ? b.ms / b.rounds : Infinity) ||
        b.score - a.score,
    )) {
    if (["analista", "engenheiro", "revisor", "devops", "planejador", "arquiteto"].includes(row.role))
      choices[row.role] ??= row.model
  }
  return choices
}

export function shots(files: string[], before = false) {
  return Object.fromEntries(
    files.map((path) => {
      const name = basename(path)
      return [
        name.startsWith("referencia") ? name : (before ? "antes-" : "depois-") + name,
        basename(dirname(path)) + "/" + name,
      ]
    }),
  )
}
export function images(root: string, run: TorreRun) {
  const result: { name: string; url: string }[] = []
  let remaining = 18000000
  for (const [name, relative] of Object.entries(run.guidance?.shots || {})) {
    if (
      !/^(?:referencia|(?:antes|depois)-projeto)-(390|1440)\.png$/.test(name) ||
      !/^qa-[\w-]+\/(?:projeto|referencia)-(390|1440)\.png$/.test(relative)
    )
      continue
    try {
      const file = join(realpathSync.native(root), "visual", relative)
      if (realpathSync.native(file) !== file) continue
      const info = statSync(file)
      if (!info.isFile() || info.nlink !== 1 || info.size > remaining) continue
      const bytes = readFileSync(file)
      if (bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") continue
      result.push({ name, url: "data:image/png;base64," + bytes.toString("base64") })
      remaining -= bytes.length
    } catch {
      /* An expired local preview need not hide the other captures. */
    }
  }
  return { images: result }
}
