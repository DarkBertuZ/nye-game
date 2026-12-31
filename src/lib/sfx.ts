import { Howl } from 'howler'

// Sound effects synthesised with the Web Audio API: no audio files, works offline.
// Without Web Audio (tests) every effect is a no-op.

let context: AudioContext | null = null
let noiseBuffer: AudioBuffer | null = null
let thunderSound: Howl | undefined
let rainSound: Howl | undefined
let rainSoundId: number | undefined
let rainFadeTimer: ReturnType<typeof setTimeout> | undefined
let thiefSound: Howl | undefined
let thiefSoundId: number | undefined
let thiefFadeTimer: ReturnType<typeof setTimeout> | undefined
let thunderOverlapTimer: ReturnType<typeof setTimeout> | undefined
let jailClanks: Howl[] | undefined
let policeSound: Howl | undefined
let heavyStepSound: Howl | undefined
let boomSound: Howl | undefined
let wackSound: Howl | undefined
let sparkleSound: Howl | undefined
let swooshSound: Howl | undefined
let popSound: Howl | undefined
let buzzerSound: Howl | undefined
let shieldBreakSound: Howl | undefined
let rockIntroSound: Howl | undefined
let santaSound: Howl | undefined
let startSound: Howl | undefined
let impactSound: Howl | undefined
const santaCues = {
  laugh: [0, 1250],
  fly: [1400, 700],
  land: [2200, 500],
  fuse: [2800, 1400],
  tap1: [4300, 200],
  tap2: [4600, 200],
  tap3: [4900, 200],
  burst: [5200, 1400],
} satisfies Record<string, [number, number]>
const THIEF_FADE_MS = 2500

function audio(): AudioContext | null {
  if (typeof AudioContext === 'undefined') return null
  context ??= new AudioContext()
  if (context.state === 'suspended') void context.resume()
  return context
}

const midi = (note: number) => 440 * 2 ** ((note - 69) / 12)

interface ToneOptions {
  at: number
  duration: number
  type?: OscillatorType
  volume?: number
  // Glide to this frequency over the duration.
  to?: number
}

function tone(ctx: AudioContext, freq: number, options: ToneOptions) {
  const { at, duration, type = 'sine', volume = 0.2, to } = options
  const start = ctx.currentTime + at
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, start)
  if (to) osc.frequency.exponentialRampToValueAtTime(to, start + duration)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(gain).connect(ctx.destination)
  osc.start(start)
  osc.stop(start + duration + 0.05)
  return osc
}

// Brass-like note: two detuned saws through a low-pass filter that opens up.
function brass(ctx: AudioContext, note: number, at: number, duration: number, volume = 0.1) {
  const freq = midi(note)
  const start = ctx.currentTime + at
  const end = start + duration
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.value = 2
  filter.frequency.setValueAtTime(freq * 1.5, start)
  filter.frequency.linearRampToValueAtTime(freq * 6, start + 0.08)
  filter.frequency.linearRampToValueAtTime(freq * 3, end)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.03)
  gain.gain.setValueAtTime(volume * 0.8, Math.max(start + 0.03, end - 0.08))
  gain.gain.exponentialRampToValueAtTime(0.0001, end)
  filter.connect(gain).connect(ctx.destination)
  for (const detune of [-7, 7]) {
    const osc = ctx.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.value = freq
    osc.detune.value = detune
    osc.connect(filter)
    osc.start(start)
    osc.stop(end + 0.05)
  }
}

function noiseSource(ctx: AudioContext) {
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const source = ctx.createBufferSource()
  source.buffer = noiseBuffer
  return source
}

// Short burst of band-passed noise (clicks, crunches, drum hits).
function noise(ctx: AudioContext, at: number, duration: number, freq: number, volume: number) {
  const start = ctx.currentTime + at
  const source = noiseSource(ctx)
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = freq
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(volume, start)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  source.connect(filter).connect(gain).connect(ctx.destination)
  source.start(start)
  source.stop(start + duration + 0.05)
}

