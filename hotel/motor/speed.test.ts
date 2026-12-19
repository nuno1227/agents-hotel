import { expect, test } from "bun:test"
import { changePhase } from "./torre-engine"
import { recommend } from "./pilot"

test("phase times are exclusive, duplicate events do not reset the clock", () => {
  const m: any = { start: 1000 }
  changePhase(m, "waiting", 1000)
  changePhase(m, "thinking", 1500)
  changePhase(m, "thinking", 1600)
  changePhase(m, "editing", 1800)
  changePhase(m, undefined, 2200)
  expect(m.phases).toEqual({ waiting: 500, thinking: 300, editing: 400 })
  expect(m.phase).toBeUndefined()
})
test("quality before latency, then lower duration for equivalent results", () => {
  const sample = (model: string, total: number, error = false): any => ({
    timings: [{ model, tag: "engenheiro", total }],
    error,
  })
  const models = ["a/slow", "a/fast", "a/bad"]
  const inputs = Array.from({ length: 5 }, () => [
    sample(models[0]!, 50000),
    sample(models[1]!, 10000),
    sample(models[2]!, 100, true),
  ]).flat()
  expect(recommend(inputs, models, "a/slow").engenheiro).toBe("a/fast")
  expect(recommend(inputs, models, "b/manual")).toEqual({})
})
