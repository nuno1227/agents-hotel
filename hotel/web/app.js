import {needsReview as pendingReview,progress,receipt,renderSummary,followUp} from "./delivery.js";
import {setupJourneys,readJourney,resetJourney} from "./journeys.js";
import {setupWorkspace} from "./workspace.js";
import {setupPilot,readPilot,resetPilot} from "./pilot.js";
import {setupBrain} from "./brain.js";
import {setupDirector} from "./director.js";
import { mountUndo } from "./undo.js";
import { setupHealth } from "./health.js";
import { setupDistrict } from "./district.js";
import { OfficeCanvas } from "./office_canvas.js";
import { GraphCanvas, computeWaves } from "./graph_canvas.js";
import { sfx } from "./sfx.js";

const $ = (id) => document.getElementById(id);

const PRESETS = {
  planejamento: { name: "planejamento", roles: ["analista", "planejador"] },
  desenvolvimento: { name: "desenvolvimento", roles: ["engenheiro", "revisor"] },
  completo: { name: "completo", roles: ["analista", "arquiteto", "engenheiro", "revisor"] },
  limpar: { name: "equipe", roles: [] },
};

let state = null;
let activeTab = "predio";
let selectedTaskId = null;
let taskFilter = "all";
let selectedRoomAgentId = null;

const office = new OfficeCanvas($("office-canvas"), {
  onLiftChange: () => renderLift(),
  onEnterFloor: (role) => {
    if(role==="cafe"||role==="rest"){district.open(role);return}
    sfx.play("door");
    office.enterFloor(role);
    selectedRoomAgentId = null;
    office.selectAgent(null);
    renderPredioUI();
  },
  onSelectAgent: (sid, role) => {
    if (role && office.role !== role) {
      sfx.play("door");
      office.enterFloor(role);
    } else {
      sfx.play("click");
    }
    selectedRoomAgentId = sid;
    office.selectAgent(sid);
    renderPredioUI();
  },
});

const graph = new GraphCanvas($("graph-canvas"), {
  onSelectNode: (role) => renderInspector(role),
  onChange: () => {
    renderTeamSummary();
    renderSpecialistChips();
  },
});

