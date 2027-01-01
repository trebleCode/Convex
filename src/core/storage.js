/* Convex Core — Async IndexedDB store v3 (preferences, media_records, collections, projects, journal, history).
 * Backward-compatible upgrade from v1/v2. Not required by standalone embeddable `player.html`.
 */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  var DB_NAME = 'convex_app_db';
  var DB_VERSION = 4;
  var STORE_PREFS = 'preferences';
  var STORE_MEDIA = 'media_records';
  var STORE_COLLECTIONS = 'collections';
  var STORE_PROJECTS = 'projects';
  var STORE_JOURNAL = 'project_journal';
  var STORE_HISTORY = 'project_history';
  var STORE_PRESETS = 'export_presets';

  var DEFAULTS = {
    autoHideEnabled: true,
    autoHideSeconds: 10,
    editingEnabled: true,
    compactMode: false,
    restoreLastWorkspace: false,
    lastWorkspace: 'player',
    previewQuality: 'balanced',
    maxCacheMb: 512,
    historyMaxOps: 200,
    historyMaxMb: 256,
    wasmEnabled: false,
    shortcutProfile: 'default',
    customShortcuts: {},
    volume: 1,
    muted: false,
    playbackRate: 1
  };

  var memoryCache = Object.assign({}, DEFAULTS);

  function openDb() {
    return new Promise(function (resolve, reject) {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      var req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (event) {
        var db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_PREFS)) db.createObjectStore(STORE_PREFS, { keyPath: 'key' });
        if (!db.objectStoreNames.contains(STORE_MEDIA)) db.createObjectStore(STORE_MEDIA, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(STORE_COLLECTIONS)) db.createObjectStore(STORE_COLLECTIONS, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(STORE_PROJECTS)) db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(STORE_JOURNAL)) db.createObjectStore(STORE_JOURNAL, { keyPath: 'projectId' });
        if (!db.objectStoreNames.contains(STORE_HISTORY)) db.createObjectStore(STORE_HISTORY, { keyPath: 'projectId' });
        if (!db.objectStoreNames.contains(STORE_PRESETS)) db.createObjectStore(STORE_PRESETS, { keyPath: 'id' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('Failed to open Convex database')); };
    });
  }

  function sanitizePrefs(raw) {
    var autoHideSec = Number(raw.autoHideSeconds);
    if (!Number.isFinite(autoHideSec) || autoHideSec < 1 || autoHideSec > 120) autoHideSec = DEFAULTS.autoHideSeconds;
    var vol = Number(raw.volume);
    if (!Number.isFinite(vol) || vol < 0 || vol > 1) vol = DEFAULTS.volume;
    var rate = Number(raw.playbackRate);
    if (!Number.isFinite(rate) || rate < 0.25 || rate > 4) rate = DEFAULTS.playbackRate;
    var cacheMb = Number(raw.maxCacheMb);
    if (!Number.isFinite(cacheMb) || cacheMb < 64 || cacheMb > 4096) cacheMb = DEFAULTS.maxCacheMb;
    var histOps = Number(raw.historyMaxOps);
    if (!Number.isFinite(histOps) || histOps < 10 || histOps > 1000) histOps = DEFAULTS.historyMaxOps;
    var histMb = Number(raw.historyMaxMb);
    if (!Number.isFinite(histMb) || histMb < 16 || histMb > 1024) histMb = DEFAULTS.historyMaxMb;
    var previewQuality = ['auto', 'full', 'balanced', 'fast'].indexOf(raw.previewQuality) !== -1
      ? raw.previewQuality : DEFAULTS.previewQuality;
    var lastWs = ['player', 'library', 'studio', 'settings'].indexOf(raw.lastWorkspace) !== -1
      ? raw.lastWorkspace : 'player';
    var profile = ['default', 'audio', 'video', 'custom'].indexOf(raw.shortcutProfile) !== -1
      ? raw.shortcutProfile : 'default';

    return {
      autoHideEnabled: typeof raw.autoHideEnabled === 'boolean' ? raw.autoHideEnabled : DEFAULTS.autoHideEnabled,
      autoHideSeconds: Math.round(autoHideSec),
      editingEnabled: typeof raw.editingEnabled === 'boolean' ? raw.editingEnabled : DEFAULTS.editingEnabled,
      compactMode: typeof raw.compactMode === 'boolean' ? raw.compactMode : DEFAULTS.compactMode,
      restoreLastWorkspace: typeof raw.restoreLastWorkspace === 'boolean' ? raw.restoreLastWorkspace : DEFAULTS.restoreLastWorkspace,
      lastWorkspace: lastWs,
      previewQuality: previewQuality,
      maxCacheMb: Math.round(cacheMb),
      historyMaxOps: Math.round(histOps),
      historyMaxMb: Math.round(histMb),
      wasmEnabled: Boolean(raw.wasmEnabled),
      shortcutProfile: profile,
      customShortcuts: raw.customShortcuts && typeof raw.customShortcuts === 'object' ? Object.assign({}, raw.customShortcuts) : {},
      volume: vol,
      muted: Boolean(raw.muted),
      playbackRate: rate
    };
  }

  function loadPreferences() {
    return openDb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(STORE_PREFS, 'readonly');
        var req = tx.objectStore(STORE_PREFS).get('app_prefs');
        req.onsuccess = function () {
          db.close();
          if (req.result && req.result.value && typeof req.result.value === 'object') {
            memoryCache = sanitizePrefs(req.result.value);
          }
          resolve(Object.assign({}, memoryCache));
        };
        req.onerror = function () { db.close(); resolve(Object.assign({}, memoryCache)); };
      });
    }).catch(function () { return Object.assign({}, memoryCache); });
  }

  function savePreferences(partial) {
    memoryCache = sanitizePrefs(Object.assign({}, memoryCache, partial || {}));
    return openDb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(STORE_PREFS, 'readwrite');
        tx.objectStore(STORE_PREFS).put({
          key: 'app_prefs',
          value: memoryCache,
          updatedAt: new Date().toISOString()
        });
        tx.oncomplete = function () { db.close(); resolve(Object.assign({}, memoryCache)); };
        tx.onerror = function () { db.close(); resolve(Object.assign({}, memoryCache)); };
      });
    }).catch(function () { return Object.assign({}, memoryCache); });
  }

  function getRecord(storeName, key) {
    return openDb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(storeName, 'readonly');
        var req = tx.objectStore(storeName).get(key);
        req.onsuccess = function () { db.close(); resolve(req.result || null); };
        req.onerror = function () { db.close(); resolve(null); };
      });
    }).catch(function () { return null; });
  }

  function getAll(storeName) {
    return openDb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(storeName, 'readonly');
        var req = tx.objectStore(storeName).getAll();
        req.onsuccess = function () { db.close(); resolve(Array.isArray(req.result) ? req.result : []); };
        req.onerror = function () { db.close(); resolve([]); };
      });
    }).catch(function () { return []; });
  }

  function putRecord(storeName, record) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).put(record);
        tx.oncomplete = function () { db.close(); resolve(true); };
        tx.onerror = function () { db.close(); reject(tx.error); };
      });
    }).catch(function () { return false; });
  }

  function deleteRecord(storeName, id) {
    return openDb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).delete(id);
        tx.oncomplete = function () { db.close(); resolve(true); };
        tx.onerror = function () { db.close(); resolve(false); };
      });
    }).catch(function () { return false; });
  }

  function clearStore(storeName) {
    return openDb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).clear();
        tx.oncomplete = function () { db.close(); resolve(true); };
        tx.onerror = function () { db.close(); resolve(false); };
      });
    }).catch(function () { return false; });
  }

  function estimateQuota() {
    if (navigator.storage && typeof navigator.storage.estimate === 'function') {
      return navigator.storage.estimate().catch(function () { return null; });
    }
    return Promise.resolve(null);
  }

  global.Convex.Storage = {
    DEFAULTS: DEFAULTS,
    STORES: {
      prefs: STORE_PREFS,
      media: STORE_MEDIA,
      collections: STORE_COLLECTIONS,
      projects: STORE_PROJECTS,
      journal: STORE_JOURNAL,
      history: STORE_HISTORY,
      presets: STORE_PRESETS
    },
    loadPreferences: loadPreferences,
    savePreferences: savePreferences,
    getSnapshot: function () { return Object.assign({}, memoryCache); },
    getRecord: getRecord,
    getAll: getAll,
    putRecord: putRecord,
    deleteRecord: deleteRecord,
    clearStore: clearStore,
    estimateQuota: estimateQuota
  };
})(window);
