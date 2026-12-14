// Keep the original editor and furniture engine. Scope storage and occupancy to this floor.
// This embedded room uses the Hotel's own release notes.
localStorage.setItem("gambiarra-agent:seen","0.7.5");
const floor = new URLSearchParams(location.search).get("floor");
const css=document.createElement("style");
css.textContent=".absolute.left-10.bottom-76.z-30,.absolute.left-10.right-10.bottom-10.z-30:has(.pixel-panel){display:none!important}";
css.textContent+=`
:root[data-theme] .pixel-panel{border-radius:14px;border-width:1px;box-shadow:0 5px 18px #10193222}
:root[data-theme] .pixel-panel button{border-radius:8px}
:root[data-theme=light] .pixel-panel{--color-bg:#f6f9ff;--color-border:#c5d4e9;--color-text:#20354f;--color-text-muted:#4d6584;color:#20354f;background:#f6f9ff}
`;
css.textContent+=`
html[data-hotel-kit] .pixel-panel{--color-bg:var(--surface);--color-border:var(--border);--color-text:var(--text);--color-text-muted:var(--muted);color:var(--text);background:var(--surface);border-color:var(--border)}
`;
document.head.append(css);
window.addEventListener("message",event=>{
  if(event.data?.type==="agentCreated"){
    const profile=parent.hotelProfiles?.[floor];
    if(profile)event.data.palette=profile.palette;
  }
},true);
const baseFetch=window.fetch.bind(window);
window.fetch=async (url,opts={})=>{
  if(url==="/layout")return baseFetch("/andar",{...opts,headers:{...opts.headers,"X-Sala":floor}});
  if(url==="/sessoes")return Response.json(parent.hotelGuests(floor));
  if(url==="/prompt"){
    const {session,message}=JSON.parse(opts.body);
    try{return Response.json(await parent.hotelPrompt(floor,session,message))}
    catch(e){return Response.json({error:e.message},{status:400})}
  }
  return baseFetch(url,opts);
};
window.addEventListener("ga-sessions",e=>{window.hotelAgents=e.detail});


window.addEventListener("ga-agent-select",e=>{
  const agent=window.hotelAgents?.find(a=>a.agentId===e.detail);
  if(agent){
    const doc=parent.document,team=doc.getElementById("exec-team");
    team.value=["lobby","maestro"].includes(floor)?"__chefe__":"@"+floor;
    const mode=doc.getElementById("exec-mode");
    if(!["lobby","maestro","engenheiro"].includes(floor)&&parent.hotelProfiles?.[floor]?.role!=="engenheiro")mode.value="read";
    mode.dispatchEvent(new Event("change"));
    if(agent.target)parent.hotelSelect(agent.target);
    doc.getElementById("exec-prompt").focus();
  }
});
