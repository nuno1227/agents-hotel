import {interior} from "./interiors.js";
import {setupTable} from "./table.js";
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
  const table=setupTable({dialog,api,get,flush,poll,selectTask,compose});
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
      resident.idx=office.paletteFor(resident.id);
    }
    office.meeting=conference(state);
    const text=now.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})+" · "+sky.phase+" · "+weather[sky.weather];
    q("header small").textContent=text;
    $("district-open").title=text+" · Cidade e espaços comuns";
    $("district-open").classList.toggle("discussion",!!office.meeting?.live);
    sound();
    if(dialog.open)refresh();
  }
  let roundId="";
  const selectedRound=()=>{
    const runs=get().graph_runs||[];
    if(roundId)return runs.find(r=>r.team==="__round__"&&r.id===roundId);
    const current=runs.find(r=>r.active&&["__round__","__meeting__"].includes(r.team));
    if(current)return current.team==="__round__"?current:null;
    return runs.find(r=>r.team==="__round__");
  };
  function open(id="city",runId=""){
    roundId=runId;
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
    if(tab==="cafe"||tab==="rest"){
      const box=canvas.getBoundingClientRect();
      const x=(e.clientX-box.left)*384/box.width,y=(e.clientY-box.top)*166/box.height;
      const member=people.find((p,i)=>Math.abs(x-[180,220,264,304][i])<=17&&y>=69&&y<=130);
      if(member)compose("@"+member.id);
      return;
    }
    if(tab!=="city")return;
    const bounds=canvas.getBoundingClientRect();
    const hotels=city.slice(page,page+5);
    const index=(e.clientX-bounds.left)/bounds.width*hotels.length;
    if(Math.abs(index%1-.5)*384/hotels.length<25&&hotels[Math.floor(index)])visit(hotels[Math.floor(index)]);
  };
  function refresh(){
    const state=get(),meeting=office.meeting;
    const round=tab==="meeting"&&selectedRound();
    table(round);
    dialog.classList.toggle("at-table",!!round);
    people=office.residents.filter(p=>tab==="lobby"||tab==="style"?p.id==="maestro":
      tab==="meeting"?meeting?.roles.includes(p.id):p.room===tab);
    // The concierge and barista are scenery. They never create sessions or calls.
    const key=JSON.stringify([tab,page,city,people,state.graph_runs?.[0]?.id,meeting?.run.id,meeting?.title,meeting?.roles,meeting?.run.awaiting?.wave]);
    if(key===lastKey||tab==="style"&&lastKey)return;
    lastKey=key;
    for(const id in buttons)buttons[id].setAttribute("aria-pressed",String(tab===id));
    canvas.style.cursor=tab==="city"||(["rest","cafe"].includes(tab)&&people.length)?"pointer":"default";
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
      main.append(node("small",round?(round.active?"Mesa em andamento":"Mesa encerrada"):meeting?meeting.title+" · "+meeting.roles.map(r=>state.floors[r]?.[0]||r).join(" → "):"Análise, Arquitetura e Planejamento comparam alternativas sem editar arquivos."));
      main.append(button("Nova mesa-redonda",()=>compose("__round__")));
      if(round||meeting)main.append(button("Ver pareceres",()=>{dialog.close();selectTask(round?.id||meeting.run.id)}));
      main.append(button("Reunião rápida",()=>compose("__meeting__")));
      message.textContent="Mesa-redonda · 6 falas com votação. Reunião rápida · 3 pareceres. Ambas usam IA em modo de leitura.";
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
    if(["cafe","rest","lobby"].includes(tab)){
      interior(ctx,tab,people,office,t);
      return;
    }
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
      if(tab==="meeting"){
        const run=selectedRound();
        if(run){
          const roles=["analista","arquiteto","planejador"];
          const speaker=roles.find(k=>run.steps[k]?.status==="running");
          const last=run.discussion?.at(-1);
          const focus=run.awaiting?"user":speaker||last?.role;
          const text=run.awaiting?"Sua vez de falar":speaker?run.steps[speaker].output||"Preparando parecer…":last?.text||"Aguardando…";
          const i=roles.indexOf(focus);
          const x=[28,60,92];
          const plate=()=>{
            ctx.fillStyle="#492737";ctx.beginPath();ctx.ellipse(60,24,36,12,0,0,Math.PI*2);ctx.fill();
            ctx.fillStyle="#ffbf83";ctx.beginPath();ctx.ellipse(60,22,36,11,0,0,Math.PI*2);ctx.fill();
            ctx.fillStyle="#ad5c41";ctx.beginPath();ctx.ellipse(60,22,35,10,0,0,Math.PI*2);ctx.fill();
            for(const left of [44,57,70]){
              ctx.fillStyle="#ffeed2";ctx.fillRect(left,19,6,5);
              ctx.fillStyle="#936555";ctx.fillRect(left+1,20,4,1);ctx.fillRect(left+1,22,3,1);
            }
          };
          const center=office.residents.find(a=>a.id===roles[1]);
          sprite(ctx,office.imgs.motion,center?.idx??1,60,21,0,i===1?5+Math.floor(t*3)%2:1);
          plate();
          roles.forEach((id,j)=>{
            const person=office.residents.find(a=>a.id===id);
            if(j!==1)sprite(ctx,office.imgs.motion,person?.idx??j,x[j],30,[2,0,3][j],j===i?5+Math.floor(t*3)%2:1);
            const vote=run.discussion?.find(a=>a.role===id&&a.vote)?.vote;
            if(vote){
              ctx.fillStyle=vote==="A"?"#ffe3a6":"#b7e5ff";ctx.fillRect(43+13*j,18,8,7);
              ctx.fillStyle="#352131";ctx.font="bold 6px monospace";ctx.textAlign="center";ctx.fillText(vote,47+13*j,24);
            }
            ctx.fillStyle=j===i?"#ffd691":"#fff2de";ctx.font="bold 4px sans-serif";ctx.textAlign="center";
            ctx.fillText(["Análise","Arquitetura","Planejamento"][j],x[j],36);
          });
          ctx.restore();
          const bx=Math.max(6,Math.min(193,12+(x[i]||60)*3-92));
          ctx.fillStyle="#fff2d5";ctx.beginPath();ctx.roundRect(bx,4,185,24,5);ctx.fill();
          ctx.beginPath();ctx.moveTo(12+(x[i]||60)*3-6,27);ctx.lineTo(12+(x[i]||60)*3,34);ctx.lineTo(12+(x[i]||60)*3+6,27);ctx.fill();
          ctx.fillStyle="#422439";ctx.textAlign="left";ctx.font="bold 8px sans-serif";
          const words=text.replace(/[*#_]/g,"").replace(/\s+/g," ");
          ctx.fillText(words.slice(0,39),bx+6,14,174);ctx.fillText(words.slice(39,78)+(words.length>78?"…":""),bx+6,23,174);
          return;
        }
      }
      people.slice(0,5).forEach((p,i)=>{
        const x=60+(i-(Math.min(people.length,5)-1)/2)*21;
        const walk=t&&tab!=="meeting"?Math.sin(t+i)*3:0;
        const talking=tab==="meeting"&&office.meeting?.live;
        sprite(ctx,office.imgs.motion,p.idx,x+walk,29,talking?(x<60?2:3):0,talking?5+Math.floor(t*3)%2:Math.abs(walk)<2&&t?Math.floor(t*4)%3:1);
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
