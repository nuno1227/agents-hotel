import {readFileSync,writeFileSync,renameSync} from "node:fs"
import {join} from "node:path"
import {classify,chooseModel,FLOORS,SPECIALISTS} from "./motor/torre-engine"
export function preferences(dir:string){
 const file=join(dir,"hotel.json")
 let config:any={profiles:{},provider:"",smart:false,tiers:{}}
 try{ config=JSON.parse(readFileSync(file,"utf8")) }catch(e:any){if(e.code!=="ENOENT")throw e}
 return {
  get value(){return config},
  save(body:any,models:string[]){
    const provider=String(body.provider||"")
    const tiers:Record<string,string>={}
    for(const tier of ["simples","intermediario","complexo","revisor","reserva"]){
      const id=body.tiers?.[tier]
      if(id && (!models.includes(id)||provider&&!id.startsWith(provider+"/")))throw Error("Modelo desconectado ou de outra fonte")
      if(id)tiers[tier]=id
    }
    const profiles:Record<string,any>={}
    let count=0
    for(const [id,p] of Object.entries(body.profiles||{}) as [string,any][]){
      if(!Object.hasOwn(FLOORS,id)&&id!=="lobby"&&(!/^extra-[a-z0-9-]{1,32}$/.test(id)||++count>4))throw Error("Andar inválido")
      profiles[id]={name:String(p.name||"").trim().slice(0,28),style:String(p.style||"").trim().slice(0,400),
        role:SPECIALISTS.includes(p.role)?p.role:"analista",palette:Math.max(0,Math.min(5,Number(p.palette)|0))}
    }
    const next={profiles,provider,tiers,smart:!!body.smart}
    writeFileSync(file+".tmp",JSON.stringify(next));renameSync(file+".tmp",file);config=next
  },
  route(body:any,models:string[],costs:Record<string,number>={}){
    const {provider,smart,tiers}=config
    const pool=models.filter(id=>!provider||id.startsWith(provider+"/"))
    const level=classify(String(body.prompt||""))
    if(smart&&!body.model){
      const chosen=tiers[level==="visual"?"intermediario":level]
      if(chosen&&!pool.includes(chosen)&&!pool.includes(tiers.reserva))
        throw Error("O modelo configurado está indisponível. Escolha outro ou configure uma reserva.")
      body.model=chosen?(pool.includes(chosen)?chosen:tiers.reserva):chooseModel(body.prompt||"",pool,costs)
      if(!body.model)throw Error("Nenhum modelo disponível para esta tarefa.")
    }
    if((provider||body.model)&&!pool.includes(body.model))throw Error("Escolha um modelo disponível na fonte selecionada.")
    body.reviewModels=smart&&pool.includes(tiers.revisor)?[tiers.revisor]:[]
  }
 }
}
