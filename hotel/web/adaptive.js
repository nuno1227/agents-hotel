const focus = document.getElementById("focus-hotel");
const building = document.getElementById("view-predio");
const menu = document.getElementById("hotel-menu");
menu.addEventListener("click", event => {
  if (event.target.closest("button")) menu.hidePopover();
});

// IDE panels may deny the Fullscreen API. The focused layout works in either host.
function setImmersive(active) {
  document.body.classList.toggle("immersive", active);
  focus.setAttribute("aria-pressed", String(active));
  focus.title = active ? "Sair do modo imersivo (Esc)" : "Modo imersivo";
  if (!active && document.fullscreenElement === document.documentElement) document.exitFullscreen();
}
focus.addEventListener("click", () => {
  const active = !document.body.classList.contains("immersive");
  setImmersive(active);
  if (active && document.fullscreenEnabled) document.documentElement.requestFullscreen().catch(() => {});
});
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement) setImmersive(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !event.defaultPrevented && document.body.classList.contains("immersive") &&
      !document.querySelector("dialog[open]")) {
    event.preventDefault();
    setImmersive(false);
  }
});
// A result in global search can switch to another tab while focused.
new MutationObserver(() => {
  if (!building.classList.contains("active") && document.body.classList.contains("immersive")) setImmersive(false);
}).observe(building, { attributes:true, attributeFilter:["class"] });
