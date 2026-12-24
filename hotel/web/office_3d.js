// O prédio em 3D no lugar do desenho em pixel. Herda toda a lógica de OfficeCanvas (sessões, elevador, repasses,
// avisos e cliques) e troca só a imagem. Sem WebGL2, ou se o 3D falhar, volta sozinho para o prédio em pixel.
// O motor é hotel3d.js, gerado a partir de packages/app/hotel3d.
import { OfficeCanvas } from "./office_canvas.js"
import { needsReview } from "./delivery.js"
import { palettes } from "./life.js"
import { criarHotel3D } from "./hotel3d.js"

// Andares do modelo, de baixo (1) para cima (10). Especialistas criados pelo usuário ocupam os estúdios, 12 a 15.
const ANDAR = {
  lobby: 1,
  rest: 2,
  cafe: 3,
  planejador: 4,
  analista: 5,
  arquiteto: 6,
  engenheiro: 7,
  revisor: 8,
  devops: 9,
  maestro: 10,
}
const ESTUDIO = 12
const PLACA = { largura: 142, altura: 26, vao: 16 }
const LUGAR = { cafe: "cafe", rest: "descanso", meeting: "reuniao" }
const ESPERANDO = new Set(["waiting", "blocked", "queued", "pending"])

/** Cor de uma paleta da fachada, em luz linear e com o brilho da pedra original. */
function tinta(hex) {
  const c = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2)
  const claro = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  return c.map((v) => v / claro)
}

/** O Snoopy Code é a janela em uso? O Hotel vive dentro de um iframe, então a resposta vem da janela de fora. */
function emFoco() {
  try {
    return window.top.document.hasFocus()
  } catch {
    return document.hasFocus()
  }
}

export class Office3D extends OfficeCanvas {
  constructor(canvas, handlers) {
    super(canvas, handlers)
    // o desenho 2D vira uma película transparente (placas e balões) por cima do 3D
    const palco = document.createElement("div")
    palco.className = "palco-3d"
    canvas.replaceWith(palco)
    this.palco = palco
    this.fundo3d = document.createElement("canvas")
    this.fundo3d.className = "fundo-3d"
    this.fundo3d.setAttribute("aria-hidden", "true")
    palco.append(this.fundo3d, canvas)
    this.falhou3d = false
    /** A sala editável em pixel, aberta por cima do 3D quando o usuário pede. */
    this.salaAntiga = false
    this.placasVistas = 0
    this.ultimo3d = 0
    this.pedidoEm = -9
    /** Última vez que o mouse ou o teclado passaram pelo Hotel. */
    this.atencao = performance.now()
    for (const tipo of ["pointermove", "keydown", "wheel"])
      window.addEventListener(tipo, () => (this.atencao = performance.now()), { passive: true })
    /** O que está pintado na película, para não repintar o que não mudou. */
    this.pelicula = ""
    document.fonts?.addEventListener("loadingdone", () => {
      this.pelicula = ""
      this._wake()
    })
    this._teclado()
    // os testes de tela pedem acesso ao prédio
    if (window.previaDoHotel) window.hotel3d = this
    if (!document.createElement("canvas").getContext("webgl2")) this.falhou3d = true
    else
      criarHotel3D(this.fundo3d, "./3d/")
        .then((tres) => {
          this.tres = tres
          this._wake()
        })
        .catch((erro) => this._volta2d(erro))
    this.fundo3d.addEventListener("webglcontextlost", (e) => {
      e.preventDefault()
      this._volta2d(new Error("A placa de vídeo reiniciou."))
    })
  }

  get em3D() {
    return !this.falhou3d
  }

  _volta2d(erro) {
    console.warn("Prédio 3D indisponível, usando o desenho em pixel:", erro)
    this.falhou3d = true
    this.tres = null
    this.fundo3d.hidden = true
    this.on3D?.(false)
    this._wake()
  }

  destroy() {
    super.destroy()
    this.tres?.dispose()
  }

