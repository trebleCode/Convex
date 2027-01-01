/* Convex Studio — Versioned Portable Project Schema, Migration, and Hardened ZIP Archive Codec (ARCH-018, ARCH-033). */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  var CURRENT_SCHEMA = 1;
  var PROJECT_FORMAT = 'convex-project';
  var MAX_JSON_BYTES = 16 * 1024 * 1024;
  var MAX_ZIP_ENTRIES = 64;
  var MAX_ZIP_ENTRY_BYTES = 50 * 1024 * 1024;
  var MAX_ZIP_TOTAL_BYTES = 100 * 1024 * 1024;

  function cleanText(val, maxLen, fallback) {
    var s = String(val === undefined || val === null ? (fallback || '') : val)
      .replace(/[\u0000-\u001f\u007f]/g, '');
    return s.length > maxLen ? s.slice(0, maxLen) : s;
  }

  function createEmptyProject(opts) {
    var o = opts || {};
    var now = new Date().toISOString();
    return {
      format: PROJECT_FORMAT,
      schemaVersion: CURRENT_SCHEMA,
      id: o.id || ('prj_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6)),
      name: cleanText(o.name || 'Untitled Project', 120, 'Untitled Project'),
      description: cleanText(o.description || '', 500, ''),
      revision: 1,
      createdAt: now,
      updatedAt: now,
      settings: {
        width: 1920,
        height: 1080,
        fpsNum: 30,
        fpsDen: 1,
        sampleRate: 48000
      },
      sources: [],
      tracks: [
        { id: 'trk_v1', name: 'V1', kind: 'video', muted: false, solo: false, locked: false, visible: true, clips: [] },
        { id: 'trk_a1', name: 'A1', kind: 'audio', muted: false, solo: false, locked: false, visible: true, gain: 1, pan: 0, sendBusA: 0, clips: [] }
      ],
      markers: [],
      masterGain: 1,
      busAGain: 1
    };
  }

  function isPlainObject(v) {
    return Boolean(v && typeof v === 'object' && !Array.isArray(v));
  }

  function cloneSafeProject(raw) {
    if (!isPlainObject(raw)) {
      return { ok: false, error: 'Project file must be a JSON object.' };
    }
    var ver = Number(raw.schemaVersion);
    if (!Number.isFinite(ver)) {
      // Support v0 legacy object migration if it looks like a Convex draft.
      if (typeof raw.name === 'string' && Array.isArray(raw.tracks)) {
        ver = 0;
      } else {
        return { ok: false, error: 'Missing or invalid project schemaVersion.' };
      }
    }
    if (ver > CURRENT_SCHEMA) {
      return { ok: false, error: 'Project schemaVersion ' + ver + ' is newer than this Convex release (' + CURRENT_SCHEMA + ').' };
    }

    var migrated = JSON.parse(JSON.stringify(raw));
    if (ver === 0) {
      migrated.format = PROJECT_FORMAT;
      migrated.schemaVersion = 1;
      if (!migrated.settings) {
        migrated.settings = { width: 1920, height: 1080, fpsNum: 30, fpsDen: 1, sampleRate: 48000 };
      }
    }

    if (migrated.format && migrated.format !== PROJECT_FORMAT) {
      return { ok: false, error: 'Unrecognized project format "' + cleanText(migrated.format, 40) + '".' };
    }

    var out = createEmptyProject({
      id: cleanText(migrated.id || '', 64) || undefined,
      name: cleanText(migrated.name || 'Imported Project', 120),
      description: cleanText(migrated.description || '', 500)
    });
    out.revision = Math.max(1, Math.floor(Number(migrated.revision) || 1));
    out.createdAt = typeof migrated.createdAt === 'string' ? migrated.createdAt : out.createdAt;
    out.updatedAt = typeof migrated.updatedAt === 'string' ? migrated.updatedAt : out.updatedAt;

    if (isPlainObject(migrated.settings)) {
      var s = migrated.settings;
      out.settings.width = Math.min(7680, Math.max(64, Math.floor(Number(s.width) || 1920)));
      out.settings.height = Math.min(4320, Math.max(64, Math.floor(Number(s.height) || 1080)));
      out.settings.fpsNum = Math.min(240000, Math.max(1, Math.floor(Number(s.fpsNum) || 30)));
      out.settings.fpsDen = Math.min(1001, Math.max(1, Math.floor(Number(s.fpsDen) || 1)));
      out.settings.sampleRate = [44100, 48000, 96000].indexOf(Number(s.sampleRate)) !== -1 ? Number(s.sampleRate) : 48000;
    }

    if (Array.isArray(migrated.sources)) {
      if (migrated.sources.length > 2000) return { ok: false, error: 'Project exceeds maximum source count (2000).' };
      out.sources = migrated.sources.filter(isPlainObject).map(function (src, idx) {
        return {
          id: cleanText(src.id || ('src_' + idx), 64),
          name: cleanText(src.name || 'Untitled', 180),
          fingerprint: cleanText(src.fingerprint || '', 80),
          container: cleanText(src.container || 'unknown', 24),
          kind: ['audio', 'video', 'unknown'].indexOf(src.kind) !== -1 ? src.kind : 'unknown',
          sizeBytes: Math.max(0, Math.floor(Number(src.sizeBytes) || 0)),
          durationMs: Number.isFinite(Number(src.durationMs)) ? Math.max(0, Math.floor(Number(src.durationMs))) : 5000,
          archiveEntry: src.archiveEntry ? cleanText(src.archiveEntry, 200) : null
        };
      });
    }

    if (Array.isArray(migrated.tracks)) {
      if (migrated.tracks.length > 64) return { ok: false, error: 'Project exceeds maximum track count (64).' };
      out.tracks = migrated.tracks.filter(isPlainObject).map(function (trk, idx) {
        var clips = Array.isArray(trk.clips) ? trk.clips.filter(isPlainObject).slice(0, 2000).map(function (c, cidx) {
          var effects = Array.isArray(c.effects) ? c.effects.filter(isPlainObject).slice(0, 32).map(function (fx) {
            return {
              id: cleanText(fx.id || '', 64),
              enabled: fx.enabled !== false,
              params: isPlainObject(fx.params) ? Object.assign({}, fx.params) : {},
              keyframes: isPlainObject(fx.keyframes) ? Object.assign({}, fx.keyframes) : {}
            };
          }) : [];
          return {
            id: cleanText(c.id || ('clp_' + idx + '_' + cidx), 64),
            sourceId: cleanText(c.sourceId || '', 64),
            name: cleanText(c.name || 'Clip', 160),
            startMs: Math.max(0, Math.floor(Number(c.startMs) || 0)),
            inMs: Math.max(0, Math.floor(Number(c.inMs) || 0)),
            durationMs: Math.max(100, Math.floor(Number(c.durationMs) || 3000)),
            vfr: Boolean(c.vfr),
            effects: effects
          };
        }) : [];
        return {
          id: cleanText(trk.id || ('trk_' + idx), 64),
          name: cleanText(trk.name || ('Track ' + (idx + 1)), 40),
          kind: trk.kind === 'audio' ? 'audio' : 'video',
          muted: Boolean(trk.muted),
          solo: Boolean(trk.solo),
          locked: Boolean(trk.locked),
          visible: trk.visible !== false,
          gain: Number.isFinite(Number(trk.gain)) ? Math.min(2, Math.max(0, Number(trk.gain))) : 1,
          pan: Number.isFinite(Number(trk.pan)) ? Math.min(1, Math.max(-1, Number(trk.pan))) : 0,
          sendBusA: Number.isFinite(Number(trk.sendBusA)) ? Math.min(1, Math.max(0, Number(trk.sendBusA))) : 0,
          clips: clips
        };
      });
    }

    if (Array.isArray(migrated.markers)) {
      out.markers = migrated.markers.filter(isPlainObject).slice(0, 500).map(function (mk, idx) {
        return {
          id: cleanText(mk.id || ('mk_' + idx), 64),
          timeMs: Math.max(0, Math.floor(Number(mk.timeMs) || 0)),
          label: cleanText(mk.label || 'Marker', 80)
        };
      });
    }
    if (Number.isFinite(Number(migrated.masterGain))) {
      out.masterGain = Math.min(2, Math.max(0, Number(migrated.masterGain)));
    }
    if (Number.isFinite(Number(migrated.busAGain))) {
      out.busAGain = Math.min(2, Math.max(0, Number(migrated.busAGain)));
    }

    return { ok: true, project: out, migratedFrom: ver };
  }

  function parseProjectJson(text) {
    if (typeof text !== 'string' || text.length > MAX_JSON_BYTES) {
      return { ok: false, error: 'Project JSON is missing or exceeds maximum allowed size (16 MB).' };
    }
    var parsed;
    try {
      parsed = JSON.parse(text);
    } catch (_) {
      return { ok: false, error: 'Project file contains malformed JSON.' };
    }
    return cloneSafeProject(parsed);
  }

  function computeChecksum(obj) {
    var str = JSON.stringify(obj);
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h.toString(16);
  }

  /* -------- Hardened Zero-Dep Pure-JS ZIP (STORE method) -------- */
  var CRC_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(u8) {
    var c = 0xffffffff;
    for (var i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function isSafeArchivePath(rawName) {
    if (!rawName || typeof rawName !== 'string') return false;
    if (rawName.indexOf('\u0000') !== -1) return false;
    if (rawName.indexOf('\\') !== -1) return false;
    if (rawName.charAt(0) === '/' || /^[a-zA-Z]:/.test(rawName)) return false;
    var parts = rawName.split('/');
    for (var i = 0; i < parts.length; i++) {
      if (parts[i] === '..' || parts[i] === '.') return false;
    }
    return true;
  }

  function buildZipBlob(entries) {
    // entries: [{ name: string, data: Uint8Array }]
    var enc = new TextEncoder();
    var parts = [];
    var central = [];
    var offset = 0;

    for (var i = 0; i < entries.length; i++) {
      var nameBytes = enc.encode(entries[i].name);
      var data = entries[i].data;
      var crc = crc32(data);

      var lfh = new Uint8Array(30 + nameBytes.length);
      var lv = new DataView(lfh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8
      lv.setUint16(8, 0, true); // STORE
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lfh.set(nameBytes, 30);

      parts.push(lfh, data);

      var cdh = new Uint8Array(46 + nameBytes.length);
      var cv = new DataView(cdh.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      cdh.set(nameBytes, 46);
      central.push(cdh);

      offset += lfh.length + data.length;
    }

    var cdSize = central.reduce(function (s, b) { return s + b.length; }, 0);
    var eocd = new Uint8Array(22);
    var ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);

    return new Blob(parts.concat(central, [eocd]), { type: 'application/zip' });
  }

  function readZipSafe(arrayBuffer) {
    if (arrayBuffer.byteLength > MAX_ZIP_TOTAL_BYTES) {
      return { ok: false, error: 'Archive exceeds maximum safe size (100 MB).' };
    }
    var u8 = new Uint8Array(arrayBuffer);
    var dv = new DataView(arrayBuffer);
    var dec = new TextDecoder('utf-8', { fatal: false });

    // Locate EOCD signature
    var eocdOff = -1;
    for (var i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocdOff = i; break; }
    }
    if (eocdOff === -1) return { ok: false, error: 'Invalid ZIP archive (missing central directory).' };

    var entryCount = dv.getUint16(eocdOff + 10, true);
    var cdOffset = dv.getUint32(eocdOff + 16, true);
    if (entryCount > MAX_ZIP_ENTRIES) {
      return { ok: false, error: 'Archive exceeds maximum entry limit (' + MAX_ZIP_ENTRIES + ').' };
    }
    if (cdOffset >= u8.length) {
      return { ok: false, error: 'Corrupt ZIP central directory offset.' };
    }

    var seenNames = new Set();
    var totalUncompressed = 0;
    var files = Object.create(null);
    var ptr = cdOffset;

    for (var idx = 0; idx < entryCount; idx++) {
      if (ptr + 46 > u8.length || dv.getUint32(ptr, true) !== 0x02014b50) {
        return { ok: false, error: 'Corrupt ZIP central directory header.' };
      }
      var method = dv.getUint16(ptr + 10, true);
      var compSize = dv.getUint32(ptr + 20, true);
      var uncompSize = dv.getUint32(ptr + 24, true);
      var nameLen = dv.getUint16(ptr + 28, true);
      var extraLen = dv.getUint16(ptr + 30, true);
      var commentLen = dv.getUint16(ptr + 32, true);
      var extAttr = dv.getUint32(ptr + 38, true);
      var lfhOff = dv.getUint32(ptr + 42, true);

      if (ptr + 46 + nameLen > u8.length) return { ok: false, error: 'Truncated ZIP filename.' };
      var name = dec.decode(u8.subarray(ptr + 46, ptr + 46 + nameLen));
      ptr += 46 + nameLen + extraLen + commentLen;

      // Security checks (ARCH-033)
      if ((extAttr >>> 16) & 0o120000 && (((extAttr >>> 16) & 0o170000) === 0o120000)) {
        return { ok: false, error: 'Archive contains a symlink ("' + cleanText(name, 60) + '"), which is blocked for security.' };
      }
      if (!isSafeArchivePath(name)) {
        return { ok: false, error: 'Archive contains an unsafe path ("' + cleanText(name, 60) + '").' };
      }
      var normName = name.toLowerCase();
      if (seenNames.has(normName)) {
        return { ok: false, error: 'Archive contains duplicate entry "' + cleanText(name, 60) + '".' };
      }
      seenNames.add(normName);

      if (uncompSize > MAX_ZIP_ENTRY_BYTES) {
        return { ok: false, error: 'Archive entry "' + cleanText(name, 60) + '" exceeds 50 MB safety cap.' };
      }
      if (compSize > 0 && uncompSize / compSize > 50) {
        return { ok: false, error: 'Archive rejected due to suspicious compression ratio (decompression bomb defense).' };
      }
      totalUncompressed += uncompSize;
      if (totalUncompressed > MAX_ZIP_TOTAL_BYTES) {
        return { ok: false, error: 'Archive total uncompressed size exceeds 100 MB safety cap.' };
      }
      if (method !== 0) {
        return { ok: false, error: 'Archive uses compression method ' + method + '; only uncompressed (STORE) Convex portable archives are supported in pure JS.' };
      }
      if (lfhOff + 30 > u8.length || dv.getUint32(lfhOff, true) !== 0x04034b50) {
        return { ok: false, error: 'Corrupt local file header in ZIP.' };
      }
      var lNameLen = dv.getUint16(lfhOff + 26, true);
      var lExtraLen = dv.getUint16(lfhOff + 28, true);
      var dataStart = lfhOff + 30 + lNameLen + lExtraLen;
      if (dataStart + compSize > u8.length) {
        return { ok: false, error: 'Truncated ZIP entry data.' };
      }
      files[name] = u8.slice(dataStart, dataStart + compSize);
    }

    return { ok: true, files: files };
  }

  global.Convex.ProjectSchema = {
    CURRENT_SCHEMA: CURRENT_SCHEMA,
    PROJECT_FORMAT: PROJECT_FORMAT,
    createEmptyProject: createEmptyProject,
    cloneSafeProject: cloneSafeProject,
    parseProjectJson: parseProjectJson,
    computeChecksum: computeChecksum,
    buildZipBlob: buildZipBlob,
    readZipSafe: readZipSafe
  };
})(window);
