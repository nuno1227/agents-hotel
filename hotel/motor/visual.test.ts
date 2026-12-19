import { expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { visualCheck } from "./visual"

test("QA recusa destino externo, rede privada como referência e credenciais", async () => {
  for (const options of [
    { url: "https://example.org/" },
    { url: "http://127.0.0.1:9000/.env" },
    { url: "http://localhost:8899/admin?token=private" },
    { reference: "https://127.0.0.1/" },
    { reference: "https://user:secret@example.com/" },
    { reference: "http://example.org" },
    { reference: "https://[::1]/" },
    { reference: "https://0x7f000001" },
  ]) {
    const result = await visualCheck({ project: tmpdir(), root: tmpdir(), ...options })
    expect(result.ok).toBe(false)
    expect(result.images).toHaveLength(0)
    expect(result.report).not.toMatch(/secret|private/)
  }
})
test("QA não inicia servidor sem autorização", async () => {
  const base = mkdtempSync(join(tmpdir(), "qa-"))
  try {
    writeFileSync(join(base, "package.json"), '{"scripts":{"dev":"false"}}')
    const res = await visualCheck({ project: base, root: base })
    expect(res.ok).toBe(false)
    expect(res.report).toContain("index.html")
    expect(res.images).toHaveLength(0)
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

// Run explicitly on Windows with Python Playwright and Edge or Chrome installed.
const browserTest = process.env.HOTEL_VISUAL_TEST === "1" ? test : test.skip
browserTest(
  "QA real mede o recorte móvel, falhas de JS e bloqueia buscas externas",
  async () => {
    const base = mkdtempSync(join(tmpdir(), "qa-"))
    const project = join(base, "App com espaço")
    mkdirSync(project)
    let requested = false
    const spy = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch() {
        requested = true
        return new Response("privado")
      },
    })
    try {
      const file = join(project, "index.html")
      writeFileSync(
        file,
        '<meta name="viewport" content="width=device-width"><h1 style="width:850px">Teste</h1><script>throw Error("secret-key")</script><img src="' +
          spy.url +
          '">',
      )
      const result = await visualCheck({ project, root: base })
      expect(result.ok).toBe(false)
      expect(result.report).toContain("excesso horizontal")
      expect(result.report).toContain("JS 1")
      expect(result.report).not.toContain("secret-key")
      expect(result.images).toHaveLength(2)
      expect(requested).toBe(false)
      expect(result.images.map((file) => readFileSync(file).readUInt32BE(16))).toEqual([1440, 390])
      writeFileSync(file, '<meta name="viewport" content="width=device-width"><h1>Tudo certo</h1>')
      const other = await visualCheck({ project, root: base })
      expect(other.ok).toBe(true)
      expect(other.images).toHaveLength(2)
    } finally {
      spy.stop(true)
      rmSync(base, { recursive: true, force: true })
    }
  },
  90000,
)
browserTest(
  "QA abre URL ativa sem parar o serviço do usuário",
  async () => {
    const base = mkdtempSync(join(tmpdir(), "qa-"))
    const web = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch() {
        return new Response("<meta name='viewport' content='width=device-width'><h2>Olá</h2>", {
          headers: { "Content-Type": "text/html" },
        })
      },
    })
    try {
      const result = await visualCheck({ project: base, root: base, url: web.url.href })
      expect(result.ok).toBe(true)
      expect((await fetch(web.url)).ok).toBe(true)
    } finally {
      web.stop(true)
      rmSync(base, { recursive: true, force: true })
    }
  },
  60000,
)

browserTest(
  "QA encerra o servidor temporário após captura autorizada",
  async () => {
    const base = mkdtempSync(join(tmpdir(), "qa-"))
    const cli = join(base, "node_modules/vite/bin")
    try {
      mkdirSync(cli, { recursive: true })
      writeFileSync(
        join(cli, "vite.js"),
        `
      const port = Number(process.argv.at(-1))
      require("node:fs").writeFileSync("port",String(port))
      require("node:http").createServer((req,res)=>{
        res.setHeader("Content-Type","text/html")
        res.end('<meta name="viewport" content="width=device-width"><h1>Teste local</h1>')
      }).listen(port,"127.0.0.1")
    `,
      )
      const result = await visualCheck({ project: base, root: base, start: true })
      expect(result.ok).toBe(true)
      const url = "http://127.0.0.1:" + readFileSync(join(base, "port"), "utf8")
      expect(
        await fetch(url).then(
          () => false,
          () => true,
        ),
      ).toBe(true)
    } finally {
      rmSync(base, { recursive: true, force: true })
    }
  },
  65000,
)

