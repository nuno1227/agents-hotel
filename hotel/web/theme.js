const systemTheme = matchMedia("(prefers-color-scheme: dark)");
function syncHotelTheme() {
  const root = document.documentElement;
  root.dataset.theme = systemTheme.matches ? "dark" : "light";
  root.dataset.hotelKit = systemTheme.matches ? "ink" : "cloud";
  root.style.colorScheme = root.dataset.theme;
}
syncHotelTheme();
systemTheme.addEventListener("change", syncHotelTheme);
