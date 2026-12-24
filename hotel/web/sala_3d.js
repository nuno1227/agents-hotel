// Dentro de um andar no prédio 3D: a barra para falar com quem trabalha ali e o botão que abre a sala em pixel,
// onde ficam os móveis e os personagens editáveis.
const SETA =
  '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>'

/** Devolve uma função que recebe o andar aberto e diz se a sala em pixel deve aparecer. */
export function setupSala3D(office, getState) {
  const botao = document.getElementById("btn-sala-pixel")
  const barra = document.createElement("form")
  barra.className = "fala-3d"
  barra.hidden = true
  barra.innerHTML = `<img alt="" width="28" height="28"><input type="text" maxlength="4000" autocomplete="off"><span role="status"></span><button type="submit">${SETA}</button>`
  const [rosto, campo, aviso, enviar] = barra.children
  office.palco.append(barra)
  let andar = null,
    limpar

  const avisar = (texto, erro) => {
    clearTimeout(limpar)
    aviso.textContent = texto
    aviso.classList.toggle("erro", !!erro)
    if (texto) limpar = setTimeout(() => (aviso.textContent = ""), erro ? 9000 : 4000)
  }
  barra.onsubmit = async (e) => {
    e.preventDefault()
    const texto = campo.value.trim()
    if (!texto || enviar.disabled) return
    enviar.disabled = true
    try {
      const r = await window.hotelPrompt(andar, null, texto)
      campo.value = ""
      avisar(r?.queued ? "Na fila" : "Enviado")
    } catch (erro) {
      avisar(erro.message || "Não foi possível enviar.", true)
    } finally {
      enviar.disabled = false
    }
  }
  // A barra fica sobre o prédio: digitar nela não pode virar atalho nem arrasto.
  for (const tipo of ["pointerdown", "wheel", "keydown", "dblclick"])
    barra.addEventListener(tipo, (e) => e.key !== "Escape" && e.stopPropagation())

  botao.onclick = () => {
    office.salaAntiga = !office.salaAntiga
    office.onSala?.()
  }

  return (role) => {
    const state = getState(),
      recebe = !!role && !!state.floors[role],
      pixel = !!role && (!office.em3D || (office.salaAntiga && recebe))
    if (role !== andar) {
      andar = role
      campo.value = ""
      avisar("")
    }
    barra.hidden = !recebe || pixel || !office.em3D
    if (!barra.hidden) {
      const nome = window.hotelProfiles?.[role]?.name || state.floors[role][0],
        rotulo = `Pedir algo para ${nome}`
      if (campo.placeholder !== rotulo) {
        campo.placeholder = rotulo
        campo.setAttribute("aria-label", rotulo)
        enviar.setAttribute("aria-label", `Enviar para ${nome}`)
        enviar.title = "Só este andar recebe o pedido"
      }
      const figura = `./art/guest${office.paletteFor(role)}.png`
      if (rosto.getAttribute("src") !== figura) rosto.src = figura
    }
    botao.hidden = !recebe || !office.em3D
    botao.textContent = pixel ? "Voltar ao 3D" : "Editar sala"
    botao.title = pixel ? "Volta para a sala do prédio" : "Abre a sala em pixel, onde dá para mudar os móveis"
    return pixel
  }
}
