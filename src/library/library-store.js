/* Convex Media Library — Shared catalog, collections/playlists, deduplication, and async cancellable ingestion. */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  var records = [];
  var collections = [];
  var sessionFiles = new Map(); // id -> File (in-memory only; original files remain untouched)
  var emitter = global.Convex.createEmitter();
  var ingestCancelled = false;
  var ingestState = { active: false, total: 0, done: 0, currentName: '' };

  function load() {
    var S = global.Convex.Storage;
    return Promise.all([
      S.getAll(S.STORES.media),
      S.getAll(S.STORES.collections)
    ]).then(function (res) {
      records = Array.isArray(res[0]) ? res[0] : [];
      collections = Array.isArray(res[1]) ? res[1] : [];
      // Re-evaluate capability status for the current browser session.
      for (var i = 0; i < records.length; i++) {
        var r = records[i];
        var evalRes = global.Convex.Capabilities.evaluateFormat({
          container: r.container,
          mime: r.mime,
          kind: r.kind,
          corrupt: Boolean(r.corrupt)
        });
        r.overall = evalRes.overall;
        r.streamSummary = evalRes.streamSummary;
        r.reason = evalRes.reason;
        r.stages = evalRes.stages;
      }
      emitter.emit('change', getSnapshot());
      return getSnapshot();
    });
  }

  function makeFingerprint(file, sniffInfo) {
    return [file.size || 0, file.lastModified || 0, sniffInfo.headerHash || '0'].join(':');
  }

  function yieldTick() {
    return new Promise(function (resolve) { setTimeout(resolve, 0); });
  }

  async function ingestFiles(fileList) {
    if (!fileList || fileList.length === 0) return { added: 0, duplicates: 0, cancelled: false };
    var files = Array.from(fileList);
    ingestCancelled = false;
    ingestState = { active: true, total: files.length, done: 0, currentName: '' };
    emitter.emit('ingest', Object.assign({}, ingestState));

    var added = 0;
    var duplicates = 0;
    var dom = global.Convex.DOM;
    var S = global.Convex.Storage;

    for (var i = 0; i < files.length; i++) {
      if (ingestCancelled) {
        ingestState.active = false;
        emitter.emit('ingest', Object.assign({}, ingestState));
        emitter.emit('change', getSnapshot());
        return { added: added, duplicates: duplicates, cancelled: true };
      }
      var f = files[i];
      ingestState.currentName = dom.sanitizeDisplayName(f.name);
      emitter.emit('ingest', Object.assign({}, ingestState));

      var sniffInfo = await global.Convex.MediaSniffer.sniffFile(f);
      var fp = makeFingerprint(f, sniffInfo);
      var existing = records.find(function (r) { return r.fingerprint === fp; });

      if (existing) {
        duplicates += 1;
        // Re-attach active File handle if this item was previously persisted from another session!
        sessionFiles.set(existing.id, f);
      } else {
        var cap = global.Convex.Capabilities.evaluateFormat({
          container: sniffInfo.container,
          mime: f.type || '',
          kind: sniffInfo.kind,
          corrupt: sniffInfo.corrupt
        });
        var id = 'm_' + Date.now().toString(36) + '_' + i + '_' + Math.random().toString(36).slice(2, 6);
        var rec = {
          id: id,
          fingerprint: fp,
          name: dom.sanitizeDisplayName(f.name),
          relativePath: dom.sanitizeDisplayName(f.webkitRelativePath || f.name),
          sizeBytes: f.size || 0,
          mime: f.type || '',
          container: sniffInfo.container,
          brand: sniffInfo.brand || null,
          kind: sniffInfo.kind,
          corrupt: Boolean(sniffInfo.corrupt),
          sampleRate: sniffInfo.sampleRate || null,
          channels: sniffInfo.channels || null,
          bitDepth: sniffInfo.bitDepth || null,
          addedAt: new Date().toISOString(),
          lastPlayedAt: null,
          favorite: false,
          overall: cap.overall,
          streamSummary: cap.streamSummary,
          reason: cap.reason,
          stages: cap.stages
        };
        records.push(rec);
        sessionFiles.set(id, f);
        await S.putRecord(S.STORES.media, rec);
        added += 1;
      }

      ingestState.done = i + 1;
      emitter.emit('ingest', Object.assign({}, ingestState));
      await yieldTick();
    }

    ingestState.active = false;
    ingestState.currentName = '';
    emitter.emit('ingest', Object.assign({}, ingestState));
    emitter.emit('change', getSnapshot());

    if (global.Convex.Notifications) {
      var parts = [];
      if (added > 0) parts.push('Added ' + added + (added === 1 ? ' item' : ' items'));
      if (duplicates > 0) parts.push(duplicates + ' duplicate' + (duplicates === 1 ? '' : 's') + ' linked');
      global.Convex.Notifications.push({
        level: added > 0 ? 'success' : 'info',
        title: 'Library import complete',
        message: parts.join(' · ') || 'No new items added.'
      });
    }
    return { added: added, duplicates: duplicates, cancelled: false };
  }

  function cancelIngest() {
    ingestCancelled = true;
  }

  function toggleFavorite(id) {
    var rec = records.find(function (r) { return r.id === id; });
    if (!rec) return;
    rec.favorite = !rec.favorite;
    global.Convex.Storage.putRecord(global.Convex.Storage.STORES.media, rec);
    emitter.emit('change', getSnapshot());
  }

  function markPlayed(id) {
    var rec = records.find(function (r) { return r.id === id; });
    if (!rec) return;
    rec.lastPlayedAt = new Date().toISOString();
    global.Convex.Storage.putRecord(global.Convex.Storage.STORES.media, rec);
    emitter.emit('change', getSnapshot());
  }

  function removeRecord(id) {
    records = records.filter(function (r) { return r.id !== id; });
    sessionFiles.delete(id);
    for (var i = 0; i < collections.length; i++) {
      var col = collections[i];
      var nextIds = col.itemIds.filter(function (mid) { return mid !== id; });
      if (nextIds.length !== col.itemIds.length) {
        col.itemIds = nextIds;
        global.Convex.Storage.putRecord(global.Convex.Storage.STORES.collections, col);
      }
    }
    global.Convex.Storage.deleteRecord(global.Convex.Storage.STORES.media, id);
    emitter.emit('change', getSnapshot());
  }

  function clearCatalog() {
    records = [];
    collections = [];
    sessionFiles.clear();
    var S = global.Convex.Storage;
    return Promise.all([
      S.clearStore(S.STORES.media),
      S.clearStore(S.STORES.collections)
    ]).then(function () {
      emitter.emit('change', getSnapshot());
    });
  }

  function createCollection(rawName) {
    var name = global.Convex.DOM.sanitizeDisplayName(String(rawName || '').trim());
    if (!name) return null;
    var col = {
      id: 'c_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
      name: name,
      itemIds: [],
      createdAt: new Date().toISOString()
    };
    collections.push(col);
    global.Convex.Storage.putRecord(global.Convex.Storage.STORES.collections, col);
    emitter.emit('change', getSnapshot());
    return col;
  }

  function deleteCollection(id) {
    collections = collections.filter(function (c) { return c.id !== id; });
    global.Convex.Storage.deleteRecord(global.Convex.Storage.STORES.collections, id);
    emitter.emit('change', getSnapshot());
  }

  function addItemToCollection(collectionId, itemId) {
    var col = collections.find(function (c) { return c.id === collectionId; });
    if (!col) return false;
    if (col.itemIds.indexOf(itemId) === -1) {
      col.itemIds.push(itemId);
      global.Convex.Storage.putRecord(global.Convex.Storage.STORES.collections, col);
      emitter.emit('change', getSnapshot());
    }
    return true;
  }

  function removeItemFromCollection(collectionId, itemId) {
    var col = collections.find(function (c) { return c.id === collectionId; });
    if (!col) return false;
    col.itemIds = col.itemIds.filter(function (mid) { return mid !== itemId; });
    global.Convex.Storage.putRecord(global.Convex.Storage.STORES.collections, col);
    emitter.emit('change', getSnapshot());
    return true;
  }

  function getSnapshot() {
    return {
      records: records.slice(),
      collections: collections.slice(),
      activeFileIds: new Set(sessionFiles.keys()),
      ingest: Object.assign({}, ingestState)
    };
  }

  global.Convex.LibraryStore = {
    load: load,
    ingestFiles: ingestFiles,
    cancelIngest: cancelIngest,
    getSessionFile: function (id) { return sessionFiles.get(id) || null; },
    attachSessionFile: function (id, file) {
      sessionFiles.set(id, file);
      emitter.emit('change', getSnapshot());
    },
    toggleFavorite: toggleFavorite,
    markPlayed: markPlayed,
    removeRecord: removeRecord,
    clearCatalog: clearCatalog,
    createCollection: createCollection,
    deleteCollection: deleteCollection,
    addItemToCollection: addItemToCollection,
    removeItemFromCollection: removeItemFromCollection,
    getSnapshot: getSnapshot,
    onChange: function (fn) { return emitter.on('change', fn); },
    onIngest: function (fn) { return emitter.on('ingest', fn); }
  };
})(window);
