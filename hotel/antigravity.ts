import {createInterface} from "node:readline"
import {spawn,execFile} from "node:child_process"
import {promisify} from "node:util"

export function catalog(stdout:string){
  const names:Record<string,string>={}
  for(const line of stdout.split(/\r?\n/)){
    const match=/^([a-zA-Z0-9_.:-]+)\t+(.+)$/.exec(line.trim())
    if(match) names["antigravity/"+match[1]]=match[2].trim()
  }
  if(!Object.keys(names).length) throw Error("Nenhum modelo retornado por agy models. Confira o login do Antigravity.")
  return names
}

export async function discover(exe:string){
  const result=await promisify(execFile)(exe,["models"],{windowsHide:true,timeout:30000,encoding:"utf8"})
  return catalog(result.stdout)
}

type Options={
  exe:string;cwd:string;model:string;signal:AbortSignal;edit:boolean;
  parts:{type:string;text?:string;url?:string;mime?:string}[];
  system:string; progress:(parts:any[])=>void
}

// Each Hotel job owns a separate ACP worker, including cancellation and tool requests.
export async function runAntigravity(opts:Options){
  opts.signal.throwIfAborted()
  if(!/^antigravity\/[\w.:-]+$/.test(opts.model))throw Error("Selecione um modelo do Antigravity.")
  const modelId=opts.model.slice("antigravity/".length)
  const child=spawn(opts.exe,["acp","--stdio","--sandbox"],{cwd:opts.cwd,windowsHide:true,stdio:["pipe","pipe","ignore"]})
  const closed=new Promise<void>(resolve=>child.once("close",()=>resolve()))
  const lines=createInterface({input:child.stdout})
  let seq=0,sessionId="",text="",failure:Error|undefined
  const tools=new Map<string,any>()
  let pending:{id:number;resolve:(value:any)=>void;reject:(e:Error)=>void}|undefined
  function fail(e:Error){
    failure??=e
    pending?.reject(failure)
    pending=undefined
  }
  function send(body:any){child.stdin.write(JSON.stringify({jsonrpc:"2.0",...body})+"\n")}
  function rpc(method:string,params:any,timeout=30000){
    if(failure)throw failure
    return new Promise<any>((resolve,reject)=>{
      const id=++seq
      const timer=setTimeout(()=>fail(Error("Tempo esgotado no Antigravity · "+method)),timeout)
      pending={id,resolve:v=>{clearTimeout(timer);resolve(v)},reject:e=>{clearTimeout(timer);reject(e)}}
      send({id,method,params})
    })
  }
  function cancel(){
    if(sessionId&&!child.stdin.destroyed)send({method:"session/cancel",params:{sessionId}})
    fail(Error("Pedido cancelado"))
  }
  child.once("error",fail)
  child.stdin.on("error",fail)
  child.once("close",()=>fail(Error("Antigravity encerrou a conexão. Confira agy login e agy models.")))
  opts.signal.addEventListener("abort",cancel,{once:true})
  lines.on("line",line=>{
    let m
    try{m=JSON.parse(line)}catch{return}
    if(m.method && m.id!=null){
      // Never auto-grant commands, access outside the workspace or elevated permissions.
      if(m.method==="session/request_permission")send({id:m.id,result:{outcome:{outcome:"cancelled"}}})
      else send({id:m.id,error:{code:-32601,message:"Unsupported client request"}})
      return
    }
    if(m.method==="session/update"&&m.params?.sessionId===sessionId){
      const u=m.params.update
      if(u?.sessionUpdate==="agent_message_chunk" && u.content?.type==="text")text+=u.content.text
      else if(u?.sessionUpdate==="tool_call"||u?.sessionUpdate==="tool_call_update"){
        const prev=tools.get(u.toolCallId)
        tools.set(u.toolCallId,{type:"tool",tool:u.title||prev?.tool||u.kind||"Antigravity",state:{status:u.status||"running"}})
      }else return
      opts.progress([...tools.values(),{type:"text",text}])
    }
    if(pending&&m.id===pending.id){
      const reply=pending
      pending=undefined
      if(m.error)reply.reject(Error("Antigravity · "+m.error.message))
      else reply.resolve(m.result)
    }
  })
  try{
    await rpc("initialize",{protocolVersion:1,clientCapabilities:{},clientInfo:{name:"agents-hotel",version:"0.8.1"}})
    const session=await rpc("session/new",{cwd:opts.cwd,mcpServers:[]})
    sessionId=session.sessionId
    if(!sessionId||!session.models?.availableModels?.some((m:any)=>m.modelId===modelId))
      throw Error("Modelo indisponível na sessão Antigravity. Atualize a lista.")
    await rpc("session/set_model",{sessionId,modelId})
    await rpc("session/set_mode",{sessionId,modeId:opts.edit?"accept-edits":"plan"})
    const prompt=opts.parts.map(p=>p.type==="text"?{type:"text",text:[opts.system,
      opts.edit?"Edite somente arquivos do projeto. Não execute comandos.":"Somente análise. Não edite arquivos nem execute comandos.",p.text].filter(Boolean).join("\n\n")}:
      {type:"image",mimeType:p.mime,data:p.url?.split(",")[1]})
    const result=await rpc("session/prompt",{sessionId,prompt},1200000)
    if(result?.stopReason!=="end_turn"||!text.trim())throw Error("Resposta incompleta do Antigravity · "+result?.stopReason)
    return {info:{tokens:{input:result.usage?.inputTokens??0,output:result.usage?.outputTokens??0}},parts:[...tools.values(),{type:"text",text}]}
  }finally{
    opts.signal.removeEventListener("abort",cancel)
    lines.close()
    child.stdin.end()
    if(child.exitCode===null)child.kill()
    await closed
  }
}
