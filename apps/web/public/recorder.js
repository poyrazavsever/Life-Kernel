// Runs beside the page in the browser's sound thread: takes the microphone's sound and hands it over as 16,000 samples in a second, a tenth of a second at a time.
const RATE = 16_000, FRAME = 1_600;

class Recorder extends AudioWorkletProcessor {
  constructor() {
    super();
    this.step = sampleRate / RATE;
    this.at = 0;
    this.last = 0;
    this.frame = new Int16Array(FRAME);
    this.filled = 0;
  }
  process([[input]]) {
    if (!input) return true;
    // `at` is where the next sample lies, counted from the last one of the block before.
    for (; this.at < input.length; this.at += this.step) {
      const whole = Math.floor(this.at), part = this.at - whole, before = whole ? input[whole - 1] : this.last;
      const value = Math.max(-1, Math.min(1, before + (input[whole] - before) * part));
      this.frame[this.filled++] = value * 32_767;
      if (this.filled < FRAME) continue;
      this.port.postMessage(this.frame, [this.frame.buffer]);
      this.frame = new Int16Array(FRAME);
      this.filled = 0;
    }
    this.at -= input.length;
    this.last = input[input.length - 1];
    return true;
  }
}
registerProcessor("recorder", Recorder);
