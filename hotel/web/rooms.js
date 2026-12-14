export function setupRooms(office,getState,send,select){
  const room=document.getElementById("hotel-room"), selector=document.getElementById("hotel-floor");
  selector.onchange=()=>office.onEnterFloor(selector.value||null);
  window.hotelGuests=role=>{
    const state=getState(),name=state.floors[role]?.[0]||role;
    const members=office.sessions.filter(s=>office.groupOf(s)===role);
    const active=members.filter(s=>s.status==="trabalhando");
    return (active.length?active:[members[0]||{}]).map((s,i)=>({
      target:s.id,source:state.hotel?.profiles[role]?.name||name,session:"desktop:"+role+":"+i,id:[s.id,s.status,s.tool].join(":")||"idle",
      tool:s.tool||"Read",activity:s.status==="trabalhando"?"inicio":"repouso",
      promptable:true,promptHint:"Novo pedido para esta sala",cwd:state.project,at:Date.now()
    }));
  };
  window.hotelPrompt=(role,session,message)=>{
    if(role!==office.role)throw Error("Sala alterada");
    return send(role,message);
  };
  window.hotelSelect=id=>{if(id)select(id)};
  return role=>{
    const state=getState();
    const labels=JSON.stringify(state.floors);
    if(selector.dataset.labels!==labels){
      selector.dataset.labels=labels;
      selector.replaceChildren();
      selector.add(new Option("Prédio",""));
      for(const [id,[label]] of Object.entries(state.floors))selector.add(new Option(label,id));
    }
    selector.value=role||"";
    const key=role ? JSON.stringify([state.project,role]) : "";
    if(room.dataset.key===key)return;
    room.dataset.key=key;
    room.hidden=!role;
    document.getElementById("office-canvas").hidden=!!role;
    document.querySelector(".office-zoom").style.display=role?"none":"";
    room.src=role?"/sala?floor="+encodeURIComponent(role)+location.hash:"about:blank";
  };
}
