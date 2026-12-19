import { test, expect } from "bun:test"
import { limit, statistics, recommend, options } from "./pilot"
import { controls } from "./quality"
import { conectar } from "./hotel"
import { mkdtempSync, mkdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

test("limites usam consumo informado e histórico exige amostra do mesmo provedor", () => {
  const r: any = {
    model: "a/novo",
    control: { pilot: options({ calls: 2, tokens: 50 }) },
    timings: [{ tag: "engenheiro", input: 10 }, { via: "local" }],
  }
  expect(limit(r)).toBe("")
  r.timings[0].output = 40
  expect(limit(r)).toContain("tokens")
  r.timings.push({ tag: "engenheiro" })
  expect(limit(r)).toContain("chamadas")
  expect(statistics([r])[0].rounds).toBe(1)
  expect(recommend([r], ["a/novo"], "a/base")).toEqual({})
  expect(recommend(Array(4).fill(r), ["a/novo"], "a/base")).toEqual({ engenheiro: "a/novo" })
  expect(recommend(Array(4).fill(r), ["a/novo"], "b/base")).toEqual({})
  expect(() => controls({ visual: { journey: { steps: [] } } })).toThrow()
})

for (const stop of [false, true])
  test(
    "Maestro · " + (stop ? "limite interrompe nova etapa" : "orientação, pausa, consulta, retomada e avaliação"),
    async () => {
      const root = mkdtempSync(join(tmpdir(), "maestro-"))
      const project = join(root, "app")
      mkdirSync(project)
      let release!: () => void
      const gate = new Promise<void>((r) => (release = r)),
        messages: string[] = []
      try {
        const api = conectar(
          {
            dataDir: root,
            selectProject: async (p) => p,
            snapshot: async () => ({ rows: [], models: ["local/a"] }),
            sessions: { parent: async () => "p", child: async (j) => j.agent },
            execute: async (job) => {
              messages.push(job.message)
              await gate
              return {
                text: job.agent === "torre-revisor" ? "Parecer: APROVADO\nR1 OK: conferi título" : "Parecer local",
                input: 1,
                output: 2,
                cost: 0,
              }
            },
          },
          project,
        )
        const {
          run: { id },
        } = (await api("POST", "run", {
          project,
          model: "local/a",
          control: { pilot: { calls: stop ? 1 : 9 } },
          team: "__chefe__",
          mode: "edit",
          prompt: "Atualize o título da vitrine",
        })) as any
        const until = async (f: (r: any) => boolean) => {
          for (let i = 0; i < 400; i++) {
            const r = ((await api("GET", "state")) as any).graph_runs[0]
            if (f(r)) return r
            await Bun.sleep(20)
          }
          throw Error("tempo esgotado")
        }
        await until(() => messages.length > 0)
        const pilot = (op: string, data = {}) => api("POST", "pilot", { op, project, id, ...data }) as Promise<any>
        await expect(pilot("stats", { project: root })).rejects.toThrow()
        if (!stop) {
          await pilot("pause")
          await pilot("send", { text: "Cor jabuticaba" })
          await pilot("meeting", { text: "O título cabe?" })
        }
        release()
        if (!stop) {
          await until((r) => r.guidance.pause === "paused")
          expect(messages.length).toBe(1)
          await pilot("resume")
        }
        const r = await until((r) => !r.active)
        if (stop) {
          expect(r.error).toContain("chamadas")
          expect(messages).toHaveLength(1)
        } else {
          expect(r.guidance.updates[1].reply).toContain("Arquitetura")
          expect(messages.some((m) => m.includes("Cor jabuticaba"))).toBe(true)
          expect((await pilot("rate", { rating: 5 })).rating).toBe(5)
          expect((await pilot("stats")).rows[0].stars).toBe(5)
        }
      } finally {
        release()
        rmSync(root, { recursive: true, force: true })
      }
    },
    20000,
  )
