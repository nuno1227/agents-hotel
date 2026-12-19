// Portable Markdown notes. No model calls or separate database required.
import { createHash, randomUUID } from "node:crypto"
import {
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs"
import { homedir } from "node:os"
import { basename, join, resolve } from "node:path"

type Note = {
  id: string
  title: string
  body: string
  tags: string[]
  links: string[]
  updated: string
  revision: string
  auto: boolean
  excerpt: string
  role?: string
  skill?: boolean
  approved?: boolean
  archived?: boolean
  stale?: boolean
  conflict?: boolean
  duplicateOf?: string
}
type Entry = { note: Note; extra: string[] }
const hash = (text: string) => createHash("sha256").update(text).digest("hex")
const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
const compact = (s: string) => s.replace(/\s+/g, " ").trim()
const key = (s: string) => (process.platform === "win32" ? s.toLowerCase() : s)
function canonical(folder: string) {
  try {
    return key(realpathSync.native(folder))
  } catch {
    return key(resolve(folder))
  }
}

function directory(root: string, project?: string) {
  mkdirSync(root, { recursive: true })
  let folder = realpathSync.native(root)
  for (const part of project
    ? ["torre", "brain", hash(canonical(project)).slice(0, 32)]
    : ["Agents Hotel", "knowledge", "global"]) {
    folder = join(folder, part)
    try {
      mkdirSync(folder, { mode: 0o700 })
    } catch (err: any) {
      if (err.code !== "EEXIST") throw err
    }
    const stat = lstatSync(folder)
    if (!stat.isDirectory() || stat.isSymbolicLink() || key(folder) !== canonical(folder))
      throw Error("Pasta de memória inválida.")
  }
  return folder
}

const valid = (id: string) =>
  typeof id === "string" &&
  /^[\p{L}\p{N}_-][\p{L}\p{N}_ -]{0,119}$/u.test(id) &&
  !id.endsWith(" ") &&
  !/^(?:con|prn|aux|nul|com\d|lpt\d)$/i.test(id)
const slug = (title: string) =>
  norm(title)
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 72)
    .replace(/^-|-$/g, "")