import {setupRooms} from "./rooms.js";
import {configureHotel} from "./concierge.js";
configureHotel(api,()=>state,poll);
const updateHealth=setupHealth(api,()=>state,()=>desk.flush());
const showRoom=setupRooms(office,()=>state,async (role,message)=>{
  const project=state.project;
  const team=["lobby","maestro"].includes(role)?"__chefe__":"@"+role;
  const mode=team==="__chefe__" || role==="engenheiro" ? $("exec-mode").value : "read";
  const consent = await confirmEditProject(project, mode);
  if (!consent) throw Error("Pedido cancelado.");
  if(!await desk.flush()||state.project!==project)throw Error("Confira a pasta e o rascunho antes de continuar.");
  const model=$("exec-model").value.trim();
  const result=await api("/api/run",{method:"POST",body:JSON.stringify({
    project,team,mode,model,economy:$("economy").checked,terminal:consent.terminal,prompt:message,control:{fixed:$("fixed-model").checked},reviewModels:state.models,gate:$("exec-gate").checked,
    memory:$("exec-memory").checked, integration:"manual"
  })});
  selectedTaskId=result.run?.id;
  poll();
  return {ok:true,queued:!!result.run?.queued};
},id=>{selectedRoomAgentId=id;office.selectAgent(id);renderPredioUI()});
const syncBrain=setupBrain({get:()=>state,api});
const syncDirector=setupDirector({get:()=>state,api,apply:applyState,poll,selectTask,flush:()=>desk.flush()});
const syncWorkspace=setupWorkspace({api,get:()=>state,selectTask,poll,renderMarkdown});
setupJourneys();
const district=setupDistrict({office,api,get:()=>state,flush:()=>desk.flush(),apply:applyState,poll,selectTask});
const syncPilot=setupPilot({api,get:()=>state,poll});
$("exec-team").addEventListener("change",()=>{
  if(["__meeting__","__round__"].includes($("exec-team").value)){
    $("exec-mode").value="read";
    $("exec-mode").dispatchEvent(new Event("change"));
  }
});
const hotelKey=new URLSearchParams(location.hash.slice(1)).get("ga");
const embedded = false;
const ideModels = [];
import {setupDesk,addReport} from "./desk.js";
const desk = setupDesk({
  api, office, state:()=>state, roleName:role=>roleName(role), poll, selectTask,
  toBuilding:()=>switchTab("predio"),
  compose:()=>({
    project:state.project, economy:$("economy").checked, memory:$("exec-memory").checked, prompt:requestText(), mode:$("exec-mode").value,
    model:$("exec-model").value, team:$("exec-team").value, gate:$("exec-gate").checked,
    bestOf:$("exec-mode").value==="propose"?Number($("exec-best").value):1,
    integration:$("integration").value, attachments:pendingAttachments.map(()=>true)
  }),
  reset:()=>{
    pendingAttachments=[];
    renderAttachments();
    $("exec-at").value="";
    $("repeat").value="once";
    $("exec-best").value="1";
    $("integration").value="approve";
    updateAlternatives();
  }
});
function prepareRequest(text,mode,source){
  if(desk.continuationId||$("exec-prompt").value.trim()||pendingAttachments.length||desk.context()||$("exec-at").value||$("exec-spec").value){
    $("exec-error").textContent="Guarde ou limpe o pedido atual antes de continuar.";
    return;
  }
  desk.linkRun(source);
  $("exec-prompt").value=text;
  $("exec-mode").value=mode;
  $("exec-team").value="__chefe__";
  updateAlternatives();
  desk.changed();
  switchTab("predio");
  $("exec-prompt").focus();
}
async function api(url, opts = {}) {
  if (url.startsWith("/api/teams/") && opts.method === "DELETE") {
    opts = {...opts, method:"POST", body:JSON.stringify({name:decodeURIComponent(url.slice(11))})};
    url = "/api/teams/delete";
  }
  const res = await fetch(url, {
    ...opts,
    headers:{"Content-Type":"application/json", Authorization:"Bearer "+hotelKey},
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Erro na requisição");
  return data;
}

let graphSized = false;
function renderCurrentPanel() {
  if (activeTab === "tarefas") renderTarefas();
  if (activeTab === "atividade") renderAtividade();
  if (activeTab === "grafo") {
    renderSpecialistChips();
    renderTeamSummary();
  }
}

function switchTab(tab) {
  if (tab !== activeTab) sfx.play("click");
  activeTab = tab;
  document.querySelectorAll(".tab").forEach(b => {
    b.classList.toggle("active", b.dataset.tab === tab);
    b.setAttribute("aria-pressed", String(b.dataset.tab === tab));
  });
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${tab}`));
  if (state) renderCurrentPanel();
  if (tab === "grafo" && !graphSized) {
    graphSized = true;
    requestAnimationFrame(() => graph.autoLayout());
  }
}

document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

$("btn-back-tower").addEventListener("click", () => {
  office.enterFloor(null);
  selectedRoomAgentId = null;
  office.selectAgent(null);
  renderPredioUI();
});

$("btn-close-detail").addEventListener("click", () => {
  selectedRoomAgentId = null;
  office.selectAgent(null);
  renderPredioUI();
});

$("btn-detail-tarefas").addEventListener("click", () => {
  if (!selectedRoomAgentId) return;
  selectTask(selectedRoomAgentId);
});

$("btn-detail-ide").addEventListener("click", () => {
  if (!embedded || !selectedRoomAgentId) return;
  window.parent.postMessage({ type: "torre:open-session", sessionId: selectedRoomAgentId }, "*");
});

$("lift-maestro").addEventListener("contextmenu", (e) => {
  e.preventDefault();
  office.cycleChefeCast();
  renderPredioUI();
});

function syncSoundBtn() {
  const on = sfx.isEnabled();

  $("btn-sound").setAttribute("aria-pressed", String(on));
  $("btn-sound").title = on ? "Sons ligados (clique para silenciar)" : "Sons silenciados (clique para ligar)";
}
syncSoundBtn();
$("btn-sound").addEventListener("click", () => { sfx.toggle(); syncSoundBtn(); });

$("btn-project").addEventListener("click", async () => {
  if (embedded) {
    window.parent.postMessage({ type: "torre:pick-project" }, "*");
    return;
  }
  try {
    if(!await desk.flush())return;
    const next = await api("/api/project", { method: "POST", body: JSON.stringify({ browse: true }) });
    applyState(next);
  } catch (err) {
    $("exec-error").textContent = err.message;
  }
});


const stageNames = {analista:"Análise", engenheiro:"Desenvolvimento", arquiteto:"Arquitetura", planejador:"Planejamento", revisor:"Revisão", devops:"Entrega", chefe:"Coordenação", juiz:"Comparação"};
const purposes = {
  analista:"Identificar onde fazer a mudança e quais arquivos dependem dela.",
  arquiteto:"Avaliar o impacto da mudança nas outras partes do projeto.",
  planejador:"Organizar as etapas e definir o que precisa ser conferido.",
  engenheiro:"Implementar o pedido e conferir o resultado.",
  revisor:"Conferir as alterações, os testes e os pontos que precisam de correção.",
  devops:"Conferir a preparação da entrega.", juiz:"Comparar as propostas aprovadas.", chefe:"Escolher a equipe para o pedido."
};
const statusNames = {trabalhando:"Em andamento", succeeded:"Concluída", failed:"Falhou", cancelled:"Cancelada", interrupted:"Interrompida", idle:"Em espera", done:"Concluída", running:"Em andamento", waiting:"Aguardando", blocked:"Bloqueada", stale:"Precisa repetir"};
const modes = {edit:"Editar original", propose:"Proposta em cópia", read:"Só análise"};
const statusName = status => statusNames[status] || "Em espera";
const roleName = role => stageNames[role] || state.floors[role]?.[0] || role;
function actionName(tool) {
  if (tool?.action) return tool.action;
  const name = String(tool?.name || tool || "").toLowerCase();
  const file = tool?.file ? " · " + tool.file : "";
  if (/read|view|open/.test(name)) return "Leitura de arquivo" + file;
  if (/edit|write|patch/.test(name)) return "Edição de arquivo" + file;
  if (/grep|search|glob|list/.test(name)) return "Busca no projeto" + file;
  if (/shell|bash|terminal/.test(name)) return "Comando no terminal";
  if (/execute|run/.test(name)) return "Execução de código";
  if (/browser|playwright/.test(name)) return "Verificação no navegador";
  if (/test|check/.test(name)) return "Verificação do projeto";
  if (/task|agent/.test(name)) return "Delegação de tarefa";
  return "Atividade no projeto";
}
function cleanAnswer(value) {
  return String(value || "").split("\n").filter(line => !/^\s*(executing tool|shell|execute|bash)\.?\s*$/i.test(line)).join("\n").trim();
}
function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}
function renderToolPills(container, tools) {
  container.replaceChildren();
  const actions = [...new Set((tools || []).slice().reverse().map(actionName))].slice(0, 3);
  for (const action of actions) container.append(node("span", "tool-pill", action));
}
function contextFor(id) {
  if (!id) return {};
  for (const run of state.graph_runs || []) {
    if (run.id === id || run.parentSessionID === id) return {run};
    for (const [role, step] of Object.entries(run.steps)) {
      if (id === step.session_id || id === `${run.id}-${role}`) return {run, role, step};
      const worker = step.workers?.find(w => w.session_id === id || id === `${run.id}-${role}-${w.idx}`);
      if (worker) return {run, role, step:worker};
    }
    const sub = run.childSessions?.find(child => child.id === id);
    if (sub) return {run, role:sub.tag};
  }
  return {};
}
function showAgent(container, session) {
  const {run, role, step} = contextFor(session.id);
  const job = role || session.agent?.replace(/^torre-/, "");
  const answer = cleanAnswer(step?.output) || cleanAnswer(session.answer);
  const groups = [];
  if (run?.prompt) groups.push(["Pedido", run.prompt]);
  if (step?.lens || purposes[job]) groups.push(["Responsabilidade", step?.lens || purposes[job]]);
  if (step?.deps?.length) groups.push(["Recebeu de", step.deps.map(roleName).join(", ")]);
  if (run && role) {
    const next = Object.entries(run.steps).filter(([,s]) => s.deps.includes(role)).map(([key]) => roleName(key));
    if (next.length) groups.push(["Próxima etapa", next.join(", ")]);
  }
  if (step?.error) groups.push(["O que deu errado", step.error]);
  if (answer) groups.push([session.status === "trabalhando" ? "Última atualização" : "Resultado", answer]);
  if (!answer && !step?.error) groups.push(["Andamento", session.status === "trabalhando"
    ? "O agente está trabalhando. A resposta aparecerá aqui assim que estiver disponível."
    : "A sessão terminou sem uma resposta escrita. Consulte as ações registradas ou abra a conversa na IDE."]);
  const key = JSON.stringify([session.id, groups]);
  if (container.dataset.session === session.id && container.renderKey === key) return;
  const scroll = container.dataset.session === session.id ? container.scrollTop : 0;
  container.dataset.session = session.id;
  container.renderKey = key;
  container.replaceChildren();
  for (const [label, value] of groups) {
    container.append(node("h3", "task-caption", label));
    const body = node("div", "agent-text");
    renderMarkdown(body, value);
    container.append(body);
  }
  container.scrollTop = scroll;
}
function selectTask(id) {
  selectedTaskId = id;
  taskFilter = "all";
  document.querySelectorAll(".filter-chip").forEach(btn => btn.classList.toggle("active", btn.dataset.filter === "all"));
  switchTab("tarefas");
  renderTarefas();
  $("tarefas-list").querySelector(".selected")?.scrollIntoView({block:"nearest"});
}
function prepareNext(run) {
  if (!state || run.active || run.mode!=="edit" || !pendingReview(run) ||
      !state.graph_runs?.some(item=>item.id===run.id && item.project===run.project)) return;
  const field=$("exec-prompt");
  if (desk.continuationId || desk.context() || field.value.trim() || pendingAttachments.length || $("exec-at").value || $("exec-spec").value) {
    $("exec-error").textContent="Há um pedido em edição. Guarde ou envie esse texto antes de continuar.";
    field.focus();
    return;
  }
  $("exec-team").value="__chefe__";
  $("exec-mode").value="edit";
  $("exec-mode").dispatchEvent(new Event("change",{bubbles:true}));
  $("exec-error").textContent="";
  field.value=followUp(run);
  field.dispatchEvent(new Event("input",{bubbles:true}));
  updateAlternatives();
  desk.changed();
  switchTab("predio");
  field.focus();
  field.setSelectionRange(0,0);
  field.scrollTop=0;
}
function runStatus(run) {
  if (pendingReview(run)) return "Revisão pendente";
  if (run.awaiting) return "Aguarda sua aprovação";
  if (run.active) return run.planning ? "Montando a equipe" : "Em andamento";
  if (run.error) return /cancelad/i.test(run.error) ? "Cancelada" : "Com erro";
  if (run.applied) return "Aplicada";
  if (run.delivery) return "Proposta pronta";
  return "Concluída";
}
function describeRun(run) {
  const entries = Object.entries(run.steps);
  const done = entries.filter(([role,step]) =>
    step.status === "done" && !(role === "revisor" && pendingReview(run))).length;
  const current = entries.filter(([,step]) => step.status === "running").map(([role]) => roleName(role)).join(" e ");
  const date = new Date(run.started_at * 1000).toLocaleString("pt-BR", {day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"});
  const label = run.variant ? `Opção ${run.variant.index} · ` : "";
  return {done, total:entries.length, current, date, label};
}
function summarizeRun(section, run, info) {
  const {done,total,current} = info;
  const card = node("div","progress-card");
  const top = node("div","progress-top");
  top.append(node("strong","",current || runStatus(run)),node("span","",total ? `${done} de ${total} ${total === 1 ? "etapa" : "etapas"}` : "Preparando"));
  card.append(top);
  if (total) {
    const progress = node("progress","task-progress");
    progress.max = total;
    progress.value = done;
    progress.setAttribute("aria-label","Etapas concluídas");
    card.append(progress);
  }
  if (run.error && !pendingReview(run)) card.append(node("div","task-error",run.error));
  if (run.awaiting) {
    const button = node("button","btn-primary","Revisar e decidir");
    button.onclick = () => $("btn-needs-you").click();
    card.append(button);
  }
  const active = Object.values(run.steps).find(s => s.status === "running");
  const session = state.sessions.find(s => s.id === active?.session_id);
  const action = session?.tools?.at(-1) || active?.tool;
  if (action) card.append(node("div","task-action","Última ação · " + actionName(action)));
  addReport(card,run,roleName,()=>prepareRequest("",run.mode,run.id),api,selectTask);
  section.append(card, receipt(run,prepareNext));
  const finished = Object.values(run.steps).filter(s => s.status === "done" && cleanAnswer(s.output));
  const result = run.steps.engenheiro?.status === "done" ? run.steps.engenheiro : finished.at(-1);
  const live = cleanAnswer(active?.output) || cleanAnswer(session?.answer);
  const answer = pendingReview(run) ? "" : live || cleanAnswer(result?.output);
  const files = [...new Set((session?.tools || []).map(t => t.file).filter(Boolean))];
  if (files.length) card.append(node("div","task-action","Arquivos recentes · " + files.slice(-4).join(", ")));
  if (!live && active) {
    const role = Object.keys(run.steps).find(key => run.steps[key] === active);
    if (purposes[role]) card.append(node("div","task-action",purposes[role]));
  }
  if (answer) {
    section.append(node("h3","task-caption",live ? "Última atualização" : run.active ? "Última entrega" : "Resultado"));
    const text = node("div","task-result");
    renderMarkdown(text, answer);
    section.append(text);
  }
  if(run.visualReport)section.append(node("h3","task-caption","Inspeção visual"),node("pre","",run.visualReport));
  if (run.validation) {
    const checks = node("details","task-checks");
    checks.dataset.keep = run.id + ":checks";
    checks.append(node("summary","","Saída das verificações"),node("pre","",run.validation));
    section.append(checks);
  }
}
function renderPredioUI() {
  $("office-zoom-reset").textContent = `${Math.round(office.zoom * 100)}%`;
  const chefeImg = document.querySelector("#lift-maestro img");
  if (chefeImg && chefeImg.dataset.cast !== String(office.chefeCast)) {
    chefeImg.dataset.cast = String(office.chefeCast);
    chefeImg.src = `./art/guest${office.chefeCast}.png`;
  }
  if (!state) return;
  renderLift();
  const role = office.role;
  showRoom(role);
  const activeCount = state.sessions.filter((s) => s.status === "trabalhando").length;

  if (!role) {
    $("btn-back-tower").classList.add("hidden");
    $("room-drawer").classList.add("hidden");
    $("predio-status").textContent = state.db_error
      ? state.db_error
        : `${activeCount} em atividade · ${state.sessions.length} ${state.sessions.length === 1 ? "sessão" : "sessões"} · ${office.sky?.phase||"Hotel"}`;
    return;
  }

  $("btn-back-tower").classList.remove("hidden");
  $("room-drawer").classList.remove("hidden");
  const [label, col] = state.floors[role] || [role, "#f3aa62"];
  const rows = office.sessions.filter((s) => office.groupOf(s) === role);
  const busyHere = rows.filter((s) => s.status === "trabalhando").length;

  $("predio-status").textContent = `${label} · ${rows.length} ${rows.length === 1 ? "sessão" : "sessões"} (${busyHere} trabalhando) · Edite a sala em Layout ou abra um agente na lateral`;
  $("drawer-floor-name").textContent = [label,window.hotelProfiles?.[role]?.name].filter((v,i)=>v&&(!i||v!==label)).join(" · ").toUpperCase();
  $("drawer-floor-name").style.color = col;
  $("drawer-floor-sub").textContent = `${rows.length} ${rows.length === 1 ? "sessão" : "sessões"} neste andar`;

  const list = $("drawer-list");
  list.innerHTML = "";
  const run = state.graph_runs?.find((r) => r.active && r.steps[role]);
  if (run) {
    const step = run.steps[role];
    const waiting = (step.deps||[]).filter((dep) => run.steps[dep]?.status !== "done")
      .map((dep) => state.floors[dep]?.[0] || dep);
    if (waiting.length && ["waiting", "blocked"].includes(step.status)) {
      const note = document.createElement("p");
      note.textContent = `${label} aguardando: ${waiting.join(", ")}`;
      list.append(note);
    }
  }
  if (!rows.length) {
    const empty = document.createElement("div");
    empty.style.cssText = "padding:16px;color:var(--muted);font-size:12px;";
    empty.textContent = "Nenhuma sessão neste andar. Use a barra inferior para rodar uma equipe.";
    list.appendChild(empty);
  } else {
    for (const r of rows) {
      const item = document.createElement("button");
      item.type = "button";
      const isBusy = r.status === "trabalhando";
      const isErr = r.tool_status === "error" || r.status === "failed";
      item.className = `agent-row${r.id === selectedRoomAgentId ? " selected" : ""}`;
      const statusTxt = isBusy && r.tool ? actionName(r.tools?.at(-1) || r.tool) : statusName(r.status);
      item.innerHTML = `
        <span class="dot ${isBusy ? "busy" : isErr ? "error" : ""}"></span>
        <div>
          <div class="agent-row-title">${escapeHtml(r.title || "Sessão")}</div>
          <div class="agent-row-sub ${isBusy ? "busy" : ""}">${escapeHtml(statusTxt)}</div>
        </div>`;
      item.addEventListener("click", () => {
        selectedRoomAgentId = r.id;
        office.selectAgent(r.id);
        renderPredioUI();
      });
      list.appendChild(item);
    }
  }

  const sel = rows.find((r) => r.id === selectedRoomAgentId);
  if (sel) {
    $("drawer-detail").classList.remove("hidden");
    const isRealSession = embedded && sel.id !== "__chefe__" && !(state.graph_runs || []).some((r) => sel.id.startsWith(`${r.id}-`));
    $("btn-detail-ide").classList.toggle("hidden", !isRealSession);
    renderToolPills($("detail-tools"), sel.tools);
    $("detail-title").textContent = statusName(sel.status);
    showAgent($("detail-answer"), sel);
    list.querySelector(".agent-row.selected")?.scrollIntoView({ block: "nearest" });
  } else {
    $("drawer-detail").classList.add("hidden");
  }
}

office.onZoom = (zoom) => {
  $("office-zoom-reset").textContent = `${Math.round(zoom * 100)}%`;
};
$("office-zoom-out").onclick = () => office.changeZoom(-0.2);
$("office-zoom-in").onclick = () => office.changeZoom(0.2);
$("office-zoom-reset").onclick = () => office.changeZoom(0);

// --- GRAFO & INSPECTOR ---
function allSpecialistKeys() {
  if (!state) return ["analista", "planejador", "arquiteto", "engenheiro", "revisor", "devops"];
  const base = Object.keys(state.floors).filter((k) => k !== "maestro" && k !== "lobby");
  const extra = Object.keys(state.agents || {})
    .filter((k) => k.startsWith("torre-") && !["torre-maestro", "torre-projetista", "torre-chefe"].includes(k))
    .map((k) => k.replace(/^torre-/, ""));
  return [...new Set([...base, ...extra])];
}

function renderSpecialistChips() {
  const wrap = $("specialist-chips");
  const roles = allSpecialistKeys();
  const key = JSON.stringify(roles.map(r => [r, state?.floors?.[r]?.[0], graph.roles.includes(r)]));
  if (wrap.dataset.renderKey === key) return;
  wrap.dataset.renderKey = key;
  wrap.innerHTML = "";
  for (const r of roles) {
    const label = state?.floors?.[r]?.[0] || r.charAt(0).toUpperCase() + r.slice(1);
    const btn = document.createElement("button");
    btn.className = "btn-chip";
    btn.textContent = graph.roles.includes(r) ? label : `+ ${label}`;
    btn.setAttribute("aria-label", `${graph.roles.includes(r) ? "Editar" : "Adicionar"} ${label}`);
    btn.addEventListener("click", () => {
      graph.addRole(r);
      $("node-desc").focus();
    });
    wrap.appendChild(btn);
  }
}

function renderTeamSummary() {
  const clean = ($("team-name-input").value || "").trim() || "equipe";
  $("team-cmd-preview").textContent = `/time-${clean}`;
  const waves = computeWaves(graph.roles, graph.deps);
  if (!graph.roles.length) {
    $("team-flow-summary").textContent = "Nenhum agente no grafo.";
  } else if (!waves) {
    $("team-flow-summary").textContent = "Ciclo detectado nas dependências.";
  } else {
    $("team-flow-summary").textContent = waves
      .map((w) => w.map((r) => state?.floors?.[r]?.[0] || r).join(" + "))
      .join(" → ");
  }
}

function renderInspector(role) {
  if (!role) {
    $("inspector-team").classList.remove("hidden");
    $("inspector-node").classList.add("hidden");
    renderTeamSummary();
    return;
  }
  $("inspector-team").classList.add("hidden");
  $("inspector-node").classList.remove("hidden");
  const key = `torre-${role}`;
  const spec = state?.agents?.[key] || {};
  const perm = spec.permission || {};
  $("node-insp-title").textContent = state?.floors?.[role]?.[0] || key;
  $("node-desc").value = spec.description || "";
  $("node-prompt").value = spec.prompt || "";
  $("node-model").value = spec.model || "";
  $("perm-read").checked = perm.read === "allow";
  $("perm-edit").checked = perm.edit === "allow";
  $("perm-bash").checked = perm.bash === "allow";
  $("agent-feedback").textContent = "";
  renderDependencies();
}

function renderDependencies() {
  const role = graph.selectedRole;
  const box = $("node-deps");
  $("dep-feedback").textContent = "";
  box.replaceChildren();
  for (const parent of graph.roles.filter((r) => r !== role)) {
    const label = document.createElement("label");
    label.className = "check";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = graph.deps[role]?.includes(parent) ?? false;
    input.onchange = () => {
      if (!graph.setDependency(role, parent, input.checked)) {
        input.checked = !input.checked;
        $("dep-feedback").textContent = "Essa ligação criaria um ciclo.";
      } else $("dep-feedback").textContent = "";
    };
    label.append(input, state?.floors?.[parent]?.[0] || parent);
    box.append(label);
  }
  if (!box.childElementCount) box.textContent = "Adicione outro especialista para criar dependências.";
}

$("btn-layout-graph").onclick = () => graph.autoLayout();
$("graph-canvas").addEventListener("mouseup", () => {
  if (graph.selectedRole) renderDependencies();
});

document.querySelectorAll("[data-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const p = PRESETS[btn.dataset.preset];
    if (!p) return;
    $("team-name-input").value = p.name;
    const deps = {};
    p.roles.forEach((r, i) => { deps[r] = i > 0 ? [p.roles[i - 1]] : []; });
    graph.setTeam(p.roles, deps);
    renderInspector(null);
    renderSpecialistChips();
  });
});

$("team-name-input").addEventListener("input", renderTeamSummary);
$("btn-deselect-node").addEventListener("click", () => {
  graph.selectedRole = null;
  graph._wake();
  renderInspector(null);
});
$("btn-remove-node").addEventListener("click", () => {
  if (graph.selectedRole) graph.removeRole(graph.selectedRole);
});

function showFeedback(el, msg, ok = true) {
  el.textContent = msg;
  el.className = `feedback ${ok ? "ok" : "err"}`;
}

$("btn-save-team").addEventListener("click", async () => {
  const fb = $("team-feedback");
  try {
    const res = await api("/api/teams", {
      method: "POST",
      body: JSON.stringify({
        name: $("team-name-input").value.trim(),
        roles: graph.roles,
        deps: graph.deps,
        workers: graph.workers,
      }),
    });
    applyState(res.state);
    try {
      await navigator.clipboard.writeText(res.command);
      showFeedback(fb, `✓ Salvo e copiado: ${res.command}`);
    } catch {
      showFeedback(fb, `✓ Salvo. Copie manualmente: ${res.command}`);
    }
  } catch (err) {
    showFeedback(fb, err.message, false);
  }
});

function loadSelectedTeam() {
  const name = $("saved-teams-select").value;
  const team = state?.teams?.find((t) => t.name === name);
  if (!team) return;
  $("team-name-input").value = team.name;
  graph.setTeam(team.roles, team.deps, team.workers || {});
  renderInspector(null);
  renderSpecialistChips();
  showFeedback($("team-feedback"), `Equipe '${team.name}' carregada.`, true);
}

$("saved-teams-select").addEventListener("change", loadSelectedTeam);
$("btn-load-team").addEventListener("click", loadSelectedTeam);

$("btn-delete-team").addEventListener("click", async () => {
  const name = $("saved-teams-select").value;
  if (!name) return;
  try {
    const res = await api(`/api/teams/${encodeURIComponent(name)}`, { method: "DELETE" });
    applyState(res.state);
    showFeedback($("team-feedback"), `Equipe '${name}' removida.`, true);
  } catch (err) {
    showFeedback($("team-feedback"), err.message, false);
  }
});

$("btn-save-agent").addEventListener("click", async () => {
  const role = graph.selectedRole;
  if (!role) return;
  const fb = $("agent-feedback");
  const perm = { "*": "deny", external_directory: "deny" };
  if ($("perm-read").checked) { perm.read = "allow"; perm.glob = "allow"; perm.grep = "allow"; }
  if ($("perm-edit").checked) perm.edit = "allow";
  if ($("perm-bash").checked) perm.bash = "allow";
  try {
    const res = await api("/api/agents", {
      method: "POST",
      body: JSON.stringify({
        id: `torre-${role}`,
        description: $("node-desc").value,
        prompt: $("node-prompt").value,
        model: $("node-model").value,
        permission: perm,
      }),
    });
    applyState(res.state);
    showFeedback(fb, "✓ Especialista salvo em opencode.json.", true);
  } catch (err) {
    showFeedback(fb, err.message, false);
  }
});

// Novo especialista modal
$("btn-new-agent").addEventListener("click", () => {
  $("new-agent-id").value = "";
  $("new-agent-desc").value = "";
  $("new-agent-prompt").value = "";
  $("new-agent-modal").showModal();
  $("new-agent-id").focus();
});
$("btn-cancel-new-agent").addEventListener("click", () => $("new-agent-modal").close());
$("btn-confirm-new-agent").addEventListener("click", async () => {
  const raw = ($("new-agent-id").value || "").trim().toLowerCase().replace(/^torre-/, "");
  if (!/^[a-z0-9][a-z0-9-]{0,30}$/.test(raw)) {
    alert("Use um ID curto com letras minúsculas, números e hífen.");
    return;
  }
  try {
    const res = await api("/api/agents", {
      method: "POST",
      body: JSON.stringify({
        id: `torre-${raw}`,
        description: $("new-agent-desc").value || raw,
        prompt: $("new-agent-prompt").value || `Atue como especialista ${raw}.`,
        permission: { "*": "deny", read: "allow", glob: "allow", grep: "allow", edit: "allow", external_directory: "deny" },
      }),
    });
    $("new-agent-modal").close();
    applyState(res.state);
    graph.addRole(raw);
    renderSpecialistChips();
  } catch (err) {
    alert(err.message);
  }
});

// --- TAREFAS ---
document.querySelectorAll(".filter-chip").forEach((btn) => {
  btn.addEventListener("click", () => {
    taskFilter = btn.dataset.filter;
    document.querySelectorAll(".filter-chip").forEach((b) => b.classList.toggle("active", b === btn));
    renderTarefas();
  });
});

let taskRenderKey;
function renderTarefas() {
  if (!state) return;
  const key = JSON.stringify([state.project, state.graph_runs, state.queue, state.recovery, state.run.active, state.run.delivery,
    state.run.returncode, state.queue_errors, state.sessions, selectedTaskId, taskFilter]);
  if (key === taskRenderKey) return;
  taskRenderKey = key;
  const qBox = $("tarefas-queue");
  if (qBox) {
    const q = state.queue || [];
    const recovered = state.recovery || [];
    const error = state.queue_errors?.at(-1);
    qBox.classList.toggle("hidden", !q.length && !recovered.length && !error);
    qBox.innerHTML = `<div class="queue-head">Rotinas e fila · ${q.length + recovered.length}</div>`;
    for(const item of recovered)desk.recovery(qBox,item);
    if (error) qBox.append("Último aviso: "+error);
    for (const item of q) {
      const row = document.createElement("div");
      row.className = "queue-item";
      const lbl = item.team === "__chefe__" ? "Chefe" : (item.team || "Padrão");
      row.innerHTML = `<span class="queue-item-txt">${item.scheduledAt ? new Date(item.scheduledAt).toLocaleString() + " · " : ""}${escapeHtml(lbl)} · ${escapeHtml(item.prompt)}</span>`;
      if (item.scheduledAt) {
        const freq = [...$("repeat").options].find(o=>o.value===item.repeat)?.text;
        const meta = document.createElement("small");
        meta.textContent = `${item.paused ? "Pausada · " : ""}${freq} · ${item.mode==="edit"?"Edita o original":item.mode==="read"?"Leitura":item.integration==="auto"?"Integração automática":"Proposta"} · ${item.id.slice(0,6)}`;
        row.firstChild.prepend(meta);
        const toggle = document.createElement("button");
        toggle.className = "btn-ghost";
        toggle.textContent = item.paused ? "Retomar" : "Pausar";
        toggle.onclick = () => changeRoutine(item.id,item.paused?"resume":"pause");
        const edit = document.createElement("button");
        edit.className = "btn-ghost";
        edit.textContent = "Editar";
        edit.onclick = () => {
          const at = new Date(item.scheduledAt);
          $("routine-at").value = new Date(+at-at.getTimezoneOffset()*60000).toISOString().slice(0,16);
          $("routine-repeat").innerHTML = $("repeat").innerHTML;
          $("routine-repeat").value = item.repeat;
          $("routine-text").value = item.prompt;
          $("routine-error").textContent = "";
          $("routine-save").onclick = () => changeRoutine(item.id,"edit",{
            scheduledAt:new Date($("routine-at").value).getTime(),repeat:$("routine-repeat").value,prompt:$("routine-text").value
          });
          $("routine-edit").showModal();
        };
        row.append(toggle,edit);
      }
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "queue-rm";
      rm.textContent = "Excluir";
      rm.title = "Remover da fila";
      rm.onclick = async () => {
        const res = await api("/api/queue/remove", { method: "POST", body: JSON.stringify({ id: item.id }) });
        if (res.state) applyState(res.state);
      };
      row.appendChild(rm);
      qBox.appendChild(row);
    }
  }
  const list = $("tarefas-list");
  const opened = new Set([...$("view-tarefas").querySelectorAll("details[data-keep][open]")].map((el) => el.dataset.keep));
  list.innerHTML = "";
  const delivery = state.run.returncode === 0 && state.run.delivery;
  if (delivery && ["all", "done"].includes(taskFilter)) {
    const card = document.createElement("details");
    card.className = "tarefa-item";
    card.dataset.keep = "worktree-delivery";
    card.open = opened.has(card.dataset.keep);
    const title = document.createElement("summary");
    title.textContent = "Entrega Worktree · pronta para revisão";
    const evidence = document.createElement("pre");
    evidence.style.whiteSpace = "pre-wrap";
    evidence.textContent = `Patch completo: ${delivery.path}\n\nTestes (código 0):\n${delivery.tests}\n\nRevisão:\n${delivery.review}\n\nDiff (prévia):\n${delivery.diff}`;
    card.append(title, evidence);
    list.append(card);
  }

  const reader = $("reader-body");
  const previous = reader.dataset.selected;
  const position = reader.scrollTop;
  const runs = (state.graph_runs || []).filter(run => {
    if (taskFilter === "pending") return pendingReview(run) || !!run.awaiting;
    const failed = Boolean(run.error) || Object.values(run.steps).some(step => step.status === "failed");
    return taskFilter === "all" || (taskFilter === "running" && run.active) ||
      (taskFilter === "error" && failed && !pendingReview(run)) || (taskFilter === "done" && !run.active && !failed && !pendingReview(run));
  });
  const linked = contextFor(selectedTaskId);
  const filtered = state.sessions.filter(s => {
    if (taskFilter === "pending" || contextFor(s.id).run) return false;
    const failed = s.status === "failed" || s.tool_status === "error";
    if (taskFilter === "running") return s.status === "trabalhando";
    if (taskFilter === "done") return s.status !== "trabalhando" && !failed;
    if (taskFilter === "error") return failed;
    return true;
  });
  let selected = runs.find(run => run.id === selectedTaskId || run === linked.run);
  if (!selected && !filtered.some(s => s.id === selectedTaskId)) selected = runs.find(r => r.active) || runs[0];
  if (selected && selected !== linked.run) selectedTaskId = selected.id;
  for (const run of runs) {
    const info = describeRun(run);
    const button = node("button","tarefa-item task-request" + (selected === run ? " selected" : ""));
    button.setAttribute("aria-pressed", String(selected === run));
    const meta = node("div","task-line");
    meta.append(node("span",run.active ? "live" : run.error ? "failed" : "",runStatus(run)), node("time","",info.date));
    button.append(meta, node("strong","request-title",info.label + run.prompt),
      node("span","task-sub", [info.current || modes[run.mode],info.total ? `${info.done}/${info.total} ${info.total === 1 ? "etapa" : "etapas"}` : "",run.recommended ? "★ Recomendada" : ""].filter(Boolean).join(" · ")));
    button.onclick = () => { selectedTaskId = run.id; renderTarefas(); };
    list.append(button);
    if (selected !== run) continue;
    const section = node("article","task-sheet");
    section.id = `rodada-${run.id}`;
    $("reader-meta").textContent = [info.label + modes[run.mode], info.date, runStatus(run)].join(" · ");
    $("reader-title").textContent = run.prompt;
    $("reader-tools").replaceChildren();
    $("btn-rerun").classList.remove("hidden");
    $("btn-goto-floor").classList.toggle("hidden", !office.sessions.some(s => contextFor(s.id).run === run && s.id !== run.parentSessionID));
    summarizeRun(section, run, info);
    for (const detail of section.querySelectorAll(".receipt details")) {
      detail.dataset.keep=run.id+":"+detail.className;
      detail.open=opened.has(detail.dataset.keep);
    }
    const u = runUsage(run);
    const usage = [run.team, u.input || u.output ? fmtTokens(u.input + u.output) + " tokens" : "", u.cost ? fmtUsd(u.cost) : ""].filter(Boolean).join(" · ");
    if (run.report) section.append(node("p","task-action",run.report));
    if (run.routine) section.append(node("p","task-action","Tarefa agendada"));
    if (embedded && run.parentSessionID) {
      const sessions = document.createElement("details");
      sessions.dataset.keep = run.id + ":sessions";
      sessions.open = opened.has(sessions.dataset.keep);
      const summary = document.createElement("summary");
      summary.textContent = "Sessões da rodada";
      sessions.append(summary);
      const addSession = (id, label) => {
        const button = document.createElement("button");
        button.className = "btn-icon";
        button.textContent = label;
        button.onclick = () => window.parent.postMessage({ type: "torre:open-session", sessionId: id }, "*");
        sessions.append(button);
      };
      addSession(run.parentSessionID, "Conversa principal");
      for (const child of run.childSessions || []) addSession(child.id, child.tag);
      section.append(sessions);
    }
    if (run.variant) {
      const v = run.variant;
      const info = document.createElement("p");
      info.textContent = `Proposta ${v.index} de ${v.count} · ${v.focus}`;
      if (run.recommended) info.textContent += run.recommendationReason
        ? " · ★ Escolha do juiz · " + run.recommendationReason
        : " · ★ Recomendada entre as aprovadas por correções, tamanho da prévia e ordem.";
      section.append(info);
    }
    if (run.active) {
      const stop = document.createElement("button");
      stop.className = "btn-icon";
      stop.textContent = "Parar esta rodada";
      stop.onclick = async () => {
        await api("/api/stop", { method: "POST", body: JSON.stringify({ id: run.id }) });
        poll();
      };
      section.append(stop);
    }
    if (run.output_tail?.length) {
      const details = document.createElement("details");
      details.dataset.keep = `${run.id}:log`;
      details.open = opened.has(details.dataset.keep);
      const heading = document.createElement("summary");
      heading.textContent = "Log da rodada";
      const log = document.createElement("pre");
      log.style.whiteSpace = "pre-wrap";
      log.textContent = run.output_tail.join("\n");
      details.append(heading, log);
      section.append(details);
    }
    const proposal = run.delivery || run.candidate;
    if (proposal) {
      const details = document.createElement("details");
      details.dataset.keep = `${run.id}:diff`;
      details.open = opened.has(details.dataset.keep);
      const heading = document.createElement("summary");
      heading.textContent = run.delivery ? "Alterações aprovadas · testes e revisão" : "Diff ainda não aprovado";
      const evidence = document.createElement("pre");
      evidence.style.whiteSpace = "pre-wrap";
      evidence.textContent = `${proposal.path}\n\n${proposal.tests}\n\n${proposal.review || ""}\n\n${proposal.diff}`;
      if (run.delivery) evidence.textContent += `\n\nNa raiz do projeto:\ngit apply --check "${proposal.path}"\ngit apply "${proposal.path}"`;
      details.append(heading, evidence);
      section.append(details);
      if (run.delivery?.digest && !run.active && !run.applied && run.integration !== "manual" && (run.integration !== "auto" || (run.report && !run.report.startsWith("Verificando")))) {
        const apply = document.createElement("button");
        apply.className = "btn-primary";
        apply.textContent = "Aplicar ao projeto";
        apply.onclick = async () => {
          apply.disabled = true;
          try { await api("/api/apply",{method:"POST",body:JSON.stringify({id:run.id})}); }
          catch (e) { $("exec-error").textContent = e.message; }
          finally { apply.disabled=false; poll(); }
        };
        section.append(apply);
      }
    }
    if(run.team==="__round__"){
      const tableButton=node("button","btn-ghost",run.active?"Participar da mesa":"Abrir mesa e ata");
      tableButton.onclick=()=>district.open("meeting",run.id);
      section.append(tableButton);
    }
    mountUndo(section,run,state.project,api,poll);
    section.append(node("h3","task-caption","Etapas da equipe"));
    for (const [role, step] of Object.entries(run.steps)) {

      const row = node("details","stage");
      row.id = "stage-" + run.id + "-" + role;
      row.dataset.keep = row.id;
      const label = node("summary","stage-heading");
      label.append(node("span","",roleName(role)),node("span",step.status,statusName(step.status)));
      row.append(label);
      if (step.error) row.append(node("p","task-error",step.error));
      if (purposes[role]) row.append(node("p","task-action",purposes[role]));
      if (step.deps?.length) row.append(node("p","task-sub","Depende de " + step.deps.map(roleName).join(", ")));
      if (step.tool) row.append(node("p","task-action","Última ação · " + actionName(step.tool)));
      for (const w of step.workers || []) {
        const worker = node("details","worker");
        worker.dataset.keep = row.id + "-" + w.idx;
        worker.append(node("summary","",w.lens + " · " + statusName(w.status)),node("pre","",w.error || cleanAnswer(w.output) || (w.tool ? actionName(w.tool) : statusName(w.status))));
        row.append(worker);
      }
      if (step.output) {
        const text = node("div","agent-text");
        renderMarkdown(text,cleanAnswer(step.output));
        row.append(text);
      }
      if (Object.keys(step.inputs || {}).length) {
        const inputs = node("details","worker");
        inputs.dataset.keep = row.id + "-inputs";
        inputs.append(node("summary","","Informações recebidas"),node("pre","",Object.entries(step.inputs).map(([from, output]) => roleName(from) + "\n" + output).join("\n\n")));
        row.append(inputs);
      }
      if (!run.applied && !state.run.active && (!run.planning && (run.mode !== "propose" || run.workspace)) &&
          Array.isArray(step.deps) && step.deps.every((dep) => run.steps[dep]?.status === "done")) {
        const retry = document.createElement("button");
        retry.className = "btn-ghost";
        retry.textContent = "Repetir etapa";
        retry.title = "Os resultados dependentes ficarão desatualizados.";
        retry.onclick = async () => {
          retry.disabled = true;
          try {
            await api("/api/graph/retry", {method:"POST", body:JSON.stringify({id:run.id, role,project:state.project})});
            poll();
          } catch (err) {
            label.textContent = err.message;
            retry.disabled = false;
          }
        };
        row.append(retry);
      }
      section.append(row);
    }

    if (u.input || u.output || u.cost) section.append(node("p","task-sub",usage));
    reader.replaceChildren(section);
    for (const detail of reader.querySelectorAll("details[data-keep]")) {
      if (opened.has(detail.dataset.keep)) detail.open = true;
    }
    if (previous === selectedTaskId) reader.scrollTop = position;
    else {
      reader.scrollTop = 0;
      const row = document.getElementById(`stage-${run.id}-${linked.role}`);
      if (row && linked.step) {
        row.open = true;
        row.scrollIntoView({block:"nearest"});
      }
    }
    reader.dataset.selected = selectedTaskId;
    delete reader.dataset.session;
  }
  if (filtered.length) list.append(node("h3","task-caption list-heading","Outras conversas"));
  const ids = new Set(filtered.map((s) => s.id));
  const ordered = [];
  const children = new Map();
  for (const s of filtered) {
    if (!children.has(s.parent_id)) children.set(s.parent_id, []);
    children.get(s.parent_id).push(s);
  }
  const seen = new Set();
  function addSession(s, child) {
    if (seen.has(s.id)) return;
    seen.add(s.id);
    ordered.push({ s, child });
    for (const c of children.get(s.id) || []) addSession(c, true);
  }
  const roots = filtered.filter((s) => !s.parent_id || !ids.has(s.parent_id));
  for (const root of roots) addSession(root, false);
  for (const s of filtered) addSession(s, false);

  const sel = filtered.find((s) => s.id === selectedTaskId) || filtered[0];
  if (!selected) selectedTaskId = sel?.id ?? null;

  for (const { s, child } of ordered) {
    const el = document.createElement("button");
    const isBusy = s.status === "trabalhando";
    const isErr = s.tool_status === "error" || s.status === "failed";
    el.className = `tarefa-item${child ? " child" : ""}${s.id === selectedTaskId ? " selected" : ""}`;
    const floorName = state.floors[office.groupOf(s)]?.[0] || "Recepção";
    el.innerHTML = `
      <div class="tarefa-title">
        <span class="dot ${isBusy ? "busy" : isErr ? "error" : ""}"></span>
        <span>${escapeHtml(s.title || "Conversa")}</span>
      </div>
      <div class="tarefa-meta">${escapeHtml(floorName)} · ${escapeHtml(isBusy && s.tool ? actionName(s.tool) : statusName(s.status))}</div>`;
    el.addEventListener("click", () => {
      selectedTaskId = s.id;
      renderTarefas();
    });
    list.appendChild(el);
  }

  if (selected) return;
  if (sel) {
    selectedTaskId = sel.id;
    const floorName = state.floors[office.groupOf(sel)]?.[0] || "Recepção";
    $("reader-meta").textContent = `${floorName} · ${statusName(sel.status)}`;
    $("reader-title").textContent = sel.title || "Conversa";
    renderToolPills($("reader-tools"), sel.tools);
    showAgent(reader, sel);
    $("btn-goto-floor").classList.remove("hidden");
    $("btn-rerun").classList.add("hidden");
  } else {
    $("reader-meta").textContent = "Nenhuma tarefa";
    $("reader-title").textContent = taskFilter === "all" ? "Seu primeiro pedido" : "Nenhuma tarefa neste filtro";
    $("reader-tools").innerHTML = "";
    delete reader.dataset.session;
    reader.replaceChildren();
    const empty = node("div", "task-empty");
    const first = taskFilter === "all";
    empty.append(node("p", "", first ? "Acompanhe o andamento, leia as entregas e retome etapas interrompidas aqui." : "Não encontramos pedidos com esse status."));
    const action = node("button", "btn-ghost", first ? "Escrever pedido" : "Ver todas as tarefas");
    action.onclick = () => {
      if (first) $("exec-prompt").focus();
      else document.querySelector('[data-filter="all"]')?.click();
    };
    empty.append(action);
    reader.append(empty);
    $("btn-goto-floor").classList.add("hidden");
    $("btn-rerun").classList.add("hidden");
  }
}


$("btn-goto-floor").addEventListener("click", () => {
  const {run} = contextFor(selectedTaskId);
  const rows = office.sessions.filter(s => run && contextFor(s.id).run === run && s.id !== run.parentSessionID);
  const sel = office.sessions.find(s => s.id === selectedTaskId) || rows.find(s => s.status === "trabalhando") || rows[0];
  if (!sel) return;
  office.enterFloor(office.groupOf(sel));
  selectedRoomAgentId = sel.id;
  office.selectAgent(sel.id);
  switchTab("predio");
  renderPredioUI();
});

$("btn-rerun").addEventListener("click", () => {
  const {run} = contextFor(selectedTaskId);
  if (!run) return;
  prepareRequest(run.prompt,run.mode);
});
// --- ATIVIDADE ---
function renderAtividade() {
  if (!state) return;
  const total = state.sessions.length;
  const busy = state.sessions.filter((s) => s.status === "trabalhando").length;
  const errors = state.sessions.filter((s) => s.tool_status === "error").length;
  let occupied = 0;

  const tbody = $("floors-table");
  tbody.innerHTML = "";
  for (const [role, [label]] of Object.entries(state.floors)) {
    const rows = state.sessions.filter((s) => office.groupOf(s) === role);
    if (rows.length) occupied++;
    const runCount = rows.filter((s) => s.status === "trabalhando").length;
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${escapeHtml(label)}</td><td style="color:${runCount ? "var(--green)" : "var(--muted)"}">${runCount}</td><td>${rows.length}</td>`;
    tr.addEventListener("click", () => {
      office.enterFloor(role);
      switchTab("predio");
      renderPredioUI();
    });
    tbody.appendChild(tr);
  }

  $("stat-total").textContent = String(total);
  $("stat-busy").textContent = String(busy);
  $("stat-floors").textContent = String(occupied);
  $("stat-errors").textContent = String(errors);

  const recent = $("recent-list");
  recent.innerHTML = "";
  for (const s of state.sessions.slice(0, 12)) {
    const div = document.createElement("div");
    div.className = "agent-row";
    const isBusy = s.status === "trabalhando";
    div.innerHTML = `
      <span class="dot ${isBusy ? "busy" : ""}"></span>
      <div>
        <div class="agent-row-title">${escapeHtml(s.title || "Conversa")}</div>
        <div class="agent-row-sub">${escapeHtml(state.floors[office.groupOf(s)]?.[0] || "Recepção")} · ${escapeHtml(statusName(s.status))}</div>
      </div>`;
    div.addEventListener("click", () => {
      selectTask(s.id);
    });
    recent.appendChild(div);
  }

  const costBody = $("cost-table");
  if (costBody) {
    costBody.innerHTML = "";
    const byRole = new Map();
    for (const run of state.graph_runs || []) {
      for (const [role, step] of usageEntries(run)) {
        const cur = byRole.get(role) || { input: 0, output: 0, cost: 0 };
        cur.input += Number(step.tokens?.input || 0);
        cur.output += Number(step.tokens?.output || 0);
        cur.cost += Number(step.cost || 0);
        if (cur.input || cur.output || cur.cost) byRole.set(role, cur);
      }
    }
    if (!byRole.size) {
      costBody.innerHTML = `<tr><td colspan="4" style="color:var(--muted)">Sem uso registrado ainda.</td></tr>`;
    } else {
      for (const [role, u] of byRole) {
        const tr = document.createElement("tr");
        tr.innerHTML = `<td>${escapeHtml(liftFloor(role))}</td><td>${fmtTokens(u.input)}</td><td>${fmtTokens(u.output)}</td><td>${fmtUsd(u.cost)}</td>`;
        costBody.appendChild(tr);
      }
    }
  }

  const memBox = $("memory-list");
  if (memBox) {
    memBox.innerHTML = "";
    const entries = Object.entries(state.memory || {});
    if (!entries.length) {
      memBox.innerHTML = `<div class="agent-row"><div class="agent-row-sub">Nenhuma memória salva neste projeto.</div></div>`;
    } else {
      for (const [role, titles] of entries) {
        const row = document.createElement("div");
        row.className = "agent-row";
        row.style.justifyContent = "space-between";
        row.innerHTML = `
          <div>
            <div class="agent-row-title">${escapeHtml(liftFloor(role))} (${titles.length})</div>
            <div class="agent-row-sub">${titles.map(escapeHtml).join(" · ")}</div>
          </div>`;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-ghost small";
        btn.textContent = "Esquecer";
        btn.onclick = async (e) => {
          e.stopPropagation();
          const res = await api("/api/memory/clear", { method: "POST", body: JSON.stringify({ role }) });
          if (res.state) applyState(res.state);
        };
        row.appendChild(btn);
        memBox.appendChild(row);
      }
    }
  }
}

$("btn-clear-all-memory").onclick = async () => {
  const res = await api("/api/memory/clear", { method: "POST", body: JSON.stringify({ role: "*" }) });
  if (res.state) applyState(res.state);
};

// --- EXEC BAR ---
let modelDirty = false;
let modelSaving = false;

let modelProject, modelKey;
function renderModels(current) {
  const picker = $("exec-model");
  const src=state?.hotel?.provider;
  const ids = src ? state.hotel.models.filter(id=>id.startsWith(src+"/")) : [...new Set([...ideModels, ...(state?.models || []), current].filter(Boolean))].sort();
  if(state.hotel?.smart&&!ids.includes(current))current="";
  if(src&&!state.hotel?.smart&&!ids.includes(current))current=src==="antigravity"?"":ids[0]||"";
  const labels=state?.hotel?.labels||{};
  const loading = !ids.length && !!state.hotel?.loadingModels;
  const key = JSON.stringify([src,ids,labels,state.hotel?.smart,loading]);
  if (key !== modelKey) {
    const groups = new Map();
    for (const id of ids) {
      const slash = id.indexOf("/");
      const provider = slash < 0 ? "Outros" : id.slice(0,slash);
      if (!groups.has(provider)) {
        const group = document.createElement("optgroup");
        group.label = provider==="antigravity"?"Antigravity":provider;
        groups.set(provider,group);
      }
      groups.get(provider).append(new Option(labels[id]||id.slice(slash+1),id));
    }
    picker.replaceChildren(new Option(loading?"Carregando modelos…":state.hotel?.smart?"Automático":src?"Selecione um modelo":"Modelo padrão",""), ...groups.values());
    modelKey = key;
  }
  if (picker.value !== current) picker.value = current;
  picker.disabled = loading;
  picker.title = loading ? "Consultando o Antigravity…" : current || "Modelo padrão";
  $("model-origin").hidden=state?.hotel?.source!=="antigravity";
}

let saveSequence=0;
async function commitModel() {
  const project=state.project,seq=++saveSequence;
  const val=$("exec-model").value.trim();
  $("exec-model").title=val||"Modelo padrão";
  modelSaving=true;
  try {
    const res=await api("/api/model",{method:"POST",body:JSON.stringify({model:val,project})});
    if(seq!==saveSequence||project!==state.project)return;
    if($("exec-model").value.trim()===val)modelDirty=false;
    if(res.state?.project===project)applyState(res.state);
  }catch(err){
    if(seq===saveSequence)$("exec-error").textContent="Modelo não salvo. "+err.message;
  }finally{
    if(seq===saveSequence)modelSaving=false;
  }
}

$("exec-model").addEventListener("input", () => { modelDirty = true; });
$("exec-model").addEventListener("change", commitModel);
$("btn-refresh-models").addEventListener("click", async () => {
  $("btn-refresh-models").disabled = true;
  try {
    await api("/api/models/refresh", { method: "POST", body: "{}" });
    setTimeout(poll, 1200);
  } catch (e) {
    $("exec-error").textContent = e.message;
  } finally {
    setTimeout(() => { $("btn-refresh-models").disabled = false; }, 1500);
  }
});

function confirmEditProject(projectPath, mode, scheduled = false) {
  if (mode === "read") return Promise.resolve({terminal:false});
  const offerTerminal = !$("terminal-block").checked && mode === "edit" && !scheduled && state.hotel?.source === "antigravity";
  const key = `torre_edit_ok:${projectPath}`;
  if (!offerTerminal && localStorage.getItem(key) === "1") return Promise.resolve({terminal:false});
  $("terminal-choice").hidden = !offerTerminal;
  $("use-terminal").checked = false;
  const terminalHint = $("terminal-choice").querySelector(".modal-desc");
  const asksDeploy = /\b(deploy|publique|publicar|suba em produ[cç][aã]o)\b/i.test($("exec-prompt").value);
  terminalHint.textContent = asksDeploy && $("deploy-block").checked ? "A publicação está bloqueada em Ajustes. Confira os comandos individualmente." : asksDeploy
    ? "Seu pedido menciona publicação. Para executar o deploy na rodada, habilite o terminal e aprove o comando quando o Hotel perguntar."
    : "A Qualidade pode devolver verificações para Desenvolvimento. Aprove os comandos necessários quando o Hotel perguntar.";
  $("confirm-edit-remember").parentElement.style.display = offerTerminal ? "none" : "";
  $("edit-description").textContent = mode === "propose" ? "Criar uma proposta em uma cópia deste projeto?" :
    "Os agentes poderão editar arquivos diretamente nesta pasta.";
  const modal = $("confirm-edit-modal");
  $("confirm-edit-project").textContent = projectPath;
  $("confirm-edit-remember").checked = true;
  return new Promise((resolve) => {
    const finish = (ok) => {
      modal.onclose = null;
      $("btn-ok-confirm-edit").onclick = null;
      $("btn-cancel-confirm-edit").onclick = null;
      modal.onclick = null;
      if (modal.open) modal.close();
      if (ok && !offerTerminal && $("confirm-edit-remember").checked) localStorage.setItem(key, "1");
      resolve(ok ? {terminal:offerTerminal && $("use-terminal").checked} : null);
    };
    $("btn-ok-confirm-edit").onclick = () => finish(true);
    $("btn-cancel-confirm-edit").onclick = () => finish(false);
    modal.onclick = (e) => { if (e.target === modal) finish(false); };
    modal.onclose = () => finish(false);
    modal.showModal();
  });
}

let pendingAttachments = [];

function renderAttachments() {
  const box = $("exec-attachments");
  if (!box) return;
  box.innerHTML = "";
  pendingAttachments.forEach((att, idx) => {
    const chip = document.createElement("div");
    chip.className = "attach-chip";
    chip.title = att.name || `Imagem ${idx + 1}`;
    const img = document.createElement("img");
    img.src = att.dataUrl;
    img.alt = att.name || `Imagem ${idx + 1}`;
    const rm = document.createElement("button");
    rm.type = "button";
    rm.className = "attach-rm";
    rm.textContent = "×";
    rm.title = "Remover imagem";
    rm.onclick = () => {
      pendingAttachments.splice(idx, 1);
      renderAttachments();
    };
    chip.append(img, rm);
    box.appendChild(chip);
  });
}

function addImageFiles(fileList) {
  const files = [...(fileList || [])];
  for (const file of files) {
    if (!file.type || !file.type.startsWith("image/")) {
      $("exec-error").textContent = "Apenas imagens são suportadas como anexo.";
      continue;
    }
    if (pendingAttachments.length >= 8) {
      $("exec-error").textContent = "Máximo de 8 imagens por rodada.";
      break;
    }
    if (file.size > 8 * 1024 * 1024) {
      $("exec-error").textContent = `Imagem '${file.name}' excede 8 MB.`;
      continue;
    }
    const owner=state.project;
    const reader = new FileReader();
    reader.onload = () => {
      if(owner!==state.project)return;
      if (typeof reader.result === "string" && pendingAttachments.length < 8) {
        pendingAttachments.push({ name: file.name || "imagem.png", dataUrl: reader.result });
        renderAttachments();
      }
    };
    reader.readAsDataURL(file);
  }
}

$("btn-attach")?.addEventListener("click", () => $("exec-files")?.click());
$("exec-files")?.addEventListener("change", (e) => {
  addImageFiles(e.target.files);
  e.target.value = "";
});
$("exec-prompt").addEventListener("paste", (e) => {
  const items = [...(e.clipboardData?.items || [])];
  const imgFiles = items
    .filter((it) => it.kind === "file" && it.type.startsWith("image/"))
    .map((it) => it.getAsFile())
    .filter(Boolean);
  if (!imgFiles.length) return;
  if (!e.clipboardData.getData("text/plain")) e.preventDefault();
  addImageFiles(imgFiles);
});
const execBarEl = document.querySelector(".exec-bar");
if (execBarEl) {
  execBarEl.addEventListener("dragover", (e) => {
    if ([...(e.dataTransfer?.types || [])].includes("Files")) {
      e.preventDefault();
      execBarEl.classList.add("drag-over");
    }
  });
  execBarEl.addEventListener("dragleave", () => execBarEl.classList.remove("drag-over"));
  execBarEl.addEventListener("drop", (e) => {
    e.preventDefault();
    execBarEl.classList.remove("drag-over");
    addImageFiles(e.dataTransfer?.files);
  });
}

async function triggerRun() {
  const button = $("btn-run");
  if (button.disabled || !state) return;
  button.disabled = true;
  try {
    await submitRequest();
  } finally {
    button.disabled = false;
  }
}
function requestText(){
  const spec=$("exec-spec").value.trim();
  return ($("exec-prompt").value.trim() || (pendingAttachments.length?"Analise as imagens anexadas.":""))
    + (spec?"\nCritérios de aceite:\n"+spec:"")+desk.context();
}
async function submitRequest() {
  const rawPrompt = $("exec-prompt").value.trim();
  if (!rawPrompt && !pendingAttachments.length) {
    $("exec-error").textContent = "Descreva o pedido ou anexe uma imagem.";
    $("exec-prompt").focus();
    return;
  }
  const project=state.project;
  const prompt=requestText();
  if(!await desk.flush())return;
  if(project!==state.project||prompt!==requestText())return;
  const scheduledAt = $("exec-at").value ? new Date($("exec-at").value).getTime() : undefined;
  const repeat = $("repeat").value;
  if (!scheduledAt && repeat !== "once") {
    $("run-options").showModal();
    $("exec-at").focus();
    $("exec-at").setCustomValidity("Escolha a primeira execução.");
    $("exec-at").reportValidity();
    return;
  }
  const team = $("exec-team").value;
  const mode = $("exec-mode").value;
  if(["__meeting__","__round__"].includes(team)&&mode!=="read"){
    $("exec-error").textContent="Escolha Só analisar para reunir a equipe.";
    return;
  }
  const consent = await confirmEditProject(project, mode, !!scheduledAt);
  if (!consent) return;
  if (project !== state.project || prompt!==requestText()) {
    $("exec-error").textContent = "O pedido ou projeto mudou. Confira antes de iniciar novamente.";
    return;
  }
  const model = $("exec-model").value.trim();
  const gate = $("exec-gate").checked;
  const memory = $("exec-memory").checked;
  const control={fixed:$("fixed-model").checked,verify:true,pilot:readPilot()};
  if($("view-check").checked){
    let journey;
    try{journey=readJourney()}catch(e){$("exec-error").textContent=e.message;return}
    control.visual={...journey,url:$("view-url").value,reference:$("view-reference").value,start:$("view-start").checked};
  }
  const attachments = [...pendingAttachments];
  modelDirty = false;
  $("exec-error").textContent = "";
  try {
    if(project!==state.project||prompt!==requestText())return;
    const res = await api("/api/run", {
      method: "POST",
      body: JSON.stringify({ project, economy:$("economy").checked, continuationId:desk.continuationId||undefined, team, prompt, mode, model, control, reviewModels: (ideModels.length?ideModels:state.models).filter(id => id.split("/")[0] === model.split("/")[0]), gate, memory, terminal:consent.terminal, attachments, scheduledAt, repeat, integration:$("integration").value, bestOf: mode === "propose" ? Number($("exec-best").value) : 1 }),
    });
    if(project!==state.project){poll();return}
    resetJourney();
    $("view-check").checked=$("view-start").checked=false;
    if (res.run?.id && !res.run.queued) {
      selectedTaskId = res.run.id;
      taskFilter = "all";
      document.querySelectorAll(".filter-chip").forEach(btn => btn.classList.toggle("active", btn.dataset.filter === "all"));
    }
    if(team==="__round__"&&project===state.project&&!res.run?.queued)district.open("meeting",res.run?.id);
    if(project!==state.project||prompt!==requestText()){poll();return}
    desk.clearSelection();
    $("exec-prompt").value = "";
    $("exec-spec").value = "";
    desk.changed();
    await desk.flush();
    $("exec-at").value = "";
    $("repeat").value = "once";
    $("integration").value = "approve";
    updateAlternatives();
    pendingAttachments = pendingAttachments.filter(item=>!attachments.includes(item));
    renderAttachments();
    if (res.run?.queued) {
      sfx.play("queue");
      $("exec-status").textContent = res.run.scheduledAt ? `Agendado: ${new Date(res.run.scheduledAt).toLocaleString()}` : `Na fila (#${res.run.position})`;
      $("exec-status").style.color = "var(--accent)";
    } else {
      sfx.play("start");
    }
    poll();
  } catch (err) {
    $("exec-error").textContent = err.message;
  }
}

$("btn-run").addEventListener("click", triggerRun);
async function changeRoutine(id,action,fields={}) {
  try {
    await api("/api/routine",{method:"POST",body:JSON.stringify({id,action,...fields})});
    if (action==="edit") $("routine-edit").close();
    poll();
  } catch (e) { $(action==="edit"?"routine-error":"exec-error").textContent=e.message; }
}
$("options-toggle").addEventListener("click", () => $("run-options").showModal());
for (const button of document.querySelectorAll("[data-close-options]")) {
  button.addEventListener("click", () => button.closest("dialog").close());
}
$("run-options").addEventListener("input",updateAlternatives);
function updateAlternatives() {
  const best = $("exec-best");
  best.hidden = $("exec-mode").value !== "propose";
  $("integration-field").hidden = best.hidden;
  $("exec-at").setCustomValidity("");
  const auto = !best.hidden && $("integration").value==="auto";
  $("integration-note").textContent = auto ? "Aplica a recomendada no projeto limpo e repete os testes. O commit fica com você." : $("integration").value==="manual" ? "Baixe ou aplique o patch pelo terminal." : "Revise em Tarefas e clique em Aplicar ao projeto.";
  $("options-toggle").textContent = "Ajustes"+(auto?" · Automática":"")+($("exec-at").value?" · "+$("repeat").selectedOptions[0].text:"");
  $("exec-memory").disabled = !best.hidden && best.value !== "1";
}
$("exec-mode").addEventListener("change", updateAlternatives);
$("exec-best").addEventListener("change", updateAlternatives);
updateAlternatives();
$("exec-prompt").addEventListener("keydown", (e) => {
  if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();triggerRun()}
});
$("btn-stop").addEventListener("click", async () => {
  await api("/api/stop", { method: "POST", body: JSON.stringify({ id: state.run.id }) });
  poll();
});
const phaseNames={waiting:"Aguardando",thinking:"Raciocinando",writing:"Gerando",editing:"Editando",tool:"Ferramentas",processing:"Processando"};
function elapsed(ms) {
  const sec=Math.floor(Math.max(0,ms)/1000);
  return sec>=60?Math.floor(sec/60)+"min "+String(sec%60).padStart(2,"0")+"s":sec+"s";
}
function phaseSummary(m,now) {
  const totals={...m.phases};
  if(m.phase && m.total==null) totals[m.phase]=(totals[m.phase]||0)+Math.max(0,now-(m.phaseAt??m.start));
  return Object.entries(totals).filter(([,v])=>v>0).map(([phase,v])=>phaseNames[phase]+" "+elapsed(v)).join(" · ");
}
function renderWorkClock(run){
  const clock=$("work-clock"), now=Date.now();
  const active=run?.active&&!run.awaiting&&run.guidance?.pause!=="paused" ?
    (run.timings||[]).filter(m=>m.total==null && m.phase && m.via!=="local") : [];
  clock.hidden=!active.length;
  if(!active.length) return;
  const lines=active.map(m=>{
    const age=now-(m.activityAt??m.start);
    const slow=age>=90000;
    return [m.tag+" · "+(phaseNames[m.phase]||"Ativo")+" · "+elapsed(now-m.start),
      slow?"Sem nova entrega há "+elapsed(age)+" · confira o log":phaseSummary(m,now)].join("\n");
  });
  clock.textContent=lines.join("\n");
  clock.dataset.slow=String(active.some(m=>now-(m.activityAt??m.start)>=90000));
  clock.title="Tempos aproximados pelo último evento recebido. Um intervalo longo não significa que a tarefa parou.";
}
function renderLog(run) {
  const timing = (run.timings || []).map(m=>{
    const ms = n=> n == null ? "—" : n>=1000 ? elapsed(n) : n+"ms"
    return [m.tag,m.via,m.model || "", "total "+ms(m.total??(run.active?Date.now()-m.start:null)),phaseSummary(m,Date.now()),m.cycles?m.cycles+" ciclos":"", "início CLI "+ms(m.spawn),
      "sessão "+ms(m.session), "1º texto "+ms(m.first), "ferramentas "+ms(m.tools),
      "janela de texto "+ms(m.last == null ? null : m.last-m.first), "intervalo anterior "+ms(m.idle)].join(" · ")
  })
  if (run.route) timing.unshift("Fluxo "+run.route)
  const output = [...timing,...(run.output_tail || [])].join("\n") || "Sem saída ainda.";
  const log = $("exec-log-pre");
  if (log.textContent !== output) {
    const follow = log.clientHeight > 0 && log.scrollHeight - log.scrollTop - log.clientHeight < 6;
    log.textContent = output;
    if (follow) log.scrollTop = log.scrollHeight;
  }
}
function setLogOpen(open) {
  $("exec-log-drawer").classList.toggle("hidden", !open);
  $("btn-toggle-log").setAttribute("aria-expanded", String(open));
  if (!open) $("btn-toggle-log").focus({preventScroll:true});
  else {
    renderLog(state?.run || {});
    const log = $("exec-log-pre");
    log.scrollTop = log.scrollHeight;
  }
}
$("btn-toggle-log").addEventListener("click", () => setLogOpen($("exec-log-drawer").classList.contains("hidden")));
$("btn-close-log").addEventListener("click", () => setLogOpen(false));
window.addEventListener("keydown", event => {
  if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector("dialog[open]") &&
      !$("exec-log-drawer").classList.contains("hidden")) setLogOpen(false);
});

