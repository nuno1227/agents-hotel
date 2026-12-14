export function setupRooms(office,getState,send,select){
  const room=document.getElementById("hotel-room"), selector=document.getElementById("hotel-floor");
  selector.onchange=()=>office.onEnterFloor(selector.value||null);
  window.hotelGuests=role=>{
    const state=getState(),name=state.floors[role]?.[0]||role;
    const members=office.sessions.filter(s=>office.groupOf(s)===role);
    const active=members.filter(s=>s.status==="trabalhando");
    // Use existing guests only. More recent sessions keep their place while teammates work.
    const guests=[...active,...members.filter(s=>s.status!=="trabalhando")].slice(0,Math.max(4,active.length));
    if(!guests.length)guests.push({});
    return guests.map((s,i)=>{
      const mood=office.activity(s,role);
      return {
        target:s.id,source:state.hotel?.profiles[role]?.name||name,session:"desktop:"+role+":"+i,id:[s.id,s.status,s.tool,mood].join(":"),
        tool:s.tool||(mood==="code"?"Edit":"Read"),activity:s.status==="trabalhando"?"inicio":"repouso",
        errorAt:mood==="error" ? Date.now() : undefined,
        promptable:true,promptHint:"Novo pedido para esta sala",cwd:state.project,at:Date.now()
      };
    });
  };
  window.hotelPrompt=(role,session,message)=>{
    if(role!==office.role)throw Error("Sala alterada");
    return send(role,message);
  };
  window.hotelSelect=id=>{if(id)select(id)};
  const canvas=document.getElementById("office-canvas");
  let previous=null, transition;
  function reveal(target,from,origin) {
    transition?.cancel();
    if (office.still) return;
    target.style.transformOrigin=origin;
    transition=target.animate([{transform:from,opacity:.35},{transform:"none",opacity:1}],
      {duration:360,easing:"cubic-bezier(.2,.75,.25,1)"});
  }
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
    canvas.hidden=!!role;
    document.querySelector(".office-zoom").style.display=role?"none":"";
    const from=previous;
    previous=role;
    const floor=office.hitboxes.find(hit=>hit.kind==="floor"&&hit.id===(role||from));
    const origin=floor ? (floor.x+floor.w*.65)+"px "+(floor.y+floor.h/2)+"px" : "center";
    room.style.animation="none";
    room.onload=()=>{
      if (!role || previous!==role) return;
      const direction=Number(office.floorNumber(role))>Number(office.floorNumber(from))?-1:1;
      reveal(room,from?"translateY("+direction*42+"px)":"scale(.92)",origin);
    };
    room.src=role?"/sala?floor="+encodeURIComponent(role)+location.hash:"about:blank";
    if (!role && from) reveal(canvas,"scale(1.1)",origin);
  };
}
