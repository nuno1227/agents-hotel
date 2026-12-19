import { afterEach, beforeEach, expect, test } from "bun:test"
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { type Check, verifyScripts } from "./project-checks"

let root: string
let rows: Check[]
let approved: string[]
const write = (name: string, text: string) => writeFileSync(join(root, name), text)
function scripts(input: Record<string, string>, extra: Record<string, string> = {}) {
  write("package.json", JSON.stringify({ scripts: input, ...extra }))
}
function config(changed = false, accept = true) {
  return {
    changed,
    update(next: Check[]) {
      rows = next
    },
    async approve(commands: string[]) {
      approved.push(...commands)
      return accept
    },
  }
}
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "hotel com espaços-"))
  rows = []
  approved = []
  write("pass.mjs", "if(!process.env.CI) process.exit(2);console.log('verified')")
  write("fail.mjs", "console.error('missing item');process.exit(1)")
})
afterEach(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 }))

test("um projeto sem script fica sem teste, nunca aprovado pelo executor", async () => {
  const report = await verifyScripts(root, undefined, true, config())
  expect(report[0]).toContain("Nenhum teste")
  expect(rows.map((r) => r.status)).toEqual(["skipped"])
  await expect(verifyScripts(root)).rejects.toThrow("Defina test")
})
test("um teste de fachada não é evidência de entrega", async () => {
  for (const script of ['echo "Error: no test specified" && exit 1', "true", "exit 0"]) {
    scripts({ test: script })
    await expect(verifyScripts(root, undefined, true, config(true))).rejects.toThrow("não executa testes")
    expect(rows[0]?.status).toBe("blocked")
  }
  expect(approved).toEqual([])
})
test("um projeto Bun executa os testes e tipos uma vez, sem pedidos extras", async () => {
  scripts({ test: "bun pass.mjs", typecheck: "bun pass.mjs" }, { packageManager: "bun@1.3.2" })
  const report = await verifyScripts(root, undefined, true, config())
  expect(report).toHaveLength(2)
  expect(approved).toEqual([])
  expect(rows.map((r) => r.label)).toEqual(["bun run typecheck", "bun run test"])
  expect(rows.every((r) => r.status === "passed" && typeof r.ms === "number")).toBe(true)
}, 90000)
test("npm em diretório com espaços e aliases aprovados em conjunto", async () => {
  scripts({ "test:ci": "node pass.mjs", "check:types": "node pass.mjs" })
  write("package-lock.json", "{}")
  await verifyScripts(root, undefined, true, config())
  expect(approved).toEqual(["npm run check:types", "npm run test:ci"])
  expect(rows.every((r) => r.status === "passed")).toBe(true)
}, 90000)
test("não reutilizar aprovação quando os scripts mudarem durante a decisão", async () => {
  scripts({ test: "bun pass.mjs" })
  const settings = config(true)
  settings.approve = async () => {
    scripts({ test: "bun fail.mjs" })
    return true
  }
  await expect(verifyScripts(root, undefined, true, settings)).rejects.toThrow("configuração mudou")
  expect(rows[0]?.status).toBe("blocked")
})
test("recusar novos scripts não os executa nem encerra como sucesso", async () => {
  scripts({ test: "bun create.mjs" })
  write("create.mjs", "import {writeFileSync} from 'node:fs';writeFileSync('created','yes')")
  await expect(verifyScripts(root, undefined, true, config(true, false))).rejects.toThrow("não autorizada")
  expect(approved).toEqual(["bun run test"])
  expect(existsSync(join(root, "created"))).toBe(false)
  expect(rows[0]?.status).toBe("blocked")
})
test("uma falha real preserva a etapa, o motivo e o tempo", async () => {
  scripts({ test: "bun fail.mjs" })
  await expect(verifyScripts(root, undefined, true, config())).rejects.toThrow("missing item")
  expect(rows[0]?.status).toBe("failed")
  expect(rows[0]?.note).toContain("missing item")
})
test("mudança de lockfile após a primeira execução interrompe a segunda", async () => {
  scripts({ typecheck: "bun change.mjs", test: "bun pass.mjs" })
  write("change.mjs", "import {writeFileSync} from 'node:fs';writeFileSync('pnpm-lock.yaml','')")
  await expect(verifyScripts(root, undefined, true, config())).rejects.toThrow("configuração mudou")
  expect(rows.map((r) => r.status)).toEqual(["passed", "blocked"])
})
test("cancelamento antes da execução não cria um processo", async () => {
  scripts({ test: "bun fail.mjs" })
  await expect(verifyScripts(root, AbortSignal.abort(Error("cancelado")), true, config())).rejects.toThrow("cancelado")
  expect(rows).toEqual([])
})
