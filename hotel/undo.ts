import { createHash, randomUUID } from "node:crypto"
import {
  linkSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs"
import { dirname, join, resolve } from "node:path"
import { claimFiles } from "./motor/locks"

type Snapshot = { files: Map<string, Buffer>; metadata: Map<string, string> }
type Change = { path: string; confirmed?: boolean }
type Entry = { path: string; original: string | null; expected: string | null }
type Archive = { project: string; id: string; files: Entry[]; excluded: string[]; undone?: boolean }
const hash = (data: Buffer | string) => createHash("sha256").update(data).digest("hex")
const digest = (data?: Buffer) => (data === undefined ? null : hash(data))
const key = (s: string) => (process.platform === "win32" ? s.toLowerCase() : s)
const safe = (name: string) =>
  name
    .split("/")
    .every(
      (part) =>
        part &&
        !part.startsWith(".") &&
        !/[\\:\0]/.test(part) &&
        !/^(id_rsa|id_ed25519|credentials|secrets?|.*\.(pem|key|pfx|p12)$)/i.test(part),
    )
function archivePath(dir: string, id: string) {
  if (!/^[a-f0-9]{32}$/.test(id)) throw Error("Identificador inválido.")
  return join(dir, "undo", id + ".json")
}
function load(file: string, id: string, project: string): Archive {
  const root = realpathSync.native(project)
  try {
    const archive: Archive = JSON.parse(readFileSync(file, "utf8"))
    if (archive.id !== id || key(archive.project) !== key(root)) throw Error()
    return archive
  } catch (err: any) {
    if (err.code !== "ENOENT") throw Error("Cópia de restauração inválida para este projeto.")
    return { project: root, id, files: [], excluded: [] }
  }
}
function save(file: string, a: Archive) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  const tmp = file + "." + randomUUID()
  writeFileSync(tmp, JSON.stringify(a), { flag: "wx", mode: 0o600 })
  renameSync(tmp, file)
}

// Only a confirmed write can enter the journal. Across retries keep the first
// preimage, unless something changed independently between two attempts.
export function recordUndo(
  dir: string,
  id: string,
  project: string,
  changes: Change[],
  before: Snapshot,
  after: Snapshot,
) {
  if (!changes.length) return
  const file = archivePath(dir, id)
  const a = load(file, id, project)
  if (a.undone) {
    a.files = []
    a.excluded = []
    a.undone = false
  }
  const files = new Map(a.files.map((e) => [key(e.path), e]))
  const skipped = new Set(a.excluded.map(key))
  for (const change of changes) {
    const name = change.path,
      k = key(name),
      prior = files.get(k)
    const original = before.files.get(name),
      current = after.files.get(name)
    if (
      !safe(name) ||
      !change.confirmed ||
      skipped.has(k) ||
      (!original && before.metadata.has(name)) ||
      (!current && after.metadata.has(name)) ||
      (prior && prior.expected !== digest(original))
    ) {
      if (!skipped.has(k)) a.excluded.push(name)
      skipped.add(k)
      files.delete(k)
      continue
    }
    const first = prior ? prior.original : (original?.toString("base64") ?? null)
    const expected = digest(current)
    if (expected === (first === null ? null : hash(Buffer.from(first, "base64")))) files.delete(k)
    else files.set(k, { path: name, original: first, expected })
  }
  a.files = [...files.values()]
  save(file, a)
}

function inspect(root: string, e: Entry) {
  if (!safe(e.path)) throw Error("Caminho inválido.")
  const file = resolve(root, e.path)
  const folder = dirname(file)
  if (key(realpathSync.native(folder)) !== key(folder)) throw Error("A pasta de destino mudou.")
  const stat = lstatSync(file, { throwIfNoEntry: false })
  if (!stat) return { file, mode: 0o600, current: null }
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > 512000 || key(realpathSync.native(file)) !== key(file))
    throw Error("O tipo ou caminho do arquivo mudou.")
  return { file, mode: stat.mode & 0o777, current: hash(readFileSync(file)) }
}
function matches(root: string, e: Entry) {
  try {
    return inspect(root, e).current === e.expected
  } catch {
    return false
  }
}

// Keep the displaced version until its hash has been verified again. A new
// destination created by an editor during the swap must never be overwritten.
function swap(root: string, e: Entry) {
  const { file, current, mode } = inspect(root, e)
  if (current !== e.expected) throw Error("O arquivo mudou. Confira a prévia novamente.")
  const tmp = join(dirname(file), ".hotel-" + randomUUID())
  const old = tmp + "-anterior"
  const restore = e.original !== null
  if (restore) writeFileSync(tmp, Buffer.from(e.original!, "base64"), { flag: "wx", mode })
  let moved = false
  try {
    if (current !== null) {
      renameSync(file, old)
      moved = true
      if (hash(readFileSync(old)) !== current) throw Error("O arquivo mudou durante a restauração.")
    }
    if (restore) linkSync(tmp, file)
  } catch (err) {
    if (moved) {
      try {
        linkSync(old, file)
        unlinkSync(old)
      } catch {
        throw Error("Conflito durante a restauração. A versão anterior foi preservada em " + old)
      }
    }
    throw err
  } finally {
    if (restore) unlinkSync(tmp)
  }
  if (moved) unlinkSync(old)
}

export function undoRun(dir: string, id: string, project: string, confirm?: string) {
  const file = archivePath(dir, id)
  const a = load(file, id, project)
  const preview = a.files.map((e) => ({
    path: e.path,
    conflict: !matches(a.project, e),
    action:
      e.original === null
        ? "Remover arquivo"
        : e.expected === null
          ? "Recuperar arquivo"
          : a.undone
            ? "Reaplicar edição"
            : "Restaurar anterior",
  }))
  const token = hash(JSON.stringify(a))
  if (confirm === undefined) return { files: preview, excluded: a.excluded, token, undone: !!a.undone }
  if (!a.files.length || token !== confirm) throw Error("Abra a prévia atualizada antes de confirmar.")
  const release = claimFiles(
    a.project,
    a.files.map((e) => e.path),
    { tree: true },
  )
  try {
    if (a.files.some((e) => !matches(a.project, e)))
      throw Error("Há arquivos alterados após a execução. Nenhum arquivo foi desfeito.")
    const done: Entry[] = []
    try {
      for (const e of a.files) {
        const original = e.expected === null ? null : readFileSync(join(a.project, e.path)).toString("base64")
        if ((original === null ? null : hash(Buffer.from(original, "base64"))) !== e.expected)
          throw Error("O arquivo foi alterado.")
        swap(a.project, e)
        done.push({
          path: e.path,
          original,
          expected: e.original === null ? null : hash(Buffer.from(e.original, "base64")),
        })
      }
      // Keep the displaced versions locally. An accidental undo can itself be
      // reversed, subject to another preview and the same conflict checks.
      save(file, { ...a, undone: !a.undone, files: done })
      return { undone: !a.undone, count: done.length }
    } catch (err) {
      const blocked: string[] = []
      for (const e of done.reverse()) {
        try {
          swap(a.project, e)
        } catch {
          blocked.push(e.path)
        }
      }
      if (blocked.length)
        throw Error("Restauração parcial. Confira os arquivos antes de continuar: " + blocked.join(", "))
      throw err
    }
  } finally {
    release()
  }
}
