// Sintetizador leve em Web Audio API (sem dependências nem arquivos externos).
let ctx = null
let enabled = true
try {
  enabled = localStorage.getItem("torre_sfx") !== "0"
} catch (_) {}

function ensureCtx() {
  if (!enabled) return null
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return null
    if (!ctx) ctx = new AudioCtx()
    if (ctx.state === "suspended") ctx.resume().catch(() => {})
    return ctx
  } catch (_) {
    return null
  }
}

if (typeof window !== "undefined") {
  const unlock = () => {
    if (enabled) ensureCtx()
  }
  window.addEventListener("pointerdown", unlock, { passive: true, once: true })
  window.addEventListener("keydown", unlock, { passive: true, once: true })
}

function tone(freq, offset, dur, { type = "triangle", gain = 0.05, slideTo = null } = {}) {
  const ac = ensureCtx()
  if (!ac || ac.state !== "running") return
  const t0 = ac.currentTime + offset
  const osc = ac.createOscillator()
  const amp = ac.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur)
  amp.gain.setValueAtTime(0.0001, t0)
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.008)
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.02, dur))
  osc.connect(amp).connect(ac.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.02)
}

const SOUNDS = {
  click: () => tone(520, 0, 0.035, { type: "triangle", gain: 0.035, slideTo: 320 }),
  door: () => {
    tone(330, 0, 0.05, { type: "triangle", gain: 0.045 })
    tone(494, 0.045, 0.06, { type: "triangle", gain: 0.045 })
  },
  start: () => {
    tone(392, 0, 0.07, { type: "triangle", gain: 0.05 })
    tone(523, 0.06, 0.09, { type: "triangle", gain: 0.055 })
  },
  queue: () => tone(659, 0, 0.06, { type: "sine", gain: 0.04 }),
  ding: () => {
    tone(1318, 0, 0.42, { type: "sine", gain: 0.055 })
    tone(2637, 0, 0.25, { type: "sine", gain: 0.02 })
  },
  done: () => {
    tone(523, 0, 0.09, { type: "triangle", gain: 0.045 })
    tone(784, 0.075, 0.12, { type: "triangle", gain: 0.05 })
  },
  gate: () => {
    tone(880, 0, 0.16, { type: "sine", gain: 0.05 })
    tone(1318, 0.14, 0.22, { type: "sine", gain: 0.055 })
  },
  fanfare: () => {
    ;[523, 659, 784, 1046].forEach((f, i) => {
      tone(f, i * 0.07, 0.26, { type: "triangle", gain: 0.05 })
    })
  },
  error: () => {
    tone(294, 0, 0.14, { type: "triangle", gain: 0.05 })
    tone(220, 0.12, 0.18, { type: "triangle", gain: 0.05 })
  },
}

let bed
export function ambience(kind) {
  if (bed?.kind === kind && enabled) return
  if (bed) {
    const { source, gain } = bed
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.12)
    source.stop(ctx.currentTime + 0.6)
    bed = null
  }
  if (!kind || !enabled || document.hidden) return
  const ac = ensureCtx()
  if (!ac) return
  const buffer = ac.createBuffer(1, ac.sampleRate * 6, ac.sampleRate)
  const data = buffer.getChannelData(0)
  let wind = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / ac.sampleRate,
      noise = Math.random() * 2 - 1
    wind = 0.985 * wind + 0.015 * noise
    const bell = Math.sin((Math.PI * (t % 3)) / 3) ** 4
    data[i] =
      kind === "rain"
        ? noise * 0.15 + wind * 0.5
        : wind * 0.62 + bell * 0.035 * Math.sin(Math.PI * 2 * (kind === "night" ? 880 : t < 3 ? 330 : 440) * t)
  }
  const source = ac.createBufferSource(),
    gain = ac.createGain()
  source.buffer = buffer
  source.loop = true
  gain.gain.value = 0
  gain.gain.setTargetAtTime(0.19, ac.currentTime, 0.45)
  source.connect(gain).connect(ac.destination)
  source.start()
  bed = { source, gain, kind }
}
export const sfx = {
  isEnabled: () => enabled,
  toggle() {
    enabled = !enabled
    if (!enabled) ambience(null)
    try {
      localStorage.setItem("torre_sfx", enabled ? "1" : "0")
    } catch (_) {}
    if (enabled) {
      ensureCtx()
      this.play("click")
    }
    return enabled
  },
  play(name) {
    if (!enabled) return
    try {
      SOUNDS[name]?.()
    } catch (_) {}
  },
}