test("Agente Usuário valida consentimento, ação, dados fictícios, destino e verificação final", async () => {
  const expectText = { action: "expect", target: "Feito" }
  const invalid = [
    { steps: [expectText] },
    { consent: true, steps: [{ action: "click", target: "Abrir" }] },
    { consent: true, steps: [{ action: "visit", target: "//example.org" }, expectText] },
    { consent: true, steps: [{ action: "visit", target: "/../dados" }, expectText] },
    { consent: true, steps: [{ action: "eval", target: "1" }, expectText] },
    { consent: true, steps: [{ action: "fill", target: "Email", sample: "privado" }, expectText] },
    { consent: true, steps: [{ action: "fill", target: "", sample: "name" }, expectText] },
    { consent: true, steps: Array(11).fill(expectText) },
  ]
  for (const journey of invalid) {
    const res = await visualCheck({ project: tmpdir(), root: tmpdir(), journey })
    expect(res.blocked).toBe(true)
    expect(res.report).toContain("roteiro")
    expect(res.report).not.toContain("privado")
  }
  const signal = AbortSignal.abort()
  const cancelled = await visualCheck({ project: tmpdir(), root: tmpdir(), signal })
  expect(cancelled.report).toContain("cancelada")
})
browserTest(
  "Agente Usuário constata falha antes da edição e confirma login simulado em dois tamanhos após a correção",
  async () => {
    const project = mkdtempSync(join(tmpdir(), "hotel-ui-"))
    const journey = {
      consent: true,
      steps: [
        { action: "visit", target: "/login.html" },
        { action: "fill", target: "Email", sample: "email" },
        { action: "fill", target: "Senha", sample: "password" },
        { action: "click", target: "Entrar" },
        { action: "expect", target: "Bem-vindo" },
      ],
    }
    const viewport = '<meta name="viewport" content="width=device-width">'
    const file = join(project, "login.html")
    const fixture =
      viewport +
      '<label>Email<input type="email"></label><label>Senha<input type="password"></label><button>Entrar</button><p hidden>Bem-vindo</p>'
    try {
      writeFileSync(join(project, "index.html"), viewport + "<h1>Início</h1>")
      writeFileSync(file, fixture)
      const initial = await visualCheck({ root: project, project, journey })
      expect(initial.ok).toBe(false)
      expect(initial.blocked).toBe(false)
      expect(initial.report).toContain("5/5")
      expect(initial.report).toContain("Bem-vindo")
      expect(initial.images).toHaveLength(2)
      writeFileSync(
        file,
        fixture +
          '<script>document.querySelector("button").onclick=()=>{if([...document.querySelectorAll("input")].every(i=>i.value && i.validity.valid))document.querySelector("p").hidden=false}</script>',
      )
      const final = await visualCheck({ root: project, project, journey })
      expect(final.ok).toBe(true)
      expect(final.blocked).toBe(false)
      expect(final.images).toHaveLength(2)
      expect(final.images[0]).not.toBe(initial.images[0])
      expect(final.report.split("5/5").length).toBe(3)
      expect(final.report).not.toContain("@")
      // A restored revision must get fresh evidence, never the last passing result.
      writeFileSync(file, fixture)
      const restored = await visualCheck({ root: project, project, journey })
      expect(restored.ok).toBe(false)
      expect(restored.blocked).toBe(false)
      expect(restored.report).toContain("texto não apareceu")
      expect(restored.images[0]).not.toBe(final.images[0])
      expect(readFileSync(file, "utf8")).toBe(fixture)
    } finally {
      rmSync(project, { recursive: true, force: true })
    }
  },
  120000,
)
browserTest(
  "Agente Usuário não envia formulário para o servidor nem permite que o roteiro aprove um envio bloqueado",
  async () => {
    const project = mkdtempSync(join(tmpdir(), "hotel-forms-"))
    const journey = {
      consent: true,
      steps: [
        { action: "click", target: "Enviar" },
        { action: "expect", target: "Confirmação" },
      ],
    }
    let sent = false
    const site = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch(req) {
        if (req.method === "POST") sent = true
        return new Response(
          '<meta name="viewport" content="width=device-width"><h1>Confirmação</h1><button onclick="fetch(location.href,{method:&quot;POST&quot;}).catch(()=>{})">Enviar</button>',
          { headers: { "Content-Type": "text/html" } },
        )
      },
    })
    try {
      const result = await visualCheck({ project, root: project, url: site.url.href, journey })
      expect(sent).toBe(false)
      expect(result.ok).toBe(false)
      expect(result.blocked).toBe(true)
      expect(result.report).toContain("envio bloqueado")
    } finally {
      site.stop(true)
      rmSync(project, { recursive: true, force: true })
    }
  },
  60000,
)
