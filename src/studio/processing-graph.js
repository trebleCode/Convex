/* Convex Studio — Rational Timebase Math, Categorized Effects Registry (SCR-10),
 * and Shared Serializable Processing Graph consumed by both Preview and Export (ARCH-020, ARCH-021).
 */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  var GRAPH_VERSION = 1;

  var EFFECT_CATALOG = [
    {
      id: 'fx.brightness_contrast',
      name: 'Brightness & Contrast',
      category: 'Color & Tone',
      kind: 'video',
      requiresWasm: false,
      commonParams: [
        { key: 'brightness', label: 'Brightness', min: -1, max: 1, step: 0.05, def: 0 },
        { key: 'contrast', label: 'Contrast', min: -1, max: 1, step: 0.05, def: 0 }
      ],
      advancedParams: [
        { key: 'gamma', label: 'Gamma', min: 0.5, max: 2.0, step: 0.05, def: 1 }
      ]
    },
    {
      id: 'fx.saturation',
      name: 'Saturation',
      category: 'Color & Tone',
      kind: 'video',
      requiresWasm: false,
      commonParams: [
        { key: 'amount', label: 'Saturation', min: 0, max: 2, step: 0.05, def: 1 }
      ],
      advancedParams: []
    },
    {
      id: 'fx.transform',
      name: 'Transform & Opacity',
      category: 'Transform & Crop',
      kind: 'video',
      requiresWasm: false,
      commonParams: [
        { key: 'opacity', label: 'Opacity', min: 0, max: 1, step: 0.02, def: 1 },
        { key: 'scale', label: 'Scale', min: 0.25, max: 3, step: 0.05, def: 1 }
      ],
      advancedParams: [
        { key: 'offsetX', label: 'Position X (px)', min: -960, max: 960, step: 4, def: 0 },
        { key: 'offsetY', label: 'Position Y (px)', min: -540, max: 540, step: 4, def: 0 },
        { key: 'rotationDeg', label: 'Rotation (°)', min: -180, max: 180, step: 1, def: 0 }
      ]
    },
    {
      id: 'fx.audio_filter',
      name: 'Tone EQ Filter',
      category: 'Audio Dynamics & EQ',
      kind: 'audio',
      requiresWasm: false,
      commonParams: [
        { key: 'lowPassHz', label: 'Low-Pass (Hz)', min: 200, max: 20000, step: 100, def: 20000 },
        { key: 'highPassHz', label: 'High-Pass (Hz)', min: 20, max: 2000, step: 10, def: 20 }
      ],
      advancedParams: [
        { key: 'q', label: 'Resonance Q', min: 0.1, max: 8, step: 0.1, def: 0.7 }
      ]
    },
    {
      id: 'fx.loudness_normalize',
      name: 'ITU Loudness Normalize',
      category: 'Advanced Processing',
      kind: 'audio',
      requiresWasm: true,
      commonParams: [
        { key: 'targetLufs', label: 'Target (LUFS)', min: -24, max: -9, step: 1, def: -14 }
      ],
      advancedParams: []
    }
  ];

  /* -------- Rational Timebase Utilities (ARCH-020) -------- */
  function msToFrames(ms, fpsNum, fpsDen) {
    var num = Math.max(1, Number(fpsNum) || 30);
    var den = Math.max(1, Number(fpsDen) || 1);
    return Math.round((ms * num) / (den * 1000));
  }

  function framesToMs(frames, fpsNum, fpsDen) {
    var num = Math.max(1, Number(fpsNum) || 30);
    var den = Math.max(1, Number(fpsDen) || 1);
    return Math.round((frames * den * 1000) / num);
  }

  function formatTimecode(ms, fpsNum, fpsDen) {
    var safeMs = Math.max(0, Math.floor(Number(ms) || 0));
    var hrs = Math.floor(safeMs / 3600000);
    var mins = Math.floor((safeMs % 3600000) / 60000);
    var secs = Math.floor((safeMs % 60000) / 1000);
    var remMs = safeMs % 1000;
    var frame = msToFrames(remMs, fpsNum, fpsDen);
    var pad2 = function (n) { return n < 10 ? '0' + n : String(n); };
    var pad3 = function (n) { return n < 10 ? '00' + n : (n < 100 ? '0' + n : String(n)); };
    return pad2(hrs) + ':' + pad2(mins) + ':' + pad2(secs) + '.' + pad3(remMs) + ' · f' + frame;
  }

  function snapMs(candidateMs, gridMs, anchors) {
    var threshold = Math.max(80, gridMs * 0.45);
    var best = candidateMs;
    var bestDist = threshold;
    var points = [0].concat(anchors || []);
    for (var i = 0; i < points.length; i++) {
      var d = Math.abs(candidateMs - points[i]);
      if (d < bestDist) { bestDist = d; best = points[i]; }
    }
    if (best !== candidateMs) return Math.max(0, Math.round(best));
    if (gridMs > 0) return Math.max(0, Math.round(candidateMs / gridMs) * gridMs);
    return Math.max(0, Math.round(candidateMs));
  }

  /* -------- Keyframe Linear Interpolation -------- */
  function evaluateKeyframes(keyframes, localMs, defaultVal) {
    if (!Array.isArray(keyframes) || keyframes.length === 0) return defaultVal;
    var sorted = keyframes.slice().sort(function (a, b) { return a.timeMs - b.timeMs; });
    if (localMs <= sorted[0].timeMs) return sorted[0].value;
    if (localMs >= sorted[sorted.length - 1].timeMs) return sorted[sorted.length - 1].value;
    for (var i = 0; i < sorted.length - 1; i++) {
      var a = sorted[i];
      var b = sorted[i + 1];
      if (localMs >= a.timeMs && localMs <= b.timeMs) {
        var span = b.timeMs - a.timeMs;
        if (span <= 0) return b.value;
        var t = (localMs - a.timeMs) / span;
        return a.value + (b.value - a.value) * t;
      }
    }
    return defaultVal;
  }

  function isEffectAvailable(effectDef) {
    if (!effectDef) return { ok: false, reason: 'Unknown effect node.' };
    if (effectDef.requiresWasm) {
      var wasmOn = global.Convex.Storage ? global.Convex.Storage.getSnapshot().wasmEnabled : false;
      if (!wasmOn) {
        return { ok: false, reason: 'Requires Optional Local WASM enabled in Settings -> Performance.' };
      }
    }
    return { ok: true, reason: 'Available' };
  }

  /**
   * Builds a deterministic serializable processing graph from the project state.
   * Consumed identically by Preview and Export (ARCH-021).
   */
  function compileProjectGraph(project) {
    if (!project) return null;
    var catalogMap = Object.create(null);
    EFFECT_CATALOG.forEach(function (e) { catalogMap[e.id] = e; });

    var missingNodes = [];
    var totalDurationMs = 0;
    var hasSoloAudio = project.tracks.some(function (t) { return t.kind === 'audio' && t.solo; });

    var compiledTracks = project.tracks.map(function (trk) {
      var effectivelyMuted = trk.muted || (trk.kind === 'audio' && hasSoloAudio && !trk.solo);
      var clips = (trk.clips || []).map(function (c) {
        var endMs = c.startMs + c.durationMs;
        if (endMs > totalDurationMs) totalDurationMs = endMs;

        var effects = (c.effects || []).map(function (fx) {
          var def = catalogMap[fx.id];
          if (!def) {
            missingNodes.push({ clipId: c.id, effectId: fx.id, reason: 'Unrecognized effect node preserved in project.' });
            return { id: fx.id, available: false, enabled: false, params: fx.params || {}, keyframes: fx.keyframes || {} };
          }
          var avail = isEffectAvailable(def);
          return {
            id: fx.id,
            available: avail.ok,
            reason: avail.reason,
            enabled: fx.enabled !== false && avail.ok,
            params: Object.assign({}, fx.params || {}),
            keyframes: Object.assign({}, fx.keyframes || {})
          };
        });

        return {
          id: c.id,
          sourceId: c.sourceId,
          name: c.name,
          startMs: c.startMs,
          inMs: c.inMs || 0,
          durationMs: c.durationMs,
          vfr: Boolean(c.vfr),
          effects: effects
        };
      });

      return {
        id: trk.id,
        name: trk.name,
        kind: trk.kind,
        visible: trk.visible !== false,
        muted: Boolean(trk.muted),
        solo: Boolean(trk.solo),
        effectivelyMuted: effectivelyMuted,
        gain: Number.isFinite(trk.gain) ? trk.gain : 1,
        pan: Number.isFinite(trk.pan) ? trk.pan : 0,
        sendBusA: Number.isFinite(trk.sendBusA) ? trk.sendBusA : 0,
        clips: clips
      };
    });

    return {
      graphVersion: GRAPH_VERSION,
      projectId: project.id,
      revision: project.revision,
      timebase: {
        fpsNum: project.settings.fpsNum,
        fpsDen: project.settings.fpsDen,
        width: project.settings.width,
        height: project.settings.height,
        sampleRate: project.settings.sampleRate
      },
      durationMs: Math.max(5000, totalDurationMs),
      tracks: compiledTracks,
      masterGain: Number.isFinite(project.masterGain) ? project.masterGain : 1,
      busAGain: Number.isFinite(project.busAGain) ? project.busAGain : 1,
      missingNodes: missingNodes
    };
  }

  function buildCanvasFilterString(clipGraph, localMs) {
    var brightness = 1;
    var contrast = 1;
    var saturate = 1;
    var opacity = 1;
    var scale = 1;
    var offsetX = 0;
    var offsetY = 0;
    var rotationDeg = 0;

    (clipGraph.effects || []).forEach(function (fx) {
      if (!fx.enabled) return;
      var p = fx.params || {};
      var kf = fx.keyframes || {};
      if (fx.id === 'fx.brightness_contrast') {
        brightness += evaluateKeyframes(kf.brightness, localMs, Number(p.brightness) || 0);
        contrast += evaluateKeyframes(kf.contrast, localMs, Number(p.contrast) || 0);
      } else if (fx.id === 'fx.saturation') {
        saturate = evaluateKeyframes(kf.amount, localMs, p.amount !== undefined ? Number(p.amount) : 1);
      } else if (fx.id === 'fx.transform') {
        opacity = evaluateKeyframes(kf.opacity, localMs, p.opacity !== undefined ? Number(p.opacity) : 1);
        scale = evaluateKeyframes(kf.scale, localMs, p.scale !== undefined ? Number(p.scale) : 1);
        offsetX = evaluateKeyframes(kf.offsetX, localMs, Number(p.offsetX) || 0);
        offsetY = evaluateKeyframes(kf.offsetY, localMs, Number(p.offsetY) || 0);
        rotationDeg = evaluateKeyframes(kf.rotationDeg, localMs, Number(p.rotationDeg) || 0);
      }
    });

    return {
      filter: 'brightness(' + Math.max(0, brightness).toFixed(2) + ') contrast(' + Math.max(0, contrast).toFixed(2) + ') saturate(' + Math.max(0, saturate).toFixed(2) + ')',
      opacity: Math.min(1, Math.max(0, opacity)),
      scale: Math.max(0.1, scale),
      offsetX: offsetX,
      offsetY: offsetY,
      rotationRad: (rotationDeg * Math.PI) / 180
    };
  }

  global.Convex.ProcessingGraph = {
    GRAPH_VERSION: GRAPH_VERSION,
    EFFECT_CATALOG: EFFECT_CATALOG,
    msToFrames: msToFrames,
    framesToMs: framesToMs,
    formatTimecode: formatTimecode,
    snapMs: snapMs,
    evaluateKeyframes: evaluateKeyframes,
    isEffectAvailable: isEffectAvailable,
    compileProjectGraph: compileProjectGraph,
    buildCanvasFilterString: buildCanvasFilterString
  };
})(window);
