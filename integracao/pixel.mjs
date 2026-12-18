import { appendFile } from "node:fs/promises"
import { join } from "node:path"

// Sonda do perfil desktop: não persiste prompts, caminhos nem argumentos.
export const Pixel = async ({ directory }) => {
  const record = async (session, activity, tool) => {
    if (!session) return
    await appendFile(join(directory, ".pixel-events.jsonl"),
      JSON.stringify({ at: Date.now(), session, activity, tool }) + "\n").catch(() => {})
  }
  return {
    "tool.execute.before": async ({ sessionID, tool }) => record(sessionID, "inicio", tool),
    "tool.execute.after": async ({ sessionID, tool }) => record(sessionID, "fim", tool),
    event: async ({ event }) => {
      if (event.type === "session.idle") await record(event.properties.sessionID, "repouso")
    },
  }
}
