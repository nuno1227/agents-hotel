import { expect, test } from "bun:test"
import { backupFor, issue, commandAllowed } from "./controls"
test("reserva exige cota, fonte igual e nenhuma ação anterior", () => {
  const models = ["a/main", "a/extra", "b/extra"]
  const choose = (backup: string, started = false, error = "HTTP 429") =>
    backupFor(models[0], backup, models, started, error)
  expect(choose("a/extra")).toBe("a/extra")
  for (const id of ["a/main", "", "b/extra", "a/gone"]) expect(choose(id)).toBe("")
  expect(choose("a/extra", true)).toBe("")
  expect(choose("a/extra", false, "401")).toBe("")
  expect(issue("ETIMEDOUT")?.kind).toBe("network")
  expect(issue("cancelled")).toBeNull()
})
test("restrições de terminal e publicação são independentes", () => {
  expect(commandAllowed({ terminalBlocked: true }, "npm test")).toBe(false)
  expect(commandAllowed({ deployBlocked: true }, "npm test")).toBe(true)
  for (const line of ["npx vercel --prod", "git push", "npm publish", "netlify deploy"])
    expect(commandAllowed({ deployBlocked: true }, line)).toBe(false)
  expect(commandAllowed({}, "vercel --prod")).toBe(true)
})
