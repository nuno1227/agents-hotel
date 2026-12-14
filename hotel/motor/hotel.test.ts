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
