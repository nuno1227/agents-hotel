import { test, expect } from "bun:test"
import { conectar } from "./hotel"
import { mkdtempSync, rmSync, mkdirSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

test("Hotel usa a API do hospedeiro sem CLI e preserva a conversa principal", async () => {
  const root = mkdtempSync(join(tmpdir(), "gambiarra-"))
  const project = join(root, "projeto")
  mkdirSync(project)
  try {
    const calls: string[] = []
    const api = conectar({
      dataDir: root, selectProject: async () => project,
      snapshot: async () => ({rows: [], models: ["local/teste"]}),
      sessions: {parent: async () => "pai", child: async j => j.parentID + "/" + j.agent},
      execute: async j => {
        calls.push(j.sessionID!)
        return {text:j.agent === "torre-revisor" ? "Parecer: APROVADO" : "ok", input:1, output:1, cost:0}
      }
    })
    await api("POST","project",{path:project})
    await api("POST","teams",{name:"qa",roles:["engenheiro","revisor"],deps:{engenheiro:[],revisor:["engenheiro"]}})
    await expect(api("POST","run",{project:"outra"})).rejects.toThrow("projeto mudou")
    await api("POST","/_larpcode/torre/run",{project,team:"qa",mode:"edit",prompt:"Teste",model:"local/teste"})
    for(let i=0;i<100;i++) {
      const s = await api("GET","state") as any
      if(!s.graph_runs[0]?.active) {
        expect(s.graph_runs[0].error).toBeNull()
        break
      }
      await Bun.sleep(25)
    }
    expect(calls).toEqual(["pai/torre-engenheiro","pai/torre-revisor"])
  } finally { rmSync(root, {recursive:true,force:true}) }
})


test.skipIf(process.platform !== "win32")("reabrir a IDE com outra caixa na unidade recupera tarefas e memória do projeto certo", async () => {
  const { TorreManager, appendMemory } = await import("./torre-engine")
  const { writeFileSync } = await import("node:fs")
  const { createHash } = await import("node:crypto")
  const root = mkdtempSync(join(tmpdir(), "hotel-reopen-"))
  try {
    const project = join(root, "Portfolio")
    mkdirSync(project)
    const old = project[0].toLowerCase() + project.slice(1)
    const runs = join(root, "torre", "runs")
    mkdirSync(runs, {recursive:true})
    for (const [id, dir] of [["old",old], ["other",project+"-other"]]) {
      writeFileSync(join(runs, id+".json"), JSON.stringify({id,project:dir,active:false,steps:{}}))
    }
    const key = createHash("sha1").update(old).digest("hex").slice(0,12)
    const memory = join(root, "torre", "memory", key)
    mkdirSync(memory, {recursive:true})
    writeFileSync(join(memory,"analista.md"), "## histórico antigo")
    const hotel = new TorreManager(root, undefined, {initialProject:project})
    const state = hotel.statePayload([], [])
    expect(state.graph_runs.map(r => r.id)).toEqual(["old"])
    expect(state.memory.analista).toEqual(["histórico antigo"])
    appendMemory(hotel.memoryDir, hotel.getProject(), "analista", "outra etapa", "ok")
    expect(hotel.statePayload([], []).memory.analista).toHaveLength(2)
  } finally {
    rmSync(root, {recursive:true, force:true})
  }
})
