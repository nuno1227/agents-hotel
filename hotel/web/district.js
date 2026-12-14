import {world,roster,conference,palettes} from "./life.js";
import {venue,cityBlock,sprite} from "./village.js";
import {ambience,sfx} from "./sfx.js";
const $=id=>document.getElementById(id);
const labels={city:"Cidade",lobby:"Recepção",cafe:"Cafeteria",rest:"Descanso",meeting:"Reunião",style:"Fachada"};
const weather={off:"Céu limpo",rain:"Chuva",fog:"Neblina",stars:"Estrelas"};
const node=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el};
function button(label,click){
  const b=node("button",label);
  b.type="button";b.className="btn-ghost";b.onclick=click;
  return b;
}
export function setupDistrict({office,api,get,flush,apply,poll,selectTask}){
  const dialog=document.createElement("dialog");
  dialog.id="district";
  dialog.setAttribute("aria-label","Cidade do Hotel");
  dialog.innerHTML='<header><strong></strong><small></small><button class="btn-ghost" aria-label="Fechar">×</button></header><nav></nav><div class="skyline"><canvas width="384" height="166" aria-hidden="true"></canvas><div class="lots"></div></div><main></main><footer role="status"></footer>';
  document.body.append(dialog);
  const q=s=>dialog.querySelector(s),main=q("main"),canvas=q("canvas"),ctx=canvas.getContext("2d");
  const backdrop=Object.create(office);
  const nav=q("nav"),buttons={},lots=q(".lots"),message=q("footer");
  let tab="city",project,city=[],page=0,preview,ambient=false,frame,lastKey="",people=[],previousTime=0;
  for(const [id,label] of Object.entries(labels)){
    buttons[id]=button(label,()=>open(id));
    nav.append(buttons[id]);
  }
  function sound(){
    const sky=office.sky;
    ambience(!ambient||document.hidden||!sky?null:sky.weather==="rain"?"rain":sky.day?"day":"night");
  }
  document.addEventListener("visibilitychange",sound);
  $("btn-sound").addEventListener("click",sound);
  function sync(state){
    if(project!==state.project){
      if(dialog.open)dialog.close();
      project=state.project;city=[];page=0;office.pan=null;
    }
    if(state.city)city=state.city;
    if(page>=city.length)page=0;
    office.property=city.find(h=>h.path===project)||{};
    const now=new Date();
    const sky=office.sky=world(now,office.weather,project);
    office.residents=roster(state,now.getTime());
    for(const resident of office.residents){
      const person=office.sessions.find(s=>office.groupOf(s)===resident.id);
      if(person)resident.idx=office.cast.get(person.id)??resident.idx;
    }
    office.meeting=conference(state);
    const text=now.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})+" · "+sky.phase+" · "+weather[sky.weather];
    q("header small").textContent=text;
    $("district-open").title=text+" · Cidade e espaços comuns";
    $("district-open").classList.toggle("discussion",!!office.meeting?.live);
    sound();
    if(dialog.open)refresh();
  }
  function open(id="city"){
    if(!get())return;
    tab=id;lastKey="";preview=null;message.textContent=get().cityWarning||"";
    if(!dialog.open){dialog.showModal();frame=requestAnimationFrame(draw)}
    sync(get());
    buttons[id].scrollIntoView({block:"nearest",inline:"nearest"});
  }
  dialog.onclose=()=>{cancelAnimationFrame(frame);preview=null};
  q("header button").onclick=()=>dialog.close();
  $("district-open").onclick=()=>open();
  const name=h=>h.sign||h.path.split(/[\\/]/).filter(Boolean).pop()||h.path;
  function compose(team){
    dialog.close();
    $("exec-team").value=team;
    if(team.startsWith("@")&&team!=="@engenheiro"&&get().hotel?.profiles?.[team.slice(1)]?.role!=="engenheiro"){
      $("exec-mode").value="read";
      $("exec-mode").dispatchEvent(new Event("change"));
    }
    $("exec-team").dispatchEvent(new Event("change",{bubbles:true}));
    $("exec-team").dispatchEvent(new Event("input",{bubbles:true}));
    $("exec-prompt").focus();
  }
  async function visit(h){
    if(h.path===project){dialog.close();return}
    try{
      const from=project;
      if(!await flush()||from!==project)return;
      const next=await api("/api/project",{method:"POST",body:JSON.stringify({path:h.path})});
      office.enterFloor(null);dialog.close();apply(next);poll();
    }catch(e){message.textContent=e.message}
  }
  canvas.onclick=e=>{
    if(tab!=="city")return;
    const bounds=canvas.getBoundingClientRect();
    const hotels=city.slice(page,page+5);
    const index=(e.clientX-bounds.left)/bounds.width*hotels.length;
    if(Math.abs(index%1-.5)*384/hotels.length<25&&hotels[Math.floor(index)])visit(hotels[Math.floor(index)]);
  };
  function refresh(){
    const state=get(),meeting=office.meeting;
    people=office.residents.filter(p=>tab==="lobby"||tab==="style"?p.id==="maestro":
      tab==="meeting"?meeting?.roles.includes(p.id):p.room===tab);
    // The concierge and barista are scenery. They never create sessions or calls.
    const key=JSON.stringify([tab,page,city,people,state.graph_runs?.[0]?.id,meeting?.run.id,meeting?.title,meeting?.roles,meeting?.run.awaiting?.wave]);
    if(key===lastKey||tab==="style"&&lastKey)return;
    lastKey=key;
    for(const id in buttons)buttons[id].setAttribute("aria-pressed",String(tab===id));
    canvas.style.cursor=tab==="city"?"pointer":"default";
    q("header strong").textContent=tab==="city"?"Vale dos hotéis":labels[tab];
    main.replaceChildren();lots.replaceChildren();
    if(tab==="city"){
      city.slice(page,page+5).forEach((h,i)=>{
        const left=(i+.5)/Math.min(5,city.length-page)*100;
        const b=button(name(h),()=>visit(h));
        b.style.left=left+"%";b.title=h.path;b.setAttribute("aria-current",String(h.path===project));
        lots.append(b);
      });
      if(page)main.append(button("‹ Anteriores",()=>{page-=5;refresh()}));
      main.append(node("small",city.length+" de até 24 projetos recentes · Escolha um hotel para abrir a pasta."));
      if(page+5<city.length)main.append(button("Mais ›",()=>{page+=5;refresh()}));
      main.append(button("Abrir projeto…",()=>{dialog.close();$("btn-project").click()}));
    }else if(tab==="style"){
      preview={...office.property};
      main.innerHTML='<label>Letreiro<input maxlength="16" class="input" placeholder="AGENTS HOTEL"></label><label>Fachada<select class="input"><option value="amber">Âmbar</option><option value="rose">Cereja</option><option value="blue">Safira</option><option value="jade">Jade</option></select></label><label>Decoração<select class="input"><option value="lights">Luzes</option><option value="ivy">Hera</option><option value="flowers">Flores</option><option value="clean">Clássica</option></select></label>';
      const [sign,facade,decor]=main.querySelectorAll("input,select");
      sign.value=preview.sign||"";facade.value=preview.facade||"amber";decor.value=preview.decor||"lights";
      for(const el of [sign,facade,decor])el.oninput=()=>Object.assign(preview,{sign:sign.value,facade:facade.value,decor:decor.value});
      main.append(button("Salvar no projeto",async()=>{
        const from=project;
        try{
          const result=await api("/api/city",{method:"POST",body:JSON.stringify({...preview,project})});
          if(from!==project)return;
          city=result.city;office.property=city[0];office._wake();
          message.textContent="Fachada salva neste computador.";poll();
        }catch(e){message.textContent=e.message}
      }));
    }else if(tab==="lobby"){
      main.append(node("small",state.project_name+" · "+(state.graph_runs||[]).filter(r=>r.active).length+" pedidos em andamento"),
        button("Novo pedido",()=>compose("__chefe__")),button("Entrar na recepção",()=>{dialog.close();office.onEnterFloor("lobby")}));
      if(state.graph_runs?.length)main.append(button("Último pedido",()=>{dialog.close();selectTask(state.graph_runs[0].id)}));
    }else if(tab==="meeting"){
      main.append(node("small",meeting?meeting.title+" · "+meeting.roles.map(r=>state.floors[r]?.[0]||r).join(" → "):"Análise, Arquitetura e Planejamento comparam alternativas sem editar arquivos."));
      if(meeting)main.append(button("Ver pareceres",()=>{dialog.close();selectTask(meeting.run.id)}));
      main.append(button("Preparar reunião",()=>compose("__meeting__")));
      message.textContent="Escreva a pauta e clique em Iniciar. A reunião usa três etapas de IA.";
    }else{
      main.append(node("small",people.length?"Escolha um funcionário para preparar um pedido.":"Ninguém em pausa agora. A equipe volta automaticamente quando há trabalho."));
      for(const p of people)main.append(button(p.name+" · "+p.trait+" · "+p.habit,()=>compose("@"+p.id)));
    }
    if(tab==="rest"||tab==="cafe"){
      const audio=button(ambient?"Desligar ambiente":"Ligar ambiente",()=>{
        ambient=!ambient;if(ambient&&!sfx.isEnabled())$("btn-sound").click();
        sound();lastKey="";refresh();
      });
      main.append(audio);
    }
  }
  function draw(ms){
    if(!dialog.open)return;
    frame=requestAnimationFrame(draw);
    if(ms-previousTime<(office.still?250:65))return;
    previousTime=ms;
    const t=office.still?0:ms/1000;
    ctx.imageSmoothingEnabled=false;
    const w=canvas.width,h=canvas.height;
    backdrop._drawSky(ctx,w,h);
    if(tab==="city"||tab==="style"){
      const hotels=preview?[preview]:city.slice(page,page+5);
      ctx.fillStyle="#423345";ctx.fillRect(0,128,w,38);
      ctx.fillStyle="#ca8868";ctx.fillRect(0,128,w,4);
      ctx.fillStyle="#846070";ctx.fillRect(0,150,w,2);
      for(let i=0;i<24;i++){ctx.fillStyle="#f5c997";ctx.fillRect(i*18,142,7,1)}
      hotels.forEach((hotel,i)=>cityBlock(ctx,hotel,(i+.5)*w/hotels.length,128,t,hotel.path===project));
      const x=Math.floor((t*24)%(w+26))-20;
      ctx.fillStyle="#ff985e";ctx.fillRect(x,137,16,4);ctx.fillRect(x+3,134,9,3);
      ctx.fillStyle="#221a34";ctx.fillRect(x+2,140,3,3);ctx.fillRect(x+11,140,3,3);
      if(preview){
        ctx.fillStyle=palettes[preview.facade]?.[3]||"#fff";
        ctx.font="bold 10px monospace";ctx.textAlign="center";ctx.fillText(preview.sign||"AGENTS HOTEL",w/2,17);
      }
    }else{
      ctx.fillStyle="#40273b";ctx.fillRect(8,45,368,121);
      for(let i=0;i<9;i++){
        ctx.fillStyle=i%2?"#89424a":"#a9544c";
        ctx.fillRect(4+i*3,42-i*3,376-i*6,3);
      }
      ctx.fillStyle="#f1a46d";ctx.fillRect(0,43,384,3);
      ctx.fillStyle="#2c2035";ctx.fillRect(8,46,368,105);
      for(let x=17;x<380;x+=17){
        ctx.fillStyle="#fff0ae";ctx.fillRect(x,46,2,3);
        ctx.fillStyle="#ffc36348";ctx.fillRect(x-2,46,6,6);
      }
      for(let i=0;i<3;i++){
        ctx.fillStyle="#846070";ctx.fillRect(8,152+i*6,368,2);
        ctx.fillStyle="#623a49";ctx.fillRect(8,154+i*6,368,4);
      }
      venue(ctx,tab,12,50,3,t,120);
      ctx.save();ctx.translate(12,50);ctx.scale(3,3);
      if(tab==="cafe"){
        sprite(ctx,office.imgs.motion,6,31,26,2,3+Math.floor(t*2)%2);
        ctx.fillStyle="#bc7559";ctx.fillRect(21,19,18,9);
        ctx.fillStyle="#ffce8a";ctx.fillRect(21,19,18,2);
        ctx.fillStyle="#ffeecc";ctx.fillRect(32,16,4,3);
      }
      people.slice(0,5).forEach((p,i)=>{
        const x=tab==="cafe"?50+14*i:60+(i-(Math.min(people.length,5)-1)/2)*21;
        const walk=t&&tab!=="meeting"?Math.sin(t+i)*3:0;
        const talking=tab==="meeting"&&office.meeting?.live;
        sprite(ctx,office.imgs.motion,p.idx,x+walk,29,talking?(x<60?2:3):0,talking?5+Math.floor(t*3)%2:Math.abs(walk)<2&&t?Math.floor(t*4)%3:1);
        if(tab==="cafe"){
          const y=18+Math.round(1.5*Math.sin(t*3+i));
          ctx.fillStyle="#fff2da";ctx.fillRect(Math.round(x+walk)+2,y,5,4);ctx.fillRect(Math.round(x+walk)+7,y+1,1,2);
          ctx.fillStyle="#fff0ca88";ctx.fillRect(Math.round(x+walk)+4,y-4,1,3);
        }else if(tab==="rest"){
          ctx.fillStyle="#ffe6a7";ctx.font="bold 5px monospace";
          ctx.fillText(p.habit==="Leitura"?"…":"z",x+6,5+Math.sin(t+i));
        }
        if(talking&&Math.floor(t/2)%people.length===i){
          ctx.fillStyle="#ffefbf";ctx.fillRect(x-6,-5,12,5);
          ctx.fillStyle="#503340";for(let j=-1;j<=1;j++)ctx.fillRect(x+j*3,-3,1,1);
        }
      });
      ctx.restore();
    }
  }
  return {open,sync};
}
