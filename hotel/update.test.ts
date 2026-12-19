import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { checkUpdate, newer, resetUpdateCache } from "./update"
import { VERSION } from "./version"

test("versão igual à da extensão", () => {
  const pkg = JSON.parse(readFileSync(join(import.meta.dir, "../ide/package.json"), "utf8"))
  expect(VERSION).toBe(pkg.version)
})

test("compara versões", () => {
  expect(newer("v2.10.0", "2.9.9")).toBe(true)
  expect(newer("2.4.0", "2.4.0")).toBe(false)
  expect(newer("v2.3.1", "2.4.0")).toBe(false)
  expect(newer("lixo", "2.4.0")).toBe(false)
})

const landing = (url: string) => (async () => ({ ok: true, url })) as unknown as typeof fetch
const page = (tag: string) => "https://github.com/nuno1227/agents-hotel/releases/tag/" + tag

test("avisa só de release mais nova e do repositório do Hotel", async () => {
  resetUpdateCache()
  const info = await checkUpdate(landing(page("v99.0.0")))
  expect(info).toEqual({ current: VERSION, latest: "99.0.0", url: page("v99.0.0") })
  resetUpdateCache()
  expect((await checkUpdate(landing("https://exemplo.com/releases/tag/v99.0.0"))).latest).toBeUndefined()
  resetUpdateCache()
  expect((await checkUpdate(landing(page("v" + VERSION)))).latest).toBeUndefined()
  resetUpdateCache()
  expect((await checkUpdate(landing("https://github.com/nuno1227/agents-hotel/releases"))).latest).toBeUndefined()
  resetUpdateCache()
  const fail = (async () => {
    throw Error("offline")
  }) as unknown as typeof fetch
  expect(await checkUpdate(fail)).toEqual({ current: VERSION })
})

test("guarda a resposta por um tempo", async () => {
  resetUpdateCache()
  let calls = 0
  const counting = (async () => (calls++, { ok: true, url: page("v0.0.1") })) as unknown as typeof fetch
  await checkUpdate(counting, 0)
  await checkUpdate(counting, 1000)
  expect(calls).toBe(1)
  await checkUpdate(counting, 7 * 60 * 60 * 1000)
  expect(calls).toBe(2)
})
