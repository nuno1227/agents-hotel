// Mostra "Nova versão" no topo quando o GitHub tem uma release mais nova do Agents Hotel.
// Fechar o aviso esconde só aquela versão.
import { el } from "./dom.js"

const DISMISSED = "hotel.update.dismissed"

export function setupUpdate(api) {
  setTimeout(async () => {
    let info
    try {
      info = await api("/api/update")
    } catch {
      return
    }
    if (!info?.latest || !info.url?.startsWith("https://github.com/")) return
    try {
      if (localStorage.getItem(DISMISSED) === info.latest) return
    } catch {}
    const box = el("span", "", "update-pill")
    const link = el("a", "Nova versão " + info.latest)
    link.href = info.url
    link.target = "_blank"
    link.rel = "noopener noreferrer"
    link.title = "Você usa a " + info.current + ". Abrir a página de download."
    const close = el("button", "×")
    close.type = "button"
    close.setAttribute("aria-label", "Dispensar aviso da versão " + info.latest)
    close.onclick = () => {
      try {
        localStorage.setItem(DISMISSED, info.latest)
      } catch {}
      box.remove()
    }
    box.append(link, close)
    document.querySelector(".header-actions")?.prepend(box)
  }, 4000)
}
