import { expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { runInNewContext } from "node:vm"
import { preferences } from "./preferences"

test("Automático respeita a fonte, o preço conhecido e a escolha manual", () => {
  const folder = mkdtempSync(join(tmpdir(), "desk-"))
  try {
    const prefs = preferences(folder)
    const models = ["other/mini", "agy/mini", "agy/flash"]
    prefs.save({ provider: "agy", smart: true, tiers: { revisor: "agy/mini" } }, models)
    const body = { model: "", prompt: "Ajuste o texto do botão", reviewModels: [] }
    prefs.route(body, models, { "agy/mini": 10, "agy/flash": 1 })
    expect(body.model).toBe("agy/flash")
    expect(body.reviewModels).toEqual(["agy/mini"])
    body.model = "agy/mini"
    prefs.route(body, models)
    expect(body.model).toBe("agy/mini")
    expect(() => prefs.route({ ...body, model: "other/mini" }, models)).toThrow()
    const tiers = { simples: "agy/mini", intermediario: "agy/mini", complexo: "agy/mini" }
    prefs.save({ provider: "agy", smart: true, tiers }, models)
    expect(() => prefs.route({ ...body, model: "" }, ["agy/flash"])).toThrow()
    prefs.save({ provider: "agy", smart: true, tiers: { ...tiers, reserva: "agy/flash" } }, models)
    body.model = ""
    prefs.route(body, ["agy/flash"])
    expect(body.model).toBe("agy/flash")
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})

test("O editor entrega uma seleção após o painel carregar e não autoriza comandos por notificação", async () => {
  const api: any = {},
    messages: any[] = [],
    notices: string[] = []
  let select: any, receive: any
  const vscode = {
    commands: {
      registerCommand: (_: string, cb: any) => {
        select = cb
      },
      executeCommand: () => {},
    },
    workspace: { getWorkspaceFolder: () => ({ uri: { fsPath: tmpdir() } }) },
    window: {
      activeTextEditor: {
        document: { uri: { scheme: "file", fsPath: join(tmpdir(), "demo.ts") }, getText: () => "unsaved" },
        selection: { start: { line: 4 }, end: { line: 7, character: 0 } },
      },
      showInformationMessage: (message: string) => notices.push(message),
    },
  }
  runInNewContext(readFileSync(join(import.meta.dir, "../ide/bridge.js"), "utf8"), {
    exports: api,
    require: (name: string) => (name === "vscode" ? vscode : require(name)),
  })
  const mount = api.bridge({ subscriptions: [] })
  await select()
  const webview = {
    postMessage: async (data: any) => {
      messages.push(data)
      return true
    },
    onDidReceiveMessage: (cb: any) => {
      receive = cb
    },
  }
  mount({ webview, onDidDispose: () => {} }, "http://127.0.0.1:9000", "nonce")
  expect(messages).toHaveLength(0)
  await receive({ kind: "ready" })
  await receive({ kind: "ready" })
  expect(messages).toEqual([
    { kind: "selection", project: tmpdir(), file: "demo.ts", first: 5, last: 7, text: "unsaved" },
  ])
  await receive({ kind: "permission" })
  await receive({ kind: "allow" })
  expect(notices).toHaveLength(1)
  expect(messages).toHaveLength(1)
})
