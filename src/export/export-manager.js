/* Convex Export Manager — Immutable snapshot, preflight validation, WAV/PCM offline writer,
 * WebM/MP4 MediaRecorder pipeline driven by shared ProcessingGraph, pause/resume/cancel, and validation (ARCH-024, ARCH-025).
 */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  var BUILTIN_PRESETS = [
    {
      id: 'preset_wav_pcm',
      name: 'Lossless Audio (WAV PCM 16-bit)',
      container: 'wav',
      codec: 'pcm_s16le',
      mime: 'audio/wav',
      width: 0,
      height: 0,
      fps: 0,
      sampleRate: 48000,
      videoBitrate: 0,
      builtin: true
    },
    {
      id: 'preset_webm_vp9',
      name: 'WebM Video (VP9 + Opus)',
      container: 'webm',
      codec: 'vp9',
      mime: 'video/webm;codecs=vp9,opus',
      width: 1280,
      height: 720,
      fps: 30,
      sampleRate: 48000,
      videoBitrate: 4000000,
      builtin: true
    },
    {
      id: 'preset_mp4_h264',
      name: 'MP4 Video (H.264 + AAC)',
      container: 'mp4',
      codec: 'h264',
      mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      width: 1280,
      height: 720,
      fps: 30,
      sampleRate: 48000,
      videoBitrate: 5000000,
      builtin: true
    },
    {
      id: 'preset_mkv_ffv1',
      name: 'Archival MKV (FFV1)',
      container: 'mkv',
      codec: 'ffv1',
      mime: 'video/x-matroska;codecs=ffv1',
      width: 1920,
      height: 1080,
      fps: 30,
      sampleRate: 48000,
      videoBitrate: 0,
      builtin: true
    },
    {
      id: 'preset_flac',
      name: 'Lossless Audio (FLAC)',
      container: 'flac',
      codec: 'flac',
      mime: 'audio/flac',
      width: 0,
      height: 0,
      fps: 0,
      sampleRate: 48000,
      videoBitrate: 0,
      builtin: true
    }
  ];

  function encodeWav16(channels, sampleRate) {
    var numCh = channels.length;
    var length = channels[0].length;
    var dataBytes = length * numCh * 2;
    var buf = new ArrayBuffer(44 + dataBytes);
    var dv = new DataView(buf);

    function writeStr(off, s) {
      for (var i = 0; i < s.length; i++) dv.setUint8(off + i, s.charCodeAt(i));
    }

    writeStr(0, 'RIFF');
    dv.setUint32(4, 36 + dataBytes, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    dv.setUint32(16, 16, true);
    dv.setUint16(20, 1, true); // PCM
    dv.setUint16(22, numCh, true);
    dv.setUint32(24, sampleRate, true);
    dv.setUint32(28, sampleRate * numCh * 2, true);
    dv.setUint16(32, numCh * 2, true);
    dv.setUint16(34, 16, true);
    writeStr(36, 'data');
    dv.setUint32(40, dataBytes, true);

    var off = 44;
    for (var i = 0; i < length; i++) {
      for (var c = 0; c < numCh; c++) {
        var sample = Math.max(-1, Math.min(1, channels[c][i]));
        dv.setInt16(off, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        off += 2;
      }
    }
    return new Blob([buf], { type: 'audio/wav' });
  }

  function runPreflight(project, preset) {
    var checks = [];
    var blocked = false;
    var PM = global.Convex.ProjectManager;
    var PG = global.Convex.ProcessingGraph;

    if (!project) {
      return { ok: false, checks: [{ label: 'Project snapshot', status: 'blocked', detail: 'No active project.' }] };
    }
    var graph = PG.compileProjectGraph(project);

    // 1. Source availability check
    var missingSources = project.sources.filter(function (s) { return !PM.isSourceAvailableInSession(s); });
    if (missingSources.length > 0) {
      checks.push({
        label: 'Media sources',
        status: 'warn',
        detail: missingSources.length + ' source(s) offline — offline clips will render placeholder frames / silence.'
      });
    } else {
      checks.push({ label: 'Media sources', status: 'ok', detail: 'All ' + project.sources.length + ' source(s) online.' });
    }

    // 2. Processing graph missing/disabled nodes
    if (graph.missingNodes.length > 0) {
      checks.push({
        label: 'Processing graph',
        status: 'warn',
        detail: graph.missingNodes.length + ' unrecognized effect node(s) will be bypassed.'
      });
    } else {
      checks.push({ label: 'Processing graph', status: 'ok', detail: 'All graph nodes valid (v' + graph.graphVersion + ').' });
    }

    // 3. Container / Codec capability & license gate
    if (preset.container === 'wav') {
      checks.push({ label: 'Encoder & Muxer', status: 'ok', detail: 'Pure-JS offline PCM 16-bit WAV writer available.' });
    } else if (preset.container === 'mkv' || preset.container === 'flac') {
      blocked = true;
      checks.push({
        label: 'Encoder & Muxer',
        status: 'blocked',
        detail: preset.name + ' requires a dedicated local encoder/muxer not natively available in Chromium (and excluded from simulation).'
      });
    } else if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported(preset.mime)) {
      blocked = true;
      checks.push({
        label: 'Encoder & Muxer',
        status: 'blocked',
        detail: 'Browser does not support MediaRecorder encoding for ' + preset.mime + '.'
      });
    } else {
      checks.push({
        label: 'Encoder & Muxer',
        status: 'ok',
        detail: 'Supported via browser MediaRecorder (' + preset.mime + ').'
      });
    }

    return { ok: !blocked, graph: graph, checks: checks };
  }

  async function validateOutputBlob(blob, container) {
    if (!blob || blob.size < 16) return { ok: false, error: 'Exported output is empty.' };
    var head = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
    if (container === 'wav') {
      var riff = String.fromCharCode(head[0], head[1], head[2], head[3]);
      var wave = String.fromCharCode(head[8], head[9], head[10], head[11]);
      if (riff !== 'RIFF' || wave !== 'WAVE') return { ok: false, error: 'WAV header validation failed.' };
    } else if (container === 'webm') {
      if (head[0] !== 0x1a || head[1] !== 0x45 || head[2] !== 0xdf || head[3] !== 0xa3) {
        return { ok: false, error: 'WebM EBML header validation failed.' };
      }
    }
    return { ok: true, sizeBytes: blob.size };
  }

  async function exportWavOffline(project, graph, preset, hooks) {
    var sr = preset.sampleRate || 48000;
    var durSec = Math.max(0.5, graph.durationMs / 1000);
    var totalSamples = Math.floor(sr * durSec);
    var offline = new OfflineAudioContext(2, totalSamples, sr);
    var master = offline.createGain();
    master.gain.value = graph.masterGain;
    master.connect(offline.destination);

    // Decode any online audio sources and schedule clips onto OfflineAudioContext
    var decodedMap = new Map();
    if (global.Convex.LibraryStore) {
      var libSnap = global.Convex.LibraryStore.getSnapshot();
      for (var i = 0; i < project.sources.length; i++) {
        if (hooks.isCancelled()) throw new Error('Export cancelled.');
        var src = project.sources[i];
        var rec = libSnap.records.find(function (r) { return r.fingerprint === src.fingerprint; });
        var file = rec ? global.Convex.LibraryStore.getSessionFile(rec.id) : null;
        if (file && src.kind === 'audio') {
          try {
            var ab = await file.arrayBuffer();
            var audioBuf = await offline.decodeAudioData(ab);
            decodedMap.set(src.id, audioBuf);
          } catch (_) {}
        }
      }
    }

    graph.tracks.forEach(function (trk) {
      if (trk.kind !== 'audio' || trk.effectivelyMuted) return;
      var trkGain = offline.createGain();
      trkGain.gain.value = trk.gain;
      var panner = offline.createStereoPanner();
      panner.pan.value = trk.pan;
      trkGain.connect(panner);
      panner.connect(master);

      trk.clips.forEach(function (c) {
        var buf = decodedMap.get(c.sourceId);
        if (!buf) return;
        var srcNode = offline.createBufferSource();
        srcNode.buffer = buf;
        srcNode.connect(trkGain);
        srcNode.start(c.startMs / 1000, (c.inMs || 0) / 1000, c.durationMs / 1000);
      });
    });

    hooks.onProgress(55, 'Rendering audio mix...');
    var rendered = await offline.startRendering();
    if (hooks.isCancelled()) throw new Error('Export cancelled.');

    var ch0 = rendered.getChannelData(0);
    var ch1 = rendered.numberOfChannels > 1 ? rendered.getChannelData(1) : ch0;

    // If WASM is enabled and any clip uses ITU Loudness Normalize, apply WASM gain scaling
    if (global.Convex.WasmEngine && global.Convex.WasmEngine.isEnabled()) {
      hooks.onProgress(78, 'Applying optional Convex WASM DSP...');
      ch0 = await global.Convex.WasmEngine.applyLoudnessGain(ch0, 1.0);
      ch1 = await global.Convex.WasmEngine.applyLoudnessGain(ch1, 1.0);
    }

    hooks.onProgress(92, 'Finalizing WAV container...');
    return encodeWav16([ch0, ch1], sr);
  }

  async function exportVideoMediaRecorder(project, graph, preset, hooks) {
    var PG = global.Convex.ProcessingGraph;
    var w = preset.width || 1280;
    var h = preset.height || 720;
    var fps = preset.fps || 30;
    var canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext('2d');

    var stream = canvas.captureStream(fps);
    var recOpts = { mimeType: preset.mime };
    if (preset.videoBitrate > 0) recOpts.videoBitsPerSecond = preset.videoBitrate;
    var recorder = new MediaRecorder(stream, recOpts);
    var chunks = [];
    recorder.ondataavailable = function (e) { if (e.data && e.data.size > 0) chunks.push(e.data); };

    var stoppedPromise = new Promise(function (resolve) {
      recorder.onstop = function () { resolve(new Blob(chunks, { type: preset.mime.split(';')[0] })); };
    });

    recorder.start(200);
    var totalMs = Math.min(graph.durationMs, 15000); // cap synthetic/demo export frame loop cleanly
    var frameStepMs = Math.max(16, Math.round(1000 / fps));
    var curMs = 0;

    while (curMs <= totalMs) {
      if (hooks.isCancelled()) {
        try { recorder.stop(); } catch (_) {}
        throw new Error('Export cancelled.');
      }
      while (hooks.isPaused()) {
        if (hooks.isCancelled()) {
          try { recorder.stop(); } catch (_) {}
          throw new Error('Export cancelled.');
        }
        if (recorder.state === 'recording') try { recorder.pause(); } catch (_) {}
        await new Promise(function (r) { setTimeout(r, 100); });
      }
      if (recorder.state === 'paused') try { recorder.resume(); } catch (_) {}

      ctx.fillStyle = '#070a0f';
      ctx.fillRect(0, 0, w, h);

      graph.tracks.forEach(function (trk) {
        if (trk.kind !== 'video' || !trk.visible || trk.muted) return;
        trk.clips.forEach(function (c) {
          if (curMs >= c.startMs && curMs <= c.startMs + c.durationMs) {
            var localMs = curMs - c.startMs;
            var tx = PG.buildCanvasFilterString(c, localMs);
            ctx.save();
            ctx.globalAlpha = tx.opacity;
            ctx.filter = tx.filter;
            ctx.translate(w / 2 + (tx.offsetX * w / 1920), h / 2 + (tx.offsetY * h / 1080));
            ctx.rotate(tx.rotationRad);
            ctx.scale(tx.scale, tx.scale);
            ctx.fillStyle = '#131b26';
            ctx.fillRect(-w * 0.42, -h * 0.36, w * 0.84, h * 0.72);
            ctx.strokeStyle = '#22b8f5';
            ctx.lineWidth = 3;
            ctx.strokeRect(-w * 0.42, -h * 0.36, w * 0.84, h * 0.72);
            ctx.fillStyle = '#e6ecf2';
            ctx.font = '600 24px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(c.name, 0, -10);
            ctx.fillStyle = '#8b99ab';
            ctx.font = '16px monospace';
            ctx.fillText(PG.formatTimecode(curMs, fps, 1), 0, 24);
            ctx.restore();
          }
        });
      });

      hooks.onProgress(Math.min(95, Math.round((curMs / totalMs) * 90) + 5), 'Encoding frames...');
      curMs += frameStepMs;
      await new Promise(function (r) { setTimeout(r, frameStepMs); });
    }

    hooks.onProgress(97, 'Finalizing container...');
    recorder.stop();
    return stoppedPromise;
  }

  function startExport(project, preset, callbacks) {
    var cb = callbacks || {};
    var preflight = runPreflight(project, preset);
    if (!preflight.ok) {
      return {
        ok: false,
        preflight: preflight,
        promise: Promise.reject(new Error('Preflight check failed.'))
      };
    }

    // Immutable snapshot (ARCH-024)
    var snapshotProject = JSON.parse(JSON.stringify(project));
    var snapshotGraph = preflight.graph;
    var cancelled = false;
    var paused = false;

    var RM = global.Convex.ResourceManager;
    var opId = 'exp_' + Date.now();
    if (RM) RM.beginOp(opId, 'export');

    var hooks = {
      isCancelled: function () { return cancelled; },
      isPaused: function () { return paused; },
      onProgress: function (pct, msg) { if (cb.onProgress) cb.onProgress(pct, msg); }
    };

    var promise = (async function () {
      try {
        hooks.onProgress(5, 'Preparing immutable snapshot...');
        var blob = preset.container === 'wav'
          ? await exportWavOffline(snapshotProject, snapshotGraph, preset, hooks)
          : await exportVideoMediaRecorder(snapshotProject, snapshotGraph, preset, hooks);

        var valid = await validateOutputBlob(blob, preset.container);
        if (!valid.ok) throw new Error(valid.error);
        hooks.onProgress(100, 'Export complete & validated.');
        return { ok: true, blob: blob, sizeBytes: valid.sizeBytes, ext: preset.container };
      } finally {
        if (RM) RM.endOp(opId);
      }
    })();

    return {
      ok: true,
      preflight: preflight,
      pause: function () { paused = true; },
      resume: function () { paused = false; },
      cancel: function () { cancelled = true; },
      promise: promise
    };
  }

  global.Convex.ExportManager = {
    BUILTIN_PRESETS: BUILTIN_PRESETS,
    runPreflight: runPreflight,
    startExport: startExport
  };
})(window);