function chord(ctx: AudioContext, notes: number[], at: number, duration: number) {
  for (const note of notes) brass(ctx, note, at, duration, 0.07)
}

function sparkle(ctx: AudioContext, at: number) {
  ;[96, 91, 100, 96, 103].forEach((note, i) =>
    tone(ctx, midi(note), { at: at + i * 0.09, duration: 0.5, volume: 0.05 }),
  )
}

function sleighBells(outro: boolean) {
  const sound = new Howl({
    src: [`${import.meta.env.BASE_URL}audio/soundeffects/sleighbells.mp3`],
    html5: true,
    volume: outro ? 0.9 : 0.15,
  })
  const id = sound.play()
  let fade: ReturnType<typeof setTimeout> | undefined
  if (outro) {
    sound.fade(0.9, 0, 1800, id)
  } else {
    sound.fade(0.15, 0.9, 1800, id)
    fade = setTimeout(() => sound.fade(0.9, 0, 550, id), 2400)
  }
  const end = setTimeout(() => sound.unload(), outro ? 2000 : 3000)
  return () => {
    clearTimeout(fade)
    clearTimeout(end)
    sound.unload()
  }
}

export const sfx = {
  buzzer() {
    buzzerSound ??= new Howl({
      src: [`${import.meta.env.BASE_URL}audio/soundeffects/buzzer.mp3`],
      volume: 1,
    })
    buzzerSound.stop()
    buzzerSound.play()
  },
  santaBells: sleighBells,

  // Loaded up front so the first bang of the intro is on time.
  preloadImpact() {
    impactSound ??= new Howl({ src: [`${import.meta.env.BASE_URL}audio/soundeffects/impact.mp3`] })
    return impactSound
  },

  start() {
    startSound ??= new Howl({ src: [`${import.meta.env.BASE_URL}audio/soundeffects/start.mp3`] })
    startSound.play()
  },

  prepareSanta() {
    santaSound = new Howl({
      src: [`${import.meta.env.BASE_URL}audio/soundeffects/santa.mp3`],
      sprite: santaCues,
    })
    return () => {
      santaSound?.unload()
      santaSound = undefined
    }
  },

  santaCue(cue: keyof typeof santaCues) {
    if (santaSound?.state() === 'loaded') santaSound.play(cue)
  },

  boom() {
    boomSound ??= new Howl({
      src: [`${import.meta.env.BASE_URL}audio/soundeffects/boom.mp3`],
      volume: 1,
    })
    boomSound.play()
  },

  preloadWack() {
    wackSound ??= new Howl({
      src: [`${import.meta.env.BASE_URL}audio/soundeffects/wack.mp3`],
      sprite: { impact: [180, 1440] },
    })
    return wackSound
  },

  sparkle() {
    sparkleSound ??= new Howl({
      src: [`${import.meta.env.BASE_URL}audio/soundeffects/sparkle.mp3`],
      volume: 1,
    })
    sparkleSound.play()
  },

  swoosh() {
    swooshSound ??= new Howl({
      src: [`${import.meta.env.BASE_URL}audio/soundeffects/swoosh.mp3`],
      volume: 1,
    })
    swooshSound.play()
  },

  pop() {
    popSound ??= new Howl({
      src: [`${import.meta.env.BASE_URL}audio/soundeffects/pop.mp3`],
      volume: 1,
    })
    popSound.play()
  },

  shieldBreak() {
    shieldBreakSound ??= new Howl({
      src: [`${import.meta.env.BASE_URL}audio/soundeffects/shield-break.mp3`],
      volume: 1,
    })
    shieldBreakSound.play()
  },

  // Rockstars' entrance track. Returns cleanup for stage changes/unmounts.
  rockIntro(onEnd?: () => void) {
    rockIntroSound ??= new Howl({
      src: [`${import.meta.env.BASE_URL}audio/soundeffects/rock.mp3`],
      volume: 0.5,
    })
    rockIntroSound.volume(0.5)
    rockIntroSound.stop()
    let notified = false
    const finish = () => {
      if (notified) return
      notified = true
      onEnd?.()
    }
    const soundId = rockIntroSound.play()
    if (onEnd) {
      rockIntroSound.once('end', finish, soundId)
      rockIntroSound.once('loaderror', finish)
    }
    return () => {
      if (onEnd) {
        rockIntroSound?.off('end', finish, soundId)
        rockIntroSound?.off('loaderror', finish)
      }
      rockIntroSound?.stop(soundId)
    }
  },

  // Longer fanfare for the winning team.
  winFanfare() {
    const ctx = audio()
    if (!ctx) return
    ;[60, 64, 67].forEach((note, i) => brass(ctx, note, i * 0.18, 0.16))
    chord(ctx, [60, 64, 67, 72], 0.54, 0.55)
    ;[67, 69, 71].forEach((note, i) => brass(ctx, note, 1.15 + i * 0.15, 0.13))
    chord(ctx, [60, 67, 72, 76, 79], 1.6, 2)
    for (let i = 0; i < 12; i++) noise(ctx, 1.1 + i * 0.04, 0.08, 150, 0.25)
    noise(ctx, 1.6, 0.8, 180, 0.5)
    sparkle(ctx, 1.8)
    sparkle(ctx, 2.4)
  },

  // Rattle that slows down over `duration` seconds, like a die coming to rest.
  dice(duration: number) {
    const ctx = audio()
    if (!ctx) return
    const clicks = 10
    for (let i = 0; i < clicks; i++) {
      const at = duration * (i / clicks) ** 1.5
      noise(ctx, at, 0.035, 2800 + Math.random() * 1200, 0.5 * (1 - i / (clicks + 2)))
    }
  },

  // Soft hop; `pitch` > 1 for climbing.
  step(pitch = 1, heavy = false) {
    if (heavy) {
      heavyStepSound ??= new Howl({
        src: [`${import.meta.env.BASE_URL}audio/soundeffects/heavy.mp3`],
        volume: 1,
      })
      heavyStepSound.play()
      return
    }
    const ctx = audio()
    if (!ctx) return
    tone(ctx, 520 * pitch, { at: 0, duration: 0.09, to: 260 * pitch, volume: 0.15 })
    noise(ctx, 0, 0.05, 1200, 0.08)
  },

  // Random metal clank as each jail piece drops into place.
  jailClank() {
    jailClanks ??= [1, 2, 3].map(
      (number) =>
        new Howl({ src: [`${import.meta.env.BASE_URL}audio/soundeffects/clank${number}.mp3`] }),
    )
    jailClanks[Math.floor(Math.random() * jailClanks.length)].play()
  },

  police() {
    policeSound ??= new Howl({ src: [`${import.meta.env.BASE_URL}audio/soundeffects/police.mp3`] })
    policeSound.play()
  },

  // Bell when the pawn reaches its destination.
  land() {
    const ctx = audio()
    if (!ctx) return
    ;[
      [84, 0.12],
      [88, 0.06],
      [91, 0.05],
    ].forEach(([note, volume]) => tone(ctx, midi(note), { at: 0, duration: 0.9, volume }))
  },

  // Whistle sliding down a snake.
  slide(duration: number) {
    const ctx = audio()
    if (!ctx) return
    tone(ctx, 900, { at: 0, duration, to: 160, type: 'triangle', volume: 0.12 })
  },

  // Play the recorded thunder twice for each Viking mouth opening.
  thunder() {
    thunderSound ??= new Howl({
      src: [`${import.meta.env.BASE_URL}audio/soundeffects/thunder2.mp3`],
    })
    thunderSound.stop()
    clearTimeout(thunderOverlapTimer)
    thunderSound.play()
    thunderOverlapTimer = setTimeout(() => thunderSound?.play(), 1500)
  },

  stopThunder() {
    clearTimeout(thunderOverlapTimer)
    thunderSound?.stop()
  },

  rain() {
    clearTimeout(rainFadeTimer)
    rainSound ??= new Howl({
      src: [`${import.meta.env.BASE_URL}audio/soundeffects/rain.mp3`],
      loop: true,
      html5: true,
      volume: 0.65,
    })
    rainSound.stop()
    rainSound.volume(0.65)
    rainSoundId = rainSound.play()
  },

  fadeRainOut(duration: number) {
    if (!rainSound || rainSoundId === undefined) return
    clearTimeout(rainFadeTimer)
    rainSound.fade(rainSound.volume(), 0, duration, rainSoundId)
    const soundId = rainSoundId
    rainFadeTimer = setTimeout(() => {
      rainSound?.stop(soundId)
      rainSound?.unload()
      rainSound = undefined
      rainSoundId = undefined
      rainFadeTimer = undefined
    }, duration)
  },

  stopRain() {
    clearTimeout(rainFadeTimer)
    rainSound?.stop(rainSoundId)
    rainSound?.unload()
    rainSound = undefined
    rainSoundId = undefined
    rainFadeTimer = undefined
  },

  // Recorded sound of the thief during a player transfer.
  thief() {
    thiefSound ??= new Howl({
      src: [`${import.meta.env.BASE_URL}audio/soundeffects/thief.mp3`],
    })
    clearTimeout(thiefFadeTimer)
    thiefSound.stop()
    thiefSound.volume(0)
    thiefSoundId = thiefSound.play()
    thiefSound.fade(0, 1, 800, thiefSoundId)
  },

  stopThief(onFadeComplete?: () => void) {
    clearTimeout(thiefFadeTimer)
    if (!thiefSound || thiefSoundId === undefined || !thiefSound.playing(thiefSoundId)) {
      onFadeComplete?.()
      return
    }
    thiefSound.fade(1, 0, THIEF_FADE_MS, thiefSoundId)
    const soundId = thiefSoundId
    thiefFadeTimer = setTimeout(() => {
      thiefSound?.stop(soundId)
      thiefSoundId = undefined
      thiefFadeTimer = undefined
      onFadeComplete?.()
    }, THIEF_FADE_MS)
  },

  // Deep boom with a crackle of debris.
  explosion() {
    const ctx = audio()
    if (!ctx) return
    tone(ctx, 110, { at: 0, duration: 0.9, to: 30, volume: 0.5 })
    noise(ctx, 0, 1, 100, 1)
    noise(ctx, 0, 0.35, 900, 0.4)
    for (let i = 0; i < 6; i++) {
      noise(ctx, 0.1 + i * 0.08 + Math.random() * 0.04, 0.04, 2500 + Math.random() * 1500, 0.15)
    }
  },

  // Buzzing bee; keeps going until the returned function is called.
  bee() {
    const ctx = audio()
    if (!ctx) return () => {}
    const start = ctx.currentTime
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.12, start + 0.5)
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 1800
    filter.connect(gain).connect(ctx.destination)
    const buzz = ctx.createOscillator()
    buzz.type = 'sawtooth'
    buzz.frequency.value = 210
    buzz.connect(filter)
    // Fast wing flutter on top of a slow drift in pitch.
    const wobbles = [
      { speed: 24, depth: 14 },
      { speed: 0.8, depth: 35 },
    ].map(({ speed, depth }) => {
      const wobble = ctx.createOscillator()
      const amount = ctx.createGain()
      wobble.frequency.value = speed
      amount.gain.value = depth
      wobble.connect(amount).connect(buzz.frequency)
      return wobble
    })
    const oscillators = [buzz, ...wobbles]
    for (const osc of oscillators) osc.start(start)
    return () => {
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.08)
      for (const osc of oscillators) osc.stop(ctx.currentTime + 0.5)
    }
  },

  // Airy sweep for something flying past.
  whoosh() {
    const ctx = audio()
    if (!ctx) return
    const start = ctx.currentTime
    const source = noiseSource(ctx)
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 1.2
    filter.frequency.setValueAtTime(300, start)
    filter.frequency.exponentialRampToValueAtTime(3500, start + 0.7)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.5, start + 0.25)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.8)
    source.connect(filter).connect(gain).connect(ctx.destination)
    source.start(start)
    source.stop(start + 0.85)
  },
}
