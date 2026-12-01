let audioCtx = null

const getAudioCtx = () => {
  if (!audioCtx || audioCtx.state === 'closed') {
    audioCtx    = new (window.AudioContext || window.webkitAudioContext)()
    noiseBuffer = null // rebuild for the new context's sample rate
  }
  // 'suspended' (autoplay rules) or 'interrupted' (Safari, e.g. after the output device changed)
  if (audioCtx.state !== 'running') audioCtx.resume().catch(() => {})
  return audioCtx
}

// When headphones/earset are plugged in or out (or Bluetooth connects), start a fresh audio
// context on the next sound so it plays through whatever output the computer is now using.
if (typeof navigator !== 'undefined' && navigator.mediaDevices?.addEventListener) {
  navigator.mediaDevices.addEventListener('devicechange', () => {
    audioCtx?.close().catch(() => {})
    audioCtx = null
  })
}

export const playTick = () => {
  const ctx  = getAudioCtx()
  const osc  = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.type            = 'square'
  osc.frequency.value = 480

  gain.gain.setValueAtTime(0.12, ctx.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04)

  osc.start(ctx.currentTime)
  osc.stop(ctx.currentTime + 0.04)
}

// A short burst of white noise, reused by the whoosh.
let noiseBuffer = null
const getNoise = (ctx) => {
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  return noiseBuffer
}

// Spin start: a rising "whoosh" (noise swept through a band-pass filter).
export const playSpinStart = () => {
  const ctx = getAudioCtx()
  const t   = ctx.currentTime

  const src = ctx.createBufferSource()
  src.buffer = getNoise(ctx)

  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = 1.2
  filter.frequency.setValueAtTime(300, t)
  filter.frequency.exponentialRampToValueAtTime(2500, t + 0.45)

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(0.35, t + 0.12)
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6)

  src.connect(filter).connect(gain).connect(ctx.destination)
  src.start(t)
  src.stop(t + 0.65)
}

const tone = (ctx, { freq, delay = 0, duration, type = 'sine', volume = 0.25, slideTo }) => {
  const osc  = ctx.createOscillator()
  const gain = ctx.createGain()
  const start = ctx.currentTime + delay

  osc.type = type
  osc.frequency.setValueAtTime(freq, start)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration)

  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(volume, start + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration)

  osc.connect(gain).connect(ctx.destination)
  osc.start(start)
  osc.stop(start + duration + 0.05)
}

// Result popup opens: a bright "ding-ding" chime.
export const playReveal = () => {
  const ctx = getAudioCtx()
  tone(ctx, { freq: 880,  delay: 0.00, duration: 0.35, type: 'triangle', volume: 0.3 })
  tone(ctx, { freq: 1320, delay: 0.12, duration: 0.6,  type: 'triangle', volume: 0.3 })
}

// "Boom": a deep thump plus a burst of muffled noise, like a confetti cannon going off.
export const playBoom = () => {
  const ctx = getAudioCtx()
  const t   = ctx.currentTime

  tone(ctx, { freq: 150, duration: 0.5, volume: 0.6, slideTo: 40 })

  const src = ctx.createBufferSource()
  src.buffer = getNoise(ctx)
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(3000, t)
  filter.frequency.exponentialRampToValueAtTime(200, t + 0.4)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.5, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45)

  src.connect(filter).connect(gain).connect(ctx.destination)
  src.start(t)
  src.stop(t + 0.5)
}

// A brass-like note: sawtooth through a low-pass filter that opens as the note starts, with optional vibrato and pitch bend.
const brass = (ctx, { freq, delay = 0, duration, volume = 0.18, bendTo, vibrato = 0 }) => {
  const start = ctx.currentTime + delay
  const end   = start + duration

  const osc = ctx.createOscillator()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(freq, start)
  if (bendTo) osc.frequency.linearRampToValueAtTime(bendTo, end)

  if (vibrato) {
    const lfo = ctx.createOscillator()
    const lfoGain = ctx.createGain()
    lfo.frequency.value = 5.5
    lfoGain.gain.setValueAtTime(0, start)
    lfoGain.gain.linearRampToValueAtTime(vibrato, start + duration * 0.4)
    lfo.connect(lfoGain).connect(osc.frequency)
    lfo.start(start)
    lfo.stop(end + 0.05)
  }

  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(500, start)
  filter.frequency.linearRampToValueAtTime(freq * 4, start + 0.06)

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(volume, start + 0.04)
  gain.gain.setValueAtTime(volume, end - 0.08)
  gain.gain.linearRampToValueAtTime(0.0001, end)

  osc.connect(filter).connect(gain).connect(ctx.destination)
  osc.start(start)
  osc.stop(end + 0.05)
}

// Crowd applause: lots of short, randomly timed hand-clap bursts.
const applause = (ctx, { delay = 0, duration = 2.2, claps = 90 }) => {
  const noise = getNoise(ctx)
  for (let i = 0; i < claps; i++) {
    const t = ctx.currentTime + delay + Math.random() * duration
    const fade = 1 - (t - ctx.currentTime - delay) / duration // quieter towards the end

    const src = ctx.createBufferSource()
    src.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 900 + Math.random() * 1600
    filter.Q.value = 1.5
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.25 * fade, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05)

    src.connect(filter).connect(gain).connect(ctx.destination)
    src.start(t, Math.random() * 0.9, 0.06)
  }
}

// Correct answer — "Congratulations!": ta-ta-ta-TAAA victory fanfare, then the crowd applauds.
export const playCongrats = () => {
  const ctx = getAudioCtx()
  // G4 G4 G4 → C5 chord, held
  brass(ctx, { freq: 392, delay: 0.00, duration: 0.13 })
  brass(ctx, { freq: 392, delay: 0.15, duration: 0.13 })
  brass(ctx, { freq: 392, delay: 0.30, duration: 0.13 })
  ;[523, 659, 784].forEach((freq) =>
    brass(ctx, { freq, delay: 0.47, duration: 1.0, volume: 0.13, vibrato: 4 }),
  )
  tone(ctx, { freq: 1047, delay: 0.47, duration: 1.0, volume: 0.12 }) // sparkle on top
  applause(ctx, { delay: 0.5 })
}

// Wrong answer — "Sorry…": the sad trombone, wah-wah-wah-waaah.
export const playSorry = () => {
  const ctx = getAudioCtx()
  brass(ctx, { freq: 294, delay: 0.00, duration: 0.42, bendTo: 287 }) // D4
  brass(ctx, { freq: 277, delay: 0.45, duration: 0.42, bendTo: 270 }) // C#4
  brass(ctx, { freq: 262, delay: 0.90, duration: 0.42, bendTo: 255 }) // C4
  brass(ctx, { freq: 247, delay: 1.35, duration: 1.3, bendTo: 238, vibrato: 7 }) // B3, held and wobbling
}
