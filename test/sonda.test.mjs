import test from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Pixel } from "../integracao/pixel.mjs"

test("preserva a sessão e não persiste argumentos nem resultados", async t => {
  const directory = await mkdtemp(join(tmpdir(), "pixel-"))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const plugin = await Pixel({ directory })
  for (const tool of ["read", "write"]) {
    const input = { sessionID: "sessao-teste", tool }
    await plugin["tool.execute.before"](input, { args: { text: "conteudo-privado" } })
    await plugin["tool.execute.after"](input, { output: "conteudo-privado" })
  }
  await plugin.event({ event: { type: "session.idle", properties: { sessionID: "sessao-teste" } } })
  const raw = await readFile(join(directory, ".pixel-events.jsonl"), "utf8")
  assert.ok(!raw.includes("conteudo-privado"))
  const rows = raw.trim().split("\n").map(line => JSON.parse(line))
  assert.ok(rows.every(row => row.session === "sessao-teste"))
  assert.deepEqual(rows.map(row => [row.activity, row.tool]), [
    ["inicio","read"], ["fim","read"], ["inicio","write"], ["fim","write"], ["repouso",undefined]
  ])
})
