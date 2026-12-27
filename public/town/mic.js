// Runs beside the page and hands over the microphone in 20 ms pieces, at the speed the voice code asks for.
class Mic extends AudioWorkletProcessor {
  constructor(o) { super(); this.rate = o.processorOptions.rate; this.size = this.rate / 50; this.out = new Float32Array(this.size); this.n = 0; this.at = 0; this.last = 0; }
  process([input]) {
    const x = input[0]; if (!x) return true; const step = sampleRate / this.rate;
    while (this.at < x.length) { const i = Math.floor(this.at), f = this.at - i, a = i ? x[i - 1] : this.last, b = x[i]; this.out[this.n++] = a + (b - a) * f; this.at += step; if (this.n === this.size) { const piece = this.out.slice(); this.port.postMessage(piece, [piece.buffer]); this.n = 0; } }
    this.at -= x.length; this.last = x[x.length - 1]; return true;
  }
}
registerProcessor("mic", Mic);
