// Three little sounds, all built from oscillators and gain envelopes at runtime: no audio files,
// no network. The context is made on the first click, the gesture browsers require before sound.
(() => {
  const FF = window.FF;

  function createAudio() {
    let ctx = null;
    let out = null;

    function ensure() {
      if (ctx === null) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return false;
        ctx = new Ctx();
        out = ctx.createGain();
        out.gain.value = 0.16;
        out.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }

    /** One voice: an oscillator gliding from f0 to f1 over `dur`, shaped and faded out. */
    function voice(type, f0, f1, dur, vol, delay = 0) {
      if (ctx === null) return;
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, f0), t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.012, dur * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }

    return {
      ensure,
      /** A block gives way: a short woody knock with a low body under it. */
      break() {
        voice('triangle', 210, 70, 0.11, 0.5);
        voice('square', 130, 55, 0.09, 0.16, 0.006);
      },
      /** A block is set down: a bright little click, two steps up. */
      place() {
        voice('sine', 330, 520, 0.07, 0.4);
        voice('triangle', 660, 760, 0.045, 0.12, 0.015);
      },
      /** Gravity lets go and turns over: a long rising whoosh, then a soft settle. */
      flip() {
        voice('sawtooth', 110, 780, 0.42, 0.16);
        voice('sine', 160, 620, 0.5, 0.22, 0.02);
        voice('sine', 300, 120, 0.28, 0.14, 0.3);
      },
    };
  }

  FF.createAudio = createAudio;
})();
