const focus = document.getElementById("focus-hotel")
const building = document.getElementById("view-predio")
const menu = document.getElementById("hotel-menu")
menu.addEventListener("click", (event) => {
  if (event.target.closest("button")) menu.hidePopover()
})

// IDE panels may deny the Fullscreen API. The focused layout works in either host.
function setImmersive(active) {
  document.body.classList.toggle("immersive", active)
  focus.setAttribute("aria-pressed", String(active))
  focus.title = active ? "Sair do modo imersivo (Esc)" : "Modo imersivo"
  if (!active && document.fullscreenElement === document.documentElement) document.exitFullscreen()
}
focus.addEventListener("click", () => {
  const active = !document.body.classList.contains("immersive")
  setImmersive(active)
  if (active && document.fullscreenEnabled) document.documentElement.requestFullscreen().catch(() => {})
})
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement) setImmersive(false)
})
function exitOnEscape(event) {
  if (
    event.key !== "Escape" ||
    event.repeat ||
    event.isComposing ||
    event.defaultPrevented ||
    !document.body.classList.contains("immersive") ||
    document.querySelector("dialog[open], :popover-open")
  )
    return
  const target = event.target
  if (target.isContentEditable || target.closest?.("input, textarea, select:open")) return
  event.preventDefault()
  setImmersive(false)
}
document.addEventListener("keydown", exitOnEscape)

// Key events stay inside /sala. Its layout tools handle Esc in stages without
// cancelling the event, so leave it to the room while the editor is mounted.
const room = document.getElementById("hotel-room")
room.addEventListener("load", () => {
  const doc = room.contentDocument
  doc?.defaultView.addEventListener("keydown", (event) => {
    if (
      event.key !== "Escape" ||
      room.hidden ||
      doc.querySelector('dialog[open], :popover-open, [aria-expanded="true"], button[title="Place furniture"]')
    )
      return
    exitOnEscape(event)
  })
})
// A result in global search can switch to another tab while focused.
new MutationObserver(() => {
  if (!building.classList.contains("active") && document.body.classList.contains("immersive")) setImmersive(false)
}).observe(building, { attributes: true, attributeFilter: ["class"] })
