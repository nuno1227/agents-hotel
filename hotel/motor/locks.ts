import { Database } from "bun:sqlite"
import { createHash, randomUUID } from "node:crypto"
import { realpathSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"

function identity(path: string) {
  const canonical = process.platform === "win32" ? path.toLowerCase() : path
  return createHash("sha256").update(canonical).digest("hex")
}

// Coordinate independent IDE hosts. Store only hashes in the shared temp registry.
export function claimFiles(root: string, files: Iterable<string>, options: { tree?: boolean; extra?: string } = {}) {
  const owner = randomUUID()
  const base = realpathSync.native(root)

  // A tree writer can create a file anywhere under its root. Lock the entire
  // subtree while still allowing sibling projects to work in parallel.
  const bases = options.extra ? [base, realpathSync.native(options.extra)] : [base]
  const targets = new Map([[identity(base), "pasta do projeto"]])
  for (const file of files) targets.set(identity(resolve(base, file)), file)
  const db = new Database(join(tmpdir(), "agents-hotel-writers.sqlite"))
  try {
    db.exec("PRAGMA busy_timeout=3000")
    db.exec("CREATE TABLE IF NOT EXISTS claims (target TEXT PRIMARY KEY, owner TEXT, pid INTEGER)")
    db.exec("CREATE TABLE IF NOT EXISTS roots (target TEXT, owner TEXT, ownRoot INTEGER, wholeTree INTEGER)")
    const reserve = db.transaction(() => {
      const rows = db.query("SELECT DISTINCT pid FROM claims").all() as { pid: number }[]
      for (const row of rows) {
        try {
          process.kill(row.pid, 0)
        } catch (error: any) {
          if (error.code === "ESRCH") db.query("DELETE FROM claims WHERE pid=?").run(row.pid)
        }
      }
      db.exec("DELETE FROM roots WHERE owner NOT IN (SELECT owner FROM claims)")
      const roots = db.query("SELECT target, ownRoot, wholeTree FROM roots").all() as {
        target: string
        ownRoot: number
        wholeTree: number
      }[]
      for (const folder of bases) {
        const ancestors = new Set<string>()
        for (let current = folder; ; current = dirname(current)) {
          ancestors.add(identity(current))
          if (dirname(current) === current) break
        }
        const key = identity(folder)
        for (const row of roots) {
          if (
            (options.tree && row.target === key && !row.ownRoot) ||
            (row.wholeTree && row.ownRoot && ancestors.has(row.target))
          ) {
            const Conflict = folder === base ? Error : SharedFolderBusy
            throw new Conflict("Outra execução do Hotel está editando uma pasta sobreposta. Aguarde o fim dessa etapa.")
          }
        }
        const addRoot = db.query("INSERT INTO roots VALUES(?,?,?,?)")
        for (const node of ancestors) addRoot.run(node, owner, Number(node === key), Number(!!options.tree))
      }
      const insert = db.query("INSERT OR IGNORE INTO claims VALUES(?,?,?)")
      for (const [target, label] of targets) {
        if (!insert.run(target, owner, process.pid).changes)
          throw Error("Outra execução do Hotel está editando " + label + ". Aguarde o fim dessa etapa.")
      }
    })
    reserve.immediate()
  } catch (error) {
    db.close()
    throw error
  }
  return () => {
    try {
      db.transaction(() => {
        db.query("DELETE FROM roots WHERE owner=?").run(owner)
        db.query("DELETE FROM claims WHERE owner=?").run(owner)
      }).immediate()
    } finally {
      db.close()
    }
  }
}

class SharedFolderBusy extends Error {}

// A shared Vault must not cause the second project to fail. Only queue
// conflicts on the extra root. Project overlaps still fail immediately.
export async function claimWriter(
  root: string,
  extra: string | undefined,
  signal: AbortSignal,
  log: (msg: string) => void,
) {
  let waiting = false
  for (;;) {
    signal.throwIfAborted()
    try {
      return claimFiles(root, [], { tree: true, extra })
    } catch (e) {
      if (!(e instanceof SharedFolderBusy)) throw e
      if (!waiting) log("Aguardando outra edição na pasta compartilhada.")
      waiting = true
      await Bun.sleep(400)
    }
  }
}