// Rebuilding an open select on every poll loses keyboard position on Windows.
let teamOptionsKey;
function syncTeamOptions() {
  const key = JSON.stringify([state.project, state.floors, state.teams.map(team => team.name)]);
  if (teamOptionsKey === key) return;
  teamOptionsKey = key;
  const sel = $("exec-team");
  const hadOptions = sel.options.length > 0;
  const cur = sel.value;
  sel.innerHTML = `<option value="__chefe__">Equipe automática</option>`;
  sel.add(new Option("Mesa-redonda · 6 falas","__round__"));
  sel.add(new Option("Reunião · 3 pareceres","__meeting__"));
  for (const [key,[label]] of Object.entries(state.floors)) {
    if (!["maestro","lobby"].includes(key)) sel.add(new Option("Só "+label,"@"+key));
  }
  for (const t of state.teams) {
    const opt = document.createElement("option");
    opt.value = t.name;
    opt.textContent = `/time-${t.name}`;
    sel.appendChild(opt);
  }
  if (hadOptions && [...sel.options].some((o) => o.value === cur)) sel.value = cur;
  else sel.value = "__chefe__";

  const savedSel = $("saved-teams-select");
  const curSaved = savedSel.value;
  savedSel.disabled = !state.teams.length;
  $("btn-load-team").disabled = $("btn-delete-team").disabled = savedSel.disabled;
  savedSel.innerHTML = "";
  if (savedSel.disabled) savedSel.add(new Option("Nenhuma equipe salva", ""));
  for (const t of state.teams) {
    const opt = document.createElement("option");
    opt.value = t.name;
    opt.textContent = t.name;
    savedSel.appendChild(opt);
  }
  if ([...savedSel.options].some((o) => o.value === curSaved)) savedSel.value = curSaved;

}
function renderExecBar() {
  if (!state) return;
  syncTeamOptions();
  if (state.hotel?.source !== "antigravity" && state.project !== modelProject && !state.models_loading) {
    modelProject = state.project;
    $("btn-refresh-models").click();
  }
  renderModels(modelDirty || modelSaving ? $("exec-model").value : state.model || "");
  $("btn-refresh-models").textContent = state.models_loading ? "…" : "↻";

  const run = state.run || {};
  const isRunning = Boolean(run.active);
  $("btn-run").classList.remove("hidden");
  const busy = state.graph_runs.filter(r => r.active).length;
  $("btn-run").textContent = $("exec-at").value ? "Agendar" : (state.cityStatus?.some(h=>h.active)||isRunning) ? `Enviar (${state.cityStatus?.reduce((s,h)=>s+h.active,0)??busy}/${state.cityLimit??3})` : "Iniciar";
  $("btn-stop").classList.toggle("hidden", busy !== 1);
  if (!$("exec-log-drawer").classList.contains("hidden")) renderLog(run);
  const status=$("exec-status");
   const phase=progress(run);
   const linked=!!run.id && state.graph_runs?.some(r=>r.id===run.id);
   status.disabled=!linked;
   status.title=linked ? "Abrir esta tarefa" : "";
   status.onclick=linked ? ()=>selectTask(run.id) : null;
   if (isRunning) {
     status.textContent=run.planning ? "Montando a equipe…" :
       phase.state==="running" && phase.busy===1 ? describeRun(run).current+" em andamento" : phase.title;
     status.style.color=phase.state==="decision" ? "var(--accent)" : "var(--green)";
   } else if (run.error || pendingReview(run)) {
     status.textContent=pendingReview(run) ? (linked ? "Ver pendências ↗" : "Revisão pendente") : runStatus(run);
     status.style.color=pendingReview(run) ? "var(--accent)" : "var(--danger)";
     if(!linked && run.error)status.title=run.error;
   } else {
     status.textContent=run.finished_at ? runStatus(run) : state.cli_available ? "Pronto" : "Modelo indisponível";
     status.style.color="var(--muted)";
   }
}

