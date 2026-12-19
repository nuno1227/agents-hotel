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
import { claimFiles } from "./locks"

type Entry = { path: string; original: string | null; expected: string | null }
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

import { readdirSync, existsSync } from "node:fs"
import { relative, sep } from "node:path"
type Point = { root: string; files: Record<string, string>; after?: Record<string, string | null>; limited: boolean }
const pointPath = (dir: string, id: string) => {
  if (!/^[a-f0-9]{32}$/.test(id)) throw Error("Identificador inválido.")
  return join(dir, "points", id + ".json")
}
function writePoint(file: string, point: Point) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  const tmp = file + "." + randomUUID()
  writeFileSync(tmp, JSON.stringify(point), { flag: "wx", mode: 0o600 })
  renameSync(tmp, file)
}
export function checkpoint(dir: string, id: string, project: string) {
  const file = pointPath(dir, id),
    root = realpathSync.native(project)
  let bytes = 0,
    count = 0
  const point: Point = { root, files: Object.create(null), limited: false }
  function scan(folder: string) {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (++count > 5000 || bytes > 16000000) {
        point.limited = true
        return
      }
      const name = entry.name,
        full = join(folder, name)
      if (
        !safe(name) ||
        entry.isSymbolicLink() ||
        ["node_modules", "dist", "build", "target", "coverage", "vendor", "__pycache__"].includes(name)
      )
        continue
      if (entry.isDirectory()) {
        scan(full)
        continue
      }
      if (
        !entry.isFile() ||
        !/\.(md|txt|html?|css|s?css|json|tsx?|jsx?|mjs|cjs|vue|svelte|py|rs|go|java|cs|c|cpp|h|sql|xml|ya?ml|toml|php|rb)$/i.test(
          name,
        ) ||
        /secret|credential|password|token|\.env/i.test(name)
      )
        continue
      const st = lstatSync(full)
      if (st.size > 512000 || st.nlink !== 1 || key(realpathSync.native(full)) !== key(full)) continue
      const data = readFileSync(full)
      if (data.includes(0)) continue
      bytes += data.length
      point.files[relative(root, full).split(sep).join("/")] = data.toString("base64")
    }
  }
  if (existsSync(file)) {
    const saved: Point = JSON.parse(readFileSync(file, "utf8"))
    if (key(saved.root) !== key(root)) throw Error("Projeto alterado.")
    for (const [path, expected] of Object.entries(saved.after || {})) {
      if (inspect(root, { path, expected, original: null }).current !== expected)
        throw Error("Edição externa detectada em " + path)
    }
    Object.assign(point, saved)
  } else {
    scan(root)
    writePoint(file, point)
  }
  return () => {
    const after: Record<string, string | null> = {}
    for (const [path, original] of Object.entries(point.files)) {
      const before = hash(Buffer.from(original, "base64"))
      let now
      try {
        now = inspect(root, { path, original, expected: before }).current
      } catch {
        point.limited = true
        continue
      }
      if (now !== before) after[path] = now
    }
    point.after = after
    writePoint(file, point)
  }
}
export function inspectPoint(dir: string, project: string, id: string, name: string, restore: boolean) {
  const file = pointPath(dir, id)
  if (!existsSync(file)) throw Error("Sem ponto de restauração para essa entrega.")
  const root = realpathSync.native(project)
  const p: Point = JSON.parse(readFileSync(file, "utf8"))
  if (key(root) !== key(p.root) || !p.after) throw Error("Ponto incompleto ou de outra pasta.")
  const files = Object.keys(p.after)
  if (!name) return { files, limited: p.limited }
  if (!files.includes(name) || !Object.hasOwn(p.files, name)) throw Error("Arquivo fora do ponto.")
  const e = { path: name, original: p.files[name], expected: p.after[name] }
  const release = restore ? claimFiles(root, [], { tree: true }) : () => {}
  try {
    const live = inspect(root, e)
    const changed = live.current !== e.expected
    if (restore) {
      if (changed) throw Error("Edição externa detectada. Restauração bloqueada.")
      swap(root, e)
      delete p.after[name]
      writePoint(file, p)
      return { ok: true }
    }
    return {
      before: Buffer.from(e.original, "base64").toString("utf8"),
      after: live.current === null ? "" : readFileSync(live.file, "utf8"),
      changed,
    }
  } finally {
    release()
  }
}
