import { test, expect } from "bun:test"
import { conectar } from "./hotel"
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync } from "node:fs"
import { chooseModel, newRun, TorreManager, loadTeam } from "./torre-engine"
import { tmpdir } from "node:os"
import { join } from "node:path"

test("modelo usa perfil de complexidade e custo entre os disponíveis", () => {
  const pool = ["local/embed","local/pro","local/mini","local/flash"]
  expect(chooseModel("Mude a cor do título", pool, {"local/flash":1,"local/mini":3})).toBe("local/flash")
  expect(chooseModel("Migração do banco de dados", pool)).toBe("local/pro")
  expect(chooseModel("Leia", ["local/embed"])).toBe("")
})

test("fila manual e execução interrompida exigem confirmação e perdem as autorizações", async () => {
  const root = mkdtempSync(join(tmpdir(),"hotel-resume-"))
  const project = join(root,"app")
  mkdirSync(project)
  const calls: any[] = []
  let available = false
  const host = {
    dataDir:root, selectProject:async (p:string)=>p, snapshot:async ()=>({rows:[],models:["local/teste"]}),
    availableModel:(id:string)=>available && id==="local/teste",
    sessions:{parent:async()=>"novo",child:async(job:any)=>job.parentID+"/filho"},
    execute:async(job:any)=>{ calls.push(job); return {text:"ok",input:0,output:0,cost:0} },
  }
  try {
    const manager = new TorreManager(root,undefined,{initialProject:project})
    const abandoned = newRun(project, loadTeam(project,"@engenheiro"), "Editar", "local/teste",{mode:"edit"})
    abandoned.parentSessionID = "expirado"
    abandoned.steps.engenheiro.status = "running"
    mkdirSync(manager.runsDir,{recursive:true})
    writeFileSync(join(manager.runsDir,abandoned.id+".json"),JSON.stringify(abandoned))
    const pending = { ...abandoned, id:"fila", mode:"read", prompt:"Analisar", terminal:true, integration:"auto" }
    writeFileSync(join(root,"torre","agenda.json"),JSON.stringify({tasks:[],pending:[pending]}))
    const api = conectar(host, project)
    const state = async()=>await api("GET","state") as any
    expect((await state()).recovery).toHaveLength(2)
    expect((await state()).graph_runs[0].steps.engenheiro.status).toBe("interrupted")
    expect(calls).toHaveLength(0)
    const recover = (id:string,dir=project)=>api("POST","queue/recover",{project:dir,id})
    await expect(recover("fila",root)).rejects.toThrow("Projeto")
    await expect(recover("fila")).rejects.toThrow("Modelo")
    available = true
    const profile = join(project,"opencode.json")
    writeFileSync(profile,JSON.stringify({agent:{"torre-engenheiro":{model:"local/expirado"}}}))
    await expect(recover("fila")).rejects.toThrow("Modelo")
    expect((await state()).recovery).toHaveLength(2)
    expect(calls).toHaveLength(0)
    writeFileSync(profile,"{}")
    await recover("fila")
    await expect(recover("fila")).rejects.toThrow("pendente")
    await recover(abandoned.id)
    const wait = async()=> {
      for (let i=0;i<100 && (await state()).graph_runs.some((r:any)=>r.active);i++) await Bun.sleep(20)
    }
    await wait()
    expect(calls.map(job=>job.permissions.edit)).toEqual(["deny","allow"])
    expect(calls.every(job=>!job.terminal && job.permissions.bash==="deny")).toBe(true)
    expect((await state()).recovery).toEqual([])
    const restarted = conectar({...host,sessions:{...host.sessions,parent:async()=>"outro"}},project)
    const run = (await state()).graph_runs.find((r:any)=>r.mode==="read")
    await restarted("POST","graph/retry",{id:run.id,role:"engenheiro"})
    for(let i=0;i<100 && (await restarted("GET","state") as any).graph_runs.some((r:any)=>r.active);i++) await Bun.sleep(20)
    expect(calls.at(-1).sessionID).toBe("outro/filho")
  } finally {rmSync(root,{recursive:true,force:true})}
})

test("repetir revisão valida o perfil, descarta o alternativo indisponível e mantém o parecer pendente", async () => {
  const root = mkdtempSync(join(tmpdir(),"hotel-retry-"))
  const project = join(root,"app")
  mkdirSync(project)
  try {
    const calls:string[] = []
    let parents = 0
    const api = conectar({
      dataDir:root, selectProject:async p=>p, snapshot:async ()=>({rows:[],models:[]}),
      availableModel:id=>id==="local/base",
      sessions:{parent:async()=>String(++parents),child:async j=>j.agent},
      execute:async job=>{
        calls.push(job.model)
        return {text:"Parecer: CORRIGIR\nPENDÊNCIA EXTERNA: Conferir no celular",input:1,output:1,cost:0}
      },
    },project)
    const run = newRun(project,{name:"qa",roles:["engenheiro","revisor"],deps:{engenheiro:[],revisor:["engenheiro"]},
      waves:[["engenheiro"],["revisor"]]},"Editar","local/base",{mode:"edit"})
    run.active=false
    run.reviewModels=["local/expirado"]
    run.steps.engenheiro.status=run.steps.revisor.status="done"
    run.steps.revisor.verdict="approve"
    const runs = join(root,"torre","runs")
    mkdirSync(runs,{recursive:true})
    writeFileSync(join(runs,run.id+".json"),JSON.stringify(run))
    const retry = ()=>api("POST","graph/retry",{id:run.id,role:"revisor"})
    const profile = join(project,"opencode.json")
    writeFileSync(profile,JSON.stringify({agent:{"torre-revisor":{model:"local/expirado"}}}))
    await expect(retry()).rejects.toThrow("Modelo")
    expect(parents).toBe(0)
    writeFileSync(profile,"{}")
    await retry()
    const result = async()=>(await api("GET","state") as any).graph_runs[0]
    for(let i=0;i<100 && (await result()).active;i++) await Bun.sleep(20)
    const updated=await result()
    expect(updated.steps.revisor.verdict).toBe("fix")
    expect(updated.review_history.at(-1).verdict).toBe("fix")
    expect(updated.error).toContain("Conferir no celular")
    expect(calls).toEqual(["local/base"])
    expect(updated.reviewModels).toEqual([])
  } finally {rmSync(root,{recursive:true,force:true})}
})