// --- MODAL BUSCA GLOBAL (Ctrl+K) ---
function openSearch() {
  if (document.querySelector("dialog[open]")) return;
  $("search-modal").showModal();
  $("search-input").value = "";
  renderSearchResults("");
  $("search-input").focus();
}
function closeSearch() { $("search-modal").close(); }

$("btn-search").addEventListener("click", openSearch);
$("search-modal").addEventListener("click", (e) => {
  if (e.target === $("search-modal")) closeSearch();
});
window.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    openSearch();
  }
});
$("search-input").addEventListener("input", (e) => renderSearchResults(e.target.value));

function renderSearchResults(q) {
  if (!state) return;
  const term = q.trim().toLowerCase();
  const hits = [];
  for (const [role, [label]] of Object.entries(state.floors)) {
    if (!term || label.toLowerCase().includes(term) || role.includes(term)) {
      hits.push({ kind: "Andar", title: label, action: () => { office.enterFloor(role); switchTab("predio"); renderPredioUI(); } });
    }
  }
  if (!document.querySelector('[data-tab="grafo"]')?.hidden) for (const t of state.teams) { // Equipes oculta (2026-12-19)
    if (!term || t.name.includes(term)) {
      hits.push({ kind: "Equipe", title: `/time-${t.name}`, action: () => { $("team-name-input").value = t.name; graph.setTeam(t.roles, t.deps, t.workers || {}); switchTab("grafo"); } });
    }
  }
  for (const run of state.graph_runs || []) {
    if (!term || run.prompt.toLowerCase().includes(term)) {
      hits.push({kind:"Pedido", title:run.prompt, action:() => selectTask(run.id)});
    }
  }
  for (const s of state.sessions) {
    if (contextFor(s.id).run) continue;
    if (!term || `${s.title || ""} ${s.agent || ""} ${s.id}`.toLowerCase().includes(term)) {
      hits.push({ kind: "Sessão", title: s.title || s.id, action: () => { selectTask(s.id); } });
    }
  }
  const box = $("search-results");
  box.innerHTML = "";
  for (const h of hits.slice(0, 20)) {
    const row = document.createElement("button");
    row.className = "search-hit";
    row.innerHTML = `<span>${escapeHtml(h.title)}</span><span class="search-hit-kind">${h.kind}</span>`;
    row.addEventListener("click", () => { closeSearch(); h.action(); });
    box.appendChild(row);
  }
}

