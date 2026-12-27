import { Run } from "../physics/traverse";
export type Mix = {
  music: number;
  effects: number;
  environment: number;
  player: number;
  mute: boolean;
};
export class Score {
  ctx?: AudioContext;
  cache = new Map<string, AudioBuffer>();
  beds = new Map<string, GainNode>();
  output?: DynamicsCompressorNode;
  echo?: ConvolverNode;
  lastWind = 0;
  constructor(public mix: Mix) {}
  async unlock() {
    if (this.ctx) {
      await this.ctx.resume();
      return;
    }
    const c = (this.ctx = new AudioContext());
    this.output = c.createDynamicsCompressor();
    this.output.connect(c.destination);
    const impulse = c.createBuffer(2, c.sampleRate * 1.3, c.sampleRate);
    for (let i = 0; i < 2; i++) {
      let a = impulse.getChannelData(i);
      for (let j = 0; j < a.length; j++)
        a[j] = (Math.random() * 2 - 1) * (1 - j / a.length) ** 3;
    }
    this.echo = c.createConvolver();
    this.echo.buffer = impulse;
    const g = c.createGain();
    g.gain.value = 0.21;
    this.echo.connect(g).connect(this.output);
    await c.resume();
    const start = c.currentTime;
    for (const [folder, list] of Object.entries({
      music: ["theme0", "theme1", "theme2"],
      effects: [
        "bell",
        "turn",
        "land",
        "stone",
        "wet",
        "wood",
        "jump",
        "creak",
        "crash",
        "grip",
        "slide",
        "thunder",
      ],
      ambience: ["wind", "falls", "forest", "hall"],
    })) {
      for (const key of list)
        fetch("/audio/" + folder + "/" + key + ".wav")
          .then((r) => r.arrayBuffer())
          .then((data) => c.decodeAudioData(data))
          .then((buffer) => {
            this.cache.set(key, buffer);
            if (folder === "effects") return;
            const source = c.createBufferSource(),
              amp = c.createGain();
            amp.gain.value = 0;
            source.buffer = buffer;
            source.loop = true;
            source.connect(amp).connect(this.output!);
            source.start(0, (c.currentTime - start) % buffer.duration);
            this.beds.set(key, amp);
          })
          .catch(() => console.warn("Unavailable sound", key));
    }
  }
  fx(key: string, level = 0, distance = 0) {
    const c = this.ctx,
      b = this.cache.get(key);
    if (!c || !b || this.mix.mute) return;
    const source = c.createBufferSource(),
      amp = c.createGain(),
      p = c.createPanner();
    p.panningModel = "HRTF";
    p.positionX.value = distance;
    p.positionZ.value = -1.2;
    amp.gain.value = ["stone", "wet", "wood", "land", "jump", "grip"].includes(
      key,
    )
      ? this.mix.player * 0.7
      : this.mix.effects * 0.81;
    source.buffer = b;
    source.playbackRate.value = 0.95 + 0.1 * Math.random();
    source.connect(amp).connect(p).connect(this.output!);
    if (level === 2) amp.connect(this.echo!);
    source.start();
  }
  update(
    s: Run,
    paused: boolean,
    puzzle: boolean,
    ritual: boolean,
    finish: boolean,
    falls: number,
  ) {
    const c = this.ctx;
    if (!c) return;
    const danger =
      s.mode === "rope" ||
      ["break", "rings", "wind", "pendulum"].includes(s.t.kind) ||
      s.timed > 0;
    const index = finish
      ? 2
      : danger
        ? 1
        : puzzle || ritual
          ? 0
          : [0, 1, 0, 2, 1][s.level];
    const amb = ["forest", "wind", "hall", "wind", "wind"][s.level];
    for (const [name, amp] of this.beds) {
      let value =
        name === "theme" + index
          ? this.mix.music * (ritual ? 0.31 : danger ? 0.88 : 0.66)
          : name === amb
            ? this.mix.environment * 0.24
            : name === "falls"
              ? this.mix.environment * Math.min(0.62, 7 / Math.max(falls, 1))
              : 0;
      amp.gain.setTargetAtTime(
        this.mix.mute ? 0 : value * (paused ? 0.32 : 1),
        c.currentTime,
        0.47,
      );
    }
    if (s.level === 4 && s.time - this.lastWind > 21) {
      this.fx("thunder", 4, 6);
      this.lastWind = s.time;
    }
  }
}