test("alternativa concluída na tentativa anterior não remove o novo pedido recuperado da fila", async () => {
  const root = mkdtempSync(join(tmpdir(),"hotel-bestof-"))
  const project = join(root,"app")
  mkdirSync(project)
  try {
    const manager = new TorreManager(root,undefined,{initialProject:project})
    mkdirSync(manager.runsDir,{recursive:true})
    for (const index of [1,2]) {
      const run = newRun(project,loadTeam(project,"@engenheiro"),"Proposta","local/base",{mode:"propose"})
      run.requestId="anterior"
      run.variant={index,count:2,group:"grupo",base:"",focus:""}
      run.active=index===2
      if (!run.active) run.finished_at=Date.now()/1000
      writeFileSync(join(manager.runsDir,run.id+".json"),JSON.stringify(run))
    }
    manager.restoreAgenda()
    let release!:()=>void
    const waiting = new Promise<void>(resolve=>{release=resolve})
    manager.native=Object.assign(async(job:any)=>{
      job.opened("ocupado")
      await waiting
      return {text:"ok",input:1,output:1,cost:0}
    },{portable:true})
    manager.startRun({team:"@analista",mode:"edit",prompt:"Ocupado"})
    const queued=manager.recover("anterior")
    const restored=new TorreManager(root,undefined,{initialProject:project})
    restored.restoreAgenda()
    const items=restored.statePayload([],[]).recovery.filter(item=>item.prompt==="Proposta")
    manager.removeQueued(queued.id)
    release()
    for(let i=0;i<100 && manager.graphHistory(project).some(run=>run.active);i++) await Bun.sleep(20)
    expect(queued.id).not.toBe("anterior")
    expect(items).toHaveLength(1)
    expect(items[0].bestOf).toBe(2)
    expect(items[0].id).toBe(queued.id)
  } finally {rmSync(root,{recursive:true,force:true})}
})

test("prévia, fila persistida, edição exclusiva, diff da etapa e parecer repetido", async () => {
  const root = mkdtempSync(join(tmpdir(),"hotel-diff-"))
  const project = join(root,"app")
  mkdirSync(project)
  try {
    const file = join(project,"index.txt")
    writeFileSync(file,"alteração anterior\nantes\n")
    writeFileSync(join(project,"outro.txt"),"não incluir")
    const calls:string[] = []
    const api = conectar({
      dataDir:root, selectProject:async p=>p, snapshot:async ()=>({rows:[],models:[]}),
      sessions:{parent:async()=>"p",child:async j=>j.agent},
      execute:async job=>{
        calls.push(job.agent)
        if (job.agent==="torre-engenheiro") {
          writeFileSync(file,"alteração anterior\ndepois\n")
          writeFileSync(join(project,".env"),"NAO_MOSTRAR")
        }
        return {text:job.agent==="torre-revisor"?"Parecer: CORRIGIR\nFalta um teste":"ok",input:1,output:1,cost:0}
      },
    },project)
    await api("POST","teams",{name:"qa",roles:["engenheiro","revisor"],deps:{engenheiro:[],revisor:["engenheiro"]}})
    const body={project,team:"qa",prompt:"Editar",mode:"edit"}
    expect((await api("POST","preview",body) as any).roles).toEqual(["engenheiro","revisor"])
    expect(calls).toHaveLength(0)
    await api("POST","run",body)
    await expect(api("POST","run",body)).rejects.toThrow("já está")
    const queued:any=await api("POST","run",{...body,prompt:"Outro"})
    expect(JSON.parse(readFileSync(join(root,"torre","agenda.json"),"utf8")).pending[0].prompt).toBe("Outro")
    await api("POST","queue/remove",{id:queued.run.id})
    for(let i=0;i<200 && (await api("GET","state") as any).graph_runs[0].active;i++) await Bun.sleep(20)
    const run = (await api("GET","state") as any).graph_runs[0]
    expect(run.error).toContain("mesmo parecer")
    expect(calls).toEqual(["torre-engenheiro","torre-revisor","torre-engenheiro","torre-revisor"])
    const changes=run.steps.engenheiro.changes
    expect(changes.map((c:any)=>c.path)).toEqual(["index.txt"])
    expect(changes[0].diff).toContain("+depois")
    expect(changes[0].diff).not.toContain("anterior")
  } finally {rmSync(root,{recursive:true,force:true})}
})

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