// Blocos ```diff ganham linhas coloridas; o resto fica como código puro.
function codeBlock(lines) {
  const diff = lines.lang === "diff" || lines.some((l) => l.startsWith("@@"));
  const body = diff
    ? lines.map((l) => {
        const k = l.startsWith("+") && !l.startsWith("+++") ? "add"
          : l.startsWith("-") && !l.startsWith("---") ? "del"
          : l.startsWith("@@") ? "hunk" : "";
        return `<span class="dl ${k}">${escapeHtml(l) || " "}</span>`;
      }).join("")
    : escapeHtml(lines.join("\n"));
  return `<pre class="${diff ? "diff" : ""}"><code>${body}</code></pre>`;
}

// Markdown leve e seguro: escapa tudo primeiro, depois aplica a formatação.
function renderMarkdown(el, text) {
  const inline = (s) => escapeHtml(s)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
  const out = [];
  let list = null, code = null, para = [], table = [];
  const flushPara = () => { if (para.length) { out.push(`<p>${para.map(inline).join("<br>")}</p>`); para = []; } };
  const flushList = () => { if (list) { out.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join("")}</${list.tag}>`); list = null; } };
  const splitCells = (ln) => ln.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
  const flushTable = () => {
    if (!table.length) return;
    if (table.length >= 2 && /^[\s|:-]+$/.test(table[1])) {
      const head = splitCells(table[0]).map((c) => `<th>${inline(c)}</th>`).join("");
      const body = table.slice(2).map((row) => `<tr>${splitCells(row).map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("");
      out.push(`<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`);
    } else {
      para.push(...table);
      flushPara();
    }
    table = [];
  };
  for (const line of String(text).split(/\r?\n/)) {
    if (code) {
      if (/^\s*```/.test(line)) { out.push(codeBlock(code)); code = null; }
      else code.push(line);
      continue;
    }
    if (/^\s*```/.test(line)) { flushPara(); flushList(); flushTable(); code = []; code.lang = line.trim().slice(3).trim(); continue; }
    if (/^\s*\|.+\|\s*$/.test(line)) { flushPara(); flushList(); table.push(line); continue; }
    flushTable();
    const h = line.match(/^(#{1,4})\s+(.*)/);
    const ul = line.match(/^\s*[-*+]\s+(.*)/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)/);
    if (h) { flushPara(); flushList(); out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); }
    else if (ul || ol) {
      flushPara();
      const tag = ul ? "ul" : "ol";
      if (list && list.tag !== tag) flushList();
      list ??= { tag, items: [] };
      list.items.push((ul || ol)[1]);
    } else if (/^\s*>/.test(line)) { flushPara(); flushList(); out.push(`<blockquote>${inline(line.replace(/^\s*>\s?/, ""))}</blockquote>`); }
    else if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) { flushPara(); flushList(); out.push("<hr>"); }
    else if (!line.trim()) { flushPara(); flushList(); }
    else { flushList(); para.push(line); }
  }
  if (code) out.push(codeBlock(code));
  flushTable();
  flushPara(); flushList();
  el.innerHTML = out.join("");
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}



