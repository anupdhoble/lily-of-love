/**
 * A small generative piece: felt-piano notes over warm pads in D major, 60 bpm.
 * It is synthesised in the browser, so there is no audio file to download or license.
 */
const CHORDS = [
  [50, 57, 62, 66, 69, 73], // Dmaj7
  [47, 54, 59, 62, 66, 69], // Bm7
  [43, 55, 59, 62, 66, 71], // Gmaj7
  [45, 52, 57, 62, 64, 69], // Asus4
]
const MELODY = [[78, 0, 81, 0], [74, 0, 78, 76], [79, 78, 0, 74], [76, 0, 74, 0]]
const BAR = 4
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

export class Music {
  private ctx?: AudioContext
  private out?: GainNode
  private wet?: ConvolverNode
  private timer = 0
  private bar = 0
  private nextBar = 0

  /** Must first be called from a user gesture. */
  async play() {
    if (!this.ctx) this.build()
    const ctx = this.ctx!
    await ctx.resume()
    this.out!.gain.cancelScheduledValues(ctx.currentTime)
    this.out!.gain.setTargetAtTime(0.5, ctx.currentTime, 0.8)
    clearInterval(this.timer)
    this.nextBar = Math.max(this.nextBar, ctx.currentTime + 0.1)
    this.timer = window.setInterval(() => this.schedule(), 500)
    this.schedule()
  }

  pause() {
    if (!this.ctx) return
    const ctx = this.ctx
    clearInterval(this.timer)
    this.timer = 0
    this.out!.gain.cancelScheduledValues(ctx.currentTime)
    this.out!.gain.setTargetAtTime(0, ctx.currentTime, 0.15)
    setTimeout(() => this.timer || ctx.suspend(), 900)
  }

  private build() {
    const ctx = (this.ctx = new AudioContext())
    this.out = new GainNode(ctx, { gain: 0 })
    this.out.connect(new DynamicsCompressorNode(ctx, { threshold: -20, ratio: 3 })).connect(ctx.destination)
    const length = ctx.sampleRate * 3.2
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const data = impulse.getChannelData(c)
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3.2
    }
    this.wet = new ConvolverNode(ctx, { buffer: impulse })
    this.wet.connect(new GainNode(ctx, { gain: 0.55 })).connect(this.out)
  }

  private schedule() {
    while (this.nextBar < this.ctx!.currentTime + 1.5) {
      const chord = CHORDS[this.bar % 4]
      const at = this.nextBar
      for (const note of chord.slice(0, 4)) this.pad(note, at)
      const order = [0, 2, 3, 4, 5, 4, 3, 2]
      order.forEach((n, i) => this.piano(chord[n], at + (i * BAR) / 8 + Math.random() * 0.02, 0.09 + Math.random() * 0.03))
      if (this.bar >= 4)
        MELODY[this.bar % 4].forEach((n, i) => n && Math.random() > 0.15 && this.piano(n, at + i + 0.02, 0.16))
      this.bar++
      this.nextBar += BAR
    }
  }

  private piano(note: number, at: number, level: number) {
    const ctx = this.ctx!
    const gain = new GainNode(ctx, { gain: 0 })
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(level, at + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0004, at + 2.8)
    const tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1700 })
    gain.connect(tone)
    tone.connect(this.out!)
    tone.connect(this.wet!)
    for (const [ratio, mix] of [[1, 1], [2.001, 0.28], [3.004, 0.08]]) {
      const osc = new OscillatorNode(ctx, { frequency: hz(note) * ratio })
      osc.connect(new GainNode(ctx, { gain: mix })).connect(gain)
      osc.start(at)
      osc.stop(at + 3)
    }
  }

  private pad(note: number, at: number) {
    const ctx = this.ctx!
    const gain = new GainNode(ctx, { gain: 0 })
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(0.022, at + 1.6)
    gain.gain.linearRampToValueAtTime(0, at + BAR + 1.6)
    gain.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 620 })).connect(this.wet!)
    for (const detune of [-6, 6]) {
      const osc = new OscillatorNode(ctx, { type: 'triangle', frequency: hz(note), detune })
      osc.connect(gain)
      osc.start(at)
      osc.stop(at + BAR + 1.7)
    }
  }
}
