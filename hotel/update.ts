import { VERSION } from "./version"

// Procura uma versão nova do Agents Hotel nas releases do GitHub. A resposta fica
// guardada por 6 horas; sem rede, o hotel só não mostra o aviso.
const RELEASES = "https://api.github.com/repos/nuno1227/agents-hotel/releases/latest"
const KEEP = 6 * 60 * 60 * 1000

export type UpdateInfo = { current: string; latest?: string; url?: string }

export function newer(candidate: string, current: string) {
  const parse = (v: string) => (v.replace(/^v/, "").split(/[-+]/)[0] ?? "").split(".").map(Number)
  const [a, b] = [parse(candidate), parse(current)]
  if (a.some(Number.isNaN) || b.some(Number.isNaN)) return false
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0)
  }
  return false
}

let cached: { at: number; info: Promise<UpdateInfo> } | undefined

export function checkUpdate(fetcher: typeof fetch = fetch, now = Date.now()): Promise<UpdateInfo> {
  if (process.env.AGENTS_HOTEL_NO_UPDATE) return Promise.resolve({ current: VERSION })
  if (cached && now - cached.at < KEEP) return cached.info
  const info = fetcher(RELEASES, {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "agents-hotel" },
    signal: AbortSignal.timeout(5000),
  })
    .then((res) => (res.ok ? res.json() : null))
    .then((release: any) => {
      const tag = typeof release?.tag_name === "string" ? release.tag_name : ""
      const url =
        typeof release?.html_url === "string" && release.html_url.startsWith("https://github.com/")
          ? release.html_url
          : ""
      return tag && url && newer(tag, VERSION)
        ? { current: VERSION, latest: tag.replace(/^v/, ""), url }
        : { current: VERSION }
    })
    .catch(() => ({ current: VERSION }))
  cached = { at: now, info }
  return info
}

export function resetUpdateCache() {
  cached = undefined
}