const liftLabels = {waiting:"Na fila", running:"Em execução", done:"Entregue",
  failed:"Falhou", blocked:"Bloqueado", stale:"Desatualizado",
  cancelled:"Cancelado", interrupted:"Interrompido"};
const liftCab = $("lift-cab");
let liftViewKey;
let responseRun;
const liftFloor = (role) => state.floors[role]?.[0] || role;
const fmtTokens = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n || 0));
const fmtUsd = (c) => `US$ ${Number(c || 0).toFixed(3).replace(".", ",")}`;
// Use the same per-call counters as the Director and the pilot limits. Old
// histories only have step summaries. Never add both sources together.
function usageEntries(run) {
  const calls=(run?.timings||[]).filter(t=>t.via!=="local"&&(t.input!=null||t.output!=null||t.cost!=null));
  if(!calls.length)return Object.entries(run?.steps||{});
  return calls.map(t=>[t.tag,{tokens:t,cost:t.cost}]);
}

function runUsage(run) {
  let input = 0, output = 0, cost = 0;
  for (const [,step] of usageEntries(run)) {
    input += Number(step.tokens?.input || 0);
    output += Number(step.tokens?.output || 0);
    cost += Number(step.cost || 0);
  }
  return { input, output, cost };
}

function showLiftDetail(title, content) {
  responseRun = null;
  $("lift-response-actions").hidden = true;
  $("lift-response-status").textContent = "";
  $("lift-detail-title").textContent = title;
  renderMarkdown($("lift-detail-body"), content || "");
  $("lift-detail-body").scrollTop = 0;
  if (!$("lift-detail").open) $("lift-detail").showModal();
}
const quoteFrom = ([r, text]) => `### De ${liftFloor(r)}\n\n${text}`;

