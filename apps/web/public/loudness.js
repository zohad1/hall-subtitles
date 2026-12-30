/** Measures how loud it is, 50 times each second. Timers of a page behind another window are too slow. */
class Loudness extends AudioWorkletProcessor {
  sum = 0;
  count = 0;

  process([input]) {
    for (const value of input?.[0] ?? []) this.sum += value * value;
    this.count += 128;
    if (this.count >= sampleRate / 50) {
      this.port.postMessage(Math.sqrt(this.sum / this.count));
      this.sum = 0;
      this.count = 0;
    }
    return true;
  }
}
registerProcessor('loudness', Loudness);
