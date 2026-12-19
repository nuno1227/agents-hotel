import { test, expect } from "bun:test"
import { modelHistory } from "./web/desk.js"

const author = {
  model: "example/author",
  via: "API",
  tag: "engenheiro",
  total: 1500,
  input: 70,
  output: 10,
  cost: 0.01,
}
const review = { ...author, tag: "revisor", model: "example/review", total: 500 }
const run = { finished_at: 2, review_history: [{ verdict: "fix" }, { verdict: "approve" }], timings: [author, review] }

test("separa chamadas de revisão, soma tentativas e mede a primeira revisão", () => {
  const result = modelHistory([{ ...run, timings: [author, review, { ...author, error: true }] }])
  expect(result).toHaveLength(2)
  expect(result[0]).toMatchObject({
    model: author.model,
    calls: 2,
    failures: 1,
    duration: 1500,
    successes: 1,
    tokens: 160,
    cost: 0.02,
    reviewed: 1,
    approved: 0,
  })
  expect(result[1]).toMatchObject({ model: review.model, calls: 1, reviewed: 0, tokens: 80, duration: 500 })
})

test("ignora tarefas ativas, cancelamentos e validações locais", () => {
  const timings = [
    { ...author, cancelled: true },
    { ...review, via: "local" },
    { ...review, total: undefined },
  ]
  expect(
    modelHistory([
      { ...run, active: true },
      { ...run, timings },
    ]),
  ).toEqual([])
})

test("distingue falta de medição e revisões com autoria ambígua", () => {
  const timings = [author, { ...author, tag: "engenheiro#2", model: "example/second", input: 0, output: 0 }]
  const rows = modelHistory([{ ...run, timings }])
  expect(rows.map((r) => r.reviewed)).toEqual([0, 0])
  expect(rows.map((r) => r.metered)).toEqual([1, 0])
  expect(modelHistory([{ ...run, review_history: [{ verdict: "approve" }] }])[0].approved).toBe(1)
})