function updateLiftResponses() {
  if (!responseRun || !$("lift-detail").open) return;
  const run = state.project === responseRun.project
    ? state.graph_runs?.find((item) => item.id === responseRun.id) : null;
  const sections = Object.entries(run?.steps || {}).map(([role, step]) => ({
    heading: `${liftFloor(role)} · ${pendingReview(run) && role === "revisor" ? "Revisão pendente" : liftLabels[step.status] || step.status}`,
    content: step.output || step.error || "",
  }));
  const empty = "*Sem resposta de texto ainda.*";
  const md = sections.map(({heading, content}) => `## ${heading}\n\n${content || empty}`)
    .join("\n\n---\n\n") || (run ? empty : "*Rodada indisponível.*");
  if (responseRun.rendered !== md) {
    responseRun.rendered = md;
    renderMarkdown($("lift-detail-body"), md);
  }
  const available = sections.some(({content}) => content.trim());
  responseRun.markdown = available ? `# Respostas da rodada\n\n${md}\n` : "";
  $("lift-response-copy").disabled = !available || responseRun.copying;
  $("lift-response-download").disabled = !available;
}

$("lift-response-copy").onclick = async () => {
  const reader = responseRun;
  const button = $("lift-response-copy");
  if (!reader?.markdown || button.disabled) return;
  const status = $("lift-response-status");
  reader.copying = button.disabled = true;
  status.textContent = "Copiando…";
  let message;
  try {
    await navigator.clipboard.writeText(reader.markdown);
    message = "Texto copiado.";
  } catch {
    message = "Não foi possível copiar. Selecione o texto e copie manualmente.";
  } finally {
    reader.copying = false;
    if (responseRun === reader && $("lift-detail").open) {
      button.disabled = !reader.markdown;
      status.textContent = message;
    }
  }
};

