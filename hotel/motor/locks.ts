import {Database} from "bun:sqlite"
import {createHash, randomUUID} from "node:crypto"
import {realpathSync} from "node:fs"
import {tmpdir} from "node:os"
import {join, resolve} from "node:path"

function identity(path:string){
  const canonical=process.platform==="win32"?path.toLowerCase():path
  return createHash("sha256").update(canonical).digest("hex")
}

// Coordinate independent IDE hosts. Store only hashes in the shared temp registry.
export function claimFiles(root:string, files:Iterable<string>){
  const db=new Database(join(tmpdir(),"agents-hotel-writers.sqlite"))
  const owner=randomUUID()
  const base=realpathSync.native(root)
  const targets=new Map([[identity(base),"pasta do projeto"]])
  for(const file of files)targets.set(identity(resolve(base,file)),file)
  try{
    db.exec("PRAGMA busy_timeout=3000")
    db.exec("CREATE TABLE IF NOT EXISTS claims (target TEXT PRIMARY KEY, owner TEXT, pid INTEGER)")
    const reserve=db.transaction(()=>{
      const rows=db.query("SELECT DISTINCT pid FROM claims").all() as {pid:number}[]
      for(const row of rows){
        try{process.kill(row.pid,0)}
        catch(error:any){
          if(error.code==="ESRCH")db.query("DELETE FROM claims WHERE pid=?").run(row.pid)
        }
      }
      const insert=db.query("INSERT OR IGNORE INTO claims VALUES(?,?,?)")
      for(const [target,label] of targets){
        if(!insert.run(target,owner,process.pid).changes)
          throw Error("Outra execução do Hotel está editando "+label+". Aguarde o fim dessa etapa.")
      }
    })
    reserve.immediate()
  }catch(error){
    db.close()
    throw error
  }
  return ()=>{
    try{db.query("DELETE FROM claims WHERE owner=?").run(owner)}
    finally{db.close()}
  }
}
