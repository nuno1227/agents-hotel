import { test, expect } from "bun:test"
import { world, roster, conference } from "./web/life.js"
import { loadTeam } from "./motor/torre-engine"
test("horário local e clima simulado respeitam a escolha manual", () => {
  const at = (h: number) => new Date(2026, 0, 2, h, 0)
  expect(world(at(6)).phase).toBe("Amanhecer")
  expect(world(at(12)).day).toBe(true)
  expect(world(at(18)).phase).toBe("Entardecer")
  expect(world(at(22)).day).toBe(false)
  expect(world(at(2), "off").weather).toBe("off")
  expect(world(at(13), "rain").weather).toBe("rain")
})
test("pausa respeita trabalho e reunião usa apenas repasses reais", () => {
  const state: any = { floors: { analista: ["Análise"], arquiteto: ["Arquitetura"] }, graph_runs: [] }
  expect(roster(state, 0)[0].room).not.toBe("analista")
  expect(conference(state)).toBeNull()
  state.graph_runs.push({ active: true, steps: { analista: { status: "running" }, arquiteto: { status: "waiting" } } })
  expect(roster(state, 0)[0].room).toBe("analista")
  state.graph_runs[0].steps.analista.status = "done"
  Object.assign(state.graph_runs[0].steps.arquiteto, { status: "running", deps: ["analista"] })
  expect(conference(state)?.live).toBe(true)
  expect(loadTeam(".", "__meeting__").waves).toEqual([["analista"], ["arquiteto"], ["planejador"]])
})
test("um repasse comum não tira o trabalhador do escritório", () => {
  const run = {
    active: true,
    team: "Chefe",
    steps: { analista: { status: "done" }, engenheiro: { status: "running", deps: ["analista"] } },
  }
  const state = { floors: { engenheiro: ["Dev"] }, graph_runs: [run] }
  expect(roster(state, 0)[0].room).toBe("engenheiro")
  run.team = "__meeting__"
  expect(roster(state, 0)[0].room).toBe("meeting")
})
test("sem cópias na pausa e sem convocar o setor base de um extra", () => {
  const state = {
    floors: { analista: ["Análise"], "extra-um": ["Dados"] },
    graph_runs: [{ active: true, team: "@analista:extra-um", steps: { analista: { status: "running" } } }],
  }
  const people = roster(state, 0)
  expect(people[0].action).not.toBe("Trabalhando")
  expect(people[1].room).toBe("extra-um")
})