$("lift-response-download").onclick = () => {
  if (!responseRun?.markdown) return;
  const status = $("lift-response-status");
  const link = document.createElement("a");
  let url;
  try {
    const id = String(responseRun.id).replace(/[^a-z0-9_-]/gi, "-").slice(0, 80);
    url = URL.createObjectURL(new Blob([responseRun.markdown], {type:"text/markdown;charset=utf-8"}));
    link.href = url;
    link.download = `respostas-rodada-${id}.md`;
    $("lift-detail").append(link);
    link.click();
    status.textContent = "Download solicitado.";
  } catch {
    status.textContent = "Não foi possível iniciar o download.";
  } finally {
    link.remove();
    if (url) setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
};

$("lift-maestro").onclick = () => {
  office.enterFloor("maestro");
  selectedRoomAgentId = null;
  office.selectAgent(null);
  renderPredioUI();
};

async function sendGateDecision(decision) {
  sfx.play("click");
  const note = $("lift-gate-note").value.trim();
  $("btn-gate-approve").disabled = true;
  $("btn-gate-reject").disabled = true;
  try {
    await api("/api/graph/approve", { method: "POST", body: JSON.stringify({ decision, note, id: $("lift-gate").dataset.id, key:$("lift-gate").dataset.key }) });
    poll();
  } catch (err) {
    $("exec-error").textContent = err.message;
  } finally {
    $("btn-gate-approve").disabled = false;
    $("btn-gate-reject").disabled = false;
  }
}
$("btn-gate-approve").onclick = () => sendGateDecision("approve");
$("btn-gate-reject").onclick = () => sendGateDecision("reject");
$("btn-needs-you").onclick = () => {
  office.enterFloor(null);
  selectedRoomAgentId = null;
  office.selectAgent(null);
  switchTab("predio");
  renderPredioUI();
  renderLift();
};

const liftToggle = $("toggle-lift");
const compactLift = window.matchMedia("(max-width: 959px), (max-height: 540px)");
let showLift = !compactLift.matches;
function syncLift() {
  liftToggle.hidden = Boolean(office.role);
  liftToggle.setAttribute("aria-expanded", String(showLift && !office.role));
  $("service-lift").hidden = Boolean(office.role) || !showLift;
}
liftToggle.onclick = () => {
  showLift = !showLift;
  syncLift();
};
compactLift.addEventListener("change", () => {
  showLift = !compactLift.matches;
  syncLift();
});

function focusRun(runs){
  const selected=contextFor(selectedTaskId).run?.id;
  return runs.find(r=>r.active&&r.awaiting&&r.id===selected)
    || runs.find(r=>r.active&&r.awaiting)||runs.find(r=>r.active&&r.id===selected)||runs.find(r=>r.active);
}

// Suggestions only prepare an empty draft, never replace a request or submit one.
document.querySelector(".lift-start").addEventListener("click", event => {
  const intent = event.target.closest("button")?.dataset.intent;
  if (!intent) return;
  const field = $("exec-prompt");
  if (!field.value.trim()) {
    $("exec-mode").value = "read";
    $("exec-mode").dispatchEvent(new Event("change", {bubbles:true}));
    field.value = intent;
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }
  field.focus();
});

function renderLift() {
  syncLift();
  if (office.role) return;
  const runs = state.graph_runs || [];
  const run = focusRun(runs) || runs[0];
  renderWorkClock(run);
  const steps = Object.entries(run?.steps || {});
  const customFloor=run?.team?.split(":")[1];
  const destinationFor=role=>customFloor&&state.floors[customFloor]?customFloor:role;
  const route = steps.length ? steps : ["analista", "engenheiro", "revisor"].map((r) => [r, null]);
  const latest = steps.findLastIndex(([, step]) => Object.keys(step.inputs || {}).length > 0);
  const [destination, received] = steps[latest] || [];
  const inputs = Object.entries(received?.inputs || {});
  const transfer = inputs.length ? `${inputs.map(([r]) => liftFloor(r)).join(" + ")} → ${liftFloor(destination)}` : "";
  const delivery = run?.delivery;
  const usage = runUsage(run);
  const trip = run?.active && run.id === office.run?.id ? office.squad : null;
  const key = JSON.stringify([trip?.key, trip?.t0, trip?.unloading, state.project, run?.id, run?.prompt, run?.active, run?.planning, run?.awaiting, run?.error, !!delivery,
    usage.input, usage.output, usage.cost, run?.fix_rounds, run?.acceptance,run?.checks,run?.fileChanges,run?.verificationBlocked,
    route.map(([r, s]) => [r, office.floorNumber(destinationFor(r)),liftFloor(destinationFor(r)), s?.status, s?.error, s?.inputs, s?.output, s?.log?.length, s?.log?.[s.log.length - 1]])]);
  if (key === liftViewKey) return;
  liftViewKey = key;
  const phase=progress(run);
  $("service-lift").dataset.phase=phase.state;
  renderSummary($("delivery-summary"),run,selectTask,prepareNext);
  const done = steps.filter(([role, step]) => step.status === "done" && !(role === "revisor" && pendingReview(run))).length;
  const count=steps.filter(([,step])=>step.status==="running").length;
  $("lift-progress").textContent = pendingReview(run)?"Revisão pendente":run?.awaiting?"Aprovar":run?.active?
    (count===1?"1 ativo":count+" ativos")+" · "+done+"/"+steps.length:"";
  $("mission-label").textContent = run?.recovering ? "Reconectando" : phase.title;
  $("mission-count").textContent = steps.length ? done + " / " + steps.length + " etapas" : "";
  $("mission-text").textContent = run?.prompt || "Conte o que precisa ou comece com uma sugestão. Você decide quando enviar.";
  $("mission-fill").style.width = (steps.length ? done * 100 / steps.length : 0) + "%";
  $("mission-fill").parentElement.hidden = !steps.length;

  const stops = $("lift-stops");
  office.highlightRole=null;
  stops.replaceChildren(...route.map(([role, step]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "lift-stop";
    const pending = pendingReview(run) && role === "revisor";
    button.dataset.status = pending ? "waiting" : step?.status || "idle";
    const number = document.createElement("b");
    const floor=destinationFor(role);
    number.textContent = office.floorNumber(floor);
    button.onmouseenter=button.onfocus=()=>office.highlightRole=floor;
    button.onmouseleave=button.onblur=()=>office.highlightRole=null;
    const label = document.createElement("span");
    label.textContent = liftFloor(floor);
    const status = document.createElement("small");
    status.textContent = pending ? "Ver pendências ↗" : liftLabels[step?.status] || "Em espera";
    button.append(number, label, status);
    button.onclick = () => step
      ? showLiftDetail(liftFloor(floor), [
          `**${status.textContent}**`, pending && step.output, step.error && `> ${step.error}`,
          ...Object.entries(step.inputs || {}).map(quoteFrom),
          step.status === "running" && step.log?.length && "## Ao vivo\n\n```\n" + step.log.join("\n") + "\n```",
          !pending && step.output && `## Entrega\n\n${step.output}`,
          role === "revisor" && run?.review_history?.length > 1 && "## Histórico de revisões\n\n" + run.review_history
            .slice(0, -1).map((h) => `### Rodada ${h.round} (${h.verdict})\n\n${h.review}`).join("\n\n---\n\n"),
        ].filter(Boolean).join("\n\n"))
      : showLiftDetail(liftFloor(role), "*Nenhuma etapa nesta rodada.*");
    return button;
  }));

  const running = steps.find(([role, step]) => role === trip?.role && step.status === "running")
    || steps.find(([, step]) => step.status === "running");
  const failed = steps.find(([, step]) => step.status === "failed");
  const parked = running || failed || steps.findLast(([, step]) => step.status === "done");
  const floor = Math.max(0, route.findIndex(([role]) => role === parked?.[0]));
  const cabFloor = delivery ? 0 : floor;
  const distance = Math.abs(cabFloor - Number(liftCab.style.getPropertyValue("--floor")));
  if (distance) {
    const duration = trip?.unloading ? trip.travel * 1000 : Math.min(720, 260 + distance * 74);
    liftCab.style.setProperty("--travel", duration + "ms");
  }
  liftCab.style.setProperty("--floor", cabFloor);
  liftCab.dataset.active = String(Boolean(running));
  const cabLabel = delivery ? "Abrir diff" : parked ? `Ver etapa: ${liftFloor(parked[0])}` : "Cabine parada";
  liftCab.title = cabLabel;
  liftCab.setAttribute("aria-label", cabLabel);
  liftCab.disabled = !delivery && !parked;
  liftCab.onclick = () => delivery ? $("lift-delivery").click() : stops.children[floor]?.click();
  const handoff = $("lift-transfer");
  handoff.hidden = !inputs.length;
  handoff.title = transfer;
  handoff.onclick = () => showLiftDetail(transfer, inputs.map(quoteFrom).join("\n\n---\n\n"));
  const gateBox = $("lift-gate");
  const awaiting = run?.active ? run.awaiting : null;
  gateBox.hidden = !awaiting;
  if (awaiting) {
    const nxtLabel = (awaiting.next || []).map(liftFloor).join(" + ");
    gateBox.dataset.key=awaiting.key||"";
    $("lift-gate-note").hidden=!!awaiting.key;
    $("btn-gate-approve").textContent=awaiting.key?"Autorizar uma vez":"Aprovar";
    $("lift-gate-title").textContent = awaiting.question || `${run.team} · ${run.variant ? "#" + run.variant.index : run.id.slice(0,6)} · ${run.prompt.slice(0,55)} → ${nxtLabel}`;
    if (gateBox.dataset.id !== run.id || gateBox.dataset.wave !== String(awaiting.wave)) {
      gateBox.dataset.id = run.id;
      gateBox.dataset.wave = String(awaiting.wave);
      $("lift-gate-note").value = "";
    }
  }
  const fixPrefix = run?.active && run?.fix_rounds > 0 ? `Correção ${run.fix_rounds}/${run.max_fix_rounds ?? 2} · ` : "";
  const status = run?.error ? [failed && liftFloor(failed[0]), failed?.[1].error || run.error].filter(Boolean).join(" · ")
    : awaiting ? `Aguardando aprovação → ${(awaiting.next || []).map(liftFloor).join(" + ")}`
    : run?.planning ? "Chefe montando a equipe…"
    : delivery ? "Entrega na mesa do Maestro"
    : count>1 ? count+" setores trabalhando"+(trip?.unloading?" · Elevador → "+office.floorNumber(trip.floor):"")
    : running ? `${fixPrefix}${liftFloor(destinationFor(running[0]))} em execução${transfer ? ` · ${transfer}` : ""}`
    : run?.active ? "Maestro preparando o despacho"
    : run ? "Última rodada concluída" : "Aguardando pedido";
  $("lift-status").textContent = pendingReview(run) ? "Revisão pendente · abra Qualidade" : status;
  if (phase.checking) $("lift-status").textContent = phase.checking;
  else if (phase.busy>1) $("lift-status").textContent = phase.title;
  else if (pendingReview(run)) $("lift-status").textContent = "Revisão pendente";
  $("lift-status").title = status;
  document.querySelector(".lift-start").hidden = Boolean(run);
  document.querySelector(".lift-route").hidden = !run;
  $("service-lift").classList.toggle("is-empty", !run);
  $("lift-responses").hidden = !run;
  $("lift-responses").disabled = !run;
  $("lift-responses").onclick = () => {
    showLiftDetail("Respostas da rodada", "");
    responseRun = {id: run.id, project: state.project, copying: false};
    $("lift-response-actions").hidden = false;
    updateLiftResponses();
  };
  $("lift-delivery").hidden = !delivery;
  $("lift-delivery").onclick = () => showLiftDetail("Diff aprovado · integração manual", [
    delivery.path && `\`${delivery.path}\``,
    delivery.diff && "## Diff\n\n```diff\n" + delivery.diff + "\n```",
    delivery.tests && "## Testes\n\n```\n" + delivery.tests + "\n```",
    delivery.review && `## Revisão\n\n${delivery.review}`,
  ].filter(Boolean).join("\n\n"));
  $("lift-usage").textContent = (usage.input || usage.output || usage.cost)
    ? `Tokens: ${fmtTokens(usage.input)} ent · ${fmtTokens(usage.output)} saí · ${fmtUsd(usage.cost)}`
    : "";
}

$("btn-source-project").onclick = async () => {
  try {
    if(!await desk.flush())return;
    const result = await api("/api/project", {method:"POST", body:JSON.stringify({path:state.source_project})});
    applyState(result);
  } catch (err) { $("exec-error").textContent = err.message; }
};

function showCommand(request) {
  const dialog = $("command-modal");
  if (!request) {
    if (dialog.open) dialog.close();
    return;
  }
  if (dialog.open && dialog.dataset.id === request.id) return;
  dialog.dataset.id = request.id;
  $("command-project").textContent = request.project;
  $("command-details").textContent = request.details;
  $("command-error").textContent = "";
  const deny = $("command-deny"), allow = $("command-allow");
  deny.disabled = allow.disabled = false;
  allow.textContent=request.publication?"Autorizar publicação uma vez":"Permitir uma vez";
  async function answer(approved) {
    if (deny.disabled) return;
    deny.disabled = allow.disabled = true;
    try {
      await api("/api/command/answer", {method:"POST", body:JSON.stringify({
        id:request.id, project:request.project, allow:approved
      })});
      if (dialog.dataset.id === request.id) dialog.close();
      poll();
    } catch (error) {
      if (dialog.dataset.id !== request.id) return;
      deny.disabled = allow.disabled = false;
      $("command-error").textContent = error.message;
    }
  }
  deny.onclick = () => answer(false);
  allow.onclick = () => answer(true);
  dialog.oncancel = event => { event.preventDefault(); answer(false); };
  if (!dialog.open) dialog.showModal();
  deny.focus();
}

function applyState(next) {
  if(next.project!==state?.project){
    if(state){
      $("exec-mode").value="read";
      $("exec-gate").checked=false;
      resetPilot();resetJourney();
      $("view-url").value=$("view-reference").value="";
      $("view-check").checked=$("view-start").checked=false;
      $("exec-memory").checked=$("exec-memory").defaultChecked;
      updateAlternatives();
    }
    ++saveSequence;modelDirty=false;modelSaving=false;
  }else{
    next.cityStatus??=state?.cityStatus;
    next.cityLimit??=state?.cityLimit;next.director??=state?.director;
  }
  if(!Object.hasOwn(next,"commandRequest") && !next.hotel && next.project===state?.project)next.commandRequest=state?.commandRequest;
  showCommand(next.commandRequest);
  next.hotel??=state?.hotel;
  if(state?.project!==next.project){
    office.enterFloor(null);
    office.selectAgent(null);
    selectedRoomAgentId=null;
    selectedTaskId=null;
  }else if(office.role&&!next.floors[office.role]){
    office.enterFloor(null);
    selectedRoomAgentId=null;
  }
  state = next;
  const attention = (state.graph_runs || []).filter(run=>pendingReview(run) || run.awaiting).length;
  const pendingFilter=document.querySelector('[data-filter="pending"]');
  pendingFilter.textContent=attention?"Pendentes · "+attention:"Pendentes";
  const taskTab=document.querySelector('.tab[data-tab="tarefas"]');
  taskTab.classList.toggle("has-pending",!!attention);
  taskTab.title=attention ? attention+" pedidos precisam de atenção" : "Tarefas";
  updateHealth(next);
  if(state.hotel)window.hotelProfiles=state.hotel.profiles;
  $("project-badge").textContent = state.source_project ? "Cópia de " + state.source_project.split(/[\\/]/).pop() : state.project_name;
  $("project-badge").title = state.project;
  $("btn-source-project").hidden = !state.source_project;
  const sessions = new Map(state.sessions.map(s => [s.id, s]));
  for (const run of state.graph_runs || []) {
    for (const [role, step] of Object.entries(run.steps)) {
      const workers = step.workers || [];
      const entries = workers.some(w => w.status === "running") ? workers : [step, ...workers];
      for (const entry of entries) {
        const busy = run.active && entry.status === "running";
        if (!busy && !entry.session_id) continue;
        const temporary = run.id + "-" + role + (entry === step ? "" : "-" + entry.idx);
        const id = entry.session_id || temporary;
        if (id !== temporary && office.cast.has(temporary)) {
          office.cast.set(id, office.cast.get(temporary));
        }
        if (selectedRoomAgentId === temporary && id !== temporary) {
          selectedRoomAgentId = id;
          office.selectAgent(id);
        }
        const saved = sessions.get(id);
        const extra=run.team?.split(":")[1];
        if (!busy && !saved && !entry.output && !entry.error) continue;
        const tool = saved?.tool || entry.tool;
        sessions.set(id, {
          ...saved, id, tripRun:run.id, tripKey:entry === step ? role : role + ":" + entry.idx,
          agent: "torre-" + (extra||role), parent_id: run.parentSessionID || saved?.parent_id,
          title: entry.lens || run.prompt, status: busy ? "trabalhando" : entry.status,
          tool, tools: saved?.tools?.length ? saved.tools : tool ? [{name:tool}] : [],
          answer: cleanAnswer(entry.output) || saved?.answer || "",
        });
      }
    }
  }
  state.sessions = [...sessions.values()];
  office.setState({ floors: state.floors, sessions: [...sessions.values()] });
  const activeRun = focusRun(state.graph_runs||[]) || null;
  office.setRun(activeRun);
  district.sync(state);
  if(state.director?.latest&&office.lastResult&&state.director.latest!==office.lastResult&&state.director.finished?.[0]?.project===state.project){
    office.resultAt=office.elapsed;office.resultError=state.director.finished?.[0]?.error;office._wake();
  }
  if(state.director)office.lastResult=state.director.latest||"empty";
  syncDirector(state);
  syncBrain?.();
  syncWorkspace?.();
  syncPilot?.();

  const awaitingRuns = (state.graph_runs || []).filter((r) => r.active && r.awaiting);
  $("needs-count").textContent = String(awaitingRuns.length);
  $("btn-needs-you").classList.toggle("hidden", !awaitingRuns.length);

  const activeRoles = new Set(
    state.sessions
      .filter((s) => s.status === "trabalhando")
      .map((s) => (s.agent || "").replace(/^torre-/, ""))
  );
  for (const run of state.graph_runs || []) {
    if (!run.active) continue;
    for (const [role, step] of Object.entries(run.steps)) {
      if (step.status === "running") activeRoles.add(role);
    }
  }
  graph.setMeta({ floors: state.floors, activeRoles });

  renderPredioUI();
  updateLiftResponses();
  renderCurrentPanel();
  renderExecBar();
  desk.sync(state);

  const curRun = (state.graph_runs || [])[0] || null;
  const curSteps = Object.entries(curRun?.steps || {});
  const curSnap = curRun ? {
    id: curRun.id,
    active: Boolean(curRun.active),
    floor: curSteps.find(([, s]) => s.status === "running")?.[0] || (curRun.planning ? "maestro" : null),
    doneCount: curSteps.filter(([, s]) => s.status === "done").length,
    awaitingWave: curRun.awaiting?.wave ?? null,
    error: curRun.error || null,
  } : null;
  if (prevSfx && curSnap && (curSnap.id === prevSfx.id || curSnap.active)) {
    const same = curSnap.id === prevSfx.id;
    if (curSnap.active && curSnap.awaitingWave && (!same || curSnap.awaitingWave !== prevSfx.awaitingWave)) {
      sfx.play("gate");
    } else if (curSnap.active && curSnap.floor && (!same || curSnap.floor !== prevSfx.floor)) {
      sfx.play("ding");
    } else if (curSnap.active && same && curSnap.doneCount > prevSfx.doneCount) {
      sfx.play("done");
    } else if (same && prevSfx.active && !curSnap.active) {
      sfx.play(curSnap.error ? "error" : "fanfare");
    }
  }
  prevSfx = curSnap;
}

let prevSfx = null;

let polling = false;
async function poll() {
  if (polling) return;
  polling = true;
  try {
    const previous=state;
    const next = await api("/api/state");
    if(previous!==state)return;
    applyState(next);
    $("connection-status").textContent = "";
  } catch (_) {
    const status = $("connection-status");
    if (!status.textContent) status.textContent = "Sem atualização · reconectando…";
  } finally {
    polling = false;
  }
}

const arrival = $("hotel-arrival");
arrival.hidden = false;
const timeout = setTimeout(() => arrival.remove(), 10000);
poll().finally(() => {
  clearTimeout(timeout);
  arrival.classList.add("ready");
  setTimeout(() => arrival.remove(), 300);
});
// Keep live handoffs responsive and avoid polling invisible idle workspaces every second.
let updateTimer;
function scheduleUpdate() {
  clearTimeout(updateTimer);
  const busy = state?.graph_runs?.some(run => run.active) || state?.commandRequest || state?.cityStatus?.some(h => h.active);
  const delay = document.hidden ? (busy ? 4000 : 15000) : busy || !state || state.models_loading || state.queue?.length ? 1000 : 3000;
  updateTimer = setTimeout(async () => { await poll(); scheduleUpdate(); }, delay);
}
document.addEventListener("visibilitychange", () => {
  clearTimeout(updateTimer);
  if (document.hidden) scheduleUpdate();
  else poll().finally(scheduleUpdate);
});
scheduleUpdate();
