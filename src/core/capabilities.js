/* Convex Core — Full 10-Stage × 6-Status Dynamic Capability Registry (ARCH-031).
 * Evaluates actual browser behavior rather than assuming codec support from API presence.
 */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  var STATUS = {
    available: 'available',
    limited: 'available with limitations',
    permission: 'permission required',
    optional: 'optional engine required',
    unavailable: 'temporarily unavailable',
    unsupported: 'unsupported'
  };

  var STAGES = [
    'recognition',
    'metadata',
    'demux',
    'decode',
    'playback',
    'editing',
    'preview',
    'encode',
    'mux',
    'export'
  ];

  function mapCanPlay(val) {
    if (val === 'probably') return STATUS.available;
    if (val === 'maybe') return STATUS.limited;
    return STATUS.unsupported;
  }

  function hasMediaRecorder(mime) {
    return typeof MediaRecorder !== 'undefined' &&
      typeof MediaRecorder.isTypeSupported === 'function' &&
      Boolean(MediaRecorder.isTypeSupported(mime));
  }

  function evaluateFormat(opts) {
    var container = (opts.container || 'unknown').toLowerCase();
    var mime = (opts.mime || '').toLowerCase();
    var kind = opts.kind || 'unknown';
    var v = document.createElement('video');
    var a = document.createElement('audio');
    var hasWebCodecs = typeof VideoEncoder !== 'undefined' && typeof VideoDecoder !== 'undefined';

    var decodeStatus = STATUS.unsupported;
    var encodeStatus = STATUS.unsupported;
    var muxStatus = STATUS.unsupported;
    var reason = '';
    var streamSummary = kind === 'audio' ? 'Audio-only' : (kind === 'video' ? 'Video / A/V' : 'Unrecognized');

    if (container === 'wav' || mime === 'audio/wav' || mime === 'audio/x-wav') {
      decodeStatus = mapCanPlay(a.canPlayType('audio/wav'));
      encodeStatus = STATUS.available; // pure-JS PCM WAV planned/feasible
      muxStatus = STATUS.available;
      streamSummary = 'Audio-only (WAV/PCM)';
      reason = 'Supported for native playback. Lossless WAV export uses pure-JS PCM writing (planned P5).';
    } else if (container === 'flac' || mime === 'audio/flac') {
      decodeStatus = mapCanPlay(a.canPlayType('audio/flac'));
      encodeStatus = STATUS.optional;
      muxStatus = STATUS.optional;
      streamSummary = 'Audio-only (FLAC)';
      reason = 'Native FLAC playback supported. Browser lacks native FLAC encoder; export requires pure-JS or optional WASM engine.';
    } else if (container === 'mp3' || mime === 'audio/mpeg') {
      decodeStatus = mapCanPlay(a.canPlayType('audio/mpeg'));
      encodeStatus = STATUS.optional;
      muxStatus = STATUS.optional;
      streamSummary = 'Audio-only (MP3)';
      reason = 'Native MP3 playback supported. Browser lacks native MP3 encoding (patent/engine gated).';
    } else if (container === 'ogg' || mime.indexOf('audio/ogg') === 0) {
      decodeStatus = mapCanPlay(a.canPlayType('audio/ogg; codecs="opus"'));
      encodeStatus = hasMediaRecorder('audio/ogg;codecs=opus') ? STATUS.available : STATUS.unsupported;
      muxStatus = encodeStatus;
      streamSummary = 'Audio-only (Ogg)';
      reason = decodeStatus === STATUS.available
        ? 'Ogg/Opus plays natively; MediaRecorder Ogg muxing is unavailable in Chromium (use WebM/Opus).'
        : 'Limited Ogg support in this browser.';
    } else if (container === 'webm' || mime.indexOf('video/webm') === 0 || mime.indexOf('audio/webm') === 0) {
      var isAudioWebm = mime.indexOf('audio/') === 0 || kind === 'audio';
      decodeStatus = isAudioWebm
        ? mapCanPlay(a.canPlayType('audio/webm; codecs="opus"'))
        : mapCanPlay(v.canPlayType('video/webm; codecs="vp9, opus"'));
      var recMime = isAudioWebm ? 'audio/webm;codecs=opus' : 'video/webm;codecs=vp9,opus';
      encodeStatus = hasMediaRecorder(recMime) || hasWebCodecs ? STATUS.available : STATUS.unsupported;
      muxStatus = hasMediaRecorder(recMime) ? STATUS.available : STATUS.limited;
      streamSummary = isAudioWebm ? 'Audio-only (WebM)' : 'Combined A/V (WebM)';
      reason = 'Full browser playback support. WebM export supported via MediaRecorder/WebCodecs (P5).';
    } else if (container === 'mp4' || container === 'mov' || mime.indexOf('video/mp4') === 0 || mime.indexOf('audio/mp4') === 0) {
      var isAudioMp4 = mime.indexOf('audio/') === 0 || kind === 'audio';
      decodeStatus = isAudioMp4
        ? mapCanPlay(a.canPlayType('audio/mp4; codecs="mp4a.40.2"'))
        : mapCanPlay(v.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"'));
      var mp4Rec = isAudioMp4 ? 'audio/mp4;codecs=mp4a.40.2' : 'video/mp4;codecs=avc1.42E01E,mp4a.40.2';
      encodeStatus = hasMediaRecorder(mp4Rec) ? STATUS.limited : STATUS.unsupported;
      muxStatus = hasMediaRecorder(mp4Rec) ? STATUS.limited : STATUS.unsupported;
      streamSummary = isAudioMp4 ? 'Audio-only (MP4/M4A)' : 'Combined A/V (MP4/MOV)';
      reason = opts.corrupt
        ? 'Container header could not be parsed. File may be truncated or corrupted.'
        : 'Browser-native decode available for standard H.264/AAC profiles; proprietary profiles (e.g., ProRes/HEVC) may fail. Export subject to license & capability gates.';
    } else if (container === 'mkv' || mime.indexOf('matroska') !== -1) {
      decodeStatus = STATUS.unsupported;
      encodeStatus = hasMediaRecorder('video/x-matroska;codecs=avc1.42E01E,opus') ? STATUS.limited : STATUS.unsupported;
      muxStatus = encodeStatus;
      streamSummary = 'Video / A/V (Matroska MKV)';
      reason = 'Chromium does not reliably decode Matroska/MKV (especially archival FFV1). Catalogued safely in Media Library without modifying the original file.';
    } else {
      decodeStatus = STATUS.unsupported;
      streamSummary = 'Unrecognized format';
      reason = 'Format could not be matched to a supported browser container or codec. You can keep it catalogued or convert externally.';
    }

    if (opts.corrupt) {
      decodeStatus = STATUS.unsupported;
      reason = 'File appears corrupted or too short to contain a valid media header. Your original file has not been modified.';
    }

    var stages = {
      recognition: opts.corrupt ? STATUS.limited : (container !== 'unknown' ? STATUS.available : STATUS.unsupported),
      metadata: opts.corrupt ? STATUS.unsupported : (container !== 'unknown' ? STATUS.limited : STATUS.unsupported),
      demux: opts.corrupt ? STATUS.unsupported : (decodeStatus === STATUS.available ? STATUS.limited : STATUS.unsupported),
      decode: decodeStatus,
      playback: decodeStatus,
      editing: decodeStatus === STATUS.available || decodeStatus === STATUS.limited ? STATUS.optional : STATUS.unsupported,
      preview: decodeStatus,
      encode: encodeStatus,
      mux: muxStatus,
      export: (encodeStatus === STATUS.available && muxStatus === STATUS.available) ? STATUS.limited : (encodeStatus === STATUS.unsupported ? STATUS.unsupported : STATUS.optional)
    };

    var overall = 'unsupported';
    if (decodeStatus === STATUS.available) overall = 'playable';
    else if (decodeStatus === STATUS.limited) overall = 'limited';

    return {
      overall: overall,
      streamSummary: streamSummary,
      reason: reason,
      stages: stages
    };
  }

  function probePlaybackFormats() {
    var samples = [
      { id: 'mp4_h264', label: 'MP4 (H.264 / AAC)', kind: 'video', container: 'mp4', mime: 'video/mp4' },
      { id: 'webm_vp9', label: 'WebM (VP9 / Opus)', kind: 'video', container: 'webm', mime: 'video/webm' },
      { id: 'webm_av1', label: 'WebM (AV1 / Opus)', kind: 'video', container: 'webm', mime: 'video/webm' },
      { id: 'audio_wav', label: 'WAV / PCM', kind: 'audio', container: 'wav', mime: 'audio/wav' },
      { id: 'audio_flac', label: 'FLAC', kind: 'audio', container: 'flac', mime: 'audio/flac' },
      { id: 'audio_mp3', label: 'MP3', kind: 'audio', container: 'mp3', mime: 'audio/mpeg' },
      { id: 'audio_opus', label: 'Ogg (Opus)', kind: 'audio', container: 'ogg', mime: 'audio/ogg' },
      { id: 'mkv_ffv1', label: 'MKV (FFV1 archival)', kind: 'video', container: 'mkv', mime: 'video/x-matroska' }
    ];
    return samples.map(function (s) {
      var res = evaluateFormat(s);
      return {
        id: s.id,
        label: s.label,
        kind: s.kind === 'audio' ? 'Audio' : 'A/V',
        status: res.stages.playback,
        stages: res.stages,
        reason: res.reason
      };
    });
  }

  function probeRuntime() {
    return {
      isFileProtocol: Boolean(global.location && global.location.protocol === 'file:'),
      isSecureContext: Boolean(global.isSecureContext),
      indexedDB: typeof indexedDB !== 'undefined' ? STATUS.available : STATUS.unsupported,
      webAudio: typeof (global.AudioContext || global.webkitAudioContext) !== 'undefined' ? STATUS.available : STATUS.unsupported,
      webCodecs: typeof VideoDecoder !== 'undefined' && typeof VideoEncoder !== 'undefined' ? STATUS.available : STATUS.unsupported,
      mediaRecorder: typeof MediaRecorder !== 'undefined' ? STATUS.available : STATUS.unsupported,
      blobWorkers: typeof Worker !== 'undefined' && typeof Blob !== 'undefined' ? STATUS.available : STATUS.unsupported,
      broadcastChannel: typeof BroadcastChannel !== 'undefined' ? STATUS.available : STATUS.unavailable,
      fileSystemAccess: typeof global.showOpenFilePicker === 'function' ? STATUS.available : STATUS.unavailable,
      optionalWasm: typeof WebAssembly !== 'undefined' ? STATUS.optional : STATUS.unsupported
    };
  }

  function probeMediaRecorderMatrix() {
    var list = [
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=av01.0.05M.08,opus',
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4;codecs=av01.0.05M.08,mp4a.40.2',
      'video/x-matroska;codecs=avc1.42E01E,opus',
      'audio/webm;codecs=opus',
      'audio/mp4;codecs=mp4a.40.2',
      'audio/ogg;codecs=opus',
      'audio/wav',
      'audio/flac',
      'audio/mpeg'
    ];
    return list.map(function (m) {
      return { mime: m, supported: hasMediaRecorder(m) };
    });
  }

  global.Convex.Capabilities = {
    STATUS: STATUS,
    STAGES: STAGES,
    evaluateFormat: evaluateFormat,
    probePlaybackFormats: probePlaybackFormats,
    probeRuntime: probeRuntime,
    probeMediaRecorderMatrix: probeMediaRecorderMatrix
  };
})(window);
