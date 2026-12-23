let ctx,
  master,
  noise,
  music,
  step = 0,
  live = false
export function unlock() {
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0.55
    master.connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    let n = noise.getChannelData(0)
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1
    setInterval(score, 125)
  }
  if (ctx.state === 'suspended') ctx.resume()
}
export function volume(s, flight) {
  music = s.music
  if (master) master.gain.value = s.mute ? 0 : 0.55
  live = flight
}
function tone(a, b, t, v, w = 'sine', delay = 0, attack = 0.002) {
  if (!ctx || master.gain.value === 0) return
  let time = ctx.currentTime + delay,
    g = ctx.createGain(),
    s
  if (w === 'noise') {
    s = ctx.createBufferSource()
    s.buffer = noise
    let f = ctx.createBiquadFilter()
    f.frequency.setValueAtTime(a, time)
    f.frequency.exponentialRampToValueAtTime(b, time + t)
    s.connect(f).connect(g)
  } else {
    s = ctx.createOscillator()
    s.type = w
    s.frequency.setValueAtTime(a, time)
    s.frequency.exponentialRampToValueAtTime(b, time + t)
    s.connect(g)
  }
  g.gain.setValueAtTime(0.0001, time)
  g.gain.linearRampToValueAtTime(v, time + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, time + t)
  g.connect(master)
  s.start(time)
  s.stop(time + t)
}
function score() {
  if (!music || document.hidden || ctx.state !== 'running') return
  const root = [55, 43.654, 65.406, 48.999][Math.floor(step / 32) % 4]
  if (step % 16 === 0)
    for (let f of [1, 2, 3, 4.005]) tone(root * f, root * f, 3, 0.068, 'triangle', 0, 0.43)
  if (step % (live ? 2 : 8) === 0) {
    let k = [2, 3, 4, 6, 8, 6, 4, 3][Math.floor(step / (live ? 2 : 8)) % 8]
    tone(root * k, root * k, 0.65, 0.053, 'sine', 0, 0.02)
    tone(root * k, root * k, 0.85, 0.018, 'sine', 0.37, 0.03)
  }
  if (live) {
    if (!(step % 4)) tone(138, 36, 0.31, 0.35)
    if (step % 8 === 4) tone(1800, 190, 0.19, 0.16, 'noise')
    if (step % 2) tone(7900, 4000, 0.052, 0.035, 'noise')
  }
  step++
}
export function sound(k) {
  switch (k) {
    case 'tap':
      tone(600, 900, 0.09, 0.08)
      break
    case 'ok':
      tone(480, 720, 0.16, 0.18)
      tone(900, 1100, 0.16, 0.12, 'sine', 0.06)
      break
    case 'gun':
      tone(900, 90, 0.115, 0.105, 'triangle')
      tone(4800, 230, 0.09, 0.065, 'noise')
      break
    case 'laser':
      tone(1450, 80, 0.33, 0.09, 'sawtooth')
      break
    case 'hit':
      tone(180, 35, 0.3, 0.22, 'square')
      tone(1200, 120, 0.36, 0.42, 'noise')
      break
    case 'boom':
      tone(150, 25, 0.6, 0.4)
      tone(3400, 80, 0.7, 0.67, 'noise')
      break
    case 'dash':
      tone(150, 1150, 0.28, 0.12, 'triangle')
      tone(700, 5200, 0.3, 0.2, 'noise')
      break
    case 'pulse':
      tone(95, 1100, 0.44, 0.2, 'triangle')
      tone(2150, 75, 0.88, 0.32, 'noise')
      break
    case 'cash':
      tone(1280, 1650, 0.15, 0.09)
      break
    case 'win':
      ;[220, 330, 440, 554, 659, 880].forEach((x, i) => tone(x, x, 1.6, 0.16, 'triangle', i * 0.105))
      break
    case 'fail':
      tone(280, 40, 1.8, 0.2, 'triangle')
      break
  }
}
