import { expect, test } from "bun:test"
import { ballot, loadTeam } from "./motor/torre-engine"
import { minutes } from "./web/table.js"
test("mesa usa três setores e só contabiliza votos explícitos", () => {
  expect(loadTeam(".", "__round__").roles).toEqual(["analista", "arquiteto", "planejador"])
  expect(ballot("**VOTO: B**")).toBe("B")
  expect(ballot("prefiro A")).toBeNull()
  expect(ballot("VOTO: ambos")).toBeNull()
})
test("ata inclui contraponto humano sem contá-lo como voto", () => {
  const run = {
    prompt: "tema",
    discussion: ["analista", "user", "arquiteto", "planejador", "analista", "arquiteto", "planejador"].map(
      (role, i) => ({ role, text: "fala " + i, vote: i === 4 ? "B" : i === 5 || i === 1 ? "A" : null }),
    ),
  }
  expect(minutes(run).winner).toBe("")
  expect(minutes(run).text).toContain("Você")
  run.discussion[6].vote = "B"
  expect(minutes(run).winner).toBe("B")
})