const secret =
  /-----BEGIN [^\n]*PRIVATE KEY|(?:senha|password|token|secret|chave de api|api[ _-]?key)\s+(?:é|is)\s+\S|(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/|:\/\/[^/\s]+:[^/\s]+@|(?:bearer|basic)\s+[\w+/.-]+|(?:token|secret|password|passwd|senha|api[_-]?key|authorization|database_url|private[_-]?key|cookie)["']?\s*[:=]\s*\S|(?:gh[pousr]_|github_pat_|sk-|AIza|AKIA|xox[baprs]-)[\w-]{10,}|eyJ[\w-]+\.[\w-]+\.[\w-]+/i
const checkText = (s: unknown, max: number, label: string) => {
  if (typeof s !== "string" || !s.trim() || s.length > max || s.includes("\0"))
    throw Error(label + " precisa ter entre 1 e " + max + " caracteres.")
  if (secret.test(s)) throw Error("Remova possíveis credenciais antes de salvar.")
  return s
}

function parse(raw: string, id: string, modified: number): Entry {
  const fields: Record<string, unknown> = Object.create(null)
  const extra: string[] = []
  const text = raw.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n")
  const header = text.match(/^---\n([\s\S]*?)\n---(?:\n|$)/)
  for (const line of header ? header[1].split("\n") : []) {
    const pair = /^(title|tags|auto|updated|id|approval):\s*(.*)$/.exec(line)
    if (!pair) {
      extra.push(line)
      continue
    }
    try {
      fields[pair[1]] = JSON.parse(pair[2])
    } catch {
      fields[pair[1]] = pair[2]
    }
  }
  const body = text.slice(header?.[0].length || 0).replace(/\n$/, "")
  const tags = Array.isArray(fields.tags)
    ? fields.tags
    : String(fields.tags || "")
        .replace(/^\[|\]$/g, "")
        .split(",")
  const stamp = typeof fields.updated === "string" ? Date.parse(fields.updated) : NaN
  const title = typeof fields.title === "string" ? fields.title : body.match(/^# (.+)$/m)?.[1] || id
  const labels = tags
    .filter((t): t is string => typeof t === "string")
    .map((t) => t.trim())
    .filter(Boolean)
  const skill = labels.includes("habilidade")
  const role = labels.find((t) => t.startsWith("papel-"))?.slice(6)
  return {
    extra,
    note: {
      id,
      title,
      body,
      tags: labels,
      skill,
      role,
      archived: labels.includes("arquivada"),
      approved: skill && fields.approval === hash(JSON.stringify([id, title, body, labels])),
      auto: fields.auto === true,
      links: [],
      revision: hash(raw),
      excerpt: compact(body).slice(0, 180),
      updated: new Date(Number.isFinite(stamp) ? stamp : modified).toISOString(),
    },
  }
}

// Never follow external file links, including hard links. Reuse parsed notes
// across successive stages while still observing edits made by Obsidian.
const cache = new Map<string, { stamp: string; entry: Entry }>()
function load(folder: string, id: string, fresh = false): Entry | undefined {
  if (!valid(id)) throw Error("Identificador de nota inválido.")
  const file = join(folder, id + ".md")
  const stat = lstatSync(file, { throwIfNoEntry: false })
  if (!stat) return
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > 140000)
    throw Error("A nota não é um arquivo de texto simples compatível.")
  const stamp = [stat.ino, stat.ctimeMs, stat.mtimeMs, stat.size].join("/")
  const old = cache.get(file)
  if (!fresh && old?.stamp === stamp) return old.entry
  const raw = readFileSync(file, "utf8")
  if (secret.test(id) || secret.test(raw) || raw.includes("\0") || raw.includes("\ufffd"))
    throw Error("Nota inválida ou com possíveis credenciais.")
  const entry = parse(raw, id, stat.mtimeMs)
  if (cache.size >= 256) cache.delete(cache.keys().next().value!)
  cache.set(file, { stamp, entry })
  return entry
}

function catalogue(folder: string) {
  const notes: Note[] = []
  let skipped = 0
  for (const file of readdirSync(folder)) {
    if (!file.endsWith(".md")) continue
    try {
      const entry = load(folder, file.slice(0, -3))
      if (entry) notes.push({ ...entry.note })
    } catch {
      skipped++
    }
  }
  notes.sort((a, b) => b.updated.localeCompare(a.updated))
  const lookup = new Map<string, string>()
  for (const note of notes) lookup.set(norm(note.title), note.id)
  for (const note of notes) lookup.set(norm(note.id), note.id)
  for (const note of notes) {
    const links = new Set<string>()
    for (const match of note.body.matchAll(/\[\[([^\]\n|#]{1,120})(?:[|#][^\]\n]*)?\]\]/g)) {
      const target = lookup.get(norm(match[1].trim().replace(/\.md$/i, "")))
      if (target && target !== note.id) links.add(target)
    }
    note.links = [...links]
  }
  const titles = new Map<string, Note[]>(),
    content = new Map<string, Note>()
  for (const note of notes) {
    note.stale = Date.now() - Date.parse(note.updated) > (note.tags.includes("indice") ? 7 : 90) * 86400000
    if (note.archived || (note.skill && !note.approved)) continue
    const group = [note.role || "", note.skill ? "skill" : "note"].join(":") + ":"
    const title = group + norm(note.title)
    const body = group + note.body.trim()
    const siblings = titles.get(title) ?? []
    siblings.push(note)
    titles.set(title, siblings)
    const duplicate = content.get(body)
    if (duplicate) note.duplicateOf = duplicate.id
    else content.set(body, note)
  }
  for (const siblings of titles.values()) {
    if (siblings.some((n) => n.body.trim() !== siblings[0].body.trim())) for (const n of siblings) n.conflict = true
  }
  return { notes, skipped }
}

const stop = new Set(
  "para com por que dos das uma uns esse essa como quero pode agora vamos fazer faca seja tem sem the and this".split(
    " ",
  ),
)
function rank(notes: Note[], query: string, recall: boolean) {
  const words = norm(query).match(/[a-z0-9]{2,}/g) || []
  const terms = [...new Set(recall ? words.filter((w) => !stop.has(w)) : words)].slice(0, 32)
  return notes
    .map((note) => {
      const meta = norm([note.title, note.id, ...note.tags].join(" "))
      const text = norm(note.body)
      const pinned = recall && note.tags.some((t) => ["fixa", "preferencia"].includes(norm(t)))
      let score = (pinned ? 8 : 0) + (recall && note.skill && note.approved ? 9 : 0)
      let index = 0
      for (const t of terms) {
        if (meta.includes(t)) score += 4
        const at = text.indexOf(t)
        if (at >= 0) {
          score++
          if (!index) index = at
        }
      }
      return { note, score, index }
    })
    .filter((row) => row.score || (!terms.length && !recall))
    .sort((a, b) => b.score - a.score)
}

function recall(notes: Note[], query: string, role?: string) {
  const eligible = notes.filter(
    (n) =>
      !n.conflict &&
      !n.archived &&
      (!n.role || n.role === role) &&
      (!n.skill || n.approved) &&
      !(n.stale && (n.auto || n.tags.includes("indice"))),
  )
  const seen = new Set<string>()
  const matches = rank(eligible, query, true)
    .filter(({ note }) => {
      const k = note.body.trim()
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
    .slice(0, 4)
  if (!matches.length) return ""
  const size = Math.floor(2600 / matches.length)
  const data = matches.map(({ note, index }) => {
    const start = Math.max(0, index - 140)
    const row = {
      titulo: note.title.slice(0, 80),
      origem: note.skill ? "habilidade aprovada" : note.auto ? "relato" : "nota",
      trecho: compact(note.body.slice(start, start + size - 180)),
    }
    // Quote-heavy Markdown can grow substantially when encoded for the model.
    while (JSON.stringify(row).length > size) row.trecho = row.trecho.slice(0, Math.floor(row.trecho.length * 0.75))
    return row
  })
  return JSON.stringify(data)
}

function save(folder: string, data: any, autoId?: string, approve = false) {
  const title = compact(checkText(data.title, 120, "O título"))
  const body = checkText(data.body, 32000, "O texto").replace(/\r\n/g, "\n")
  const rawTags = data.tags ?? []
  if (!Array.isArray(rawTags) || rawTags.length > 20) throw Error("Use até 20 etiquetas.")
  const tags: string[] = [...new Set<string>(rawTags.map((t) => compact(checkText(t, 32, "A etiqueta"))))]
  const roles = tags.filter((t) => t.startsWith("papel-"))
  if (roles.length > 1 || roles.some((t) => !/^papel-[a-z0-9-]+$/.test(t)))
    throw Error("Escolha um único papel para a nota.")
  const base = slug(title)
  let id: string = autoId ?? data.id ?? (valid(base) ? base : "nota")
  if (!valid(id)) throw Error("Identificador de nota inválido.")
  const update = !autoId && data.id != null
  if (!update && !autoId && lstatSync(join(folder, id + ".md"), { throwIfNoEntry: false }))
    id += "-" + randomUUID().slice(0, 8)
  const file = join(folder, id + ".md")
  const lock = file + ".lock",
    tmp = join(folder, "." + randomUUID() + ".tmp")
  try {
    writeFileSync(lock, "", { flag: "wx", mode: 0o600 })
  } catch {
    throw Error("Nota indisponível para escrita. Tente novamente.")
  }
  try {
    const old = load(folder, id, true)
    if (autoId && old) return old.note // A person may have edited the original.
    const conflict = "A nota mudou. Reabra a versão atual antes de salvar."
    if (
      update ? !old || (data.revision ? old.note.revision !== data.revision : old.note.updated !== data.updated) : old
    )
      throw Error(conflict)
    const updated = new Date(Math.max(Date.now(), old ? Date.parse(old.note.updated) + 1 : 0)).toISOString()
    const header = {
      id,
      title,
      tags,
      updated,
      auto: Boolean(autoId || old?.note.auto),
      ...(approve ? { approval: hash(JSON.stringify([id, title, body, tags])) } : {}),
    }
    const raw = [
      "---",
      ...Object.entries(header).map(([k, v]) => k + ": " + JSON.stringify(v)),
      ...(old?.extra || []),
      "---",
      body,
      "",
    ].join("\n")
    if (secret.test(id) || secret.test(raw) || raw.includes("\ufffd") || Buffer.byteLength(raw) > 140000)
      throw Error("Revise a codificação, o tamanho e possíveis credenciais na nota.")
    writeFileSync(tmp, raw, { mode: 0o600, flag: "wx" })
    if (load(folder, id, true)?.note.revision !== old?.note.revision) throw Error(conflict)
    renameSync(tmp, file)
    cache.delete(file)
    return catalogue(folder).notes.find((note) => note.id === id)!
  } finally {
    try {
      unlinkSync(tmp)
    } catch {}
    unlinkSync(lock)
  }
}

// Accept short findings only. Prompts, diffs, raw tool logs and file bodies
// never become inputs to the generated Markdown document.
type Stage = { output?: string; status?: string; changes?: { path: string }[] }
function record(folder: string, project: string, run: any) {
  if (!run || typeof run.project !== "string" || canonical(run.project) !== canonical(project))
    throw Error("A execução pertence a outro hotel.")
  if (run.memory === false) return null
  const prompt = compact(String(run.prompt || "")).toLowerCase()
  const safe = (value: string) => {
    if (value.length > 2500) return ""
    const text = compact(value.replace(/[*#\x60]/g, ""))
    if (
      text.length < 4 ||
      /(?:senha|password|segredo|token|api[ _-]?key|private key|\.env\b)/i.test(text) ||
      secret.test(text) ||
      text.includes("\0") ||
      text.includes("\ufffd") ||
      /(?:^|\s)(?:[A-Z]:[/\\]|\/(?:home|Users)\/)|file:\/\/|https?:\/\/\S*[?]|[\w.+-]+@[\w.-]+|[\w+/-]{48,}/i.test(
        text,
      ) ||
      prompt.includes(text.toLowerCase()) ||
      (prompt.length > 4 && text.toLowerCase().includes(prompt))
    )
      return ""
    return text.slice(0, 360)
  }
  const stages: Record<string, Stage> = run.steps || {}
  const facts = new Map<string, string>()
  const files = new Set<string>()
  let fallback = ""
  let suggestion: Note | undefined
  const suggested = new Set<string>()
  const ordered = new Set([stages.engenheiro, stages.revisor, ...Object.values(stages)])
  for (const step of ordered) {
    if (!step || (step.status && step.status !== "done")) continue
    for (const change of step.changes || []) {
      const name = basename(change.path)
      if (/^[\w-][\w.-]{0,69}$/.test(name) && !/secret|credential|password|\.env|\.pem|\.key/i.test(name))
        files.add(name)
    }
    const output = String(step.output || "")
    if (/-----BEGIN [^\n]*PRIVATE KEY/.test(output)) continue
    const lines = output.replace(/\x60{3}[\s\S]*?(?:\x60{3}|$)/g, "").split(/\r?\n/)
    for (const line of lines) {
      const part = line.replace(/^[\s#>*-]+/, "").replaceAll("*", "")
      const m =
        /^(decisão|aprendizado|lição|resultado|pendente|pendência(?: externa)?|verificação|correção|R\d+\s+(?:OK|PENDENTE)):\s*(.+)/i.exec(
          part,
        )
      if (m) {
        const text = safe(m[2])
        if (text && !run.error && /^(aprendizado|lição|correção)$/i.test(m[1])) {
          const role = Object.keys(stages).find((k) => stages[k] === step)
          if (role && /^[a-z][a-z0-9-]{0,23}$/.test(role) && !suggested.has(role) && suggested.size < 6) {
            const title = text.slice(0, 100)
            suggested.add(role)
            suggestion = save(
              folder,
              { title, body: text, tags: ["habilidade", "papel-" + role] },
              "habilidade-" + hash(role + "\n" + text).slice(0, 20),
            )
          }
          // Additional suggestions must never be recalled as ordinary facts.
          continue
        }
        if (text && !facts.has(norm(text)))
          facts.set(norm(text), m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() + " — " + text)
      } else if (
        !fallback &&
        part.length >= 10 &&
        !/^(parecer|pedido|prompt|usuário|operador|instrução)\b/i.test(part)
      ) {
        fallback = safe(part)
      }
    }
  }
  const failed = !!run.error
  const tags = failed
    ? ["pendencia"]
    : run.mode === "read"
      ? ["analise"]
      : run.mode === "propose"
        ? ["proposta"]
        : ["resultado"]
  const rows = [...facts.values()].slice(0, 8)
  if (!rows.length && fallback && !suggestion) rows.push("Relato — " + fallback)
  if (failed)
    rows.unshift(
      "Pendência — " + (safe(String(run.error).split("\n")[0]) || "Execução não concluída. Consulte a tarefa."),
    )
  if (files.size) rows.push("Arquivos — " + [...files].sort().slice(0, 10).join(", "))
  if (!rows.length) return suggestion ?? null
  if (rows.some((v) => v.startsWith("Decisão"))) tags.push("decisao")
  if (rows.some((v) => /^(Aprendizado|Lição)/.test(v))) tags.push("aprendizado")
  const title = rows[0].slice(0, 100)
  const body = rows.map((v) => "- " + v).join("\n")
  const id = "registro-" + hash(tags.join() + "\n" + body).slice(0, 20)
  const related = rank(
    catalogue(folder).notes.filter((n) => n.id !== id && !n.archived && !n.role && !n.skill),
    body,
    true,
  )
    .filter((r) => r.score >= 4)
    .slice(0, 3)
    .map((r) => "[[" + r.note.id + "]]")
  const links = related.length ? "\n\nVeja também " + related.join(" · ") : ""
  return save(folder, { title, body: body + links, tags }, id)
}

// Only file paths and declaration names leave this pass. No import, code execution
// or scanning secrets, linked files, package stores or invisible directories.
function mapProject(folder: string, project: string) {
  const root = realpathSync.native(project)
  const queue = [""]
  const rows: string[] = []
  let remaining = 28000,
    visited = 0,
    limited = false
  main: while (queue.length) {
    const relative = queue.shift()!
    const dir = join(root, relative)
    if (canonical(dir) !== key(dir) || lstatSync(dir).isSymbolicLink()) continue
    let names: string[]
    try {
      names = readdirSync(dir)
    } catch {
      continue
    }
    for (const name of names) {
      if (++visited > 3200 || remaining < 300 || rows.length >= 480) {
        limited = true
        break main
      }
      if (
        !/^[\p{L}\p{N}_][\p{L}\p{N} ._-]{0,90}$/u.test(name) ||
        /^(node_modules|dist|target|vendor|build|coverage|out|cache|__pycache__|venv|generated|tmp|temp|logs|private|artifacts)$/i.test(
          name,
        ) ||
        /secret|credential|password|token|\.min\.|\.generated\.|config\.local|private[_-]?key/i.test(name) ||
        secret.test(name)
      )
        continue
      const ref = relative ? relative + "/" + name : name
      const path = join(root, ref)
      try {
        const st = lstatSync(path)
        if (st.isSymbolicLink()) continue
        if (st.isDirectory()) {
          if (ref.split("/").length < 8 && canonical(path) === key(path)) queue.push(ref)
          continue
        }
        if (
          st.nlink !== 1 ||
          !st.isFile() ||
          canonical(path) !== key(path) ||
          !/\.(?:[cm]?[jt]sx?|vue|svelte|astro|html?|css|scss|py|go|rs|java|cs|cpp|rb|php)$/i.test(name)
        )
          continue
        const symbols = new Set<string>()
        if (st.size <= 90000 && !/\.(?:html?|css|scss)$/i.test(name)) {
          const raw = readFileSync(path, "utf8")
          for (const m of raw.matchAll(
            /^\s*(?:export\s+)?(?:default\s+)?(?:pub\s+)?(?:async\s+)?(?:function|def|class|type|interface|fn|func|const|struct|enum)\s+([a-zA-Z_]\w{2,45})\b/gm,
          )) {
            if (!/key|token|secret|password|credential|passwd/i.test(m[1]) && !secret.test(m[1])) symbols.add(m[1])
            if (symbols.size >= 6) break
          }
        }
        const line = "- " + ref + (symbols.size ? " · " + [...symbols].join(", ") : "")
        if (line.length > remaining) {
          limited = true
          break main
        }
        rows.push(line)
        remaining -= line.length + 1
      } catch {
        continue
      }
    }
  }
  if (!rows.length) throw Error("Nenhum arquivo de código compatível encontrado nesta pasta.")
  const title = "Índice do projeto"
  const previous = load(folder, "indice-do-projeto")?.note
  if (previous && !previous.tags.includes("indice")) throw Error("Já há uma nota manual com esse nome.")
  const body =
    rows.length +
    (rows.length === 1 ? " arquivo" : " arquivos") +
    (limited ? " · índice parcial" : "") +
    " · nomes e declarações\n\n" +
    rows.join("\n")
  return save(folder, { ...previous, title, body, tags: ["indice"] }, previous ? undefined : "indice-do-projeto")
}

function sharedFolder() {
  return directory(process.env.HOTEL_SHARED_BRAIN || process.env.LOCALAPPDATA || homedir())
}

export function brain(root: string, project: string, action: any): any {
  if (!project || !root) throw Error("Escolha um projeto antes de abrir o Cérebro.")
  const local = directory(root, project)
  const marker = join(local, ".global")
  const st = lstatSync(marker, { throwIfNoEntry: false })
  const shared = !!st?.isFile() && st.nlink === 1 && st.size === 1 && readFileSync(marker, "utf8") === "1"
  if (action?.op === "share") {
    if (action.enabled === true && !shared) writeFileSync(marker, "1", { flag: "wx", mode: 0o600 })
    else if (action.enabled === false && shared) unlinkSync(marker)
    return { shared: action.enabled === true }
  }
  if (action?.global === true && !shared) throw Error("Ative a biblioteca global neste projeto.")
  const folder = action?.global === true ? sharedFolder() : local
  switch (action?.op) {
    case "index":
      return mapProject(local, project)
    case "approve": {
      const note = load(folder, action.id, true)?.note
      if (!note?.skill || note.archived || !action.revision || note.revision !== action.revision)
        throw Error("Revise a versão atual da habilidade.")
      return save(folder, note, undefined, true)
    }
    case "record":
      return record(local, project, action.run)
    case "save":
      return save(folder, action)
    case "recall": {
      const notes = catalogue(local).notes
      if (shared) {
        const localNames = new Set(notes.map((n) => norm(n.title)))
        for (const n of catalogue(sharedFolder()).notes) if (!localNames.has(norm(n.title))) notes.push(n)
      }
      return recall(notes, String(action.query || "").slice(0, 3000), action.role)
    }
    case "read": {
      if (!valid(action.id)) throw Error("Identificador de nota inválido.")
      const note = catalogue(folder).notes.find((n) => n.id === action.id)
      if (!note) throw Error("Nota indisponível. Atualize a lista.")
      return note
    }
    case "list": {
      const { notes, skipped } = catalogue(folder)
      const rows = rank(notes, String(action.q || "").slice(0, 300), false).map(({ note: { body, ...rest } }) => rest)
      return { path: folder, notes: rows, skipped, shared }
    }
    default:
      throw Error("Operação de memória inválida.")
  }
}