  // Setas escolhem o andar e Enter entra. Esc, que volta ao prédio, fica em app.js.
  _teclado() {
    this.canvas.addEventListener(
      "keydown",
      (e) => {
        if (this.falhou3d || e.ctrlKey || e.altKey || e.metaKey) return
        if (this.role) return
        const passo = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key]
        const andares = this.order.filter((role) => this.andarDe(role))
        const i = andares.indexOf(this.hoveredHit?.id)
        if (!passo && !(["Enter", " "].includes(e.key) && i >= 0)) return
        e.preventDefault()
        e.stopImmediatePropagation()
        if (!passo) return this.onEnterFloor(andares[i])
        const role =
          andares[i < 0 ? (passo < 0 ? andares.length - 1 : 0) : (i + passo + andares.length) % andares.length]
        this.hoveredHit = { kind: "floor", id: role }
        const n = this.membersFor(role).filter((s) => s.status === "trabalhando").length
        this.canvas.setAttribute(
          "aria-label",
          `Andar ${this.floorNumber(role)}, ${this.floors[role][0]}${n ? `, ${n} trabalhando` : ""}. Enter para entrar.`,
        )
        this._wake()
      },
      true,
    )
  }

  /** Número do andar no modelo, ou 0 se ele não existe no 3D. */
  andarDe(role) {
    if (ANDAR[role]) return ANDAR[role]
    const extras = this.extras || [],
      i = extras.indexOf(role)
    return i < 0 ? 0 : ESTUDIO + extras.length - 1 - i
  }

  setState(dados) {
    super.setState(dados)
    this.extras = this.order.filter((role) => !ANDAR[role]).slice(0, 4)
    this.pedidoEm = -9
  }

  setRun(run) {
    super.setRun(run)
    this.pedidoEm = -9
  }

  enterFloor(role) {
    if (this.falhou3d) return super.enterFloor(role)
    this._wake()
    this.pan = { x: 0, y: 0 }
    this.role = role || null
    this.zoom = this.targetZoom = 1
    this.hoveredHit = null
    if (!role) this.salaAntiga = false
    this.onZoom?.(1)
  }

  // Quem trabalha e quem precisa de atenção, com as mesmas regras do prédio em pixel.
  _situacao() {
    const run = this.run,
      steps = run?.steps || {},
      review = needsReview(run)
    const trabalha = new Array(16).fill(false),
      alerta = new Array(16).fill(false)
    for (const role of this.order) {
      const n = this.andarDe(role)
      if (!n) continue
      const gente = this.membersFor(role)
      if (gente.some((s) => s.status === "trabalhando")) trabalha[n] = true
      if (
        (run?.awaiting?.next || []).includes(role) ||
        ["failed", "error"].includes(steps[role]?.status) ||
        (review && (role === "revisor" || (role === "lobby" && !this.order.includes("revisor")))) ||
        gente.some((s) => s.status === "waiting" || s.status === "failed")
      )
        alerta[n] = true
    }
    if (run?.awaiting && !alerta.includes(true)) alerta[ANDAR.maestro] = true
    if (run?.checks?.some((c) => c.status === "failed") || this.failedUntil > performance.now())
      alerta[ANDAR[this.order.includes("revisor") ? "revisor" : "lobby"]] = true
    return { trabalha, alerta, equipe: Boolean(run?.active) || trabalha.includes(true) || alerta.includes(true) }
  }

  // Quem ocupa cada posto. Etapa que ainda não começou: a pessoa saiu da sala e volta de elevador para trabalhar.
  _pedido() {
    const run = this.run,
      passos = run?.active ? run.steps || {} : {},
      agora = performance.now(),
      andares = {},
      elenco = {},
      pausas = [],
      vagas = { cafe: 0, descanso: 0, reuniao: 0 }
    const festeja = this.resultAt !== undefined && !this.resultError && this.elapsed - this.resultAt < 3.8
    for (const role of this.order) {
      const n = this.andarDe(role)
      if (!n) continue
      const escolhida = window.hotelProfiles?.[role]?.palette
      if (role === "maestro") elenco[n] = this.chefeCast
      else if (Number.isInteger(escolhida) || n >= ESTUDIO) elenco[n] = this.paletteFor(role)
      if (n < 4) {
        if (n === 1 && festeja)
          andares[1] = [
            { estado: "posto", humor: "festeja" },
            { estado: "posto", humor: "festeja" },
          ]
        continue
      }
      const gente = this.membersFor(role),
        ativos = gente.filter((s) => s.status === "trabalhando"),
        passo = passos[role],
        equipe = Math.min(4, Math.max(1, passo?.workers?.length || 1)),
        vaga = (estado, humor) => (_, j) => ({ estado, humor, ...(j > 1 ? { elenco: this.castFor(role, j) } : {}) }),
        lugar = LUGAR[this.residents?.find((r) => r.id === role)?.room],
        passeia = role !== "maestro" && vagas[lugar] < 4
      if (ativos.length) andares[n] = ativos.slice(0, 4).map(vaga("posto", "trabalha"))
      // numa reunião, quem não está com a palavra espera na Cobertura
      else if (passeia && lugar === "reuniao") pausas.push({ andar: n, lugar, vaga: vagas[lugar]++ })
      else if (role !== "maestro" && passo && ESPERANDO.has(passo.status))
        andares[n] = Array.from({ length: equipe }, vaga("fora", "livre"))
      else if (gente.some((s) => this.actors.get(s.id)?.celebrateUntil > agora))
        andares[n] = Array.from({ length: equipe }, vaga("posto", "festeja"))
      else if (passeia) pausas.push({ andar: n, lugar, vaga: vagas[lugar]++ })
    }
    return { andares, elenco, pausas, fila: this.queueCount || 0, mensageiro: run?.active ? String(run.id) : "" }
  }

  /** Sessão de quem está num posto do andar: primeiro quem trabalha, depois quem trabalhou por último. */
  _sessao(role, vaga) {
    const gente = this.membersFor(role),
      ativos = gente.filter((s) => s.status === "trabalhando")
    return (ativos.length ? ativos : gente)[vaga]
  }

  _loop(now) {
    if (this.falhou3d) return super._loop(now)
    this._raf = null
    if (document.hidden || !this.canvas.offsetWidth) return
    const still = this.still
    const ritmo = (this.ritmo3d = this._ritmo(now))
    if (!still && ritmo - now + this.ultimo3d > 1) return this._dormir(ritmo - now + this.ultimo3d)
    // aba que ficou escondida volta com todo mundo já no lugar
    const voltou = now - this.ultimo3d > 2500
    this.ultimo3d = now
    const dt = Math.min(0.1, Math.max(0.004, (now - this.lastTime) / 1000))
    this.lastTime = now
    this.zoom = this.targetZoom
    if (!still) this.elapsed += dt
    if (this.squad?.unloading || this.waiting.size) this._advanceLift()
    this._render(dt, now / 1000, voltou)
    if (!still || now / 1000 - (this.mexeu3d ?? 0) < 1.2) this._dormir(ritmo + now - performance.now())
  }

  /**
   * Milissegundos entre quadros. Cada quadro novo faz o sistema recompor a janela inteira, então só sai um quando alguém
   * vai notar: 100 por segundo com a câmera em movimento, 60 com gente andando na sala aberta, 30 com o mouse por aqui,
   * 20 sem ninguém mexendo e 15 com o Snoopy Code atrás de outra janela.
   */
  _ritmo(now) {
    if (!this.tres || now / 1000 - (this.mexeu3d ?? 0) < 0.8) return 9.5
    const olhando = emFoco()
    if (this.role && this.tres.andando(this.andarDe(this.role))) return olhando ? 16 : 33
    return !olhando ? 66 : now - this.atencao < 8000 ? 33 : 50
  }

  /** Dorme até a hora do próximo quadro, em vez de acordar a cada atualização do monitor. */
  _dormir(ms) {
    if (ms < 7) return this._wake()
    clearTimeout(this._timer)
    this._timer = setTimeout(this._wake, ms - 5)
  }

  _render(dt = 0.016, agora = performance.now() / 1000, voltou = false) {
    if (this.falhou3d) return super._render()
    const c = this.canvas,
      dpr = Math.min(2, window.devicePixelRatio || 1),
      w = c.clientWidth,
      h = c.clientHeight
    if (w < 10 || h < 10) return
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr)
      c.height = Math.round(h * dpr)
    }
    const ctx = this.ctx
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.hitboxes = []
    if (!this.tres || !this.order.length) return this._abrindo(ctx, w, h, agora)

    this.tres.ajustarAndares(this.extras?.length || 0)
    if (voltou || agora - this.pedidoEm > 0.5) {
      this.tres.querer(this._pedido(), voltou || this.still)
      this.pedidoEm = agora
    }
    const s = this._situacao(),
      andar = this.role ? this.andarDe(this.role) : 0,
      cheias = w >= 560
    this.handoffs = this.still ? [] : (this.handoffs || []).filter((x) => this.elapsed - x.at < 1.9)
    const alvo = this.hoveredHit?.kind === "floor" ? this.hoveredHit.id : this.hoveredHit?.role || this.highlightRole
    const mira = andar ? 0 : this.andarDe(alvo)
    const clima = this.sky?.weather,
      dono = this.property || {},
      cor = palettes[dono.facade]
    this.tres.desenhar({
      t: agora,
      dt,
      largura: w,
      altura: h,
      densidade: dpr,
      andar,
      zoom: Math.max(0.62, this.zoom),
      girar: -(this.pan?.x || 0) * 0.0031,
      subir: this.pan?.y || 0,
      trabalha: s.trabalha,
      alerta: s.alerta,
      equipe: s.equipe,
      mira,
      cartas: this.handoffs
        .map((x) => ({
          de: this.andarDe(this.order[x.from]),
          para: this.andarDe(this.order[x.to]),
          u: (this.elapsed - x.at) / 1.9,
        }))
        .filter((x) => x.de && x.para)
        .slice(0, 3),
      fogos: this.fireworksAt === undefined ? -1 : this.elapsed - this.fireworksAt,
      dia: document.documentElement.dataset.theme === "light",
      chuva: clima === "rain",
      neblina: clima === "fog",
      neve: new Date().getMonth() === 11 && !["rain", "fog"].includes(clima),
      fachada: {
        nome: dono.sign || "",
        cor: cor && dono.facade !== "ink" ? tinta(cor[0]) : null,
        planta: dono.decor || "",
      },
      parado: this.still,
      placas: cheias ? PLACA.largura + 34 : 0,
      // Milissegundos de placa por quadro, até um terço do intervalo. A placa ociosa baixa o próprio ritmo e parece
      // lenta, então com menos quadros a folga é maior.
      orcamento: Math.max(9, (this.ritmo3d || 0) * 0.36),
    })
    if (mira !== this.mira3d) this.mexeu3d = agora
    this.mira3d = mira
    this.mexeu3d = Math.max(this.tres.mexendo, this.mexeu3d ?? 0)
    this._marcas(ctx, w, h, s, andar, cheias, dt, agora)
  }

  // Só aparece quando o carregamento demora: disco lento ou app ainda iniciando.
  _abrindo(ctx, w, h, agora) {
    this.pelicula = ""
    ctx.clearRect(0, 0, w, h)
    this.abrindoEm ??= agora
    const espera = this.still ? 1 : agora - this.abrindoEm - 0.7
    if (espera <= 0) return
    ctx.save()
    ctx.globalAlpha = Math.min(1, espera * 2.5)
    ctx.fillStyle = document.documentElement.dataset.theme === "light" ? "#5f5d57" : "#a3a29c"
    ctx.font = "500 14px Inter, system-ui, sans-serif"
    ctx.textAlign = "center"
    ctx.fillText("Abrindo o hotel…", w / 2, h / 2)
    ctx.restore()
  }

  // Película: placas dos andares, balões de quem trabalha e as áreas clicáveis.
  _marcas(ctx, w, h, s, andar, cheias, dt, agora) {
    const ponto = (x, y, z) => this.tres.projetar(x, y, z, w, h)
    const assentou = agora - this.tres.mexendo > 0.05,
      pronta = !andar && assentou
    this.placasVistas +=
      ((pronta ? 1 : 0) - this.placasVistas) * (this.still ? 1 : 1 - Math.exp(-dt * (pronta ? 5 : 16)))
    this.floorRects = {}
    const linhas = []
    for (const role of this.order) {
      const n = this.andarDe(role)
      if (!n) continue
      const y = this.tres.alturaDe(n),
        cantos = [ponto(-76, y, 0), ponto(76, y, 0), ponto(76, y + 43, 0), ponto(-76, y + 43, 0)]
      if (!cantos.every((p) => p[2])) continue
      const xs = cantos.map((p) => p[0]),
        ys = cantos.map((p) => p[1]),
        x0 = Math.min(...xs),
        y0 = Math.min(...ys)
      const r = { x: x0, y: y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 }
      this.floorRects[role] = r
      this.hitboxes.push({ kind: "floor", id: role, ...r })
      linhas.push({ role, n, borda: ponto(-92, y + 21, 0) })
    }
    const placas = this.placasVistas > 0.02 && linhas.length ? this._lugares(h, s, linhas, cheias) : [],
      baloes = assentou ? this._pessoas(linhas, andar, s, ponto) : []
    // A película só é repintada quando algo nela muda. Parada, ela não custa nada.
    const claro = document.documentElement.dataset.theme === "light",
      agoraEla = JSON.stringify([w, h, ctx.getTransform().a, claro, this.placasVistas.toFixed(2), placas, baloes])
    if (agoraEla === this.pelicula) return
    this.pelicula = agoraEla
    ctx.clearRect(0, 0, w, h)
    this._placas(ctx, placas, cheias, claro)
    for (const [x, y, tool, sinal] of baloes) this._thought(ctx, x, y, { tool }, sinal ?? undefined)
  }

  /** Quem dá para clicar e os balões de quem trabalha. */
  _pessoas(linhas, andar, s, ponto) {
    const baloes = []
    for (const { role, n } of linhas) {
      if (andar ? n !== andar : !s.trabalha[n]) continue
      for (const p of this.tres.pessoas(n)) {
        const sessao = p.casa === n && this._sessao(role, p.vaga)
        if (!sessao || sessao.id === "__chefe__") continue
        const [x, y, ok] = ponto(p.x, p.y, p.z)
        if (!ok) continue
        const pes = ponto(p.x, p.y - 29, p.z)[1],
          meia = Math.max(7, (pes - y) * 0.42),
          trabalhando = sessao.status === "trabalhando",
          sobre = this.hoveredHit?.id === sessao.id
        this.hitboxes.push({
          kind: andar ? "seat" : "facade-agent",
          id: sessao.id,
          role,
          x: x - meia,
          y,
          w: meia * 2,
          h: Math.max(14, pes - y),
        })
        const erro = sessao.status === "failed" || sessao.tool_status === "error"
        if (andar ? (trabalhando && p.chegou) || sobre : sobre)
          baloes.push([
            Math.round(x + 20),
            Math.round(y - 2),
            sessao.tool,
            erro ? "error" : trabalhando ? null : "hello",
          ])
      }
    }
    return baloes
  }

  /** Onde fica cada placa e em que estado, já com a área clicável. */
  _lugares(h, s, linhas, cheias) {
    const largura = cheias ? PLACA.largura : 30,
      altura = PLACA.altura,
      coluna = Math.max(10, Math.min(...linhas.map((l) => l.borda[0])) - PLACA.vao - largura),
      x = Math.round(coluna - (1 - this.placasVistas) * 14)
    return linhas
      .map(({ role, n, borda }) => ({
        x,
        y: Math.round(borda[1] - altura / 2),
        fio: Math.max(0, Math.round(borda[0] - x - largura)),
        numero: this.floorNumber(role),
        nome: this.floors[role][0],
        estado: s.alerta[n] ? "alerta" : s.trabalha[n] ? "trabalha" : "",
        sobre:
          this.hoveredHit?.id === role || this.hoveredHit?.role === role || (!!role && role === this.highlightRole),
        role,
      }))
      .filter((p) => {
        if (p.y < -altura || p.y > h) return false
        this.hitboxes.push({ kind: "floor", id: p.role, x, y: p.y, w: largura, h: altura })
        return true
      })
  }

  _placas(ctx, placas, cheias, claro) {
    const papel = claro ? "#16171b" : "#ecebe7",
      quieto = claro ? "#77756f" : "#8b8a85",
      vermelho = claro ? "#c8463c" : "#e2574c",
      largura = cheias ? PLACA.largura : 30,
      altura = PLACA.altura
    ctx.save()
    ctx.globalAlpha = this.placasVistas
    ctx.textBaseline = "alphabetic"
    for (const { x, y, fio, numero, nome, estado, sobre } of placas) {
      const viva = estado === "alerta" ? vermelho : estado ? papel : null
      ctx.fillStyle = viva || (sobre ? papel : claro ? "#16171b40" : "#ecebe740")
      ctx.fillRect(x + largura, y + 12, fio, 1)
      ctx.fillStyle = claro ? "#fbfaf6f2" : "#141519e6"
      ctx.fillRect(x + 2, y, largura - 4, altura)
      ctx.fillRect(x, y + 2, largura, altura - 4)
      ctx.fillRect(x + 1, y + 1, largura - 2, altura - 2)
      ctx.fillStyle = viva || (sobre ? papel : claro ? "#16171b26" : "#ecebe724")
      ctx.fillRect(x + 2, y, largura - 4, 1)
      ctx.fillRect(x + 2, y + altura - 1, largura - 4, 1)
      ctx.fillRect(x, y + 2, 1, altura - 4)
      ctx.fillRect(x + largura - 1, y + 2, 1, altura - 4)
      for (const a of [1, largura - 2]) for (const b of [1, altura - 2]) ctx.fillRect(x + a, y + b, 1, 1)
      ctx.fillStyle = estado === "alerta" ? vermelho : quieto
      ctx.font = '600 11px "JetBrains Mono", Consolas, monospace'
      ctx.fillText(numero, x + 7, y + 17)
      if (cheias) {
        ctx.font = "500 12px Inter, system-ui, sans-serif"
        ctx.fillStyle = papel
        ctx.fillText(nome, x + 29, y + 17, 96)
        if (viva || sobre) {
          ctx.fillStyle = viva || papel
          ctx.fillRect(x + 131, y + 10, 4, 6)
          ctx.fillRect(x + 130, y + 11, 6, 4)
        }
      }
    }
    ctx.restore()
  }
}
