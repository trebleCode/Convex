/* Convex Media — Pure-JS async header sniffer using inline Blob URL Worker (DEC-021).
 * Reads only the first 64 KB per file (never loads huge media files into JS heap).
 * Falls back cleanly to async main-thread inspection if Blob workers are unavailable.
 */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  var HEAD_BYTES = 65536;

  function buildWorkerSource() {
    return [
      "'use strict';",
      'function readAscii(u8, off, len) {',
      '  var s = "";',
      '  var end = Math.min(u8.length, off + len);',
      '  for (var i = off; i < end; i++) {',
      '    var c = u8[i];',
      '    if (c >= 32 && c <= 126) s += String.fromCharCode(c);',
      '  }',
      '  return s;',
      '}',
      'function u16le(u8, o) { return u8[o] | (u8[o + 1] << 8); }',
      'function u32le(u8, o) { return (u8[o] | (u8[o + 1] << 8) | (u8[o + 2] << 16) | (u8[o + 3] << 24)) >>> 0; }',
      'function u32be(u8, o) { return ((u8[o] << 24) | (u8[o + 1] << 16) | (u8[o + 2] << 8) | u8[o + 3]) >>> 0; }',
      'function fnv1a(u8) {',
      '  var h = 2166136261;',
      '  var step = Math.max(1, Math.floor(u8.length / 4096));',
      '  for (var i = 0; i < u8.length; i += step) {',
      '    h ^= u8[i];',
      '    h = Math.imul(h, 16777619) >>> 0;',
      '  }',
      '  return h.toString(16);',
      '}',
      'function sniff(buf, meta) {',
      '  var u8 = new Uint8Array(buf);',
      '  var res = {',
      '    container: "unknown",',
      '    kind: "unknown",',
      '    corrupt: false,',
      '    sampleRate: null,',
      '    channels: null,',
      '    bitDepth: null,',
      '    brand: null,',
      '    headerHash: fnv1a(u8),',
      '    ext: (meta.name || "").split(".").pop().toLowerCase()',
      '  };',
      '  if (u8.length < 12) {',
      '    res.corrupt = true;',
      '    if (/^(mp4|m4v|mov|m4a)$/.test(res.ext)) { res.container = "mp4"; res.kind = "video"; }',
      '    else if (res.ext === "mkv" || res.ext === "webm") { res.container = res.ext; res.kind = "video"; }',
      '    return res;',
      '  }',
      '  // WAV / RIFF',
      '  if (readAscii(u8, 0, 4) === "RIFF" && readAscii(u8, 8, 4) === "WAVE") {',
      '    res.container = "wav"; res.kind = "audio";',
      '    var off = 12;',
      '    while (off + 8 <= u8.length) {',
      '      var cid = readAscii(u8, off, 4);',
      '      var csz = u32le(u8, off + 4);',
      '      if (cid === "fmt " && off + 24 <= u8.length) {',
      '        res.channels = u16le(u8, off + 10);',
      '        res.sampleRate = u32le(u8, off + 12);',
      '        res.bitDepth = u16le(u8, off + 22);',
      '        break;',
      '      }',
      '      off += 8 + csz + (csz & 1);',
      '      if (csz === 0) break;',
      '    }',
      '    return res;',
      '  }',
      '  // FLAC',
      '  if (readAscii(u8, 0, 4) === "fLaC") {',
      '    res.container = "flac"; res.kind = "audio";',
      '    if (u8.length >= 26 && (u8[4] & 0x7f) === 0) {',
      '      var sr = (u8[18] << 12) | (u8[19] << 4) | ((u8[20] >> 4) & 0x0f);',
      '      res.sampleRate = sr || null;',
      '      res.channels = ((u8[20] >> 1) & 0x07) + 1;',
      '      res.bitDepth = (((u8[20] & 0x01) << 4) | ((u8[21] >> 4) & 0x0f)) + 1;',
      '    }',
      '    return res;',
      '  }',
      '  // Ogg',
      '  if (readAscii(u8, 0, 4) === "OggS") {',
      '    res.container = "ogg"; res.kind = "audio";',
      '    var oggTxt = readAscii(u8, 0, Math.min(256, u8.length));',
      '    if (oggTxt.indexOf("OpusHead") !== -1) res.brand = "opus";',
      '    else if (oggTxt.indexOf("vorbis") !== -1) res.brand = "vorbis";',
      '    else if (oggTxt.indexOf("theora") !== -1) { res.brand = "theora"; res.kind = "video"; }',
      '    return res;',
      '  }',
      '  // MP4 / M4A / MOV (ftyp)',
      '  if (readAscii(u8, 4, 4) === "ftyp") {',
      '    var brand = readAscii(u8, 8, 4).trim();',
      '    res.brand = brand || null;',
      '    if (/^M4A/i.test(brand)) { res.container = "mp4"; res.kind = "audio"; }',
      '    else if (brand === "qt") { res.container = "mov"; res.kind = "video"; }',
      '    else { res.container = "mp4"; res.kind = "video"; }',
      '    return res;',
      '  }',
      '  // EBML: WebM / Matroska MKV',
      '  if (u8[0] === 0x1a && u8[1] === 0x45 && u8[2] === 0xdf && u8[3] === 0xa3) {',
      '    var head = readAscii(u8, 0, Math.min(128, u8.length)).toLowerCase();',
      '    if (head.indexOf("webm") !== -1) { res.container = "webm"; res.kind = (meta.mime || "").indexOf("audio/") === 0 ? "audio" : "video"; }',
      '    else { res.container = "mkv"; res.kind = "video"; }',
      '    if (readAscii(u8, 0, Math.min(2048, u8.length)).indexOf("FFV1") !== -1) res.brand = "FFV1";',
      '    return res;',
      '  }',
      '  // MP3 (ID3v2 or MPEG sync)',
      '  if (readAscii(u8, 0, 3) === "ID3" || (u8[0] === 0xff && (u8[1] & 0xe0) === 0xe0)) {',
      '    res.container = "mp3"; res.kind = "audio";',
      '    return res;',
      '  }',
      '  // Fallback to extension/MIME hint',
      '  if ((meta.mime || "").indexOf("audio/") === 0) { res.kind = "audio"; }',
      '  else if ((meta.mime || "").indexOf("video/") === 0) { res.kind = "video"; }',
      '  if (/^(mp4|m4v|m4a|mov)$/.test(res.ext)) { res.container = "mp4"; res.corrupt = true; }',
      '  else if (res.ext === "mkv") { res.container = "mkv"; res.kind = "video"; }',
      '  else if (res.ext === "webm") { res.container = "webm"; res.corrupt = true; }',
      '  return res;',
      '}',
      'self.onmessage = function (e) {',
      '  var m = e.data || {};',
      '  if (m.type !== "sniff") return;',
      '  try {',
      '    var info = sniff(m.buffer, m.meta || {});',
      '    self.postMessage({ id: m.id, ok: true, info: info });',
      '  } catch (err) {',
      '    self.postMessage({ id: m.id, ok: false, error: err && err.message ? err.message : String(err) });',
      '  }',
      '};'
    ].join('\n');
  }

  var worker = null;
  var workerUrl = null;
  var reqId = 0;
  var pending = new Map();
  var workerFailed = false;

  function ensureWorker() {
    if (worker) return worker;
    if (workerFailed || typeof Worker === 'undefined' || typeof Blob === 'undefined') return null;
    try {
      var blob = new Blob([buildWorkerSource()], { type: 'application/javascript' });
      workerUrl = URL.createObjectURL(blob);
      worker = new Worker(workerUrl);
      worker.onmessage = function (e) {
        var msg = e.data || {};
        var cb = pending.get(msg.id);
        if (!cb) return;
        pending.delete(msg.id);
        if (msg.ok) cb.resolve(msg.info);
        else cb.reject(new Error(msg.error || 'Header sniff error'));
      };
      worker.onerror = function () {
        workerFailed = true;
        worker = null;
        if (workerUrl) { try { URL.revokeObjectURL(workerUrl); } catch (_) {} workerUrl = null; }
        pending.forEach(function (cb) { cb.reject(new Error('Worker failed')); });
        pending.clear();
      };
      return worker;
    } catch (_) {
      workerFailed = true;
      return null;
    }
  }

  function mainThreadFallbackSniff(buf, meta) {
    // Minimal inline fallback if Blob workers are blocked.
    var u8 = new Uint8Array(buf);
    var head = '';
    for (var i = 0; i < Math.min(16, u8.length); i++) {
      if (u8[i] >= 32 && u8[i] <= 126) head += String.fromCharCode(u8[i]);
    }
    var ext = (meta.name || '').split('.').pop().toLowerCase();
    var container = 'unknown';
    var kind = (meta.mime || '').indexOf('audio/') === 0 ? 'audio' : ((meta.mime || '').indexOf('video/') === 0 ? 'video' : 'unknown');
    if (head.indexOf('RIFF') === 0 && head.indexOf('WAVE') !== -1) { container = 'wav'; kind = 'audio'; }
    else if (head.indexOf('fLaC') === 0) { container = 'flac'; kind = 'audio'; }
    else if (head.indexOf('OggS') === 0) { container = 'ogg'; kind = 'audio'; }
    else if (head.indexOf('ID3') === 0) { container = 'mp3'; kind = 'audio'; }
    else if (head.indexOf('ftyp') !== -1) { container = 'mp4'; kind = kind === 'unknown' ? 'video' : kind; }
    else if (ext === 'mkv') { container = 'mkv'; kind = 'video'; }
    else if (ext === 'webm') { container = 'webm'; kind = 'video'; }
    return {
      container: container,
      kind: kind,
      corrupt: u8.length < 12,
      sampleRate: null,
      channels: null,
      bitDepth: null,
      brand: null,
      headerHash: String(u8.length),
      ext: ext
    };
  }

  function sniffFile(file) {
    var slice = file.slice(0, HEAD_BYTES);
    var meta = { name: file.name || '', mime: file.type || '', size: file.size || 0 };
    return slice.arrayBuffer().then(function (buf) {
      var w = ensureWorker();
      if (!w) {
        return mainThreadFallbackSniff(buf, meta);
      }
      return new Promise(function (resolve) {
        var id = ++reqId;
        pending.set(id, {
          resolve: resolve,
          reject: function () { resolve(mainThreadFallbackSniff(buf, meta)); }
        });
        w.postMessage({ type: 'sniff', id: id, buffer: buf, meta: meta }, [buf]);
      });
    });
  }

  global.Convex.MediaSniffer = {
    sniffFile: sniffFile
  };
})(window);
