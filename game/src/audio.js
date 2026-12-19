// audio.js: every sound is synthesised with WebAudio — engine putter, wind,
// ring chimes, stall warner, touchdown thump. No audio files, no network.
'use strict';

FG.Audio = (function () {
  var ctx = null, master = null, engineOsc = null, engineGain = null,
      windSrc = null, windGain = null, muted = false, warnTimer = 0;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9;
    master.connect(ctx.destination);
    // Propeller engine: two detuned saws through a lowpass, pitch follows rpm.
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
    var osc2 = ctx.createOscillator(); osc2.type = 'square';
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(lp); osc2.connect(lp); lp.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start(); osc2.start();
    engineOsc._sub = osc2;
    // Wind: filtered noise, gain follows airspeed.
    var len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    windSrc = ctx.createBufferSource(); windSrc.buffer = buf; windSrc.loop = true;
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    windSrc.connect(bp); bp.connect(windGain); windGain.connect(master);
    windSrc.start();
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }

  return {
    unlock: ensure,
    toggleMute: function () {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.9;
      return muted;
    },
    isMuted: function () { return muted; },
    // Called every frame while flying.
    update: function (throttle, speedMs, stalled, dt) {
      if (!ctx) return;
      var rpm = 46 + throttle * 74;
      engineOsc.frequency.value = rpm;
      engineOsc._sub.frequency.value = rpm * 0.5 + 1;
      engineGain.gain.value = 0.05 + throttle * 0.075;
      windGain.gain.value = FG.clamp((speedMs - 18) * 0.0022, 0, 0.11);
      warnTimer -= dt;
      if (stalled && warnTimer <= 0) { tone(880, 0.16, 'square', 0.07); warnTimer = 0.42; }
    },
    quiet: function () {
      if (!ctx) return;
      engineGain.gain.value = 0; windGain.gain.value = 0;
    },
    ring: function (combo) {
      tone(660 + combo * 60, 0.22, 'sine', 0.2);
      tone(990 + combo * 60, 0.34, 'sine', 0.16);
    },
    miss: function () { tone(220, 0.3, 'triangle', 0.14, 150); },
    click: function () { tone(520, 0.07, 'triangle', 0.12); },
    thump: function (hard) { tone(hard ? 70 : 95, 0.35, 'sine', 0.32, 45); },
    fanfare: function () {
      var notes = [523, 659, 784, 1047];
      for (var i = 0; i < notes.length; i++)
        (function (f, k) { setTimeout(function () { tone(f, 0.4, 'triangle', 0.18); }, k * 130); })(notes[i], i);
    }
  };
})();
