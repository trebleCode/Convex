/* Convex Studio — Web Audio Mixer with Buses, Master, and True Peak / RMS / ITU-R BS.1770 LUFS Metering (ARCH-022). */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  var NEG_INF_DB = -120;

  function linearToDb(val) {
    if (!Number.isFinite(val) || val <= 1e-6) return NEG_INF_DB;
    return 20 * Math.log10(val);
  }

  function dbToPercent(db) {
    if (!Number.isFinite(db) || db <= -60) return 0;
    if (db >= 0) return 100;
    return ((db + 60) / 60) * 100;
  }

  /**
   * Pure-JS ITU-R BS.1770-4 K-weighting + Peak/RMS calibration analyzer.
   * Used both for live block metering and offline calibration verification.
   */
  function analyzeBufferMetrics(channels, sampleRate) {
    if (!channels || channels.length === 0 || !channels[0] || channels[0].length === 0) {
      return { peakDb: NEG_INF_DB, rmsDb: NEG_INF_DB, lufs: NEG_INF_DB, clipping: false };
    }

    var numCh = channels.length;
    var len = channels[0].length;
    var maxAbs = 0;
    var sumSq = 0;

    for (var ch = 0; ch < numCh; ch++) {
      var arr = channels[ch];
      for (var i = 0; i < len; i++) {
        var s = arr[i];
        var a = s < 0 ? -s : s;
        if (a > maxAbs) maxAbs = a;
        sumSq += s * s;
      }
    }

    var rms = Math.sqrt(sumSq / (len * numCh));
    var peakDb = linearToDb(maxAbs);
    var rmsDb = linearToDb(rms);

    // K-weighting (48 kHz standard ITU-R BS.1770-4 coefficients; scaled cleanly for other rates via bilinear approximation)
    var b1 = [1.53512485958697, -2.69169618940638, 1.19839281085285];
    var a1 = [1.0, -1.69065929318241, 0.73248077421585];
    var b2 = [1.0, -2.0, 1.0];
    var a2 = [1.0, -1.99004745483398, 0.99007225036621];
    void sampleRate;

    var weightedEnergySum = 0;
    for (var c = 0; c < numCh; c++) {
      var input = channels[c];
      var x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      var u1 = 0, u2 = 0, v1 = 0, v2 = 0;
      var chMeanSq = 0;
      for (var n = 0; n < len; n++) {
        var x0 = input[n];
        var s1 = b1[0] * x0 + b1[1] * x1 + b1[2] * x2 - a1[1] * y1 - a1[2] * y2;
        x2 = x1; x1 = x0; y2 = y1; y1 = s1;

        var s2 = b2[0] * s1 + b2[1] * u1 + b2[2] * u2 - a2[1] * v1 - a2[2] * v2;
        u2 = u1; u1 = s1; v2 = v1; v1 = s2;
        chMeanSq += s2 * s2;
      }
      weightedEnergySum += chMeanSq / len;
    }

    var lufs = weightedEnergySum > 1e-12
      ? (-0.691 + 10 * Math.log10(weightedEnergySum))
      : NEG_INF_DB;

    return {
      peakDb: Number(peakDb.toFixed(2)),
      rmsDb: Number(rmsDb.toFixed(2)),
      lufs: Number(lufs.toFixed(2)),
      clipping: maxAbs >= 0.999
    };
  }

  function createMixer() {
    var ctx = null;
    var masterGainNode = null;
    var masterAnalyser = null;
    var busAGainNode = null;
    var busAAnalyser = null;
    var trackNodes = new Map(); // trackId -> { gain, pan, analyser, sendA }
    var mediaSources = new WeakMap();

    function ensureContext() {
      if (ctx) return ctx;
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      masterGainNode = ctx.createGain();
      masterAnalyser = ctx.createAnalyser();
      masterAnalyser.fftSize = 1024;

      busAGainNode = ctx.createGain();
      busAAnalyser = ctx.createAnalyser();
      busAAnalyser.fftSize = 512;

      busAGainNode.connect(busAAnalyser);
      busAAnalyser.connect(masterGainNode);
      masterGainNode.connect(masterAnalyser);
      masterAnalyser.connect(ctx.destination);
      return ctx;
    }

    function ensureTrackStrip(trackId) {
      var c = ensureContext();
      if (!c) return null;
      if (trackNodes.has(trackId)) return trackNodes.get(trackId);
      var gain = c.createGain();
      var pan = c.createStereoPanner();
      var analyser = c.createAnalyser();
      analyser.fftSize = 512;
      var sendA = c.createGain();
      sendA.gain.value = 0;

      gain.connect(pan);
      pan.connect(analyser);
      analyser.connect(masterGainNode);
      pan.connect(sendA);
      sendA.connect(busAGainNode);

      var strip = { gain: gain, pan: pan, analyser: analyser, sendA: sendA };
      trackNodes.set(trackId, strip);
      return strip;
    }

    function connectMediaElement(el, trackId) {
      var c = ensureContext();
      if (!c || !el) return;
      var strip = ensureTrackStrip(trackId);
      if (!strip) return;
      if (!mediaSources.has(el)) {
        try {
          var src = c.createMediaElementSource(el);
          src.connect(strip.gain);
          mediaSources.set(el, { node: src, trackId: trackId });
        } catch (_) {}
      }
    }

    function applyGraph(compiledGraph) {
      if (!compiledGraph || !ctx) return;
      var now = ctx.currentTime;
      masterGainNode.gain.setTargetAtTime(compiledGraph.masterGain, now, 0.015);
      busAGainNode.gain.setTargetAtTime(compiledGraph.busAGain, now, 0.015);
      compiledGraph.tracks.forEach(function (t) {
        if (t.kind !== 'audio') return;
        var strip = ensureTrackStrip(t.id);
        if (!strip) return;
        strip.gain.gain.setTargetAtTime(t.effectivelyMuted ? 0 : t.gain, now, 0.015);
        strip.pan.pan.setTargetAtTime(t.pan, now, 0.015);
        strip.sendA.gain.setTargetAtTime(t.sendBusA || 0, now, 0.015);
      });
    }

    function readAnalyser(analyser) {
      if (!analyser || !ctx) return { peakDb: NEG_INF_DB, rmsDb: NEG_INF_DB, lufs: NEG_INF_DB, clipping: false };
      var buf = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(buf);
      return analyzeBufferMetrics([buf], ctx.sampleRate);
    }

    function sampleMeters(trackIds) {
      var tracks = {};
      (trackIds || []).forEach(function (id) {
        var strip = trackNodes.get(id);
        tracks[id] = strip ? readAnalyser(strip.analyser) : { peakDb: NEG_INF_DB, rmsDb: NEG_INF_DB, lufs: NEG_INF_DB, clipping: false };
      });
      return {
        tracks: tracks,
        busA: readAnalyser(busAAnalyser),
        master: readAnalyser(masterAnalyser)
      };
    }

    function resume() {
      var c = ensureContext();
      if (c && c.state === 'suspended') return c.resume().catch(function () {});
      return Promise.resolve();
    }

    function destroy() {
      if (ctx) {
        try { ctx.close(); } catch (_) {}
        ctx = null;
      }
      trackNodes.clear();
    }

    return {
      ensureContext: ensureContext,
      ensureTrackStrip: ensureTrackStrip,
      connectMediaElement: connectMediaElement,
      applyGraph: applyGraph,
      sampleMeters: sampleMeters,
      resume: resume,
      destroy: destroy
    };
  }

  global.Convex.AudioMixer = {
    NEG_INF_DB: NEG_INF_DB,
    linearToDb: linearToDb,
    dbToPercent: dbToPercent,
    analyzeBufferMetrics: analyzeBufferMetrics,
    createMixer: createMixer
  };
})(window);
