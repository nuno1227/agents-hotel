import { test, expect } from "bun:test"
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { claimWriter } from "./motor/locks"
import { withVaultDefault } from "./obsidian"
import { catalog, runAntigravity } from "./antigravity"

test("O catálogo usa apenas os IDs tabulados pelo Antigravity", () => {
  expect(catalog("Fetching available models...\r\nmodel-a\tModelo A\r\nmodel-b\tModelo B")).toEqual({
    "antigravity/model-a": "Modelo A",
    "antigravity/model-b": "Modelo B",
  })
  expect(() => catalog("Login required")).toThrow()
})

const fixture = `
import {createInterface} from "node:readline"
let mode="",model="",promptId
function emit(body){console.log(JSON.stringify({jsonrpc:"2.0",...body}))}
for await(const line of createInterface({input:process.stdin})){
 const {id,method,params,result}=JSON.parse(line)
 if(method==="initialize")emit({id,result:{protocolVersion:1}})
 if(method==="session/new")emit({id,result:{sessionId:"demo",models:{availableModels:[{modelId:"demo"}]}}})
 if(method==="session/set_model"){model=params.modelId;emit({id,result:{}})}
 if(method==="session/set_mode"){mode=params.modeId;emit({id,result:{}})}
 if(method==="session/prompt"){
   promptId=id
   if(process.argv.includes("--add-dir")){
     const text=params.prompt[0].text
     if(!text.includes(mode==="accept-edits"?"registre automaticamente":"somente para leitura")||!text.includes("30-Projetos"))
       throw Error("Instruções de memória incorretas")
   }
   if(mode==="accept-edits")emit({method:"session/update",params:{sessionId:"demo",update:{
     sessionUpdate:"tool_call_update",toolCallId:"write",kind:"edit",status:"completed",
     rawInput:{Path:"C:/projeto/recado.txt"},locations:[{path:"/C:/projeto/recado.txt"}]
   }}})
   emit({method:"session/update",params:{sessionId:"other",update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text:"other"}}}})
   emit({method:"session/update",params:{sessionId:"demo",update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text:model+" "+mode}}}})
   emit({id:74,method:"session/request_permission",params:{sessionId:"demo",
     toolCall:{toolCallId:"cmd",kind:"execute",rawInput:{command:"bun test"}},
     options:[{kind:"allow_always",optionId:"forever"},{kind:"allow_once",optionId:"once"}]}})
 }
 if(id===74 && result?.outcome?.outcome==="selected"){
   emit({method:"session/update",params:{sessionId:"demo",update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text:" "+result.outcome.optionId}}}})
   emit({id:promptId,result:{stopReason:"end_turn"}})
 }
 if(id===74 && result?.outcome?.outcome==="cancelled")emit({id:promptId,result:{stopReason:"end_turn",usage:{inputTokens:2,outputTokens:1}}})
}
`
for (const edit of [false, true])
  test("ACP respeita o modelo, a sala e as permissões · edit=" + edit, async () => {
    const cwd = mkdtempSync(join(tmpdir(), "hotel-test-"))
    try {
      writeFileSync(join(cwd, "acp.ts"), fixture)
      const ctrl = new AbortController()
      const opts = {
        cwd,
        exe: process.execPath,
        model: "antigravity/demo",
        signal: ctrl.signal,
        edit,
        parts: [{ type: "text", text: "teste" }],
        system: "",
        progress: () => {},
      }
      const answer = await runAntigravity(opts)
      expect(answer.parts.at(-1).text).toBe(edit ? "demo accept-edits" : "demo plan")
      if (edit)
        expect(answer.parts.find((part) => part.type === "tool")?.writtenPaths).toEqual(["C:/projeto/recado.txt"])
      expect(answer.info.tokens).toEqual({ input: 2, output: 1 })
      const auto = await runAntigravity({ ...opts, autoVault: true, extraDir: cwd })
      expect(auto.parts.at(-1).text).toBe(edit ? "demo accept-edits" : "demo plan")
      const requests: string[] = []
      const approved = await runAntigravity({
        ...opts,
        confirmCommand: async (details) => {
          requests.push(JSON.parse(details).command)
          return true
        },
      })
      expect(requests).toEqual(edit ? ["bun test"] : [])
      expect(approved.parts.at(-1).text).toBe(edit ? "demo accept-edits once" : "demo plan")
      const denied = await runAntigravity({ ...opts, confirmCommand: async () => false })
      expect(denied.parts.at(-1).text).toBe(answer.parts.at(-1).text)
      await expect(runAntigravity({ ...opts, model: "opencode/demo" })).rejects.toThrow()
      await expect(runAntigravity({ ...opts, model: "antigravity/missing" })).rejects.toThrow("indisponível")
      await expect(runAntigravity({ ...opts, progress: () => ctrl.abort() })).rejects.toThrow("cancelado")
    } finally {
      rmSync(cwd, { recursive: true, force: true, maxRetries: 5 })
    }
  })

test("o Vault compartilhado enfileira edições de projetos distintos e permite cancelar", async () => {
  const dir = mkdtempSync(join(tmpdir(), "vault-queue-"))
  const [a, b, v] = ["a", "b", "v"].map((k) => join(dir, k))
  for (const p of [a, b, v]) mkdirSync(p)
  const controller = new AbortController()
  const wait: string[] = []
  const open = (path: string) => claimWriter(path, v, controller.signal, (msg) => wait.push(msg))
  let release = await open(a)
  try {
    await expect(open(a)).rejects.toThrow("sobreposta")
    const next = open(b)
    expect(wait).toHaveLength(1)
    release()
    release = () => {}
    const done = await next
    try {
      const pending = open(a)
      controller.abort()
      await expect(pending).rejects.toThrow()
    } finally {
      done()
    }
  } finally {
    release()
    rmSync(dir, { force: true, recursive: true })
  }
})

test("padrão do Antigravity herda configuração local e respeita opt-out", () => {
  const data = mkdtempSync(join(tmpdir(), "hotel-default-"))
  try {
    expect(withVaultDefault(data, {})).toEqual({})
    writeFileSync(join(data, "obsidian.json"), JSON.stringify({ mode: "write" }))
    expect(withVaultDefault(data, { draft: "rascunho" })).toEqual({ draft: "rascunho", extraFolder: "auto" })
    for (const extraFolder of ["", "vault", "documents", "home"])
      expect(withVaultDefault(data, { extraFolder })).toEqual({ extraFolder })
  } finally {
    rmSync(data, { force: true, recursive: true })
  }
})
